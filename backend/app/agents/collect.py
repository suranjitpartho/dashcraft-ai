"""Build a compact text schema description from the target database."""

from typing import Any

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


async def fetch_foreign_keys(connector: BaseConnector) -> list[str]:
    """Return declared foreign keys as ``table.col -> ref_table.ref_col`` lines.

    Reads ``information_schema.key_column_usage`` (always allowed, needs no
    table-level privileges). Works against any connector.
    """
    rows = await connector.execute_query(
        "SELECT table_name, column_name, referenced_table_name, "
        "referenced_column_name "
        "FROM information_schema.key_column_usage "
        "WHERE table_schema = DATABASE() AND referenced_table_name IS NOT NULL "
        "ORDER BY table_name, ordinal_position",
        limit=1000,
    )
    fks: list[str] = []
    for row in rows:
        table = _value(row, "table_name")
        col = _value(row, "column_name")
        ref_table = _value(row, "referenced_table_name")
        ref_col = _value(row, "referenced_column_name")
        if table and col and ref_table and ref_col:
            fks.append(f"{table}.{col} -> {ref_table}.{ref_col}")
    return sorted(set(fks))


def build_dictionary_block(
    data_dictionary: dict[str, Any] | None,
    foreign_keys: list[str] | None = None,
) -> str:
    """Serialize the stored dictionary + auto-detected FKs into prompt text.

    Kept deliberately terse (no prose) to minimize tokens sent to the LLM each
    SQL-generating turn. Combines the user's manual column/table meanings,
    manual relations, and metrics with the declared foreign keys.
    """
    parts: list[str] = []
    dictionary = data_dictionary or {}

    tables = dictionary.get("tables") or {}
    for table, info in tables.items():
        if isinstance(info, dict):
            comment = info.get("comment") or ""
            lines = [table]
            if comment:
                lines.append(f"# {comment}")
            columns = info.get("columns") or {}
            if isinstance(columns, dict):
                lines.append(
                    ", ".join(
                        f"{col} = {meaning}"
                        for col, meaning in columns.items()
                        if meaning
                    )
                )
            parts.append("\n  ".join(lines))

    relations = dictionary.get("relations") or []
    if foreign_keys:
        relations = list(foreign_keys) + list(relations)
    if relations:
        parts.append(
            "relations:\n  "
            + "\n  ".join(str(r) for r in relations if r)
        )

    metrics = dictionary.get("metrics") or []
    if metrics:
        parts.append("metrics:\n  " + "\n  ".join(str(m) for m in metrics if m))

    return "\n".join(parts)
