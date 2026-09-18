"""Connector contract shared by every target database driver.

All connectors are async and enforce read-only access: they must reject
anything that is not a plain ``SELECT`` (or ``WITH`` ... ``SELECT``) query
and cap result sizes. Database credentials are additionally expected to
carry only SELECT privileges, making reads safe on two layers.
"""

import re
from abc import ABC, abstractmethod
from typing import Any

_COMMENT_PATTERNS = [
    re.compile(r"--[^\n]*"),
    re.compile(r"#[^\n]*"),
    re.compile(r"/\*.*?\*/", re.DOTALL),
]

_WRITE_KEYWORDS = re.compile(
    r"\b(insert|update|delete|drop|alter|create|truncate|grant|revoke|"
    r"call|set|use|lock|unlock|rename|handler)\b",
    re.IGNORECASE,
)

_SELECT_START = re.compile(r"^(select|with)\b", re.IGNORECASE)

_LIMIT_CLAUSE = re.compile(r"\blimit\s+\d+\b", re.IGNORECASE)


class QueryRejectedError(ValueError):
    """Raised when a query violates the read-only contract."""


def strip_comments(query: str) -> str:
    for pattern in _COMMENT_PATTERNS:
        query = pattern.sub(" ", query)
    return query.strip().rstrip(";").strip()


def validate_read_only(query: str) -> str:
    """Return the normalized query or raise if it is not a read."""
    normalized = strip_comments(query)
    if not normalized:
        raise QueryRejectedError("Query is empty.")
    if not _SELECT_START.match(normalized):
        raise QueryRejectedError("Only SELECT queries are allowed.")
    if _WRITE_KEYWORDS.search(normalized):
        raise QueryRejectedError("Only SELECT queries are allowed.")
    return normalized


def ensure_limit(query: str, limit: int = 100) -> str:
    """Append LIMIT unless the query already carries one."""
    if _LIMIT_CLAUSE.search(query):
        return query
    return f"{query} LIMIT {limit}"


class BaseConnector(ABC):
    """Async, read-only connector interface for target databases."""

    @abstractmethod
    async def connect(self) -> None:
        """Open the underlying connection."""

    @abstractmethod
    async def close(self) -> None:
        """Release the underlying connection."""

    @abstractmethod
    async def execute_query(
        self, query: str, limit: int = 100, params: tuple | list = ()
    ) -> list[dict[str, Any]]:
        """Run a validated read-only query and return rows as dicts.

        ``params`` are bound into the query by the driver (SQL-injection-safe).
        Queries using ``%s`` placeholders must pass matching params.
        """

    async def __aenter__(self) -> "BaseConnector":
        await self.connect()
        return self

    async def __aexit__(self, *exc_info: object) -> None:
        await self.close()
