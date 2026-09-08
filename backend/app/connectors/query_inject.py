"""Injection of slicing filters into per-widget SQL.

Widgets aggregate and alias columns, so a filter column (e.g.
``appointments.status``) frequently does not appear in a widget's result
set. Client-side matching by column name therefore silently fails. Instead,
filters are applied server-side by rewriting each widget's SQL: a bound
``WHERE`` predicate is injected *in the scope where the filter's table is
actually referenced* — the outermost query for a plain ``FROM appointments``,
or the exact nested subquery that contains the table for charts that wrap
their source in derived tables (e.g. binned histograms over ``patients``).

When the filter's table is NOT referenced by the widget at all, the filter
still applies to every widget via the declared foreign keys: a correlated
``EXISTS`` predicate joins the filter's table through the FK so slicers apply
regardless of which table a widget queries. Values always travel as ``%s``
bound params — never concatenated — so there is no injection surface.
"""

import re
from typing import Any

from pydantic import BaseModel

_CLAUSE_KEYWORDS = ("GROUP BY", "ORDER BY", "WHERE", "HAVING", "LIMIT")

_FROM_JOIN_RE = re.compile(
    r"\b(?:FROM|JOIN)\s+`?(?P<table>\w+)`?"
    r"(?:\s+AS\s+(?P<alias>\w+)|"
    r"(?:\s+(?P<bare_alias>"
    r"(?!GROUP\s+BY|ORDER\s+BY|WHERE|HAVING|LIMIT|ON|USING)\w+)))?",
    re.IGNORECASE,
)

_FK_RE = re.compile(
    r"^\s*`?(?P<table>\w+)`?\.`?(?P<col>\w+)`?"
    r"\s*->\s*`?(?P<ref_table>\w+)`?\.`?(?P<ref_col>\w+)`?\s*$",
    re.IGNORECASE,
)

FKMap = dict[str, list[tuple[str, str, str]]]


def parse_fk_map(fk_strings: list[str] | None) -> FKMap:
    """Build table -> [(fk_col, ref_table, ref_col)] from ``a.b -> c.d`` lines."""
    out: dict[str, list[tuple[str, str, str]]] = {}
    for line in fk_strings or []:
        m = _FK_RE.match(line)
        if not m:
            continue
        table = m.group("table").lower()
        out.setdefault(table, []).append(
            (
                m.group("col").lower(),
                m.group("ref_table").lower(),
                m.group("ref_col").lower(),
            )
        )
    return out


class FilterCondition(BaseModel):
    """One slice to apply to a widget.

    ``column`` is ``table.column``; ``op`` is ``in`` (multi) or ``range``/
    ``date`` (min + max); ``values`` are the chosen scalars.
    """

    column: str
    op: str = "in"
    values: list[Any] = []

    def applicable(self) -> bool:
        return bool([v for v in self.values if v is not None])

    @property
    def table(self) -> str:
        parts = self.column.split(".")
        return parts[0].strip("`") if len(parts) == 2 else ""

    @property
    def column_name(self) -> str:
        return self.column.split(".")[-1].strip("`")


def _is_kw_at(sql: str, i: int, kw: str) -> bool:
    upper = sql.upper()
    if not upper.startswith(kw, i):
        return False
    if i > 0 and (sql[i - 1].isalnum() or sql[i - 1] == "_"):
        return False
    return True


def _tokens(sql: str) -> list[tuple[int, int, str, int, str]]:
    """Yield (start, end, kind, depth, keyword) for table refs and clause kws.

    ``kind`` is ``from`` or ``clause``. Parenthesis depth plus string-quote
    awareness keep keywords inside derived tables/literals from matching.
    """
    tokens: list[tuple[int, int, str, int, str]] = []
    i = 0
    n = len(sql)
    single = double = False
    for m in _FROM_JOIN_RE.finditer(sql):
        if single or double:
            continue
        prefix = sql[: m.start()]
        depth = prefix.count("(") - prefix.count(")")
        tokens.append(
            (m.start(), m.end(), "from", depth, m.group("table").lower())
        )
    depth = 0
    i = 0
    while i < n:
        c = sql[i]
        if single:
            if c == "'" and sql[i - 1] != "\\":
                single = False
            i += 1
            continue
        if double:
            if c == '"' and sql[i - 1] != "\\":
                double = False
            i += 1
            continue
        if c == "'":
            single = True
            i += 1
            continue
        if c == '"':
            double = True
            i += 1
            continue
        if c == "(":
            depth += 1
            i += 1
            continue
        if c == ")":
            depth = max(0, depth - 1)
            i += 1
            continue
        matched = False
        for kw in _CLAUSE_KEYWORDS:
            if _is_kw_at(sql, i, kw):
                tokens.append((i, i + len(kw), "clause", depth, kw))
                i += len(kw)
                matched = True
                break
        if not matched:
            i += 1
    return tokens


def _from_alias(sql: str, match) -> str | None:
    return match.group("alias") or match.group("bare_alias")


def _scope_end(sql: str, from_pos: int) -> int:
    prefix = sql[:from_pos]
    depth = prefix.count("(") - prefix.count(")")
    if depth == 0:
        return len(sql)
    d = depth
    i = from_pos
    while i < len(sql):
        if sql[i] == "(":
            d += 1
        elif sql[i] == ")":
            d -= 1
            if d < depth:
                return i + 1
        i += 1
    return len(sql)


