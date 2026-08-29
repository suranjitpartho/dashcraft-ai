import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import * as api from "../api/client";
import { DEFAULT_DASHBOARD_ID } from "../types/dashboard";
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
  | null;

interface AppStateValue {
  connections: Connection[];
  activeConnectionId: number | null;
  setActiveConnectionId: (id: number) => void;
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
  const [activeConnectionId, setActiveConnectionId] = useState<number | null>(null);
  const [widgets, setWidgets] = useState<WidgetSpec[]>([]);
  const [theme, setThemeState] = useState<string>(DEFAULT_ACCENT_ID);
  const [drawer, setDrawer] = useState<DrawerState>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [connBusy, setConnBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .listConnections()
      .then((list) => {
        if (cancelled) return;
        setConnections(list);
        if (list.length) {
          setActiveConnectionId((current) => current ?? list[0].id);
        }
      })
      .catch((err) => setError(String(err)));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    api
      .getDashboard(DEFAULT_DASHBOARD_ID)
      .then((dashboard) => {
        if (cancelled) return;
        setWidgets(dashboard.widgets);
        setThemeState(dashboard.theme);
      })
      .catch((err) => setError(String(err)));
    return () => {
      cancelled = true;
    };
  }, []);

  const persistWidgets = useCallback((next: WidgetSpec[]) => {
    setWidgets(next);
    api
      .saveDashboard(DEFAULT_DASHBOARD_ID, { widgets: next })
      .catch((err) => setError(String(err)));
  }, []);

  const updateWidget = useCallback(
    (id: string, patch: Partial<WidgetSpec>) => {
      persistWidgets(
        widgets.map((w) => (w.id === id ? { ...w, ...patch } : w)),
      );
    },
    [persistWidgets, widgets],
  );

  const setTheme = useCallback((themeId: string) => {
    setThemeState(themeId);
    api
      .saveDashboard(DEFAULT_DASHBOARD_ID, { theme: themeId })
      .catch((err) => setError(String(err)));
  }, []);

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
      if (!text.trim() || busy) return;
      const trimmed = text.trim();
      setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
      setBusy(true);
      setError(null);
      try {
        const reply = await api.runAgentChat({
          connection_id: activeConnectionId ?? 0,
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
    [activeConnectionId, busy, persistWidgets, widgets],
  );

  const addConnection = useCallback(
    async (input: NewConnectionInput): Promise<Connection> => {
      setConnBusy(true);
      setError(null);
      try {
        const created = await api.createConnection(input);
        setConnections((prev) => [...prev, created]);
        setActiveConnectionId(created.id);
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

  const refreshDashboard = useCallback(async (): Promise<string> => {
    if (activeConnectionId === null) return "No database selected to refresh.";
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
      activeConnectionId,
      setActiveConnectionId,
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
      onLayoutChange,
      updateWidget,
      removeWidget,
      renameWidget,
      refreshDashboard,
      pushAssistant,
    }),
    [connections, activeConnectionId, widgets, theme, setTheme, drawer, openWidgetEdit, openThemeEdit, closeDrawer, messages, busy, connBusy, error, sendMessage, addConnection, testConnection, onLayoutChange, updateWidget, removeWidget, renameWidget, refreshDashboard, pushAssistant],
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
