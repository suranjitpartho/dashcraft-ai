from datetime import datetime, timezone
from typing import Any

from sqlalchemy import JSON, Column
from sqlmodel import Field, SQLModel


class Connection(SQLModel, table=True):
    """A read-only target database registered by the user.

    The raw password is never stored: only its Fernet ciphertext lives in
    ``encrypted_password`` and it is never returned by any API response.
    """

    __tablename__ = "connections"

    id: int | None = Field(default=None, primary_key=True)
    name: str = Field(index=True, unique=True)
    db_type: str = Field(default="mysql")
    host: str
    port: int = 3306
    database_name: str
    username: str
    encrypted_password: str
    # Per-connection business data dictionary: column/table meanings, manual
    # relations and metrics. Shared by every dashboard bound to this database.
    data_dictionary: dict[str, Any] | None = Field(
        default=None,
        sa_column=Column(JSON),
    )
    created_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc)
    )
