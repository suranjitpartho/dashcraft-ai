import { useEffect, useMemo, useRef, useState } from "react";
import {
  getPublishedDashboard,
  runQuery,
  runQueryFiltered,
  type QueryFilter,
} from "../api/client";
import type { PublicDashboard } from "../types/dashboard";
import { getAccent } from "../theme/dashboardAccents";
import { DashboardLayout } from "./DashboardLayout";
import { ThemeToggle } from "./ThemeToggle";
import { FilterBar, type FilterValues } from "./FilterBar";

export function PublicDashboard({ slug }: { slug: string }) {
  const [meta, setMeta] = useState<PublicDashboard | null>(null);
  const [widgets, setWidgets] = useState<PublicDashboard["widgets"]>([]);
  const [notFound, setNotFound] = useState(false);
const [filterValues, setFilterValues] = useState<FilterValues>({});
  const filterInteracted = useRef(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const published = await getPublishedDashboard(slug);
        if (cancelled) return;
        setMeta(published);
        setWidgets(published.widgets);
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
          if (!cancelled) setWidgets(refreshed);
        }
      } catch {
        if (!cancelled) setNotFound(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const activeFilters = useMemo<QueryFilter[]>(() => {
    const list: QueryFilter[] = [];
    (meta?.filters ?? []).forEach((f) => {
      const values = filterValues[f.id] ?? [];
      if (values.length === 0) return;
      list.push({
        column: f.column,
        op: f.type === "date" || f.type === "range" ? "date" : "in",
        values,
      });
    });
    return list;
  }, [meta, filterValues]);

  const connectionId = meta?.connection_id ?? null;

  useEffect(() => {
    if (connectionId == null) {
      return;
    }
    // Skip the duplicate plain refresh that already happens on first paint.
    if (activeFilters.length === 0 && !filterInteracted.current) {
      return;
    }
    let cancelled = false;
    void (async () => {
      const refreshed = await Promise.all(
        widgets.map(async (w) => {
          if (!w.sql) return w;
          try {
            const res = await runQueryFiltered(connectionId, w.sql, activeFilters);
            return { ...w, data: res.rows };
          } catch {
            return w;
          }
        }),
      );
      if (!cancelled) setWidgets(refreshed);
    })();
    return () => {
      cancelled = true;
    };
    // Refresh only when the filter selection changes, not when widgets swap.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectionId, activeFilters]);

  const accent = useMemo(
    () => (meta ? getAccent(meta.theme).accent : getAccent("indigo").accent),
    [meta],
  );

  if (notFound) {
    return (
      <div className="flex h-screen items-center justify-center bg-muted text-muted-foreground">
        Dashboard not found.
      </div>
    );
  }

  if (!meta) {
    return (
      <div className="flex h-screen items-center justify-center bg-muted text-muted-foreground">
        Loading…
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col bg-muted">
      <header
        className="flex shrink-0 items-center justify-between border-b border-border bg-background px-6 py-3"
        style={{ ["--dashboard-accent" as string]: accent }}
      >
        <h1 className="text-lg font-normal uppercase tracking-tight text-foreground">
          {meta.name}
        </h1>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          {meta.filters.length > 0 && (
            <FilterBar
              filters={meta.filters}
              values={filterValues}
              onChange={(id, values) => {
                filterInteracted.current = true;
                setFilterValues((prev) => ({ ...prev, [id]: values }));
              }}
              onClearAll={() => {
                filterInteracted.current = true;
                setFilterValues({});
              }}
              connectionId={meta.connection_id}
            />
          )}
        </div>
      </header>
      <main
        className="dashboard-scope flex-1 overflow-auto"
        style={{ ["--dashboard-accent" as string]: accent }}
      >
        <DashboardLayout widgets={widgets} interactive={false} />
      </main>
    </div>
  );
}