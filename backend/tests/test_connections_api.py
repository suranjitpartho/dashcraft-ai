from typing import Any

import pytest

from app.api.routes import connections as connections_route
from app.connectors.base import (
    BaseConnector,
    QueryRejectedError,
    ensure_limit,
    validate_read_only,
)


@pytest.fixture(name="connection_id")
def connection_id_fixture(client) -> int:
    payload = {
        "name": "shop-db",
        "db_type": "mysql",
        "host": "127.0.0.1",
        "port": 3306,
        "database_name": "shop",
        "username": "reader",
        "password": "s3cret-password",
    }
    response = client.post("/connections", json=payload)
    assert response.status_code == 201
    return response.json()["id"]


def test_create_connection_never_exposes_password(
    client, connection_id: int
) -> None:
    response = client.get("/connections")
    body = response.json()
    assert response.status_code == 200
    assert len(body) == 1
    assert "password" not in body[0]
    assert "encrypted_password" not in body[0]


def test_duplicate_connection_name_conflicts(client, connection_id: int) -> None:
    payload = {
        "name": "shop-db",
        "host": "127.0.0.1",
        "database_name": "other",
        "username": "reader",
        "password": "x",
    }
    response = client.post("/connections", json=payload)
    assert response.status_code == 409


class FakeConnector(BaseConnector):
    """Mimics the real connector contract, including read-only validation."""

    calls: list[tuple[str, int]] = []

    async def connect(self) -> None:
        pass

    async def close(self) -> None:
        pass

    async def execute_query(
        self, query: str, limit: int = 100
    ) -> list[dict[str, Any]]:
        safe_query = ensure_limit(validate_read_only(query), limit)
        FakeConnector.calls.append((safe_query, limit))
        return [{"month": "Jan", "revenue": 10}]


@pytest.fixture(name="fake_connector")
def fake_connector_fixture(monkeypatch: pytest.MonkeyPatch):
    FakeConnector.calls = []
    monkeypatch.setattr(
        connections_route, "build_connector", lambda *a, **k: FakeConnector()
    )
    return FakeConnector


def test_query_routes_through_connector(
    client, connection_id: int, fake_connector
) -> None:
    response = client.post(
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
    client, connection_id: int, fake_connector
) -> None:
    response = client.post(
        f"/connections/{connection_id}/query",
        json={"query": "DELETE FROM sales"},
    )
    assert response.status_code == 400
    assert fake_connector.calls == []


def test_query_on_missing_connection_404(client, fake_connector) -> None:
    response = client.post(
        "/connections/999/query", json={"query": "SELECT 1"}
    )
    assert response.status_code == 404


def test_test_endpoint_reports_failure(
    client, connection_id: int, monkeypatch: pytest.MonkeyPatch
) -> None:
    class BrokenConnector(FakeConnector):
        async def connect(self) -> None:
            raise OSError("refused")

    monkeypatch.setattr(
        connections_route,
        "build_connector",
        lambda *a, **k: BrokenConnector(),
    )
    response = client.post(f"/connections/{connection_id}/test")
    assert response.status_code == 400
    assert "refused" in response.json()["detail"]
