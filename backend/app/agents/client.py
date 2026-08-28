"""Agent client: run the compiled graph over a single per-turn connection."""

from typing import Any

from app.agents.collect import describe_schema
from app.agents.graph import build_agent
from app.agents.prompts import MAX_RETRIES
from app.agents.state import GraphState, WidgetSpec
from app.connectors.factory import build_connector
from app.models.connection import Connection


async def run_agent(
    connection: Connection,
    password: str,
    user_input: str,
    data_dictionary: str = "",
    current_widgets: list[WidgetSpec] | None = None,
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

        state: GraphState = {
            "input": user_input,
            "messages": [{"role": "user", "content": user_input}],
            "db_schema": schema,
            "data_dictionary": data_dictionary,
            "current_widgets": current_widgets or [],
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

    if intent in {"chart", "layout"}:
        if result.get("sql_error") and result.get("retry_count", 0) > MAX_RETRIES:
            reply = (
                f"I couldn't run that query after {MAX_RETRIES} attempts. "
                f"Last error: {result['sql_error']}"
            )
        elif result.get("chart_spec"):
            widget = result["chart_spec"]
            reply = f"Here is a {widget['type']} chart of {widget['title']}."
        elif result.get("query_result"):
            rows = result["query_result"]
            first_col = next(iter(rows[0].keys()), "")
            widget = {
                "id": f"w-{abs(hash(user_input)) % 1_000_000}",
                "type": "table",
                "title": user_input[:40],
                "sql": result.get("pending_sql") or "",
                "layout": {"x": 0, "y": len(current_widgets or []), "w": 6, "h": 4},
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
        "query_result": result.get("query_result"),
    }
