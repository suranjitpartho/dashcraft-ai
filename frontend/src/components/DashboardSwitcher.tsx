import { useState } from "react";
import { useAppState } from "../context/AppState";

export function DashboardSwitcher() {
  const { dashboards, activeDashboardId, activeDashboard, selectDashboard } =
    useAppState();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setMenuOpen((o) => !o)}
        className="flex items-center gap-2 rounded-lg border border-border bg-surface-nested px-2.5 py-1.5 text-[13px] font-semibold text-text-primary transition hover:border-border-strong"
      >
        <span className="max-w-40 truncate">
          {activeDashboard?.name ?? "Dashboards"}
        </span>
        <span className="text-xs text-text-faint">▾</span>
      </button>

      {menuOpen && (
        <>
          <div
            className="fixed inset-0 z-30"
            onClick={() => setMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="absolute right-0 top-full z-40 mt-2 w-64 overflow-hidden rounded-xl border border-border bg-surface-raised shadow-2xl">
            <div className="border-b border-border px-3 py-2 text-xs uppercase tracking-wide text-text-muted">
              Dashboards
            </div>
            <div className="max-h-72 overflow-y-auto p-1">
              {dashboards.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    selectDashboard(d.id);
                    setMenuOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm ${
                    d.id === activeDashboardId
                      ? "bg-accent text-accent-contrast"
                      : "text-text-primary hover:bg-surface-hover"
                  }`}
                >
                  <span className="truncate">{d.name}</span>
                  {d.id === activeDashboardId && (
                    <span className="text-xs">✓</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
