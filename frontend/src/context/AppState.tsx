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
import type {
  Connection,
  DataDictionary,
  NewConnectionInput,
} from "../types/connection";
import type { WidgetSpec } from "../types/widget";
import { DEFAULT_ACCENT_ID } from "../theme/dashboardAccents";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export type DrawerState =
  | { mode: "widget"; widgetId: string }
  | { mode: "theme" }
  | null;

export type View = "canvas" | "data";

interface AppStateValue {
  view: View;
  setView: (view: View) => void;
  connections: Connection[];
  dashboards: Dashboard[];
  activeDashboardId: number | null;
  activeDashboard: Dashboard | undefined;
  activeConnectionId: number | null;
  selectDashboard: (id: number) => void;
  dataConnectionId: number | null;
  selectDataConnection: (id: number) => void;
  createDashboard: (name: string, connectionId: number) => Promise<void>;
  renameDashboard: (name: string) => void;
  deleteDashboard: (id: number) => void;
  publishActive: () => Promise<string | null>;
  unpublishActive: () => Promise<void>;
  widgets: WidgetSpec[];
  theme: string;
  setTheme: (themeId: string) => void;
  drawer: DrawerState;
  openWidgetEdit: (widgetId: string) => void;
  openThemeEdit: () => void;
  closeDrawer: () => void;
  messages: ChatMessage[];
  busy: boolean;
  connBusy: boolean;
  error: string | null;
  sendMessage: (text: string) => Promise<void>;
  addConnection: (input: NewConnectionInput) => Promise<Connection>;
  testConnection: (id: number) => Promise<boolean>;
  saveConnection: (id: number, data_dictionary: DataDictionary | null) => Promise<void>;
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
  const [dataConnectionId, setDataConnectionId] = useState<number | null>(null);
  const [widgets, setWidgets] = useState<WidgetSpec[]>([]);
  const [theme, setThemeState] = useState<string>(DEFAULT_ACCENT_ID);
  const [drawer, setDrawer] = useState<DrawerState>(null);
  const [view, setViewState] = useState<View>("canvas");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [connBusy, setConnBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setView = useCallback((v: View) => setViewState(v), []);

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
              "This dashboard has no database. Create a new dashboard and choose a database connection.",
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

  const selectDataConnection = useCallback((id: number) => {
    setDataConnectionId(id);
  }, []);

  const createDashboard = useCallback(
    async (name: string, connectionId: number) => {
      try {
        const created = await api.createDashboard({
          name: name || "Untitled",
          connection_id: connectionId,
        });
        setDashboards((prev) => [...prev, created]);
        setActiveDashboardId(created.id);
        setWidgets(created.widgets);
        setThemeState(created.theme);
      } catch (err) {
        setError(String(err));
      }
    },
    [],
  );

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

  const publishActive = useCallback(async (): Promise<string | null> => {
    if (activeDashboardId === null) return null;
    try {
      const { slug } = await api.publishDashboard(activeDashboardId);
      patchDashboardEntry(activeDashboardId, { slug, is_published: true });
      const base = (
        import.meta.env.VITE_PUBLIC_BASE_URL ??
        window.location.origin
      ).toString().replace(/\/$/, "");
      return `${base}/p/${slug}`;
    } catch (err) {
      setError(String(err));
      return null;
    }
  }, [activeDashboardId, patchDashboardEntry]);

  const unpublishActive = useCallback(async (): Promise<void> => {
    if (activeDashboardId === null) return;
    try {
      await api.unpublishDashboard(activeDashboardId);
      patchDashboardEntry(activeDashboardId, { slug: null, is_published: false });
    } catch (err) {
      setError(String(err));
    }
  }, [activeDashboardId, patchDashboardEntry]);

  const saveConnection = useCallback(
    async (id: number, data_dictionary: DataDictionary | null) => {
      setConnBusy(true);
      setError(null);
      try {
        const updated = await api.saveConnection(id, { data_dictionary });
        setConnections((prev) =>
          prev.map((c) => (c.id === id ? updated : c)),
        );
      } catch (err) {
        setError(String(err));
      } finally {
        setConnBusy(false);
      }
    },
    [],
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
      view,
      setView,
      connections,
      dashboards,
      activeDashboardId,
      activeDashboard,
      activeConnectionId,
      selectDashboard,
      dataConnectionId,
      selectDataConnection,
      createDashboard,
      renameDashboard,
      deleteDashboard,
      publishActive,
      unpublishActive,
      widgets,
      theme,
      setTheme,
      drawer,
      openWidgetEdit,
      openThemeEdit,
      closeDrawer,
      messages,
      busy,
      connBusy,
      error,
      sendMessage,
      addConnection,
      testConnection,
      saveConnection,
      onLayoutChange,
      updateWidget,
      removeWidget,
      renameWidget,
      refreshDashboard,
      pushAssistant,
    }),
    [
      view,
      setView,
      connections,
      dashboards,
      activeDashboardId,
      activeDashboard,
      activeConnectionId,
      selectDashboard,
      dataConnectionId,
      selectDataConnection,
      createDashboard,
      renameDashboard,
      deleteDashboard,
      publishActive,
      unpublishActive,
      widgets,
      theme,
      setTheme,
      drawer,
      openWidgetEdit,
      openThemeEdit,
      closeDrawer,
      messages,
      busy,
      connBusy,
      error,
      sendMessage,
      addConnection,
      testConnection,
      saveConnection,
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
