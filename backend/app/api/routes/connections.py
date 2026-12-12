from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, select

from app.agents.collect import _value, fetch_foreign_keys
from app.api.deps import get_current_user
from app.connectors.base import QueryRejectedError
from app.connectors.query_inject import FilterCondition, build_filtered_query
from app.connectors.schema_cache import get_fk_map, validate_columns
from app.connectors.factory import build_connector
from app.core.db import get_session
from app.core.ownership import owned_or_404
from app.core.security import decrypt_secret, encrypt_secret
from app.models.connection import Connection
from app.models.user import User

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


class FilterOptionsPayload(BaseModel):
    column: str  # "table.column" fully-qualified
    max_options: int = 100
    kind: str = "options"  # "options" (distinct values) | "range" (min/max)


class FilteredQueryPayload(BaseModel):
    query: str
    filters: list[FilterCondition] = []
    limit: int = 100


@router.post("", response_model=ConnectionRead, status_code=201)
def create_connection(
    payload: ConnectionPayload,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
) -> Connection:
    duplicate = session.exec(
        select(Connection).where(
            Connection.owner_id == user.id, Connection.name == payload.name
        )
    ).first()
    if duplicate is not None:
        raise HTTPException(status_code=409, detail="Connection name already exists.")
    connection = Connection(
        owner_id=user.id,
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
    user: User = Depends(get_current_user),
) -> list[Connection]:
    return list(
        session.exec(select(Connection).where(Connection.owner_id == user.id)).all()
    )


@router.post("/{connection_id}/test")
async def test_connection(
    connection_id: int,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
) -> dict[str, Any]:
    connection = owned_or_404(session, Connection, connection_id, user)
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
    connection_id: int,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
) -> dict[str, Any]:
    """Return structured schema: tables with columns/types, plus declared FKs."""
    connection = owned_or_404(session, Connection, connection_id, user)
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
    user: User = Depends(get_current_user),
) -> dict[str, Any]:
    """Return a small read-only preview (default 5 rows) of one table."""
    connection = owned_or_404(session, Connection, connection_id, user)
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
    user: User = Depends(get_current_user),
) -> Connection:
    connection = owned_or_404(session, Connection, connection_id, user)
    if payload.data_dictionary is not None:
        connection.data_dictionary = payload.data_dictionary
    if payload.name is not None and payload.name != connection.name:
        duplicate = session.exec(
            select(Connection).where(
                Connection.owner_id == user.id, Connection.name == payload.name
            )
        ).first()
        if duplicate is not None:
            raise HTTPException(status_code=409, detail="Connection name already exists.")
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
    user: User = Depends(get_current_user),
) -> dict[str, Any]:
    connection = owned_or_404(session, Connection, connection_id, user)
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


@router.post("/{connection_id}/query-filtered")
async def run_query_filtered(
    connection_id: int,
    payload: FilteredQueryPayload,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
) -> dict[str, Any]:
    """Run a widget query with dashboard slicers applied server-side.

    Each filter is injected as a bound (parameterized) WHERE predicate in the
    SQL scope where the filter's table is actually referenced — the outermost
    query or a nested derived subquery, using the alias the widget really uses
    for that table. Filters whose table does not appear in the widget's
    FROM/JOIN are skipped (Metabase-style field scoping), and columns that are
    unknown in the connection schema are dropped so stale slicers never break a
    refresh. Values travel as ``%s`` params, never concatenated SQL, so there
    is no injection surface and the read-only guard treats it as a plain
    SELECT.
    """
    connection = owned_or_404(session, Connection, connection_id, user)
    connector = build_connector(
        connection, decrypt_secret(connection.encrypted_password)
    )
    try:
        await connector.connect()
        valid_columns = await validate_columns(
            connection_id,
            connector,
            [f.column for f in payload.filters],
        )
        valid_ids = {c for c in valid_columns}
        validated = [
            f for f in payload.filters if f.column in valid_ids
        ]
        fk_map = await get_fk_map(connection_id, connector)
        sql, params = build_filtered_query(payload.query, validated, fk_map)
        rows = await connector.execute_query(sql, payload.limit, params=params)
        return {"rows": rows}
    except QueryRejectedError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    finally:
        await connector.close()


def _valid_identifier(name: str) -> bool:
    """Allow only backtick-quotable identifiers (letters, digits, _, $)."""
    return bool(name) and all(ch.isalnum() or ch in "_$" for ch in name)


def _num(row: dict[str, Any] | None, name: str) -> int | float | None:
    """Read a numeric value from a result row case-insensitively."""
    if not row:
        return None
    lower = {k.lower(): v for k, v in row.items()}
    value = lower.get(name.lower())
    if value is None:
        return None
    return int(value) if isinstance(value, int) else float(value)


@router.post("/{connection_id}/filter-options")
async def filter_options(
    connection_id: int,
    payload: FilterOptionsPayload,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
) -> dict[str, Any]:
    """Return the distinct values of a column, for populating a slicer.

    The column is sent as fully-qualified ``table.column``; both parts are
    validated as bare identifiers before being backtick-quoted, and the query
    is a plain read-only SELECT, so there is no injection surface and the
    read-only guard never trips.
    """
    connection = owned_or_404(session, Connection, connection_id, user)
    parts = payload.column.split(".")
    if len(parts) != 2 or not all(_valid_identifier(p) for p in parts):
        raise HTTPException(
            status_code=400,
            detail="Filter column must be of the form table.column.",
        )
    table, column = parts
    limit = max(1, min(500, payload.max_options))
    connector = build_connector(
        connection, decrypt_secret(connection.encrypted_password)
    )
    try:
        await connector.connect()
        if payload.kind == "range":
            rows = await connector.execute_query(
                f"SELECT MIN(`{column}`) AS min_value, "
                f"MAX(`{column}`) AS max_value FROM `{table}`",
                limit=1,
            )
            return {
                "values": [],
                "min": _num(rows[0], "min_value") if rows else None,
                "max": _num(rows[0], "max_value") if rows else None,
            }
        rows = await connector.execute_query(
            f"SELECT DISTINCT `{column}` AS value "
            f"FROM `{table}` ORDER BY `{column}` LIMIT {limit}",
            limit=limit,
        )
        values = [_value(r, "value") for r in rows]
        return {"values": [v for v in values if v is not None]}
    except QueryRejectedError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    finally:
        await connector.close()
