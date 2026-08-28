"""Build a compact text schema description from the target database."""

from app.connectors.base import BaseConnector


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
        name = row.get("table_name")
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
            f"{c.get('column_name')} {c.get('data_type')}" for c in cols
        )
        lines.append(f"{name}({col_desc})")
    return "\n".join(lines) or "(no tables found)"
