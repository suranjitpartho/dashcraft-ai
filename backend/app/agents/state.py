"""Shared LangGraph state for the DashCraft agent.

The agent is a state reducer, not a chatbot: every action that alters the
dashboard canvas must be expressed as structured JSON (chart specs, layout
patches) and threaded through this state so it can be persisted by the
consumer.
"""

from typing import Any, TypedDict

from app.connectors.base import BaseConnector


class WidgetSpec(TypedDict, total=False):
    id: str
    type: str  # "bar" | "line" | "pie" | "table" | "stat"
    title: str
    sql: str
    layout: dict[str, int]  # {"x": 0, "y": 0, "w": 6, "h": 4}
    recharts_config: dict[str, Any]
    data: list[dict[str, Any]]  # rows backing the chart for rendering


class FilterSpec(TypedDict, total=False):
    id: str
    column: str  # "table.column" fully-qualified
    label: str
    # "multi" | "date" | "range"
    type: str
    # Current selected values (multi: list of strings; date: [from,to];
    # range: [min,max]). Persisted so the applied state survives a refresh.
    values: list[Any]


class GraphState(TypedDict, total=False):
    # Request + conversation
    input: str
    messages: list[dict[str, str]]

    # Context
    db_schema: str
    data_dictionary: str

    # The single target-DB connection held open for this turn. Opened by the
    # client and guaranteed to be closed in a finally after the graph run.
    connector: BaseConnector

    # Canvas state (persisted by consumer)
    current_widgets: list[WidgetSpec]
    # Widget the user @-mentioned to edit; None for new charts.
    edit_target: WidgetSpec | None

    # SQL lifecycle
    pending_sql: str | None
    query_result: list[dict[str, Any]] | None
    sql_error: str | None
    retry_count: int

    # Router + output
    intent: str
    chart_spec: WidgetSpec | None
    filter_spec: FilterSpec | None
    reply: str | None
