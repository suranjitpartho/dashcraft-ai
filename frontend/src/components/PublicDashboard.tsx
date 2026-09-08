import { useEffect, useMemo, useState } from "react";
import { getPublishedDashboard, runQuery } from "../api/client";
import type { PublicDashboard } from "../types/dashboard";
import { getAccent } from "../theme/dashboardAccents";
import { DashboardLayout } from "./DashboardLayout";
import { ThemeToggle } from "./ThemeToggle";

export function PublicDashboard({ slug }: { slug: string }) {
  const [data, setData] = useState<PublicDashboard | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const published = await getPublishedDashboard(slug);
        if (cancelled) return;
        setData(published);
        if (published.connection_id != null) {
          const refreshed = await Promise.all(
            published.widgets.map(async (w) => {
              if (!w.sql) return w;
              try {
                const res = await runQuery(published.connection_id!, w.sql);
                return { ...w, data: res.rows };
              } catch {
                return w;
              }
            }),
          );
          if (!cancelled) {
            setData({ ...published, widgets: refreshed });
          }
        }
      } catch {
        if (!cancelled) setNotFound(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const accent = useMemo(
    () => (data ? getAccent(data.theme).accent : getAccent("indigo").accent),
    [data],
  );

  if (notFound) {
    return (
      <div className="flex h-screen items-center justify-center bg-canvas text-text-muted">
        Dashboard not found.
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex h-screen items-center justify-center bg-canvas text-text-muted">
        Loading…
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col bg-canvas">
      <header
        className="flex shrink-0 items-center justify-between border-b border-border bg-surface px-6 py-3"
        style={{ ["--dashboard-accent" as string]: accent }}
      >
        <h1 className="text-lg font-normal uppercase tracking-tight text-text-primary">
          {data.name}
        </h1>
        <ThemeToggle />
      </header>
      <main
        className="dashboard-scope flex-1 overflow-auto"
        style={{ ["--dashboard-accent" as string]: accent }}
      >
        <DashboardLayout widgets={data.widgets} interactive={false} />
      </main>
    </div>
  );
}
