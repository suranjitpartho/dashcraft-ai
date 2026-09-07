import { useState } from "react";
import { useAppState } from "../context/AppState";

export function DashboardSwitcher() {
  const {
    dashboards,
    activeDashboardId,
    activeDashboard,
    selectDashboard,
    publishActive,
    unpublishActive,
  } = useAppState();
  const [menuOpen, setMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const isPublished = activeDashboard?.is_published ?? false;
  const publishedUrl = activeDashboard?.slug
    ? `${
        (import.meta.env.VITE_PUBLIC_BASE_URL ?? window.location.origin)
          .toString()
          .replace(/\/$/, "")
      }/p/${activeDashboard.slug}`
    : null;

  const copyUrl = async () => {
    if (!publishedUrl) return;
    try {
      await navigator.clipboard.writeText(publishedUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard unavailable
    }
  };

  const togglePublish = async () => {
    if (isPublished) {
      await unpublishActive();
    } else {
      await publishActive();
    }
  };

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
        {isPublished && (
          <span className="rounded bg-success-bg px-1.5 py-0.5 text-[10px] font-bold uppercase text-success">
            Live
          </span>
        )}
        <span className="text-xs text-text-faint">▾</span>
      </button>

      {menuOpen && (
        <>
          <div
            className="fixed inset-0 z-30"
            onClick={() => setMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="absolute right-0 top-full z-40 mt-2 w-72 overflow-hidden rounded-xl border border-border bg-surface-raised shadow-2xl">
            <div className="border-b border-border px-3 py-2 text-xs uppercase tracking-wide text-text-muted">
              Dashboards
            </div>
            <div className="max-h-60 overflow-y-auto p-1">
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

            {activeDashboard && (
              <div className="border-t border-border p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-text-primary">
                    Public link
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      togglePublish();
                    }}
                    className={`rounded-lg px-2.5 py-1 text-[12px] font-semibold transition ${
                      isPublished
                        ? "bg-danger-bg text-danger hover:bg-danger-bg"
                        : "bg-accent text-accent-contrast hover:bg-accent-hover"
                    }`}
                  >
                    {isPublished ? "Unpublish" : "Publish"}
                  </button>
                </div>
                {isPublished && publishedUrl ? (
                  <div className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate rounded-lg border border-border bg-surface-nested px-2.5 py-1.5 text-[11px] text-text-muted">
                      {publishedUrl}
                    </span>
                    <button
                      type="button"
                      onClick={copyUrl}
                      className="shrink-0 rounded-lg border border-border bg-surface-nested px-2.5 py-1.5 text-[12px] font-semibold text-text-primary transition hover:bg-surface-hover"
                    >
                      {copied ? "Copied" : "Copy"}
                    </button>
                  </div>
                ) : (
                  <p className="text-[11px] text-text-faint">
                    Generate a shareable link to view this dashboard as a final
                    product.
                  </p>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
