"""Build a compact text schema description from the target database."""

from app.connectors.base import BaseConnector


def _value(row: dict, *names: str) -> str | None:
    """Read a value from a result row regardless of key casing.

    MySQL's DictCursor returns uppercase column names (``TABLE_NAME``), while
    other drivers may return lower-case. Look up case-insensitively so the
    collector works against any connector.
    """
    lower = {k.lower(): v for k, v in row.items()}
    for name in names:
        value = lower.get(name.lower())
        if value is not None:
            return str(value)
    return None


async def describe_schema(connector: BaseConnector) -> str:
    """Return a text summary of tables and columns for the agent context.

    Uses only information_schema reads, which are always allowed and never
    require table-level privileges.
    """
    tables = await connector.execute_query(
        "SELECT table_name FROM information_schema.tables "
        "WHERE table_schema = DATABASE() ORDER BY table_name",
        limit=500,
    )
    lines: list[str] = []
    for row in tables:
        name = _value(row, "table_name")
        if not name:
            continue
        cols = await connector.execute_query(
            "SELECT column_name, data_type "
            "FROM information_schema.columns "
            "WHERE table_schema = DATABASE() "
            f"AND table_name = '{name}' "
            "ORDER BY ordinal_position",
            limit=500,
        )
        col_desc = ", ".join(
            f"{_value(c, 'column_name')} {_value(c, 'data_type')}"
            for c in cols
            if _value(c, "column_name")
        )
        lines.append(f"{name}({col_desc})")
    return "\n".join(lines) or "(no tables found)"
