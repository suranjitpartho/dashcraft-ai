from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, select

from app.agents.collect import _value, fetch_foreign_keys
from app.connectors.base import QueryRejectedError
from app.connectors.factory import build_connector
from app.core.db import get_session
from app.core.security import decrypt_secret, encrypt_secret
from app.models.connection import Connection

router = APIRouter(prefix="/connections", tags=["connections"])


class ConnectionPayload(BaseModel):
    name: str
    db_type: str = "mysql"
    host: str
    port: int = 3306
    database_name: str
    username: str
    password: str


class ConnectionRead(BaseModel):
    id: int
    name: str
    db_type: str
    host: str
    port: int
    database_name: str
    username: str
    data_dictionary: dict[str, Any] | None = None


class ConnectionUpdatePayload(BaseModel):
    """Partial update — currently only the data dictionary is editable."""

    data_dictionary: dict[str, Any] | None = None
    name: str | None = None


class QueryPayload(BaseModel):
    query: str
    limit: int = 100


@router.post("", response_model=ConnectionRead, status_code=201)
def create_connection(
    payload: ConnectionPayload, session: Session = Depends(get_session)
) -> Connection:
    connection = Connection(
        name=payload.name,
        db_type=payload.db_type,
        host=payload.host,
        port=payload.port,
        database_name=payload.database_name,
        username=payload.username,
        encrypted_password=encrypt_secret(payload.password),
    )
    session.add(connection)
    try:
        session.commit()
    except IntegrityError as exc:
        session.rollback()
        raise HTTPException(
            status_code=409, detail="Connection name already exists."
        ) from exc
    session.refresh(connection)
    return connection


@router.get("", response_model=list[ConnectionRead])
def list_connections(
    session: Session = Depends(get_session),
) -> list[Connection]:
    return list(session.exec(select(Connection)).all())


@router.post("/{connection_id}/test")
async def test_connection(
    connection_id: int, session: Session = Depends(get_session)
) -> dict[str, Any]:
    connection = session.get(Connection, connection_id)
    if connection is None:
        raise HTTPException(status_code=404, detail="Connection not found.")
    connector = build_connector(
        connection, decrypt_secret(connection.encrypted_password)
    )
    try:
        await connector.connect()
        return {"status": "ok"}
    except Exception as exc:
        raise HTTPException(
            status_code=400, detail=f"Connection failed: {exc}"
        ) from exc
    finally:
        await connector.close()


@router.get("/{connection_id}/schema")
async def connection_schema(
    connection_id: int, session: Session = Depends(get_session)
) -> dict[str, Any]:
    """Return structured schema: tables with columns/types, plus declared FKs."""
    connection = session.get(Connection, connection_id)
    if connection is None:
        raise HTTPException(status_code=404, detail="Connection not found.")
    connector = build_connector(
        connection, decrypt_secret(connection.encrypted_password)
    )
    try:
        await connector.connect()
        tables = await connector.execute_query(
            "SELECT table_name FROM information_schema.tables "
            "WHERE table_schema = DATABASE() ORDER BY table_name",
            limit=500,
        )
        result: dict[str, Any] = {"tables": []}
        for row in tables:
            name = _value(row, "table_name")
            if not name:
                continue
            cols = await connector.execute_query(
                "SELECT column_name, data_type "
                "FROM information_schema.columns "
                "WHERE table_schema = DATABASE() "
                f"AND table_name = '{name}' "
                "ORDER BY ordinal_position",
                limit=500,
            )
            columns = [
                {
                    "name": _value(c, "column_name"),
                    "type": _value(c, "data_type"),
                }
                for c in cols
            ]
            result["tables"].append(
                {"name": name, "columns": [c for c in columns if c["name"]]}
            )
        result["foreign_keys"] = await fetch_foreign_keys(connector)
        return result
    finally:
        await connector.close()


@router.get("/{connection_id}/preview")
async def table_preview(
    connection_id: int,
    table: str = Query(..., description="Table name to preview"),
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    """Return a small read-only preview (default 5 rows) of one table."""
    connection = session.get(Connection, connection_id)
    if connection is None:
        raise HTTPException(status_code=404, detail="Connection not found.")
    if not table or not table.replace("_", "").replace("`", "").isalnum():
        raise HTTPException(status_code=400, detail="Invalid table name.")
    connector = build_connector(
        connection, decrypt_secret(connection.encrypted_password)
    )
    try:
        await connector.connect()
        rows = await connector.execute_query(
            f"SELECT * FROM `{table}` LIMIT 5"
        )
        return {"rows": rows}
    except QueryRejectedError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    finally:
        await connector.close()


@router.put("/{connection_id}", response_model=ConnectionRead)
def update_connection(
    connection_id: int,
    payload: ConnectionUpdatePayload,
    session: Session = Depends(get_session),
) -> Connection:
    connection = session.get(Connection, connection_id)
    if connection is None:
        raise HTTPException(status_code=404, detail="Connection not found.")
    if payload.data_dictionary is not None:
        connection.data_dictionary = payload.data_dictionary
    if payload.name is not None:
        connection.name = payload.name
    session.add(connection)
    try:
        session.commit()
    except IntegrityError as exc:
        session.rollback()
        raise HTTPException(
            status_code=409, detail="Connection name already exists."
        ) from exc
    session.refresh(connection)
    return connection


@router.post("/{connection_id}/query")
async def run_query(
    connection_id: int,
    payload: QueryPayload,
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    connection = session.get(Connection, connection_id)
    if connection is None:
        raise HTTPException(status_code=404, detail="Connection not found.")
    connector = build_connector(
        connection, decrypt_secret(connection.encrypted_password)
    )
    try:
        await connector.connect()
        rows = await connector.execute_query(payload.query, payload.limit)
        return {"rows": rows}
    except QueryRejectedError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    finally:
        await connector.close()
