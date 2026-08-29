import { AppStateProvider, useAppState } from "./context/AppState";
import { ChatSidebar } from "./components/ChatSidebar";
import { DashboardCanvas } from "./components/DashboardCanvas";
import { DashboardSwitcher } from "./components/DashboardSwitcher";
import { ThemeToggle } from "./components/ThemeToggle";
import { WidgetEditPanel } from "./components/WidgetEditPanel";
import { getAccent } from "./theme/dashboardAccents";

function Workspace() {
  const { widgets, onLayoutChange, theme, drawer } = useAppState();
  const accent = getAccent(theme);

  return (
    <div className="flex h-screen bg-surface text-text-primary">
      <ChatSidebar />
      <main className="flex-1 overflow-auto">
        <header className="flex items-center justify-between border-b border-border bg-surface px-4 py-2">
          <h1 className="text-lg font-bold tracking-tight">
            DashCraft{" "}
            <span className="text-accent">AI</span>
          </h1>
          <div className="flex items-center gap-3 text-xs text-text-muted">
            <DashboardSwitcher />
            <ThemeToggle />
          </div>
        </header>
        <section
          className="dashboard-scope p-6"
          style={{ ["--dashboard-accent" as string]: accent.accent }}
        >
          {widgets.length === 0 ? (
            <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-border bg-surface-raised text-text-muted">
              Ask the sidebar to add your first chart.
            </div>
          ) : (
            <DashboardCanvas widgets={widgets} onLayoutChange={onLayoutChange} />
          )}
        </section>
      </main>
      {drawer && <WidgetEditPanel />}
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
