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
"type" must be one of: bar, stacked-bar, hbar, hbar-stacked, line, pie, table, stat.

Pick "type" from the user's words:
- "horizontal", "sideways", "left to right", "ranked as rows" → hbar
  (if they also want stacking/breakdown → hbar-stacked)
- "stacked", "breakdown of a total", "composition", "parts of a whole over x" → stacked-bar
- "horizontal stacked" / "stacked horizontal" → hbar-stacked
- a bare "bar" or an unspecified comparison chart → bar (vertical, grouped)
- stacked variants need 2 or more numeric series; if the request implies
  stacking but the result has only one numeric column, fall back to plain bar.
- "line"/"trend" → line; "pie"/"share of total" → pie; "table" → table; a single headline number → stat.

Shape the data before naming series:
- If each row is one category *per group* (long format, e.g. columns
  year + gender + count), stack the group column with "stackBy":
  {"type": "stacked-bar", "title": "Patients by Year and Gender",
   "xAxisKey": "year",
   "series": [{"dataKey": "patient_count", "stackBy": "gender"}]}
  "stackBy" is the column whose distinct values become the stacked segments
  and legend labels (Male/Female/Other). Never plot the raw long-format
  rows directly — that repeats each x-axis category.
- If the result is already wide (one numeric column per group, e.g.
  year + Male + Female), list each numeric column as its own series and
  omit "stackBy".
- For plain grouped bars (not stacked) the same "stackBy" rule applies so
  groups share one x-axis tick.

Reply with ONLY a JSON object of the form:
{
  "type": "bar",
  "title": "Monthly Revenue",
  "xAxisKey": "month",
  "series": [{"dataKey": "revenue", "color": "#8884d8"}]
}
For "stat", return a single value via "xAxisKey", and a "caption": a short
phrase saying what the number counts, using the period or filters from the
request and SQL (e.g. "patients in 2025"). Never include the number itself
in the caption. No markdown."""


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


def edit_block(widget: dict | None) -> str | None:
    """Describe an existing widget the user wants changed. Keeps unrequested parts."""
    if not widget:
        return None
    config = widget.get("recharts_config") or {}
    return (
        "You are EDITING an existing chart. Change only what the user asks for; "
        "keep everything else.\n"
        f"Current title: {widget.get('title', '')}\n"
        f"Current type: {widget.get('type', '')} "
        "(keep this type unless the user asks to change it)\n"
        f"Current SQL:\n{widget.get('sql', '')}\n"
        f"Current chart config: {config}"
    )


def sql_gen_user(
    user_input: str,
    schema: str,
    dictionary: str,
    error: str | None = None,
    prior_sql: str | None = None,
    edit_context: str | None = None,
) -> str:
    parts = [
        f"User request: {user_input}",
        f"Database schema:\n{schema}",
        f"Data dictionary:\n{dictionary or '(none provided)'}",
    ]
    if edit_context:
        parts.append(edit_context)
    if prior_sql:
        parts.append(f"Previous SQL attempt:\n{prior_sql}")
    if error:
        parts.append(f"The previous attempt failed with: {error}\nFix the SQL.")
    else:
        parts.append("Generate the SQL now.")
    return "\n\n".join(parts)


def chart_user(
    user_input: str, result_preview: str, edit_context: str | None = None
) -> str:
    parts = [f"User request: {user_input}"]
    if edit_context:
        parts.append(edit_context)
    parts.append(f"Query result (first rows):\n{result_preview}")
    return "\n\n".join(parts)
