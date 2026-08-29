import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import * as api from "../api/client";
import type { Dashboard } from "../types/dashboard";
import type { Connection, NewConnectionInput } from "../types/connection";
import type { WidgetSpec } from "../types/widget";
import { DEFAULT_ACCENT_ID } from "../theme/dashboardAccents";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export type DrawerState =
  | { mode: "widget"; widgetId: string }
  | { mode: "theme" }
  | { mode: "connect" }
  | null;

interface AppStateValue {
  connections: Connection[];
  dashboards: Dashboard[];
  activeDashboardId: number | null;
  activeDashboard: Dashboard | undefined;
  activeConnectionId: number | null;
  selectDashboard: (id: number) => void;
  createDashboard: (name?: string) => Promise<void>;
  renameDashboard: (name: string) => void;
  deleteDashboard: (id: number) => void;
  setDashboardConnection: (connectionId: number) => void;
  widgets: WidgetSpec[];
  theme: string;
  setTheme: (themeId: string) => void;
  drawer: DrawerState;
  openWidgetEdit: (widgetId: string) => void;
  openThemeEdit: () => void;
  openConnect: () => void;
  closeDrawer: () => void;
  messages: ChatMessage[];
  busy: boolean;
  connBusy: boolean;
  error: string | null;
  sendMessage: (text: string) => Promise<void>;
  addConnection: (input: NewConnectionInput) => Promise<Connection>;
  testConnection: (id: number) => Promise<boolean>;
  onLayoutChange: (widgets: WidgetSpec[]) => void;
  updateWidget: (id: string, patch: Partial<WidgetSpec>) => void;
  removeWidget: (id: string) => void;
  renameWidget: (id: string, title: string) => void;
  refreshDashboard: () => Promise<string>;
  pushAssistant: (text: string) => void;
}

