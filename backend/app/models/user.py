"""User and refresh-token models for authentication.

Passwords are stored only as Argon2id hashes. Refresh tokens are stored only
as SHA-256 hashes, so a database leak does not expose usable credentials.
"""

from datetime import datetime, timezone

from sqlmodel import Field, SQLModel


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(SQLModel, table=True):
    __tablename__ = "users"

    id: int | None = Field(default=None, primary_key=True)
    email: str = Field(index=True, unique=True)
    password_hash: str
    full_name: str = Field(default="")
    is_active: bool = Field(default=True)
    last_login_at: datetime | None = Field(default=None)
    created_at: datetime = Field(default_factory=_utcnow)


class RefreshToken(SQLModel, table=True):
    """One rotating refresh token. `family_id` links a login's rotations so a
    reused (stolen) token can revoke the whole chain."""

    __tablename__ = "refresh_tokens"

    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(index=True, foreign_key="users.id")
    token_hash: str = Field(index=True, unique=True)
    family_id: str = Field(index=True)
    expires_at: datetime
    revoked_at: datetime | None = Field(default=None)
    created_at: datetime = Field(default_factory=_utcnow)
