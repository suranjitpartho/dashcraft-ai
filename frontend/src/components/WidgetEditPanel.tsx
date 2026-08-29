import { useState } from "react";
import { useAppState } from "../context/AppState";
import { DASHBOARD_ACCENTS, getAccent } from "../theme/dashboardAccents";
import type { WidgetType, WidgetSpec } from "../types/widget";
import { ConnectionForm } from "./ConnectionForm";

const WIDGET_TYPES: WidgetType[] = ["bar", "line", "pie", "table", "stat"];

function accentStyle(hex: string): React.CSSProperties {
  return { background: hex };
}

export function WidgetEditPanel() {
  const {
    drawer,
    widgets,
    theme,
    setTheme,
    updateWidget,
    closeDrawer,
  } = useAppState();

  if (drawer === null) return null;

  const isWidgetMode = drawer.mode === "widget";
  const isThemeMode = drawer.mode === "theme";
  const title = isWidgetMode
    ? "Edit widget"
    : isThemeMode
      ? "Dashboard theme"
      : "Add database";

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/40"
        onClick={closeDrawer}
        aria-hidden="true"
      />
      <aside className="fixed right-0 top-0 z-50 h-full w-80 overflow-y-auto border-l border-border bg-surface-raised p-4 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold text-text-primary">{title}</h2>
          <button
            type="button"
            onClick={closeDrawer}
            className="rounded-lg px-2 py-1 text-sm text-text-muted hover:bg-surface-hover"
          >
            ✕
          </button>
        </div>

        {isWidgetMode ? (
          <WidgetForm
            widgetId={drawer.widgetId}
            widgets={widgets}
            onSave={updateWidget}
            onClose={closeDrawer}
          />
        ) : isThemeMode ? (
          <ThemeForm theme={theme} setTheme={setTheme} />
        ) : (
          <ConnectionForm />
        )}
      </aside>
    </>
  );
}

function WidgetForm({
  widgetId,
  widgets,
  onSave,
  onClose,
}: {
  widgetId: string;
  widgets: ReturnType<typeof useAppState>["widgets"];
  onSave: (id: string, patch: Partial<WidgetSpec>) => void;
  onClose: () => void;
}) {
  const widget = widgets.find((w) => w.id === widgetId);
  const [title, setTitle] = useState(widget?.title ?? "");
  const [type, setType] = useState<WidgetType>(widget?.type ?? "bar");
  const [xAxis, setXAxis] = useState(widget?.recharts_config.xAxisKey ?? "");
  const [series, setSeries] = useState(
    (widget?.recharts_config.series ?? []).map((s) => s.dataKey).join(", "),
  );
  const [sql, setSql] = useState(widget?.sql ?? "");

  if (!widget) {
    return <p className="text-sm text-text-muted">Widget no longer exists.</p>;
  }

  const dataKeys = (widget.data?.[0] ? Object.keys(widget.data[0]) : []).filter(
    (k) => typeof widget.data?.[0][k] === "number",
  );
  const allKeys = widget.data?.[0] ? Object.keys(widget.data[0]) : [];

  const save = () => {
    const seriesKeys = series
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    onSave(widget.id, {
      title: title.trim() || widget.title,
      type,
      sql,
      recharts_config: {
        type,
        title: title.trim() || widget.title,
        xAxisKey: xAxis.trim() || undefined,
        series: seriesKeys.map((dataKey) => ({ dataKey })),
      },
    });
    onClose();
  };

  const inputCls =
    "w-full rounded-lg border border-border bg-surface-nested px-2.5 py-1.5 text-[13px] text-text-primary outline-none focus:border-border-strong";

  return (
    <div className="space-y-3">
      <div>
        <label className="mb-1 block text-xs text-text-muted">Title</label>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={inputCls}
        />
      </div>

      <div>
        <label className="mb-1 block text-xs text-text-muted">Type</label>
        <div className="flex flex-wrap gap-2">
          {WIDGET_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setType(t)}
              className={`rounded-lg px-2.5 py-1 text-[13px] capitalize transition ${
                type === t
                  ? "bg-accent text-accent-contrast"
                  : "bg-surface-nested text-text-muted hover:bg-surface-hover"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs text-text-muted">
          X-axis key
        </label>
        <input
          value={xAxis}
          onChange={(e) => setXAxis(e.target.value)}
          list="xaxis-options"
          className={inputCls}
          placeholder="e.g. month"
        />
        {allKeys.length > 0 && (
          <datalist id="xaxis-options">
            {allKeys.map((k) => (
              <option key={k} value={k} />
            ))}
          </datalist>
        )}
      </div>

      <div>
        <label className="mb-1 block text-xs text-text-muted">
          Series (comma-separated data keys)
        </label>
        <input
          value={series}
          onChange={(e) => setSeries(e.target.value)}
          list="series-options"
          className={inputCls}
          placeholder="e.g. revenue, profit"
        />
        {dataKeys.length > 0 && (
          <datalist id="series-options">
            {dataKeys.map((k) => (
              <option key={k} value={k} />
            ))}
          </datalist>
        )}
      </div>

      <div>
        <label className="mb-1 block text-xs text-text-muted">SQL</label>
        <textarea
          value={sql}
          onChange={(e) => setSql(e.target.value)}
          rows={5}
          className={`${inputCls} resize-y font-mono`}
        />
      </div>

      <div className="flex gap-2 pt-2">
        <button
          type="button"
          onClick={save}
          className="flex-1 rounded-lg bg-accent px-3 py-1.5 text-[13px] font-semibold text-accent-contrast hover:bg-accent-hover"
        >
          Save
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-border px-3 py-1.5 text-[13px] text-text-muted hover:bg-surface-hover"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

function ThemeForm({
  theme,
  setTheme,
}: {
  theme: string;
  setTheme: (id: string) => void;
}) {
  const current = getAccent(theme);
  return (
    <div>
      <p className="mb-3 text-[13px] text-text-muted">
        Pick an accent. All charts on this dashboard follow it — no per-widget
        color picking.
      </p>
      <div className="grid grid-cols-2 gap-2">
        {DASHBOARD_ACCENTS.map((acc) => {
          const selected = acc.id === current.id;
          return (
            <button
              key={acc.id}
              type="button"
              onClick={() => setTheme(acc.id)}
              className={`flex items-center gap-2 rounded-lg border p-1.5 text-[13px] ${
                selected
                  ? "border-border-strong bg-surface-nested"
                  : "border-border hover:bg-surface-hover"
              }`}
            >
              <span
                className="h-4 w-4 shrink-0 rounded-full"
                style={accentStyle(acc.accent)}
              />
              <span className="truncate text-text-primary">{acc.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
