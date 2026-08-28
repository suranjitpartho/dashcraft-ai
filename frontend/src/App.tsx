import { useEffect, useState } from "react";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";

type ApiStatus = "checking" | "online" | "offline";

const STATUS_STYLES: Record<ApiStatus, string> = {
  checking: "bg-slate-100 text-slate-500",
  online: "bg-emerald-100 text-emerald-700",
  offline: "bg-red-100 text-red-700",
};

const STATUS_LABELS: Record<ApiStatus, string> = {
  checking: "Connecting to API…",
  online: "API connected",
  offline: "API unreachable",
};

function App() {
  const [apiStatus, setApiStatus] = useState<ApiStatus>("checking");

  useEffect(() => {
    fetch(`${API_BASE_URL}/health`)
      .then((res) => res.json())
      .then((data: { status?: string }) =>
        setApiStatus(data.status === "ok" ? "online" : "offline"),
      )
      .catch(() => setApiStatus("offline"));
  }, []);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-slate-950 text-slate-50">
      <h1 className="text-4xl font-bold tracking-tight">
        DashCraft <span className="text-indigo-400">AI</span>
      </h1>
      <p className="max-w-md text-center text-slate-400">
        Describe your dashboard. Watch it build itself.
      </p>
      <span
        className={`rounded-full px-4 py-1.5 text-sm font-medium ${STATUS_STYLES[apiStatus]}`}
      >
        {STATUS_LABELS[apiStatus]}
      </span>
    </main>
  );
}

export default App;
