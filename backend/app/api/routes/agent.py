from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlmodel import Session

from app.agents.client import run_agent
from app.core.db import get_session
from app.core.security import decrypt_secret
from app.models.connection import Connection
from app.models.dashboard import Dashboard

DEFAULT_DASHBOARD_ID = 1

router = APIRouter(prefix="/agent", tags=["agent"])


class AgentTurnPayload(BaseModel):
    dashboard_id: int
    input: str
    current_widgets: list[dict[str, Any]] = []


@router.post("/chat")
async def agent_chat(
    payload: AgentTurnPayload,
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    dashboard = session.get(Dashboard, payload.dashboard_id)
    if dashboard is None:
        raise HTTPException(status_code=404, detail="Dashboard not found.")
    if not payload.input.strip():
        raise HTTPException(status_code=400, detail="Input cannot be empty.")

    connection = session.get(Connection, dashboard.connection_id)
    if connection is None:
        raise HTTPException(status_code=404, detail="Dashboard connection not found.")

    password = decrypt_secret(connection.encrypted_password)
    result = await run_agent(
        connection=connection,
        password=password,
        user_input=payload.input,
        data_dictionary=connection.data_dictionary,
        current_widgets=payload.current_widgets,
    )

    # Persist any produced widget back onto the canvas state so the dashboard
    # survives refreshes as the single source of truth.
    widget = result.get("widget")
    if widget is not None:
        updated = list(dashboard.widgets) + [widget]
        dashboard.widgets = updated
        session.add(dashboard)
        session.commit()

    filter_spec = result.get("filter")
    if filter_spec is not None:
        dashboard.filters = list(dashboard.filters) + [filter_spec]
        session.add(dashboard)
        session.commit()

    return result