def _comparison(col_expr: str, op: str, count: int) -> str:
    if op == "in":
        placeholders = ", ".join(["%s"] * count)
        return f"{col_expr} IN ({placeholders})"
    return f"{col_expr} >= %s AND {col_expr} <= %s"


def _fk_equality(
    fk_map: FKMap,
    filter_table: str,
    filter_alias: str,
    widget_table: str,
    widget_qual: str,
) -> str | None:
    """Return the FK equality linking ``filter_alias`` to ``widget_qual``."""
    for col, ref_table, ref_col in fk_map.get(filter_table, []):
        if ref_table == widget_table:
            return f"{filter_alias}.{col} = {widget_qual}.{ref_col}"
    for col, ref_table, ref_col in fk_map.get(widget_table, []):
        if ref_table == filter_table:
            return f"{filter_alias}.{ref_col} = {widget_qual}.{col}"
    return None


def _inject_style_for_scope(
    tokens: list[tuple[int, int, str, int, str]], depth: int, anchor_end: int
) -> tuple[int, str]:
    """Return (insert_pos, template) for a predicate at ``depth``.

    Templates contain a single ``{pred}`` placeholder:
    * existing WHERE at this scope  -> inject right after the keyword
    * GROUP/ORDER/HAVING/LIMIT      -> inject a new WHERE before it
    * otherwise                     -> append at the end of the scope
    """
    clauses = sorted(
        (t for t in tokens if t[2] == "clause" and t[3] == depth and t[0] > anchor_end),
        key=lambda t: t[0],
    )
    where = next((t for t in clauses if t[4] == "WHERE"), None)
    if where:
        return where[0] + len("WHERE"), " ({pred}) AND "
    tail = next(
        (t for t in clauses if t[4] in ("GROUP BY", "ORDER BY", "HAVING", "LIMIT")),
        None,
    )
    if tail:
        return tail[0], "WHERE ({pred}) "
    return anchor_end, " WHERE ({pred})"


def build_filtered_query(
    sql: str, filters: list[FilterCondition], fk_map: FKMap | None = None
) -> tuple[str, list]:
    """Return ``(filtered_sql, bound_params)`` for a single widget.

    Every filter with values is applied. When the filter's table appears in
    the widget, a direct bound predicate is injected at that table's scope.
    When it appears nowhere, the filter still applies by correlating through
    a declared foreign key with an ``EXISTS`` predicate — so slicers affect
    all widgets regardless of which table each widget queries. Predicates that
    land on the same insertion point are ANDed into a single WHERE.
    """
    trimmed = sql.strip().rstrip(";").strip()
    applied = [f for f in filters if f.applicable()]
    if not applied:
        return trimmed, []

    tokens = _tokens(trimmed)
    froms = [t for t in tokens if t[2] == "from"]

    # Group per insertion point: pos -> (template, [preds], [params]).
    grouped: dict[int, tuple[str, list[str], list[Any]]] = {}

    for f in applied:
        vals = [v for v in f.values if v is not None]
        if not vals:
            continue
        filter_table = (f.table or f.column_name).lower()
        filter_col = f.column_name
        refs = [t for t in froms if t[4] == filter_table]

        if refs:
            ref = min(refs, key=lambda t: t[3])
            depth = ref[3]
            match = _FROM_JOIN_RE.match(trimmed, ref[0])
            qual = _from_alias(trimmed, match) or filter_table
            pred = _comparison(f"{qual}.{filter_col}", f.op, len(vals))
            params = vals if f.op == "in" else [vals[0], vals[-1]]
            anchor_end = ref[1]
        elif fk_map:
            link = None
            anchor = None
            for t in sorted(froms, key=lambda t: t[3]):
                match = _FROM_JOIN_RE.match(trimmed, t[0])
                qual = _from_alias(trimmed, match) or t[4]
                alias = f"__f_{filter_table}"
                link = _fk_equality(fk_map, filter_table, alias, t[4], qual)
                if link:
                    anchor = t
                    break
            if not link:
                continue
            depth = anchor[3]
            alias = f"__f_{filter_table}"
            inner = (
                f"EXISTS (SELECT 1 FROM {filter_table} {alias} "
                f"WHERE {link} AND "
                f"{_comparison(f'{alias}.{filter_col}', f.op, len(vals))})"
            )
            pred = inner
            params = vals if f.op == "in" else [vals[0], vals[-1]]
            anchor_end = anchor[1]
        else:
            continue

        pos, template = _inject_style_for_scope(tokens, depth, anchor_end)
        tpl, preds, ps = grouped.get(pos, (template, [], []))
        grouped[pos] = (tpl, preds + [pred], ps + params)

    if not grouped:
        return trimmed, []

    result = trimmed
    params: list[Any] = []
    for pos, (template, preds, ps) in sorted(grouped.items(), reverse=True):
        if len(preds) == 1:
            combined = preds[0]
        else:
            combined = " AND ".join(f"({p})" for p in preds)
        text = template.replace("{pred}", combined)
        result = result[:pos] + text + result[pos:]
        params = ps + params

    result = re.sub(r"\s+", " ", result).strip()
    return result, params