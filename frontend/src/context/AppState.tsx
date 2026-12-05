import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import * as api from "../api/client";
import type { DataDictionary, Connection, NewConnectionInput } from "../types/connection";
import type { Dashboard } from "../types/dashboard";
import type { FilterSpec } from "../types/filter";
import type { WidgetSpec } from "../types/widget";
import { useChat } from "../state/useChat";
import { useConnections } from "../state/useConnections";
import { useDashboards } from "../state/useDashboards";
import { useFilterActions } from "../state/useFilterActions";
import { useRefresh } from "../state/useRefresh";
import { useWidgetActions } from "../state/useWidgetActions";
import type { ChatMessage, DrawerState, View } from "../state/types";

export type { ChatMessage, DrawerState, View } from "../state/types";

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
  filters: FilterSpec[];
  filterValues: Record<string, (string | number)[]>;
  addFilter: (filter: FilterSpec) => void;
  updateFilter: (id: string, patch: Partial<FilterSpec>) => void;
  removeFilter: (id: string) => void;
  setFilterValues: (id: string, values: (string | number)[]) => void;
  clearFilterValues: () => void;
  filteredWidgets: WidgetSpec[];
  drawer: DrawerState;
  openWidgetEdit: (widgetId: string) => void;
  openThemeEdit: () => void;
  closeDrawer: () => void;
  messages: ChatMessage[];
  busy: boolean;
  connBusy: boolean;
  error: string | null;
  sendMessage: (text: string, targetWidgetId?: string | null) => Promise<void>;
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
  const [view, setViewState] = useState<View>("canvas");
  const [drawer, setDrawer] = useState<DrawerState>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setView = useCallback((v: View) => setViewState(v), []);

  const connectionsState = useConnections(setError);
  const dashboards = useDashboards(setError);
  const { hydrate, persistWidgets, persistFilters, widgets, filters, activeConnectionId } = dashboards;
  const { setConnections } = connectionsState;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [conns, boards] = await Promise.all([api.listConnections(), api.listDashboards()]);
        if (cancelled) return;
        setConnections(conns);
        await hydrate(boards);
      } catch (err) {
        if (!cancelled) setError(String(err));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hydrate, setConnections]);

  const widgetActions = useWidgetActions({ widgets, persistWidgets });

  const refresh = useRefresh({
    activeConnectionId,
    widgets,
    filters,
    persistWidgets,
    setBusy,
    setError,
  });

  const filterActions = useFilterActions({
    filters,
    persistFilters,
    refetchWidgets: refresh.refetchWidgets,
  });

  const chat = useChat({
    activeDashboardId: dashboards.activeDashboardId,
    activeConnectionId,
    widgets,
    persistWidgets,
    addFilter: filterActions.addFilter,
    busy,
    setBusy,
    setError,
  });

  const openWidgetEdit = useCallback((widgetId: string) => setDrawer({ mode: "widget", widgetId }), []);
  const openThemeEdit = useCallback(() => setDrawer({ mode: "theme" }), []);
  const closeDrawer = useCallback(() => setDrawer(null), []);

  const value = useMemo<AppStateValue>(
    () => ({
      view,
      setView,
      connections: connectionsState.connections,
      dashboards: dashboards.dashboards,
      activeDashboardId: dashboards.activeDashboardId,
      activeDashboard: dashboards.activeDashboard,
      activeConnectionId,
      selectDashboard: dashboards.selectDashboard,
      dataConnectionId: connectionsState.dataConnectionId,
      selectDataConnection: connectionsState.selectDataConnection,
      createDashboard: dashboards.createDashboard,
      renameDashboard: dashboards.renameDashboard,
      deleteDashboard: dashboards.deleteDashboard,
      publishActive: dashboards.publishActive,
      unpublishActive: dashboards.unpublishActive,
      widgets,
      theme: dashboards.theme,
      setTheme: dashboards.setTheme,
      filters,
      filterValues: filterActions.filterValues,
      addFilter: filterActions.addFilter,
      updateFilter: filterActions.updateFilter,
      removeFilter: filterActions.removeFilter,
      setFilterValues: filterActions.setFilterValues,
      clearFilterValues: filterActions.clearFilterValues,
      // Widget data is the source of truth: filter changes refetch every widget
      // server-side, so rendered widgets equal the persisted ones.
      filteredWidgets: widgets,
      drawer,
      openWidgetEdit,
      openThemeEdit,
      closeDrawer,
      messages: chat.messages,
      busy,
      connBusy: connectionsState.connBusy,
      error,
      sendMessage: chat.sendMessage,
      addConnection: connectionsState.addConnection,
      testConnection: connectionsState.testConnection,
      saveConnection: connectionsState.saveConnection,
      onLayoutChange: widgetActions.onLayoutChange,
      updateWidget: widgetActions.updateWidget,
      removeWidget: widgetActions.removeWidget,
      renameWidget: widgetActions.renameWidget,
      refreshDashboard: refresh.refreshDashboard,
      pushAssistant: chat.pushAssistant,
    }),
    [
      view,
      setView,
      connectionsState,
      dashboards,
      activeConnectionId,
      widgets,
      filters,
      filterActions,
      drawer,
      openWidgetEdit,
      openThemeEdit,
      closeDrawer,
      chat,
      busy,
      error,
      widgetActions,
      refresh,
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
