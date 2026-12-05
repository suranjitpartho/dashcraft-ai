"""Agent graph nodes: router, SQL generator, execution, chart spec."""

from typing import Any

from app.agents.llm import classify, complete_json
from app.agents.prompts import (
    CHART_SYSTEM,
    FILTER_SYSTEM,
    MAX_RETRIES,
    ROUTER_SYSTEM,
    SQL_GEN_SYSTEM,
    chart_user,
    edit_block,
    filter_user,
    router_user,
    sql_gen_user,
)
from app.agents.state import GraphState, WidgetSpec


def router_node(state: GraphState) -> dict[str, Any]:
    if state.get("edit_target"):
        return {"intent": "edit"}
    result = complete_json(ROUTER_SYSTEM, router_user(state["input"]), 0.0)
    return {
        "intent": classify(
            result, {"chart", "layout", "filter", "chat"}, "chat"
        )
    }


def filter_spec_node(state: GraphState) -> dict[str, Any]:
    """Produce a FilterSpec from a natural-language filter request."""
    result = complete_json(
        FILTER_SYSTEM,
        filter_user(
            state["input"],
            state.get("db_schema", ""),
            state.get("data_dictionary", ""),
        ),
        0.0,
    )
    if not isinstance(result, dict):
        return {"filter_spec": None}
    column = str(result.get("column") or "").strip()
    if not column:
        return {"filter_spec": None}
    return {
        "filter_spec": {
            "id": f"f-{abs(hash(state['input'])) % 1_000_000}",
            "column": column,
            "label": str(result.get("label") or column.split(".")[-1]),
            "type": str(result.get("type") or "multi"),
            "values": [],
        }
    }


def sql_gen_node(state: GraphState) -> dict[str, Any]:
    result = complete_json(
        SQL_GEN_SYSTEM,
        sql_gen_user(
            state["input"],
            state.get("db_schema", ""),
            state.get("data_dictionary", ""),
            error=state.get("sql_error"),
            prior_sql=state.get("pending_sql"),
            edit_context=edit_block(state.get("edit_target")),
        ),
    )
    sql = result.get("sql") if isinstance(result, dict) else None
    if not isinstance(sql, str) or not sql.strip():
        sql = "SELECT 1"
    return {"pending_sql": sql.strip()}


async def execute_validate_node(
    state: GraphState, limit: int = 100
) -> dict[str, Any]:
    """Run the pending SQL on the shared per-turn connector.

    On failure the error is surfaced as state so the self-healing edge can
    route back to the SQL generator. The connector itself stays open and is
    closed by the client after the whole turn.
    """
    connector = state.get("connector")
    if connector is None:
        return {
            "sql_error": "No target connection available.",
            "query_result": None,
            "retry_count": state.get("retry_count", 0) + 1,
        }
    query = state.get("pending_sql")
    if not query:
        return {"sql_error": "No SQL to execute.", "query_result": None}
    try:
        rows = await connector.execute_query(query, limit)
    except Exception as exc:  # deliberately broad: any DB/syntax failure heals
        return {
            "sql_error": str(exc),
            "query_result": None,
            "retry_count": state.get("retry_count", 0) + 1,
        }
    if not rows:
        return {
            "sql_error": "Query returned zero rows.",
            "query_result": None,
            "retry_count": state.get("retry_count", 0) + 1,
        }
    return {"query_result": rows, "sql_error": None, "retry_count": 0}


def should_retry(state: GraphState) -> str:
    """Conditional edge: keep healing until retry budget is exhausted."""
    if state.get("sql_error") and state.get("retry_count", 0) <= MAX_RETRIES:
        return "retry"
    return "synthesize_or_give_up"


def chart_spec_node(state: GraphState) -> dict[str, Any]:
    result = complete_json(
        CHART_SYSTEM,
        chart_user(
            state["input"],
            str(state.get("query_result", []))[:2000],
            edit_context=edit_block(state.get("edit_target")),
        ),
    )
    if not isinstance(result, dict):
        return {"chart_spec": None, "reply": "I could not synthesize a chart."}
    spec: WidgetSpec = {
        "id": f"w-{abs(hash(state['input'])) % 1_000_000}",
        "type": str(result.get("type", "table")),
        "title": str(result.get("title", "Untitled")),
        "sql": state.get("pending_sql") or "",
        "layout": {"x": 0, "y": (len(state.get("current_widgets", []))), "w": 6, "h": 4},
        "recharts_config": result,
    }
    return {"chart_spec": spec}
