# DashCraft AI Agent Architecture & LangGraph Specifications (`docs/AGENT_ARCHITECTURE.md`)

This document defines the agentic behavior, prompt structures, state schemas, and the self-healing execution loop used by the AI agent in DashCraft AI.

---

## 1. LangGraph Architecture & Nodes

The agent operates as a stateful graph where nodes execute discrete tasks and transition based on conditional routing.

```mermaid
graph TD
    Start([User Input]) --> RouterNode{Router Node}
    RouterNode -->|Modify Layout / Style| LayoutNode[Layout Reducer]
    RouterNode -->|Query / Data Ask| SQLGenNode[SQL Generator Node]
    
    SQLGenNode --> SQLVerifyNode[SQL Execution & Validation Node]
    SQLVerifyNode -->|SQL Error / Empty Results| SelfHealNode{Self-Healing Route}
    SelfHealNode -->|Retry limit not hit| SQLGenNode
    SelfHealNode -->|Fail after N retries| ErrorNode[Error Presenter]
    
    SQLVerifyNode -->|Query Success| ChartGenNode[Chart Spec Synthesizer]
    ChartGenNode --> LayoutNode
    
    LayoutNode --> End([Update Canvas JSON State])
    ErrorNode --> End
```

### Graph Nodes
1. **Router Node**: Classifies the user request (e.g., adding a chart, altering chart types, resizing/reordering widgets, explaining a layout, or general chat).
2. **SQL Generator Node**: Generates read-only MySQL queries using schema metadata and the user-provided Data Dictionary.
3. **SQL Execution & Validation Node**: Runs the query against the target MySQL database. If it errors (syntax or database error) or returns empty records, it triggers the self-healing loop.
4. **Chart Spec Synthesizer**: Generates a standard JSON representation of the chart (e.g., labels, keys, type: Bar/Line/Area/Table) mapping to Recharts components.
5. **Layout Reducer**: Patches the persistent `CanvasState` (positions, dimensions, and widget configurations).

---

## 2. Graph State Schema

The shared graph state is defined as:

```python
from typing import List, Optional, Dict, Any
from pydantic import BaseModel

class WidgetSpec(BaseModel):
    id: str
    type: str          # "bar" | "line" | "pie" | "table" | "stat"
    title: str
    sql: str
    layout: Dict[str, int] # {"x": 0, "y": 0, "w": 6, "h": 4}
    recharts_config: Dict[str, Any]

class CanvasState(BaseModel):
    messages: List[Dict[str, str]]    # Conversation history
    db_schema: str                     # Connected DB schema context
    data_dictionary: str               # Business logic definitions
    current_widgets: List[WidgetSpec]  # Active dashboard widgets
    pending_sql: Optional[str] = None
    query_result: Optional[List[Dict[str, Any]]] = None
    sql_error: Optional[str] = None
    retry_count: int = 0
```

---

## 3. Prompts & Structured Outputs

### SQL Generation Instruction
* Code must only generate `SELECT` queries.
* Limit the results (e.g., `LIMIT 100`) unless explicitly asked, to prevent payload bloat.
* Use explicit column aliases for clean chart labels.

### Chart Generator JSON Output Schema
The output from the **Chart Spec Synthesizer** must conform to a strict JSON schema for Recharts:
```json
{
  "type": "bar",
  "title": "Monthly Revenue",
  "xAxisKey": "month",
  "series": [
    { "dataKey": "revenue", "color": "#8884d8" }
  ]
}
```

---

## 4. Self-Healing Loop Logic

When the **SQL Execution Node** fails:
1. Capture the SQL error string (e.g., `Table 'sales' doesn't exist` or `Unknown column 'rev'`).
2. Feed the error back to the **SQL Generator Node** along with the schema context.
3. Increment `retry_count`.
4. Allow up to 3 self-healing attempts before returning a fallback error message to the user.
