"""Column-validation metadata for slice filters.

``query-filtered`` is called once per widget on every filter change, and each
call would otherwise re-query ``information_schema`` to confirm the filter's
``table.column`` exists. Because a dashboard may refresh many widgets at once,
we cache the detected column map per connection (short TTL) so repeated
validations are served from memory rather than the database — keeping scaling
cheap while still picking up schema drift within the TTL window.
"""

import time
from dataclasses import dataclass, field
from typing import Any, Final

from app.agents.collect import _value
from app.connectors.base import BaseConnector
from app.connectors.query_inject import FKMap, parse_fk_map

_CACHE_TTL_SECONDS: Final[int] = 120


@dataclass
class _SchemaCacheEntry:
    tables: set[str]
    columns: set[str]  # "table.column"
    foreign_keys: FKMap
    expires_at: float
    _lock: object = field(default_factory=object, repr=False)


# Module-level, per-process cache. Single global is fine: it never holds
# credentials or row data, only table/column names, keyed by connection id as
# reported by the caller.
_SCHEMA_CACHE: dict[int, _SchemaCacheEntry] = {}


async def _load_schema(connector: BaseConnector) -> _SchemaCacheEntry:
    tables: set[str] = set()
    columns: set[str] = set()
    rows = await connector.execute_query(
        "SELECT table_name FROM information_schema.tables "
        "WHERE table_schema = DATABASE()",
        limit=1000,
    )
    for row in rows:
        name = _value(row, "table_name")
        if not name:
            continue
        tables.add(name.lower())
        cols = await connector.execute_query(
            "SELECT column_name FROM information_schema.columns "
            "WHERE table_schema = DATABASE() "
            f"AND table_name = '{name}'",
            limit=1000,
        )
        for c in cols:
            col = _value(c, "column_name")
            if col:
                columns.add(f"{name.lower()}.{col.lower()}")
    fk_rows = await connector.execute_query(
        "SELECT table_name, column_name, referenced_table_name, "
        "referenced_column_name "
        "FROM information_schema.key_column_usage "
        "WHERE table_schema = DATABASE() AND referenced_table_name IS NOT NULL "
        "ORDER BY table_name, ordinal_position",
        limit=1000,
    )
    fk_lines = [
        f"{_value(r, 'table_name')}.{_value(r, 'column_name')} -> "
        f"{_value(r, 'referenced_table_name')}.{_value(r, 'referenced_column_name')}"
        for r in fk_rows
        if _value(r, "table_name")
        and _value(r, "column_name")
        and _value(r, "referenced_table_name")
        and _value(r, "referenced_column_name")
    ]
    return _SchemaCacheEntry(
        tables=tables,
        columns=columns,
        foreign_keys=parse_fk_map(fk_lines),
        expires_at=time.monotonic() + _CACHE_TTL_SECONDS,
    )


def _cached(connection_id: int, connector: BaseConnector) -> _SchemaCacheEntry | None:
    entry = _SCHEMA_CACHE.get(connection_id)
    if entry and entry.expires_at > time.monotonic():
        return entry
    return None


async def validate_columns(
    connection_id: int, connector: BaseConnector, columns: list[str]
) -> list[str]:
    """Return the subset of ``table.column`` names that exist in the schema.

    Unknown tables/columns are dropped (rather than erroring) so a slicer built
    against stale metadata never breaks a refresh; it simply does not apply.
    """
    wanted = [c for c in columns if "." in c]
    if not wanted:
        return wanted

    entry = _cached(connection_id, connector)
    if entry is None:
        entry = await _load_schema(connector)
        _SCHEMA_CACHE[connection_id] = entry

    result: list[str] = []
    for column in wanted:
        table, _, col = column.partition(".")
        key = f"{table.strip('`').lower()}.{col.strip('`').lower()}"
        if key in entry.columns:
            result.append(column)
    return result


async def get_fk_map(connection_id: int, connector: BaseConnector) -> FKMap:
    """Return the cached FK map, loading it on a cache miss."""
    entry = _cached(connection_id, connector)
    if entry is None:
        entry = await _load_schema(connector)
        _SCHEMA_CACHE[connection_id] = entry
    return entry.foreign_keys
