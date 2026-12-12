from typing import Any

import pytest

from app.api.routes import agent as agent_route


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


def test_agent_chat_persists_widget_to_dashboard(
    authed_client, connection_id: int, monkeypatch: pytest.MonkeyPatch
) -> None:
    widget = {
        "id": "w-1",
        "type": "bar",
        "title": "Monthly Revenue",
        "sql": "SELECT month, revenue FROM sales",
        "layout": {"x": 0, "y": 0, "w": 6, "h": 4},
        "recharts_config": {
            "type": "bar",
            "xAxisKey": "month",
            "series": [{"dataKey": "revenue", "color": "#8884d8"}],
        },
    }

    async def fake_run_agent(**kwargs: Any) -> dict[str, Any]:
        return {
            "intent": "chart",
            "reply": "Here is a bar chart of Monthly Revenue.",
            "widget": widget,
            "query_result": [{"month": "Jan", "revenue": 10}],
        }

    monkeypatch.setattr(agent_route, "run_agent", fake_run_agent)

    dashboard = authed_client.post(
        "/dashboards",
        json={"name": "Sales", "connection_id": connection_id},
    )
    assert dashboard.status_code == 200

    response = authed_client.post(
        "/agent/chat",
        json={
            "dashboard_id": dashboard.json()["id"],
            "input": "show monthly revenue",
        },
    )
    assert response.status_code == 200
    assert response.json()["widget"] == widget

    reloaded = authed_client.get(f"/dashboards/{dashboard.json()['id']}")
    assert reloaded.status_code == 200
    assert reloaded.json()["widgets"] == [widget]


def test_agent_chat_no_widget_does_not_persist(
    authed_client, connection_id: int, monkeypatch: pytest.MonkeyPatch
) -> None:
    async def fake_run_agent(**kwargs: Any) -> dict[str, Any]:
        return {"intent": "chat", "reply": "hello", "widget": None}

    monkeypatch.setattr(agent_route, "run_agent", fake_run_agent)

    dashboard = authed_client.post(
        "/dashboards",
        json={"name": "Sales", "connection_id": connection_id},
    )
    assert dashboard.status_code == 200

    response = authed_client.post(
        "/agent/chat",
        json={
            "dashboard_id": dashboard.json()["id"],
            "input": "hello",
        },
    )
    assert response.status_code == 200
    assert response.json()["widget"] is None

    reloaded = authed_client.get(f"/dashboards/{dashboard.json()['id']}")
    assert reloaded.status_code == 200
    assert reloaded.json()["widgets"] == []
