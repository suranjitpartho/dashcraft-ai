from typing import Any

import secrets

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlmodel import Session, select

from app.api.deps import get_current_user
from app.core.db import get_session
from app.core.ownership import owned_or_404
from app.models.dashboard import Dashboard
from app.models.user import User

router = APIRouter(prefix="/dashboards", tags=["dashboards"])

DEFAULT_DASHBOARD_ID = 1


class DashboardPayload(BaseModel):
    name: str | None = None
    theme: str | None = None
    widgets: list[dict[str, Any]] | None = None
    filters: list[dict[str, Any]] | None = None
    connection_id: int | None = None


class DashboardRead(BaseModel):
    id: int
    name: str
    theme: str
    widgets: list[dict[str, Any]]
    filters: list[dict[str, Any]]
    updated_at: str
    connection_id: int | None
    slug: str | None
    is_published: bool


def _to_read(dashboard: Dashboard) -> DashboardRead:
    return DashboardRead(
        id=dashboard.id,  # type: ignore[arg-type]
        name=dashboard.name,
        theme=dashboard.theme,
        widgets=dashboard.widgets or [],
        filters=dashboard.filters or [],
        updated_at=dashboard.updated_at.isoformat(),
        connection_id=dashboard.connection_id,
        slug=dashboard.slug,
        is_published=dashboard.is_published,
    )


def _new_slug(session: Session) -> str:
    """Generate a unique, url-safe share slug."""
    while True:
        candidate = secrets.token_urlsafe(10)
        existing = session.exec(
            select(Dashboard).where(Dashboard.slug == candidate)
        ).first()
        if existing is None:
            return candidate


def _owned_dashboard(
    session: Session, dashboard_id: int, user: User, create_default: bool = False
) -> Dashboard:
    dashboard = session.get(Dashboard, dashboard_id)
    if dashboard is not None:
        if dashboard.owner_id == user.id:
            return dashboard
        # Exists but belongs to someone else: never reveal or auto-create.
        raise HTTPException(status_code=404, detail="Dashboard not found.")
    # Keep the legacy "open the default board" behaviour for a user's very
    # first dashboard, but scoped to that user and only when id 1 is unused.
    if create_default and dashboard_id == DEFAULT_DASHBOARD_ID:
        existing = session.exec(
            select(Dashboard).where(Dashboard.owner_id == user.id)
        ).first()
        if existing is None:
            created = Dashboard(name="Main Dashboard", owner_id=user.id)
            session.add(created)
            session.commit()
            session.refresh(created)
            return created
    raise HTTPException(status_code=404, detail="Dashboard not found.")


@router.get("", response_model=list[DashboardRead])
def list_dashboards(
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
) -> list[DashboardRead]:
    dashboards = session.exec(
        select(Dashboard).where(Dashboard.owner_id == user.id)
    ).all()
    return [_to_read(d) for d in dashboards]


@router.post("", response_model=DashboardRead)
def create_dashboard(
    payload: DashboardPayload,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
) -> DashboardRead:
    dashboard = Dashboard(
        name=payload.name or "Main Dashboard",
        theme=payload.theme or "indigo",
        widgets=payload.widgets or [],
        filters=payload.filters or [],
        connection_id=payload.connection_id,
        owner_id=user.id,
    )
    session.add(dashboard)
    session.commit()
    session.refresh(dashboard)
    return _to_read(dashboard)


@router.get("/{dashboard_id}", response_model=DashboardRead)
def get_dashboard(
    dashboard_id: int,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
) -> DashboardRead:
    return _to_read(_owned_dashboard(session, dashboard_id, user, create_default=True))


@router.put("/{dashboard_id}", response_model=DashboardRead)
def update_dashboard(
    dashboard_id: int,
    payload: DashboardPayload,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
) -> DashboardRead:
    dashboard = _owned_dashboard(session, dashboard_id, user, create_default=True)
    if payload.name is not None:
        dashboard.name = payload.name
    if payload.theme is not None:
        dashboard.theme = payload.theme
    if payload.widgets is not None:
        dashboard.widgets = payload.widgets
    if payload.filters is not None:
        dashboard.filters = payload.filters
    if payload.connection_id is not None:
        dashboard.connection_id = payload.connection_id
    session.add(dashboard)
    session.commit()
    session.refresh(dashboard)
    return _to_read(dashboard)


@router.delete("/{dashboard_id}", response_model=DashboardRead)
def delete_dashboard(
    dashboard_id: int,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
) -> DashboardRead:
    dashboard = owned_or_404(session, Dashboard, dashboard_id, user)
    session.delete(dashboard)
    session.commit()
    return _to_read(dashboard)


class PublishRead(BaseModel):
    id: int
    slug: str


@router.post("/{dashboard_id}/publish", response_model=PublishRead)
def publish_dashboard(
    dashboard_id: int,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
) -> PublishRead:
    dashboard = owned_or_404(session, Dashboard, dashboard_id, user)
    if not dashboard.is_published or not dashboard.slug:
        dashboard.slug = dashboard.slug or _new_slug(session)
        dashboard.is_published = True
        session.add(dashboard)
        session.commit()
        session.refresh(dashboard)
    return PublishRead(id=dashboard.id, slug=dashboard.slug or "")  # type: ignore[arg-type]


@router.post("/{dashboard_id}/unpublish", response_model=DashboardRead)
def unpublish_dashboard(
    dashboard_id: int,
    session: Session = Depends(get_session),
    user: User = Depends(get_current_user),
) -> DashboardRead:
    dashboard = owned_or_404(session, Dashboard, dashboard_id, user)
    dashboard.is_published = False
    dashboard.slug = None
    session.add(dashboard)
    session.commit()
    session.refresh(dashboard)
    return _to_read(dashboard)
