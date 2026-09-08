import { AppStateProvider, useAppState } from "./context/AppState";
import { ChatSidebar } from "./components/ChatSidebar";
import { DashboardCanvas } from "./components/DashboardCanvas";
import { DashboardSwitcher } from "./components/DashboardSwitcher";
import { DataSidebar } from "./components/DataSidebar";
import { DataView } from "./components/DataView";
import { ThemeToggle } from "./components/ThemeToggle";
import { WidgetEditPanel } from "./components/WidgetEditPanel";
import { FilterBar } from "./components/FilterBar";
import { getAccent } from "./theme/dashboardAccents";
import { Button } from "./components/ui/button";

const VIEWS = [
  {
    id: "canvas",
    label: "Canvas",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-4 w-4"
      >
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </svg>
    ),
  },
  {
    id: "data",
    label: "Data",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-4 w-4"
      >
        <ellipse cx="12" cy="5" rx="9" ry="3" />
        <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
        <path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3" />
      </svg>
    ),
  },
] as const;

function Workspace() {
  const {
    widgets,
    onLayoutChange,
    theme,
    view,
    setView,
    filteredWidgets,
    filters,
    filterValues,
    setFilterValues,
    clearFilterValues,
    activeConnectionId,
  } = useAppState();
  const accent = getAccent(theme);

  return (
    <div className="flex h-screen flex-col bg-surface text-text-primary">
      <header className="flex shrink-0 items-center justify-between border-b border-border bg-surface px-4 py-2">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-bold tracking-tight">
            DashCraft{" "}
            <span className="text-accent">AI</span>
          </h1>
          <nav className="ml-2 flex items-center gap-1 rounded-xl bg-surface-nested p-1">
            {VIEWS.map((v) => (
              <Button
                key={v.id}
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setView(v.id)}
                className={
                  view === v.id
                    ? "bg-accent-soft text-accent ring-1 ring-border-strong"
                    : "text-text-muted hover:text-text-primary"
                }
              >
                {v.icon}
                {v.label}
              </Button>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-3 text-xs text-text-muted">
          {view === "canvas" && <DashboardSwitcher />}
          <FilterBar
            filters={filters}
            values={filterValues}
            onChange={setFilterValues}
            onClearAll={clearFilterValues}
            connectionId={activeConnectionId}
          />
          <ThemeToggle />
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {view === "canvas" ? <ChatSidebar /> : <DataSidebar />}
        <main className="flex-1 overflow-auto bg-canvas">
          {view === "canvas" ? (
            <section
              className="dashboard-scope h-full p-6"
              style={{ ["--dashboard-accent" as string]: accent.accent }}
            >
              {widgets.length === 0 ? (
                <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-border bg-surface-raised text-text-muted">
                  Ask the sidebar to add your first chart.
                </div>
              ) : (
                <DashboardCanvas
                  widgets={filteredWidgets}
                  onLayoutChange={onLayoutChange}
                />
              )}
            </section>
          ) : (
            <DataView />
          )}
        </main>
      </div>
      <WidgetEditPanel />
    </div>
  );
}

function App() {
  return (
    <AppStateProvider>
      <Workspace />
    </AppStateProvider>
  );
}

export default App;
