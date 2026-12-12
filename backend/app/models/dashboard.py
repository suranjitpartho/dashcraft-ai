"""Dashboard persistence model.

The dashboard canvas is treated as permanent, mutable state: the agent's
``WidgetSpec`` list is stored here as JSON so it survives page refreshes and
serve as the single source of truth for the frontend workspace.
"""

from datetime import datetime, timezone
from typing import Any

from sqlalchemy import JSON, Column
from sqlmodel import Field, SQLModel


class Dashboard(SQLModel, table=True):
    """A single canvas holding the current set of ``WidgetSpec`` objects."""

    __tablename__ = "dashboards"

    id: int = Field(default=None, primary_key=True)
    # Owning user. Nullable only for pre-auth rows claimed on first signup.
    owner_id: int | None = Field(default=None, index=True, foreign_key="users.id")
    name: str = Field(default="Main Dashboard", index=True)
    # Target database (Connection) backing this dashboard's queries/widgets.
    connection_id: int | None = Field(default=None)
    # Accent/theme preset id (see frontend/src/theme/dashboardAccents.ts).
    theme: str = Field(default="indigo")
    # Serialized list of WidgetSpec (see app/agents/state.py).
    widgets: list[dict[str, Any]] = Field(
        default_factory=list,
        sa_column=Column(JSON),
    )
    # Serialized list of dashboard-level FilterSpec (see app/agents/state.py).
    filters: list[dict[str, Any]] = Field(
        default_factory=list,
        sa_column=Column(JSON),
    )
    # Public share slug; set only when the dashboard is published. Unique.
    slug: str | None = Field(default=None, index=True, unique=True)
    # Whether this dashboard is reachable via a public read-only /public/{slug}.
    is_published: bool = Field(default=False)
    updated_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc)
    )
