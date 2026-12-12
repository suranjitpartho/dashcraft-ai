from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlmodel import Session

from app.agents.client import run_agent
from app.api.deps import get_current_user
from app.core.db import get_session
from app.core.ownership import owned_or_404
from app.core.security import decrypt_secret
from app.models.connection import Connection
from app.models.dashboard import Dashboard
from app.models.user import User

DEFAULT_DASHBOARD_ID = 1

router = APIRouter(prefix="/agent", tags=["agent"])


class AgentTurnPayload(BaseModel):
    dashboard_id: int
    input: str
    current_widgets: list[dict[str, Any]] = []
    target_widget_id: str | None = None


@router.post("/chat")
async def agent_chat(
    payload: AgentTurnPayload,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
) -> dict[str, Any]:
    dashboard = owned_or_404(session, Dashboard, payload.dashboard_id, user)
    if not payload.input.strip():
        raise HTTPException(status_code=400, detail="Input cannot be empty.")

    if dashboard.connection_id is None:
        raise HTTPException(status_code=404, detail="Dashboard connection not found.")
    connection = owned_or_404(session, Connection, dashboard.connection_id, user)

    target_widget = None
    if payload.target_widget_id:
        target_widget = next(
            (w for w in payload.current_widgets if w.get("id") == payload.target_widget_id),
            None,
        )
        if target_widget is None:
            raise HTTPException(status_code=404, detail="Mentioned widget not found.")

    password = decrypt_secret(connection.encrypted_password)
    result = await run_agent(
        connection=connection,
        password=password,
        user_input=payload.input,
        data_dictionary=connection.data_dictionary,
        current_widgets=payload.current_widgets,
        target_widget=target_widget,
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
