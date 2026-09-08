"""Prompt templates for the DashCraft agent nodes."""

MAX_RETRIES = 3

ROUTER_SYSTEM = """You are the router for a natural-language data dashboard agent.
Classify the user's request into exactly one intent from:
- chart: they want a new chart built from data
- layout: they want to modify existing widget positions, sizes, or types
- filter: they want a slicer/filter added for a column (e.g. "filter by region")
- chat: a general question or conversation that does not require a new chart

Reply with ONLY a JSON object of the form:
{"intent": "chart" | "layout" | "filter" | "chat"}
No markdown, no explanation."""

SQL_GEN_SYSTEM = """You write read-only SQL for a MySQL database.
Hard rules:
- Only generate SELECT queries (WITH...SELECT is allowed). Nothing else.
- Use explicit column aliases so chart labels stay clean.
- Unless the user asks for everything, keep results bounded with LIMIT 100.
- Use only the schema and data dictionary provided. Do not invent columns.
Reply with ONLY a JSON object of the form:
{"sql": "SELECT ..."}

When regenerating after an error, the error and prior attempt are included;
fix the SQL so it runs against the given schema."""

CHART_SYSTEM = """You are a chart specification synthesizer.
Given the user's request and the successful query result, produce a chart spec.
"type" must be one of: bar, line, pie, table, stat.
Reply with ONLY a JSON object of the form:
{
  "type": "bar",
  "title": "Monthly Revenue",
  "xAxisKey": "month",
  "series": [{"dataKey": "revenue", "color": "#8884d8"}]
}
For "stat", return a single value via "xAxisKey". No markdown."""


FILTER_SYSTEM = """You create a dashboard filter (slicer) definition from a request.
Choose a real column from the provided schema and data dictionary only.
"column" must be fully-qualified as table.column. "type" is one of:
- multi for text/enum columns (repeatable string values)
- date for date/datetime columns
- range for numeric columns
"label" is a short human-friendly name.
Reply with ONLY a JSON object of the form:
{"column": "sales.region", "type": "multi" | "date" | "range", "label": "Region"}
No markdown, no explanation."""


def router_user(user_input: str) -> str:
    return f"User request:\n{user_input}"


def filter_user(user_input: str, schema: str, dictionary: str) -> str:
    return (
        f"User request: {user_input}\n\n"
        f"Database schema:\n{schema}\n\n"
        f"Data dictionary:\n{dictionary or '(none provided)'}"
    )


def sql_gen_user(
    user_input: str,
    schema: str,
    dictionary: str,
    error: str | None = None,
    prior_sql: str | None = None,
) -> str:
    parts = [
        f"User request: {user_input}",
        f"Database schema:\n{schema}",
        f"Data dictionary:\n{dictionary or '(none provided)'}",
    ]
    if prior_sql:
        parts.append(f"Previous SQL attempt:\n{prior_sql}")
    if error:
        parts.append(f"The previous attempt failed with: {error}\nFix the SQL.")
    else:
        parts.append("Generate the SQL now.")
    return "\n\n".join(parts)


def chart_user(user_input: str, result_preview: str) -> str:
    return (
        f"User request: {user_input}\n\n"
        f"Query result (first rows):\n{result_preview}"
    )
