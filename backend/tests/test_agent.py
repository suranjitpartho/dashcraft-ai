from typing import Any

import datetime
import decimal

import pytest

import app.agents.client as client_module
from app.agents.client import json_safe, marshal_rows
from app.agents.state import WidgetSpec
from tests.fake_llm import become


class FakeConnector:
    """Async context manager standing in for a BaseConnector."""

    def __init__(self, execution=None) -> None:
        self.execution = execution or self._default_execution
        self.closed = False

    @staticmethod
    def _default_execution(q, l):
        if "information_schema.tables" in q:
            return [{"table_name": "sales"}]
        if "information_schema.columns" in q:
            return [
                {"column_name": "month", "data_type": "varchar"},
                {"column_name": "amount", "data_type": "decimal"},
            ]
        if "information_schema.key_column_usage" in q:
            return []
        return [{"month": "Jan", "revenue": 10.0}]

    async def connect(self) -> None:
        pass

    async def close(self) -> None:
        self.closed = True

    async def __aenter__(self) -> "FakeConnector":
        return self

    async def __aexit__(self, *exc) -> None:
        self.closed = True

    async def execute_query(self, query: str, limit: int = 100):
        return self.execution(query, limit)


def _connection():
    from app.models.connection import Connection

    return Connection(
        name="fake",
        db_type="mysql",
        host="localhost",
        port=3306,
        database_name="shop",
        username="reader",
        encrypted_password="unused",
    )


def _fake_builder(monkeypatch, execution=None):
    from app.connectors.factory import build_connector

    connector = FakeConnector(execution=execution)

    def builder(*a, **k):
        return connector

    monkeypatch.setattr(client_module, "build_connector", builder)
    return connector


def _router(intent: str):
    def route(system: str, user: str, temperature: float = 0.2):
        if "router" in system:
            return {"intent": intent}
        if "write read-only SQL" in system or "read-only SQL" in system:
            return {"sql": "SELECT month, SUM(amount) AS revenue FROM sales GROUP BY month"}
        return {
            "type": "bar",
            "title": "Monthly Revenue",
            "xAxisKey": "month",
            "series": [{"dataKey": "revenue", "color": "#8884d8"}],
        }

    return route


def _filter_route(system: str, user: str, temperature: float = 0.2):
    if "router" in system:
        return {"intent": "filter"}
    if "create a dashboard filter" in system:
        return {"column": "sales.region", "type": "multi", "label": "Region"}
    return {"intent": "chat"}


@pytest.mark.asyncio
async def test_filter_intent_returns_filter_spec(monkeypatch) -> None:
    become(monkeypatch, _filter_route)
    _fake_builder(monkeypatch)
    result = await client_module.run_agent(
        connection=_connection(), password="pw", user_input="filter by region"
    )
    assert result["intent"] == "filter"
    assert result["widget"] is None
    assert result["filter"]["column"] == "sales.region"
    assert result["filter"]["type"] == "multi"
    assert result["filter"]["id"].startswith("f-")
    assert "Region" in result["reply"]


def test_json_safe_converts_decimal_and_datetime() -> None:
    rows = [
        {
            "month": "Jan",
            "amount": decimal.Decimal("1200.50"),
            "sold_at": datetime.datetime(2026, 1, 1, 9, 30),
            "flag": b"ok",
        }
    ]
    cleaned = marshal_rows(rows)
    assert cleaned == [
        {
            "month": "Jan",
            "amount": 1200.5,
            "sold_at": "2026-01-01T09:30:00",
            "flag": "ok",
        }
    ]
    # Every value must be JSON-serializable now.
    import json

    json.dumps(cleaned)
    assert json_safe("plain") == "plain"


@pytest.mark.asyncio
async def test_chart_intent_returns_widget(monkeypatch) -> None:
    become(monkeypatch, _router("chart"))
    _fake_builder(monkeypatch)
    result = await client_module.run_agent(
        connection=_connection(), password="pw", user_input="show monthly revenue"
    )
    assert result["intent"] == "chart"
    assert result["reply"].startswith("Here is a bar chart")
    assert result["widget"] is not None
    assert result["widget"]["type"] == "bar"


@pytest.mark.asyncio
async def test_chat_intent_short_circuits(monkeypatch) -> None:
    become(monkeypatch, _router("chat"))
    _fake_builder(monkeypatch)
    result = await client_module.run_agent(
        connection=_connection(), password="pw", user_input="hello"
    )
    assert result["intent"] == "chat"
    assert result["widget"] is None


@pytest.mark.asyncio
async def test_query_failure_heals_and_returns_fallback(monkeypatch) -> None:
    state = {"calls": 0}

    def failing_sql_route(system: str, user: str, temperature: float = 0.2):
        if "router" in system:
            return {"intent": "chart"}
        if "read-only SQL" in system:
            state["calls"] += 1
            return {"sql": "SELECT broken"}
        return {"type": "bar", "title": "x", "xAxisKey": "a", "series": []}

    become(monkeypatch, failing_sql_route)

    def fail_on_sales(q, l):
        if "information_schema.tables" in q:
            return [{"table_name": "sales"}]
        if "information_schema.columns" in q:
            return [
                {"column_name": "month", "data_type": "varchar"},
                {"column_name": "amount", "data_type": "decimal"},
            ]
        if "information_schema.key_column_usage" in q:
            return []
        raise RuntimeError("Unknown column 'broken'")

    _fake_builder(monkeypatch, execution=fail_on_sales)
    result = await client_module.run_agent(
        connection=_connection(), password="pw", user_input="show monthly revenue"
    )
    # should have tried to heal several times, then given up
    assert state["calls"] >= 4
    assert "couldn't run that query" in result["reply"]
    assert result["widget"] is None


@pytest.mark.asyncio
async def test_persists_current_widgets_on_layout(monkeypatch) -> None:
    current: list[WidgetSpec] = [
        {"id": "w-1", "type": "stat", "title": "Existing", "sql": "SELECT 1"}
    ]
    become(monkeypatch, _router("layout"))
    _fake_builder(monkeypatch)
    result = await client_module.run_agent(
        connection=_connection(),
        password="pw",
        user_input="make a new chart",
        current_widgets=current,
    )
    assert result["intent"] == "layout"


@pytest.mark.asyncio
async def test_single_connection_used_and_closed(monkeypatch) -> None:
    become(monkeypatch, _router("chart"))
    connector = _fake_builder(monkeypatch)
    await client_module.run_agent(
        connection=_connection(), password="pw", user_input="show monthly revenue"
    )
    # The per-turn connector is held open across schema + graph, then closed.
    assert connector.closed is True


@pytest.mark.asyncio
async def test_connector_closed_even_on_graph_failure(monkeypatch) -> None:
    become(monkeypatch, _router("chart"))

    def raising_route(system: str, user: str, temperature: float = 0.2):
        if "read-only SQL" in system:
            raise RuntimeError("provider down")
        return {"intent": "chart"}

    monkeypatch.setattr(
        "app.agents.nodes.complete_json", raising_route
    )

    connector = FakeConnector()
    monkeypatch.setattr(
        client_module, "build_connector", lambda *a, **k: connector
    )
    with pytest.raises(RuntimeError):
        await client_module.run_agent(
            connection=_connection(), password="pw", user_input="boom"
        )
    assert connector.closed is True
