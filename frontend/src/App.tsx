import { useEffect, useState } from "react";
import { AppStateProvider, useAppState } from "./context/AppState";
import { ChatSidebar } from "./components/ChatSidebar";
import { DashboardCanvas } from "./components/DashboardCanvas";
import { ThemeToggle } from "./components/ThemeToggle";
import { WidgetEditPanel } from "./components/WidgetEditPanel";
import { getAccent } from "./theme/dashboardAccents";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";

function Workspace() {
  const { widgets, onLayoutChange, connections, theme, drawer } = useAppState();
  const [apiStatus, setApiStatus] = useState<"checking" | "online" | "offline">(
    "checking",
  );

  useEffect(() => {
    fetch(`${API_BASE_URL}/health`)
      .then((res) => res.json())
      .then((data: { status?: string }) =>
        setApiStatus(data.status === "ok" ? "online" : "offline"),
      )
      .catch(() => setApiStatus("offline"));
  }, []);

  const accent = getAccent(theme);

  return (
    <div className="flex h-screen bg-surface text-text-primary">
      <ChatSidebar />
      <main className="flex-1 overflow-auto">
        <header className="flex items-center justify-between border-b border-border bg-surface px-6 py-4">
          <h1 className="text-xl font-bold tracking-tight">
            DashCraft{" "}
            <span className="text-accent">AI</span>
          </h1>
          <div className="flex items-center gap-3 text-xs text-text-muted">
            <span>
              {connections.length
                ? `${connections.length} connection${connections.length === 1 ? "" : "s"}`
                : "No connections"}
            </span>
            <span
              className={`h-2 w-2 rounded-full ${
                apiStatus === "online"
                  ? "bg-success"
                  : apiStatus === "offline"
                    ? "bg-danger"
                    : "bg-warning"
              }`}
            />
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
