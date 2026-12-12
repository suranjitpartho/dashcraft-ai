from typing import Any

import pytest

from app.api.routes import connections as connections_route
from app.connectors.base import (
    BaseConnector,
    QueryRejectedError,
    ensure_limit,
    validate_read_only,
)
from app.connectors import schema_cache


def _last_data_query(connector) -> str:
    """Return the most recent non-introspection query the connector ran."""
    for query, _limit in reversed(connector.calls):
        if "information_schema" not in query.lower():
            return query
    return ""


@pytest.fixture(autouse=True)
def _clear_schema_cache():
    schema_cache._SCHEMA_CACHE.clear()
    yield


@pytest.fixture(name="connection_id")
def connection_id_fixture(authed_client) -> int:
    payload = {
        "name": "shop-db",
        "db_type": "mysql",
        "host": "127.0.0.1",
        "port": 3306,
        "database_name": "shop",
        "username": "reader",
        "password": "s3cret-password",
    }
    response = authed_client.post("/connections", json=payload)
    assert response.status_code == 201
    return response.json()["id"]


def test_create_connection_never_exposes_password(
    authed_client, connection_id: int
) -> None:
    response = authed_client.get("/connections")
    body = response.json()
    assert response.status_code == 200
    assert len(body) == 1
    assert "password" not in body[0]
    assert "encrypted_password" not in body[0]


def test_duplicate_connection_name_conflicts(authed_client, connection_id: int) -> None:
    payload = {
        "name": "shop-db",
        "host": "127.0.0.1",
        "database_name": "other",
        "username": "reader",
        "password": "x",
    }
    response = authed_client.post("/connections", json=payload)
    assert response.status_code == 409


class FakeConnector(BaseConnector):
    """Mimics the real connector contract, including read-only validation."""

    calls: list[tuple[str, int]] = []
    last_params: tuple | None = None

    # Mini schema used to answer information_schema introspection so the
    # filter column validator can run. Overridden per-test when needed.
    tables: list[str] = ["appointments", "patients", "sales"]
    columns: dict[str, list[str]] = {
        "appointments": ["id", "appointment_date", "status", "patient_id"],
        "patients": ["id", "status", "gender", "age", "risk_profile"],
        "sales": ["id", "region", "month", "amount"],
    }

    async def connect(self) -> None:
        pass

    async def close(self) -> None:
        pass

    async def execute_query(
        self,
        query: str,
        limit: int = 100,
        params: tuple | list = (),
    ) -> list[dict[str, Any]]:
        safe_query = ensure_limit(validate_read_only(query), limit)
        FakeConnector.calls.append((safe_query, limit))
        FakeConnector.last_params = tuple(params)
        q = query.lower()
        if "information_schema.tables" in q:
            return [{"TABLE_NAME": t} for t in FakeConnector.tables]
        if "information_schema.columns" in q:
            table = None
            for t in FakeConnector.tables:
                if f"table_name = '{t}'" in q.lower():
                    table = t
                    break
            if table:
                return [
                    {"COLUMN_NAME": c}
                    for c in FakeConnector.columns.get(table, [])
                ]
        return [{"month": "Jan", "revenue": 10}]


@pytest.fixture(name="fake_connector")
def fake_connector_fixture(monkeypatch: pytest.MonkeyPatch):
    FakeConnector.calls = []
    FakeConnector.last_params = None
    monkeypatch.setattr(
        connections_route, "build_connector", lambda *a, **k: FakeConnector()
    )
    return FakeConnector


def test_query_routes_through_connector(
    authed_client, connection_id: int, fake_connector
) -> None:
    response = authed_client.post(
        f"/connections/{connection_id}/query",
        json={"query": "SELECT month, SUM(amount) AS revenue FROM sales GROUP BY month"},
    )
    assert response.status_code == 200
    assert response.json() == {"rows": [{"month": "Jan", "revenue": 10}]}
    assert fake_connector.calls == [
        (
            "SELECT month, SUM(amount) AS revenue FROM sales GROUP BY month LIMIT 100",
            100,
        )
    ]


def test_query_rejects_writes_before_touching_database(
    authed_client, connection_id: int, fake_connector
) -> None:
    response = authed_client.post(
        f"/connections/{connection_id}/query",
        json={"query": "DELETE FROM sales"},
    )
    assert response.status_code == 400
    assert fake_connector.calls == []


def test_query_on_missing_connection_404(authed_client, fake_connector) -> None:
    response = authed_client.post(
        "/connections/999/query", json={"query": "SELECT 1"}
    )
    assert response.status_code == 404


