export type FilterType = "multi" | "date" | "range";

/**
 * A dashboard-level, column-bound slicer. Filters narrow every widget on the
 * canvas by a single column (industry pattern: Metabase / Grafana / Superset).
 *
 * ``column`` is the fully-qualified ``table.column`` from the connection
 * schema. When applied client-side to a widget's rows it matches on the
 * trailing (unqualified) column name so any widget that projects that column
 * narrows accordingly.
 */
export interface FilterSpec {
  id: string;
  column: string;
  label: string;
  type: FilterType;
  /** Selected values: multi → list; date → [from, to]; range → [min, max]. */
  values: (string | number)[];
}

export type FilterOperator = "in" | "between";
