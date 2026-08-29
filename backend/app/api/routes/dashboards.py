from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlmodel import Session

from app.core.db import get_session
from app.models.dashboard import Dashboard

router = APIRouter(prefix="/dashboards", tags=["dashboards"])

DEFAULT_DASHBOARD_ID = 1


class DashboardPayload(BaseModel):
    name: str | None = None
    theme: str | None = None
    widgets: list[dict[str, Any]] | None = None


class DashboardRead(BaseModel):
    id: int
    name: str
    theme: str
    widgets: list[dict[str, Any]]
    updated_at: str


def _to_read(dashboard: Dashboard) -> DashboardRead:
    return DashboardRead(
        id=dashboard.id,  # type: ignore[arg-type]
        name=dashboard.name,
        theme=dashboard.theme,
        widgets=dashboard.widgets,
        updated_at=dashboard.updated_at.isoformat(),
    )


def _ensure(session: Session, dashboard_id: int) -> Dashboard:
    if dashboard_id != DEFAULT_DASHBOARD_ID:
        raise HTTPException(status_code=404, detail="Dashboard not found.")
    dashboard = session.get(Dashboard, DEFAULT_DASHBOARD_ID)
    if dashboard is None:
        dashboard = Dashboard(id=DEFAULT_DASHBOARD_ID, name="Main Dashboard")
        session.add(dashboard)
        session.commit()
        session.refresh(dashboard)
    return dashboard


@router.get("/{dashboard_id}", response_model=DashboardRead)
def get_dashboard(
    dashboard_id: int, session: Session = Depends(get_session)
) -> DashboardRead:
    return _to_read(_ensure(session, dashboard_id))


@router.put("/{dashboard_id}", response_model=DashboardRead)
def update_dashboard(
    dashboard_id: int,
    payload: DashboardPayload,
    session: Session = Depends(get_session),
) -> DashboardRead:
    dashboard = _ensure(session, dashboard_id)
    if payload.name is not None:
        dashboard.name = payload.name
    if payload.theme is not None:
        dashboard.theme = payload.theme
    if payload.widgets is not None:
        dashboard.widgets = payload.widgets
    session.add(dashboard)
    session.commit()
    session.refresh(dashboard)
    return _to_read(dashboard)
