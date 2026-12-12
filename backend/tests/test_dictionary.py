"""Tests for the per-connection data dictionary + schema/FK endpoints."""

from typing import Any

import pytest

from app.agents.collect import build_dictionary_block, fetch_foreign_keys
from app.api.routes import connections as connections_route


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


def test_dictionary_serializer_combines_stored_json_and_fks() -> None:
    dictionary = {
        "tables": {
            "orders": {
                "comment": "Sales orders",
                "columns": {
                    "amount": "USD gross",
                    "status": "order lifecycle",
                },
            }
        },
        "relations": ["orders.pay_method -> payments.method"],
        "metrics": [
            "revenue = SUM(amount) WHERE status != 'refunded'"
        ],
    }
    fks = ["orders.customer_id -> customers.id"]
    block = build_dictionary_block(dictionary, fks)

    assert "orders" in block
    assert "Sales orders" in block
    assert "amount = USD gross" in block
    assert "status = order lifecycle" in block
    assert "orders.customer_id -> customers.id" in block
    assert "orders.pay_method -> payments.method" in block
    assert "revenue = SUM(amount)" in block


def test_dictionary_serializer_tolerates_empty_and_none() -> None:
    assert build_dictionary_block(None) == ""
    assert build_dictionary_block({}) == ""
    assert build_dictionary_block(None, ["a.b -> c.d"]) == "relations:\n  a.b -> c.d"


def test_dictionary_serializer_skips_blank_meanings() -> None:
    dictionary = {
        "tables": {
            "t": {
                "comment": "",
                "columns": {"a": "", "b": "meaningful"},
            }
        }
    }
    block = build_dictionary_block(dictionary)
    assert "a = " not in block
    assert "b = meaningful" in block


class _Fake:
    async def execute_query(self, query: str, limit: int = 100) -> list[dict[str, Any]]:
        self.query = query
        if "referenced_table_name IS NOT NULL" in query:
            return [
                {"TABLE_NAME": "orders", "COLUMN_NAME": "customer_id",
                 "REFERENCED_TABLE_NAME": "customers", "REFERENCED_COLUMN_NAME": "id"},
                {"TABLE_NAME": "orders", "COLUMN_NAME": "product_id",
                 "REFERENCED_TABLE_NAME": "products", "REFERENCED_COLUMN_NAME": "id"},
            ]
        return []


@pytest.mark.asyncio
async def test_fetch_foreign_keys_lowercases_uppercase_driver_keys() -> None:
    fake = _Fake()
    fks = await fetch_foreign_keys(fake)
    assert fks == [
        "orders.customer_id -> customers.id",
        "orders.product_id -> products.id",
    ]


def test_connection_list_includes_dictionary(authed_client, connection_id: int) -> None:
    listed = authed_client.get("/connections").json()
    assert "data_dictionary" in listed[0]


def test_put_persists_dictionary(authed_client, connection_id: int) -> None:
    response = authed_client.put(
        f"/connections/{connection_id}",
        json={
            "data_dictionary": {
                "tables": {"orders": {"columns": {"amount": "USD gross"}}},
                "metrics": ["revenue = SUM(amount)"],
            }
        },
    )
    assert response.status_code == 200
    assert response.json()["data_dictionary"]["tables"]["orders"]["columns"][
        "amount"
    ] == "USD gross"

    listed = authed_client.get("/connections").json()
    assert (
        listed[0]["data_dictionary"]["metrics"][0]
        == "revenue = SUM(amount)"
    )


def test_put_persists_dictionary_only_without_overwriting(authed_client, connection_id: int) -> None:
    authed_client.put(
        f"/connections/{connection_id}",
        json={"data_dictionary": {"metrics": ["a"]}},
    )
    listed = authed_client.get("/connections").json()
    assert listed[0]["name"] == "shop-db"
    assert listed[0]["data_dictionary"] == {"metrics": ["a"]}


def test_schema_endpoint_returns_tables_and_fks(
    authed_client, connection_id: int, monkeypatch: pytest.MonkeyPatch
) -> None:
    class SchemaConnector:
        async def connect(self) -> None:
            pass

        async def close(self) -> None:
            pass


        async def execute_query(self, query: str, limit: int = 100) -> list[dict[str, Any]]:
            if "information_schema.tables" in query:
                return [{"TABLE_NAME": "orders"}, {"TABLE_NAME": "customers"}]
            if "information_schema.columns" in query:
                if "orders" in query:
                    return [
                        {"COLUMN_NAME": "id", "DATA_TYPE": "int"},
                        {"COLUMN_NAME": "amount", "DATA_TYPE": "decimal"},
                    ]
                return [{"COLUMN_NAME": "id", "DATA_TYPE": "int"}]
            if "referenced_table_name IS NOT NULL" in query:
                return [{"TABLE_NAME": "orders", "COLUMN_NAME": "customer_id",
                         "REFERENCED_TABLE_NAME": "customers", "REFERENCED_COLUMN_NAME": "id"}]
            return []

    monkeypatch.setattr(
        connections_route, "build_connector", lambda *a, **k: SchemaConnector()
    )
    response = authed_client.get(f"/connections/{connection_id}/schema")
    assert response.status_code == 200
    body = response.json()
    assert {"name": "orders", "columns": [{"name": "id", "type": "int"},
                                           {"name": "amount", "type": "decimal"}]} in body["tables"]
    assert "orders.customer_id -> customers.id" in body["foreign_keys"]


def test_preview_returns_rows(
    authed_client, connection_id: int, monkeypatch: pytest.MonkeyPatch
) -> None:
    class PreviewConnector:
        async def connect(self) -> None:
            pass

        async def close(self) -> None:
            pass

        async def execute_query(self, query: str, limit: int = 100) -> list[dict[str, Any]]:
            return [{"month": "Jan", "revenue": 10}]

    monkeypatch.setattr(
        connections_route, "build_connector", lambda *a, **k: PreviewConnector()
    )
    response = authed_client.get(f"/connections/{connection_id}/preview", params={"table": "sales"})
    assert response.status_code == 200
    assert response.json() == {"rows": [{"month": "Jan", "revenue": 10}]}


def test_preview_rejects_invalid_table_name(
    authed_client, connection_id: int, monkeypatch: pytest.MonkeyPatch
) -> None:
    class NoConnector:
        async def connect(self) -> None:
            raise AssertionError("should not connect")

        async def close(self) -> None:
            pass

    monkeypatch.setattr(
        connections_route, "build_connector", lambda *a, **k: NoConnector()
    )
    response = authed_client.get(
        f"/connections/{connection_id}/preview", params={"table": "sales; DELETE"}
    )
    assert response.status_code == 400
