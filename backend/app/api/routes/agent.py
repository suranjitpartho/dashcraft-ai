from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlmodel import Session

from app.agents.client import run_agent
from app.core.db import get_session
from app.core.security import decrypt_secret
from app.models.connection import Connection
from app.models.dashboard import Dashboard

from .dashboards import DEFAULT_DASHBOARD_ID

router = APIRouter(prefix="/agent", tags=["agent"])


class AgentTurnPayload(BaseModel):
    connection_id: int
    input: str
    data_dictionary: str = ""
    current_widgets: list[dict[str, Any]] = []


@router.post("/chat")
async def agent_chat(
    payload: AgentTurnPayload,
    session: Session = Depends(get_session),
) -> dict[str, Any]:
    connection = session.get(Connection, payload.connection_id)
    if connection is None:
        raise HTTPException(status_code=404, detail="Connection not found.")
    if not payload.input.strip():
        raise HTTPException(status_code=400, detail="Input cannot be empty.")

    password = decrypt_secret(connection.encrypted_password)
    result = await run_agent(
        connection=connection,
        password=password,
        user_input=payload.input,
        data_dictionary=payload.data_dictionary,
        current_widgets=payload.current_widgets,
    )

    # Persist any produced widget back onto the canvas state so the dashboard
    # survives refreshes as the single source of truth.
    widget = result.get("widget")
    if widget is not None:
        dashboard = session.get(Dashboard, DEFAULT_DASHBOARD_ID)
        if dashboard is None:
            dashboard = Dashboard(
                id=DEFAULT_DASHBOARD_ID, name="Main Dashboard"
            )
            session.add(dashboard)
            session.flush()
        updated = list(dashboard.widgets) + [widget]
        dashboard.widgets = updated
        session.add(dashboard)
        session.commit()

    return result
