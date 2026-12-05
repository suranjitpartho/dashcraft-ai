import { useCallback, useMemo, useState } from "react";
import * as api from "../api/client";
import { DEFAULT_ACCENT_ID } from "../theme/dashboardAccents";
import type { Dashboard } from "../types/dashboard";
import type { FilterSpec } from "../types/filter";
import type { WidgetSpec } from "../types/widget";

/**
 * The active dashboard and everything persisted with it: widgets, filters,
 * and theme. All writes go through `persistWidgets` / `persistFilters` /
 * `setTheme`, which update local state first and then save the dashboard.
 */
export function useDashboards(setError: (message: string | null) => void) {
  const [dashboards, setDashboards] = useState<Dashboard[]>([]);
  const [activeDashboardId, setActiveDashboardId] = useState<number | null>(null);
  const [widgets, setWidgets] = useState<WidgetSpec[]>([]);
  const [filters, setFilters] = useState<FilterSpec[]>([]);
  const [theme, setThemeState] = useState<string>(DEFAULT_ACCENT_ID);

  const activeDashboard = useMemo(
    () => dashboards.find((d) => d.id === activeDashboardId),
    [dashboards, activeDashboardId],
  );

  const activeConnectionId = useMemo(
    () => activeDashboard?.connection_id ?? null,
    [activeDashboard],
  );

  const loadBoard = useCallback((board: Dashboard) => {
    setActiveDashboardId(board.id);
    setWidgets(board.widgets);
    setFilters(board.filters ?? []);
    setThemeState(board.theme);
  }, []);

  /** Pick the starting dashboard (id 1, else the first), creating one if none exist. */
  const hydrate = useCallback(
    async (list: Dashboard[]) => {
      let boards = list;
      let selected = boards.find((d) => d.id === 1) ?? boards[0];
      if (!selected) {
        selected = await api.createDashboard({ name: "Main Dashboard" });
        boards = [selected];
      }
      setDashboards(boards);
      loadBoard(selected);
    },
    [loadBoard],
  );

  const patchDashboardEntry = useCallback((id: number, patch: Partial<Dashboard>) => {
    setDashboards((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  }, []);

  const persistWidgets = useCallback(
    (next: WidgetSpec[]) => {
      setWidgets(next);
      if (activeDashboardId === null) return;
      api
        .saveDashboard(activeDashboardId, { widgets: next })
        .then((updated) =>
          patchDashboardEntry(activeDashboardId, { widgets: next, updated_at: updated.updated_at }),
        )
        .catch((err) => setError(String(err)));
    },
    [activeDashboardId, patchDashboardEntry, setError],
  );

  const persistFilters = useCallback(
    (next: FilterSpec[]) => {
      setFilters(next);
      if (activeDashboardId === null) return;
      api
        .saveDashboard(activeDashboardId, { filters: next })
        .then(() => {})
        .catch((err) => setError(String(err)));
    },
    [activeDashboardId, setError],
  );

  const setTheme = useCallback(
    (themeId: string) => {
      setThemeState(themeId);
      if (activeDashboardId === null) return;
      api
        .saveDashboard(activeDashboardId, { theme: themeId })
        .then((updated) =>
          patchDashboardEntry(activeDashboardId, { theme: themeId, updated_at: updated.updated_at }),
        )
        .catch((err) => setError(String(err)));
    },
    [activeDashboardId, patchDashboardEntry, setError],
  );

  const selectDashboard = useCallback(
    (id: number) => {
      const board = dashboards.find((d) => d.id === id);
      if (board) loadBoard(board);
    },
    [dashboards, loadBoard],
  );

  const createDashboard = useCallback(
    async (name: string, connectionId: number) => {
      try {
        const created = await api.createDashboard({
          name: name || "Untitled",
          connection_id: connectionId,
        });
        setDashboards((prev) => [...prev, created]);
        loadBoard(created);
      } catch (err) {
        setError(String(err));
      }
    },
    [loadBoard, setError],
  );

  const renameDashboard = useCallback(
    (name: string) => {
      const clean = name.trim();
      if (!clean || activeDashboardId === null) return;
      api
        .saveDashboard(activeDashboardId, { name: clean })
        .then((updated) =>
          patchDashboardEntry(activeDashboardId, { name: clean, updated_at: updated.updated_at }),
        )
        .catch((err) => setError(String(err)));
    },
    [activeDashboardId, patchDashboardEntry, setError],
  );

  const deleteDashboard = useCallback(
    (id: number) => {
      if (dashboards.length <= 1) {
        setError("Cannot delete the last dashboard.");
        return;
      }
      api
        .deleteDashboard(id)
        .then(() => {
          const remaining = dashboards.filter((d) => d.id !== id);
          setDashboards(remaining);
          if (activeDashboardId === id) loadBoard(remaining[0]);
        })
        .catch((err) => setError(String(err)));
    },
    [activeDashboardId, dashboards, loadBoard, setError],
  );

  const publishActive = useCallback(async (): Promise<string | null> => {
    if (activeDashboardId === null) return null;
    try {
      const { slug } = await api.publishDashboard(activeDashboardId);
      patchDashboardEntry(activeDashboardId, { slug, is_published: true });
      const base = (import.meta.env.VITE_PUBLIC_BASE_URL ?? window.location.origin)
        .toString()
        .replace(/\/$/, "");
      return `${base}/p/${slug}`;
    } catch (err) {
      setError(String(err));
      return null;
    }
  }, [activeDashboardId, patchDashboardEntry, setError]);

  const unpublishActive = useCallback(async (): Promise<void> => {
    if (activeDashboardId === null) return;
    try {
      await api.unpublishDashboard(activeDashboardId);
      patchDashboardEntry(activeDashboardId, { slug: null, is_published: false });
    } catch (err) {
      setError(String(err));
    }
  }, [activeDashboardId, patchDashboardEntry, setError]);

  return {
    dashboards,
    activeDashboardId,
    activeDashboard,
    activeConnectionId,
    widgets,
    filters,
    theme,
    hydrate,
    persistWidgets,
    persistFilters,
    setTheme,
    selectDashboard,
    createDashboard,
    renameDashboard,
    deleteDashboard,
    publishActive,
    unpublishActive,
  };
}
