import { useEffect, useState } from "react";
import { AppStateProvider, useAppState } from "./context/AppState";
import { ChatSidebar } from "./components/ChatSidebar";
import { DashboardCanvas } from "./components/DashboardCanvas";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";

function Workspace() {
  const { widgets, onLayoutChange, connections } = useAppState();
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

  return (
    <div className="flex h-screen bg-slate-950 text-slate-50">
      <ChatSidebar />
      <main className="flex-1 overflow-auto">
        <header className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <h1 className="text-xl font-bold tracking-tight">
            DashCraft{" "}
            <span className="text-indigo-400">AI</span>
          </h1>
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span>
              {connections.length
                ? `${connections.length} connection${connections.length === 1 ? "" : "s"}`
                : "No connections"}
            </span>
            <span
              className={`h-2 w-2 rounded-full ${
                apiStatus === "online"
                  ? "bg-emerald-500"
                  : apiStatus === "offline"
                    ? "bg-red-500"
                    : "bg-amber-500"
              }`}
            />
          </div>
        </header>
        <section className="p-6">
          {widgets.length === 0 ? (
            <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-800 text-slate-500">
              Ask the sidebar to add your first chart.
            </div>
          ) : (
            <DashboardCanvas widgets={widgets} onLayoutChange={onLayoutChange} />
          )}
        </section>
      </main>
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
