from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text as sa_text
from sqlmodel import SQLModel

from app.api.routes.agent import router as agent_router
from app.api.routes.auth import router as auth_router
from app.api.routes.connections import router as connections_router
from app.api.routes.dashboards import router as dashboards_router
from app.api.routes.public import router as public_router
from app.core.config import get_settings
from app.core.db import engine

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    # create_all only creates missing tables, not new columns on existing
    # tables. Add idempotent column changes required by the models here so an
    # existing Postgres dashboard row keeps working after a schema evolution.
    if engine.dialect.name == "postgresql":
        with engine.begin() as conn:
            conn.execute(
                sa_text(
                    "ALTER TABLE dashboards "
                    "ADD COLUMN IF NOT EXISTS theme VARCHAR NOT NULL DEFAULT 'indigo'"
                )
            )
            conn.execute(
                sa_text(
                    "ALTER TABLE dashboards "
                    "ADD COLUMN IF NOT EXISTS connection_id INTEGER"
                )
            )
            conn.execute(
                sa_text(
                    "ALTER TABLE connections "
                    "ADD COLUMN IF NOT EXISTS data_dictionary JSON"
                )
            )
            conn.execute(
                sa_text(
                    "ALTER TABLE dashboards "
                    "ADD COLUMN IF NOT EXISTS slug VARCHAR"
                )
            )
            conn.execute(
                sa_text(
                    "ALTER TABLE dashboards "
                    "ADD COLUMN IF NOT EXISTS is_published BOOLEAN "
                    "NOT NULL DEFAULT FALSE"
                )
            )
            conn.execute(
                sa_text(
                    "ALTER TABLE dashboards "
                    "ADD COLUMN IF NOT EXISTS filters JSON"
                )
            )
            conn.execute(
                sa_text(
                    "CREATE UNIQUE INDEX IF NOT EXISTS ix_dashboards_slug "
                    "ON dashboards (slug)"
                )
            )
            # Ownership (authentication). Existing rows stay NULL until the
            # first registered user claims them.
            conn.execute(
                sa_text("ALTER TABLE dashboards ADD COLUMN IF NOT EXISTS owner_id INTEGER")
            )
            conn.execute(
                sa_text("ALTER TABLE connections ADD COLUMN IF NOT EXISTS owner_id INTEGER")
            )
            conn.execute(
                sa_text(
                    "CREATE INDEX IF NOT EXISTS ix_dashboards_owner_id "
                    "ON dashboards (owner_id)"
                )
            )
            conn.execute(
                sa_text(
                    "CREATE INDEX IF NOT EXISTS ix_connections_owner_id "
                    "ON connections (owner_id)"
                )
            )
            # Connection names are now unique per user, not globally.
            conn.execute(
                sa_text(
                    "ALTER TABLE connections "
                    "DROP CONSTRAINT IF EXISTS connections_name_key"
                )
            )
            conn.execute(
                sa_text(
                    "CREATE UNIQUE INDEX IF NOT EXISTS uq_connections_owner_name "
                    "ON connections (owner_id, name)"
                )
            )
    SQLModel.metadata.create_all(engine)
    yield


app = FastAPI(title=settings.PROJECT_NAME, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_origin_regex=settings.CORS_ORIGIN_REGEX,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(connections_router)
app.include_router(agent_router)
app.include_router(dashboards_router)
app.include_router(public_router)


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}
