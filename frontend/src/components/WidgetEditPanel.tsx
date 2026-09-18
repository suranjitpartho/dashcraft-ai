import { useState } from "react";
import { useAppState } from "../context/AppState";
import { DASHBOARD_ACCENTS, getAccent } from "../theme/dashboardAccents";
import type { WidgetType, WidgetSpec } from "../types/widget";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "../components/ui/sheet";
import { Textarea } from "../components/ui/textarea";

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

  const isWidgetMode = drawer?.mode === "widget";
  const title = drawer ? (isWidgetMode ? "Edit widget" : "Dashboard theme") : "";

  return (
    <Sheet
      open={drawer !== null}
      onOpenChange={(open) => {
        if (!open) closeDrawer();
      }}
    >
      <SheetContent side="right" showCloseButton className="w-full p-6 sm:max-w-md">
        <SheetHeader className="p-0">
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>
            {isWidgetMode
              ? "Adjust the widget's rendering and query."
              : "All charts on this dashboard follow this accent."}
          </SheetDescription>
        </SheetHeader>

        {drawer?.mode === "widget" ? (
          <WidgetForm
            widgetId={drawer.widgetId}
            widgets={widgets}
            onSave={updateWidget}
            onClose={closeDrawer}
          />
        ) : drawer?.mode === "theme" ? (
          <ThemeForm theme={theme} setTheme={setTheme} />
        ) : null}
      </SheetContent>
    </Sheet>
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
    return <p className="text-sm text-muted-foreground">Widget no longer exists.</p>;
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

  return (
    <div className="space-y-3">
      <div>
        <Label>Title</Label>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>

      <div>
        <Label>Type</Label>
        <div className="flex flex-wrap gap-2 pt-1">
          {WIDGET_TYPES.map((t) => (
            <Button
              key={t}
              type="button"
              size="sm"
              variant={type === t ? "default" : "secondary"}
              onClick={() => setType(t)}
              className="capitalize"
            >
              {t}
            </Button>
          ))}
        </div>
      </div>

      <div>
        <Label>X-axis key</Label>
        <Input
          value={xAxis}
          onChange={(e) => setXAxis(e.target.value)}
          list="xaxis-options"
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
        <Label>Series (comma-separated data keys)</Label>
        <Input
          value={series}
          onChange={(e) => setSeries(e.target.value)}
          list="series-options"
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
        <Label>SQL</Label>
        <Textarea
          value={sql}
          onChange={(e) => setSql(e.target.value)}
          rows={5}
          className="font-mono"
        />
      </div>

      <div className="flex gap-2 pt-2">
        <Button type="button" onClick={save} className="flex-1">
          Save
        </Button>
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancel
        </Button>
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
      <p className="mb-3 text-sm text-muted-foreground">
        Pick an accent. All charts on this dashboard follow it — no per-widget
        color picking.
      </p>
      <div className="grid grid-cols-2 gap-2">
        {DASHBOARD_ACCENTS.map((acc) => {
          const selected = acc.id === current.id;
          return (
            <Button
              key={acc.id}
              type="button"
              variant={selected ? "outline" : "ghost"}
              size="sm"
              onClick={() => setTheme(acc.id)}
              className="justify-start gap-2 border"
            >
              <span
                className="h-4 w-4 shrink-0 rounded-full"
                style={accentStyle(acc.accent)}
              />
              <span className="truncate text-foreground">{acc.label}</span>
            </Button>
          );
        })}
      </div>
    </div>
  );
}