const AppStateContext = createContext<AppStateValue | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [connections, setConnections] = useState<Connection[]>([]);
  const [dashboards, setDashboards] = useState<Dashboard[]>([]);
  const [activeDashboardId, setActiveDashboardId] = useState<number | null>(null);
  const [widgets, setWidgets] = useState<WidgetSpec[]>([]);
  const [theme, setThemeState] = useState<string>(DEFAULT_ACCENT_ID);
  const [drawer, setDrawer] = useState<DrawerState>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [connBusy, setConnBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [conns, boards] = await Promise.all([
          api.listConnections(),
          api.listDashboards(),
        ]);
        if (cancelled) return;
        setConnections(conns);
        let boardsArr = boards;
        let selected = boardsArr.find((d) => d.id === 1) ?? boardsArr[0];
        if (!selected) {
          selected = await api.createDashboard({ name: "Main Dashboard" });
          boardsArr = [selected];
        }
        if (cancelled) return;
        setDashboards(boardsArr);
        setActiveDashboardId(selected.id);
        setWidgets(selected.widgets);
        setThemeState(selected.theme);
      } catch (err) {
        if (!cancelled) setError(String(err));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const patchDashboardEntry = useCallback((id: number, patch: Partial<Dashboard>) => {
    setDashboards((prev) =>
      prev.map((d) => (d.id === id ? { ...d, ...patch } : d)),
    );
  }, []);

  const activeDashboard = useMemo(
    () => dashboards.find((d) => d.id === activeDashboardId),
    [dashboards, activeDashboardId],
  );

  const activeConnectionId = useMemo(
    () => activeDashboard?.connection_id ?? null,
    [activeDashboard],
  );

  const persistWidgets = useCallback(
    (next: WidgetSpec[]) => {
      setWidgets(next);
      if (activeDashboardId === null) return;
      api
        .saveDashboard(activeDashboardId, { widgets: next })
        .then((updated) =>
          patchDashboardEntry(activeDashboardId, {
            widgets: next,
            updated_at: updated.updated_at,
          }),
        )
        .catch((err) => setError(String(err)));
    },
    [activeDashboardId, patchDashboardEntry],
  );

  const updateWidget = useCallback(
    (id: string, patch: Partial<WidgetSpec>) => {
      persistWidgets(
        widgets.map((w) => (w.id === id ? { ...w, ...patch } : w)),
      );
    },
    [persistWidgets, widgets],
  );

  const setTheme = useCallback(
    (themeId: string) => {
      setThemeState(themeId);
      if (activeDashboardId === null) return;
      api
        .saveDashboard(activeDashboardId, { theme: themeId })
        .then((updated) =>
          patchDashboardEntry(activeDashboardId, {
            theme: themeId,
            updated_at: updated.updated_at,
          }),
        )
        .catch((err) => setError(String(err)));
    },
    [activeDashboardId, patchDashboardEntry],
  );

  const openWidgetEdit = useCallback((widgetId: string) => {
    setDrawer({ mode: "widget", widgetId });
  }, []);

  const openThemeEdit = useCallback(() => {
    setDrawer({ mode: "theme" });
  }, []);

  const openConnect = useCallback(() => {
    setDrawer({ mode: "connect" });
  }, []);

  const closeDrawer = useCallback(() => {
    setDrawer(null);
  }, []);

  const onLayoutChange = useCallback(
    (next: WidgetSpec[]) => {
      persistWidgets(next);
    },
    [persistWidgets],
  );

  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim() || busy || activeDashboardId === null) return;
      if (activeConnectionId === null) {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content:
              "This dashboard has no database yet. Use /connect to add one, then /use-db to assign it.",
          },
        ]);
        return;
      }
      const trimmed = text.trim();
      setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
      setBusy(true);
      setError(null);
      try {
        const reply = await api.runAgentChat({
          dashboard_id: activeDashboardId,
          input: trimmed,
          current_widgets: widgets,
        });
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: reply.reply },
        ]);
        if (reply.widget) {
          persistWidgets([...widgets, reply.widget]);
        }
      } catch (err) {
        setError(String(err));
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: `Something went wrong: ${String(err)}` },
        ]);
      } finally {
        setBusy(false);
      }
    },
    [activeDashboardId, activeConnectionId, busy, persistWidgets, widgets],
  );

  const addConnection = useCallback(
    async (input: NewConnectionInput): Promise<Connection> => {
      setConnBusy(true);
      setError(null);
      try {
        const created = await api.createConnection(input);
        setConnections((prev) => [...prev, created]);
        return created;
      } finally {
        setConnBusy(false);
      }
    },
    [],
  );

  const testConnection = useCallback(
    async (id: number): Promise<boolean> => {
      setConnBusy(true);
      setError(null);
      try {
        await api.testConnection(id);
        return true;
      } catch (err) {
        setError(String(err));
        return false;
      } finally {
        setConnBusy(false);
      }
    },
    [],
  );

  const removeWidget = useCallback(
    (id: string) => {
      persistWidgets(widgets.filter((w) => w.id !== id));
    },
    [persistWidgets, widgets],
  );

  const renameWidget = useCallback(
    (id: string, title: string) => {
      const clean = title.trim();
      if (!clean) return;
      updateWidget(id, { title: clean });
    },
    [updateWidget],
  );

  const selectDashboard = useCallback(
    (id: number) => {
      const board = dashboards.find((d) => d.id === id);
      if (!board) return;
      setActiveDashboardId(id);
      setWidgets(board.widgets);
      setThemeState(board.theme);
    },
    [dashboards],
  );

  const createDashboard = useCallback(async (name?: string) => {
    try {
      const created = await api.createDashboard({ name: name || "Untitled" });
      setDashboards((prev) => [...prev, created]);
      setActiveDashboardId(created.id);
      setWidgets(created.widgets);
      setThemeState(created.theme);
    } catch (err) {
      setError(String(err));
    }
  }, []);

  const renameDashboard = useCallback(
    (name: string) => {
      const clean = name.trim();
      if (!clean || activeDashboardId === null) return;
      api
        .saveDashboard(activeDashboardId, { name: clean })
        .then((updated) =>
          patchDashboardEntry(activeDashboardId, {
            name: clean,
            updated_at: updated.updated_at,
          }),
        )
        .catch((err) => setError(String(err)));
    },
    [activeDashboardId, patchDashboardEntry],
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
          if (activeDashboardId === id) {
            const next = remaining[0];
            setActiveDashboardId(next.id);
            setWidgets(next.widgets);
            setThemeState(next.theme);
          }
        })
        .catch((err) => setError(String(err)));
    },
    [activeDashboardId, dashboards],
  );

  const setDashboardConnection = useCallback(
    (connectionId: number) => {
      if (activeDashboardId === null) return;
      api
        .saveDashboard(activeDashboardId, { connection_id: connectionId })
        .then((updated) =>
          patchDashboardEntry(activeDashboardId, {
            connection_id: connectionId,
            updated_at: updated.updated_at,
          }),
        )
        .catch((err) => setError(String(err)));
    },
    [activeDashboardId, patchDashboardEntry],
  );

  const refreshDashboard = useCallback(async (): Promise<string> => {
    if (activeConnectionId === null) {
      return "No database selected to refresh.";
    }
    setBusy(true);
    setError(null);
    const updated: WidgetSpec[] = [];
    const failures: string[] = [];
    for (const w of widgets) {
      if (!w.sql) {
        updated.push(w);
        continue;
      }
      try {
        const res = await api.runQuery(activeConnectionId, w.sql);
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
  }, [activeConnectionId, persistWidgets, widgets]);

  const pushAssistant = useCallback((text: string) => {
    setMessages((prev) => [...prev, { role: "assistant", content: text }]);
  }, []);

  const value = useMemo<AppStateValue>(
    () => ({
      connections,
      dashboards,
      activeDashboardId,
      activeDashboard,
      activeConnectionId,
      selectDashboard,
      createDashboard,
      renameDashboard,
      deleteDashboard,
      setDashboardConnection,
      widgets,
      theme,
      setTheme,
      drawer,
      openWidgetEdit,
      openThemeEdit,
      openConnect,
      closeDrawer,
      messages,
      busy,
      connBusy,
      error,
      sendMessage,
      addConnection,
      testConnection,
      onLayoutChange,
      updateWidget,
      removeWidget,
      renameWidget,
      refreshDashboard,
      pushAssistant,
    }),
    [
      connections,
      dashboards,
      activeDashboardId,
      activeDashboard,
      activeConnectionId,
      selectDashboard,
      createDashboard,
      renameDashboard,
      deleteDashboard,
      setDashboardConnection,
      widgets,
      theme,
      setTheme,
      drawer,
      openWidgetEdit,
      openThemeEdit,
      openConnect,
      closeDrawer,
      messages,
      busy,
      connBusy,
      error,
      sendMessage,
      addConnection,
      testConnection,
      onLayoutChange,
      updateWidget,
      removeWidget,
      renameWidget,
      refreshDashboard,
      pushAssistant,
    ],
  );

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppStateValue {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error("useAppState must be used within an AppStateProvider");
  }
  return ctx;
}
