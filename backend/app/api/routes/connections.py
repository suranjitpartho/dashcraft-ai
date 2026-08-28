from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, select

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