def test_test_endpoint_reports_failure(
    authed_client, connection_id: int, monkeypatch: pytest.MonkeyPatch
) -> None:
    class BrokenConnector(FakeConnector):
        async def connect(self) -> None:
            raise OSError("refused")

    monkeypatch.setattr(
        connections_route,
        "build_connector",
        lambda *a, **k: BrokenConnector(),
    )
    response = authed_client.post(f"/connections/{connection_id}/test")
    assert response.status_code == 400
    assert "refused" in response.json()["detail"]


def test_filter_options_routes_distinct_values(
    authed_client, connection_id: int, fake_connector, monkeypatch: pytest.MonkeyPatch
) -> None:
    class OptionsConnector(FakeConnector):
        async def execute_query(self, query, limit=100):
            return [{"value": "US"}, {"value": "EU"}]

    monkeypatch.setattr(
        connections_route, "build_connector", lambda *a, **k: OptionsConnector()
    )
    response = authed_client.post(
        f"/connections/{connection_id}/filter-options",
        json={"column": "sales.region"},
    )
    assert response.status_code == 200
    assert response.json() == {"values": ["US", "EU"]}


def test_filter_options_rejects_malformed_column(authed_client, connection_id) -> None:
    response = authed_client.post(
        f"/connections/{connection_id}/filter-options",
        json={"column": "region"},
    )
    assert response.status_code == 400
    assert "table.column" in response.json()["detail"]


def test_query_filtered_injects_bound_where(
    authed_client, connection_id: int, fake_connector
) -> None:
    response = authed_client.post(
        f"/connections/{connection_id}/query-filtered",
        json={
            "query": (
                "SELECT DATE_FORMAT(appointment_date, '%Y') AS year, "
                "COUNT(*) AS c FROM appointments GROUP BY year ORDER BY year"
            ),
            "filters": [
                {
                    "column": "appointments.status",
                    "op": "in",
                    "values": ["Cancelled"],
                }
            ],
        },
    )
    assert response.status_code == 200
    injected = _last_data_query(fake_connector)
    assert "appointments.status IN (%s)" in injected
    assert injected.index("WHERE") < injected.index("GROUP BY")
    assert injected.rstrip().endswith("LIMIT 100")
    assert fake_connector.last_params == ("Cancelled",)


def test_query_filtered_skips_foreign_table_filter(authed_client, connection_id, fake_connector) -> None:
    response = authed_client.post(
        f"/connections/{connection_id}/query-filtered",
        json={
            "query": "SELECT gender, COUNT(*) AS c FROM patients GROUP BY gender",
            "filters": [
                {
                    "column": "appointments.status",
                    "op": "in",
                    "values": ["Cancelled"],
                }
            ],
        },
    )
    assert response.status_code == 200
    injected = _last_data_query(fake_connector)
    assert "WHERE" not in injected
    assert fake_connector.last_params == ()


def test_query_filtered_drops_unknown_column(authed_client, connection_id, fake_connector) -> None:
    response = authed_client.post(
        f"/connections/{connection_id}/query-filtered",
        json={
            "query": "SELECT COUNT(*) AS n FROM appointments",
            "filters": [
                {
                    "column": "appointments.does_not_exist",
                    "op": "in",
                    "values": ["x"],
                }
            ],
        },
    )
    assert response.status_code == 200
    injected = _last_data_query(fake_connector)
    assert "WHERE" not in injected


def test_query_filtered_nested_subquery_histogram(authed_client, connection_id, fake_connector) -> None:
    """A binned-histogram chart (table inside a derived subquery) must filter."""
    response = authed_client.post(
        f"/connections/{connection_id}/query-filtered",
        json={
            "query": (
                "SELECT CONCAT(bin_start, '-', bin_start + 19) AS bin_range, "
                "COUNT(*) AS patient_count "
                "FROM (SELECT FLOOR(risk_profile / 20) * 20 AS bin_start "
                "FROM patients) AS t GROUP BY bin_start ORDER BY bin_start"
            ),
            "filters": [
                {
                    "column": "patients.risk_profile",
                    "op": "in",
                    "values": ["0", "20"],
                }
            ],
        },
    )
    assert response.status_code == 200
    injected = _last_data_query(fake_connector)
    assert "risk_profile IN (%s, %s)" in injected
    assert injected.index("risk_profile IN") < injected.index(") AS t")
    assert fake_connector.last_params == ("0", "20")


def test_query_filtered_empty_filters_falls_back_to_plain(authed_client, connection_id, fake_connector) -> None:
    response = authed_client.post(
        f"/connections/{connection_id}/query-filtered",
        json={
            "query": "SELECT COUNT(*) AS n FROM appointments",
            "filters": [{"column": "appointments.status", "op": "in", "values": []}],
        },
    )
    assert response.status_code == 200
    injected = _last_data_query(fake_connector)
    assert injected.startswith("SELECT COUNT(*) AS n FROM appointments")
    assert "WHERE" not in injected
