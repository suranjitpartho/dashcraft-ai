"""Public, read-only dashboard view.

Serves a published dashboard's final rendered state (name, theme, and widget
payloads including the persisted ``data`` used for first paint, plus
``connection_id`` and per-widget ``sql``) so the public frontend can refresh
live via the existing /connections/{id}/query endpoint. Unpublished or
unknown slugs return 404. No target-DB credentials are ever exposed here and
no SQL is executed by this endpoint.
"""

from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlmodel import Session, select

from app.core.db import get_session
from app.models.dashboard import Dashboard

router = APIRouter(prefix="/public", tags=["public"])


class PublicDashboardRead(BaseModel):
    name: str
    theme: str
    connection_id: int | None
    widgets: list[dict[str, Any]]
    filters: list[dict[str, Any]]


@router.get("/{slug}", response_model=PublicDashboardRead)
def get_published_dashboard(
    slug: str,
    session: Session = Depends(get_session),
) -> PublicDashboardRead:
    dashboard = session.exec(
        select(Dashboard).where(
            Dashboard.slug == slug,
            Dashboard.is_published == True,  # noqa: E712
        )
    ).first()
    if dashboard is None:
        raise HTTPException(status_code=404, detail="Dashboard not found.")
    return PublicDashboardRead(
        name=dashboard.name,
        theme=dashboard.theme,
        connection_id=dashboard.connection_id,
        widgets=dashboard.widgets,
        filters=dashboard.filters or [],
    )
