import { useCallback } from "react";
import * as api from "../api/client";
import { filtersToQuery } from "../lib/filterQuery";
import type { FilterSpec } from "../types/filter";
import type { WidgetSpec } from "../types/widget";

interface Deps {
  activeConnectionId: number | null;
  widgets: WidgetSpec[];
  filters: FilterSpec[];
  persistWidgets: (next: WidgetSpec[]) => void;
  setBusy: (busy: boolean) => void;
  setError: (message: string | null) => void;
}

/** Re-run every widget's SQL, applying the given slicers server-side. */
export function useRefresh({
  activeConnectionId,
  widgets,
  filters,
  persistWidgets,
  setBusy,
  setError,
}: Deps) {
  const refetchWidgets = useCallback(
    async (activeFilters: FilterSpec[]): Promise<string> => {
      if (activeConnectionId === null) return "No database selected to refresh.";

      setBusy(true);
      setError(null);
      const query = filtersToQuery(activeFilters);
      const updated: WidgetSpec[] = [];
      const failures: string[] = [];

      for (const w of widgets) {
        if (!w.sql) {
          updated.push(w);
          continue;
        }
        try {
          const res =
            query.length > 0
              ? await api.runQueryFiltered(activeConnectionId, w.sql, query)
              : await api.runQuery(activeConnectionId, w.sql);
          updated.push({ ...w, data: res.rows });
        } catch (err) {
          failures.push(`${w.title} (${String(err)})`);
          updated.push(w);
        }
      }

      persistWidgets(updated);
      setBusy(false);
      const okCount = updated.length - failures.length;
      const base = `Refreshed ${okCount} widget${okCount === 1 ? "" : "s"}.`;
      return failures.length
        ? `${base} ${failures.length} failed: ${failures.join("; ")}.`
        : base;
    },
    [activeConnectionId, persistWidgets, setBusy, setError, widgets],
  );

  const refreshDashboard = useCallback(() => refetchWidgets(filters), [filters, refetchWidgets]);

  return { refetchWidgets, refreshDashboard };
}
