import type { QueryFilter } from "../api/client";
import type { FilterSpec } from "../types/filter";

/** Active slicers → server query filters. Empty slicers are skipped. */
export function filtersToQuery(active: FilterSpec[]): QueryFilter[] {
  return active
    .filter((f) => (f.values ?? []).length > 0)
    .map((f) => ({
      column: f.column,
      op: f.type === "date" || f.type === "range" ? "date" : "in",
      values: f.values ?? [],
    }));
}
