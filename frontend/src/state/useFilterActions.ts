import { useCallback, useEffect, useMemo, useRef } from "react";
import type { FilterSpec } from "../types/filter";

const FILTER_REFRESH_DELAY_MS = 350;

interface Deps {
  filters: FilterSpec[];
  persistFilters: (next: FilterSpec[]) => void;
  refetchWidgets: (filters: FilterSpec[]) => Promise<string>;
}

/**
 * Slicer CRUD plus debounced refetch. Changing a slicer's values persists the
 * filter list, then reruns every widget after a short pause so rapid edits
 * (typing, dragging a range) send a single request.
 */
export function useFilterActions({ filters, persistFilters, refetchWidgets }: Deps) {
  const refreshTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (refreshTimer.current !== null) window.clearTimeout(refreshTimer.current);
    };
  }, []);

  const scheduleRefetch = useCallback(
    (next: FilterSpec[]) => {
      if (refreshTimer.current !== null) window.clearTimeout(refreshTimer.current);
      refreshTimer.current = window.setTimeout(() => {
        void refetchWidgets(next);
      }, FILTER_REFRESH_DELAY_MS);
    },
    [refetchWidgets],
  );

  const addFilter = useCallback(
    (filter: FilterSpec) => persistFilters([...filters, filter]),
    [filters, persistFilters],
  );

  const updateFilter = useCallback(
    (id: string, patch: Partial<FilterSpec>) => {
      persistFilters(filters.map((f) => (f.id === id ? { ...f, ...patch } : f)));
    },
    [filters, persistFilters],
  );

  const removeFilter = useCallback(
    (id: string) => persistFilters(filters.filter((f) => f.id !== id)),
    [filters, persistFilters],
  );

  const setFilterValues = useCallback(
    (id: string, values: (string | number)[]) => {
      const next = filters.map((f) => (f.id === id ? { ...f, values } : f));
      persistFilters(next);
      scheduleRefetch(next);
    },
    [filters, persistFilters, scheduleRefetch],
  );

  const clearFilterValues = useCallback(() => {
    const next = filters.map((f) => ({ ...f, values: [] }));
    persistFilters(next);
    scheduleRefetch(next);
  }, [filters, persistFilters, scheduleRefetch]);

  const filterValues = useMemo(() => {
    const map: Record<string, (string | number)[]> = {};
    filters.forEach((f) => {
      map[f.id] = f.values ?? [];
    });
    return map;
  }, [filters]);

  return {
    addFilter,
    updateFilter,
    removeFilter,
    setFilterValues,
    clearFilterValues,
    filterValues,
  };
}
