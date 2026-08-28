"""A fake LLM for deterministic graph tests.

The graph nodes import ``complete_json`` from app.agents.llm into their own
module namespace, so we patch it there (and in llm itself) rather than
invoking any real provider.
"""

from typing import Any, Callable

Route = Callable[[str, str, float], Any]


def become(monkeypatch, route: Route) -> None:
    import app.agents.llm as llm_module
    import app.agents.nodes as nodes_module

    monkeypatch.setattr(llm_module, "complete_json", route)
    monkeypatch.setattr(nodes_module, "complete_json", route)
