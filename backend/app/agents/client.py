"""Agent client: run the compiled graph over a single per-turn connection."""

import datetime
import decimal
from typing import Any

from app.agents.collect import build_dictionary_block, describe_schema, fetch_foreign_keys
from app.agents.graph import build_agent
from app.agents.prompts import MAX_RETRIES
from app.agents.state import GraphState, WidgetSpec
from app.connectors.factory import build_connector
from app.models.connection import Connection


def json_safe(value: Any) -> Any:
    """Coerce a value into a JSON-serializable form.

    MySQL result rows routinely carry ``Decimal`` (currency columns) and
    ``datetime`` values that neither FastAPI responses nor the Postgres JSON
    column can serialize. Recursively convert them to plain floats/strings.
    """
    if isinstance(value, decimal.Decimal):
        return float(value)
    if isinstance(value, datetime.datetime) or isinstance(value, datetime.date):
        return value.isoformat()
    if isinstance(value, (bytes, bytearray)):
        return value.decode(errors="replace")
    if isinstance(value, dict):
        return {str(k): json_safe(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [json_safe(v) for v in value]
    return value


def marshal_rows(rows: list[dict[str, Any]] | None) -> list[dict[str, Any]]:
    return [json_safe(row) for row in (rows or [])]


async def run_agent(
    connection: Connection,
    password: str,
    user_input: str,
    data_dictionary: dict[str, Any] | str | None = None,
    current_widgets: list[WidgetSpec] | None = None,
    target_widget: WidgetSpec | None = None,
) -> dict[str, Any]:
    """Run one agent turn against a stored target connection.

    A single connector is opened, used for both schema discovery and the
    whole graph run (including every self-healing re-execution), then always
    closed — even if the graph raises.
    """
    connector = build_connector(connection, password)
    result: dict[str, Any]
    try:
        await connector.connect()
        schema = await describe_schema(connector)
        foreign_keys = await fetch_foreign_keys(connector)
        dictionary = (
            data_dictionary
            if isinstance(data_dictionary, str)
            else build_dictionary_block(data_dictionary, foreign_keys)
        )

        state: GraphState = {
            "input": user_input,
            "messages": [{"role": "user", "content": user_input}],
            "db_schema": schema,
            "data_dictionary": dictionary,
            "current_widgets": current_widgets or [],
            "edit_target": target_widget,
            "connector": connector,
            "pending_sql": None,
            "query_result": None,
            "sql_error": None,
            "retry_count": 0,
            "intent": "chat",
        }

        agent = build_agent()
        result = await agent.ainvoke(state)
    finally:
        await connector.close()

    intent = result.get("intent", "chat")
    reply: str
    widget: WidgetSpec | None = None
    filter_spec: dict[str, Any] | None = None
    proposal: dict[str, Any] | None = None

    if intent == "edit" and target_widget is not None:
        if result.get("sql_error") and result.get("retry_count", 0) > MAX_RETRIES:
            reply = (
                f"I couldn't run the edited query after {MAX_RETRIES} attempts. "
                f"Last error: {result['sql_error']}"
            )
        elif result.get("chart_spec"):
            spec = result["chart_spec"]
            new_widget: dict[str, Any] = {
                **target_widget,
                "title": spec.get("title") or target_widget.get("title", ""),
                "type": spec.get("type") or target_widget.get("type", "table"),
                "sql": result.get("pending_sql") or target_widget.get("sql", ""),
                "recharts_config": spec.get("recharts_config") or spec,
                "data": marshal_rows(result.get("query_result")),
            }
            changes = _describe_changes(target_widget, new_widget)
            proposal = {
                "widget_id": target_widget["id"],
                "widget": new_widget,
                "changes": changes,
            }
            reply = (
                "Here is the proposed edit. Review it below, then Apply or Discard."
                if changes
                else "The edit produced no changes."
            )
        else:
            reply = "I could not build the edited chart."
    elif intent == "filter":
        filter_spec = result.get("filter_spec")
        if filter_spec:
            reply = f"Added a “{filter_spec['label']}” filter."
        else:
            reply = "I couldn't pick a filter column. Try /filter to choose manually."
    elif intent in {"chart", "layout"}:
        if result.get("sql_error") and result.get("retry_count", 0) > MAX_RETRIES:
            reply = (
                f"I couldn't run that query after {MAX_RETRIES} attempts. "
                f"Last error: {result['sql_error']}"
            )
        elif result.get("chart_spec"):
            widget = {
                **result["chart_spec"],
                "data": marshal_rows(result.get("query_result")),
            }
            reply = f"Here is a {widget['type']} chart of {widget['title']}."
        elif result.get("query_result"):
            rows = marshal_rows(result["query_result"])
            first_col = next(iter(rows[0].keys()), "")
            widget = {
                "id": f"w-{abs(hash(user_input)) % 1_000_000}",
                "type": "table",
                "title": user_input[:40],
                "sql": result.get("pending_sql") or "",
                "layout": {"x": 0, "y": len(current_widgets or []), "w": 6, "h": 4},
                "data": rows,
                "recharts_config": {
                    "type": "table",
                    "title": user_input[:40],
                    "xAxisKey": first_col,
                    "series": [],
                },
            }
            reply = "Here is the raw result as a table."
        else:
            reply = "I processed that, but produced no chart."
    else:
        reply = "I'm ready to help — describe a chart or ask a question."

    return {
        "intent": intent,
        "reply": reply,
        "widget": widget,
        "filter": filter_spec,
        "proposal": proposal,
        "query_result": marshal_rows(result.get("query_result")),
    }


def _describe_changes(old: WidgetSpec, new: dict[str, Any]) -> list[str]:
    """Human-readable diff shown on the proposal card."""
    changes: list[str] = []
    if old.get("title") != new["title"]:
        changes.append(f"Title: “{old.get('title', '')}” → “{new['title']}”")
    if old.get("type") != new["type"]:
        changes.append(f"Type: {old.get('type', '')} → {new['type']}")
    if (old.get("sql") or "").strip() != (new["sql"] or "").strip():
        changes.append("Query (SQL) updated")
    return changes
