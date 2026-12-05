"""Compiled LangGraph for the DashCraft agent.

Flow:
    router -> (chart|layout) -> sql_gen -> execute_validate
              execute_validate --[error & retries left]--> sql_gen
              execute_validate --[ok | retries exhausted]--> chart_spec

The target-DB connection is threaded through ``GraphState.connector`` and is
opened/closed by the client around the whole invocation, so the graph never
manages connector lifetimes.
"""

from langgraph.graph import END, START, StateGraph

from app.agents.nodes import (
    chart_spec_node,
    execute_validate_node,
    filter_spec_node,
    router_node,
    should_retry,
    sql_gen_node,
)
from app.agents.state import GraphState


def build_agent():
    """Compile the self-healing agent graph."""

    graph = StateGraph(GraphState)
    graph.add_node("router", router_node)
    graph.add_node("sql_gen", sql_gen_node)
    graph.add_node("execute_validate", execute_validate_node)
    graph.add_node("chart_spec", chart_spec_node)
    graph.add_node("filter_spec", filter_spec_node)

    graph.add_edge(START, "router")

    # chart and layout intents both feed the SQL generator in this phase;
    # filter short-circuits to the filter synthesizer; chat short-circuits
    # (handled by the client around the graph).
    graph.add_conditional_edges(
        "router",
        lambda s: (
            "filter_spec"
            if s.get("intent") == "filter"
            else "sql_gen"
            if s.get("intent") in {"chart", "layout", "edit"}
            else END
        ),
        {"filter_spec": "filter_spec", "sql_gen": "sql_gen", "__end__": END},
    )

    graph.add_edge("filter_spec", END)
    graph.add_edge("sql_gen", "execute_validate")

    graph.add_conditional_edges(
        "execute_validate",
        should_retry,
        {
            "retry": "sql_gen",
            "synthesize_or_give_up": "chart_spec",
        },
    )

    graph.add_edge("chart_spec", END)

    return graph.compile()
