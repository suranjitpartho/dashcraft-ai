import { useState } from "react";
import type { WidgetSpec, WidgetType } from "../../types/widget";
import { WIDGET_TYPES, typeCompatibility, typeReason } from "../../lib/charts/compatibility";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";

const WIDGET_TYPE_LABELS: Partial<Record<WidgetType, string>> = {
  "stacked-bar": "stacked bar",
  hbar: "horizontal bar",
  "hbar-stacked": "horizontal stacked",
};

export function WidgetForm({
  widget,
  onSave,
  onClose,
}: {
  widget: WidgetSpec;
  onSave: (id: string, patch: Partial<WidgetSpec>) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(widget.title);
  const [type, setType] = useState<WidgetType>(widget.type);
  const [xAxis, setXAxis] = useState(widget.recharts_config.xAxisKey ?? "");
  const [series, setSeries] = useState(
    (widget.recharts_config.series ?? []).map((s) => s.dataKey).join(", "),
  );
  const [sql, setSql] = useState(widget.sql ?? "");

  const row = widget.data?.[0] ?? {};
  const allKeys = Object.keys(row);
  const xKeyValue = xAxis.trim() || widget.recharts_config.xAxisKey;
  const numericKeys = allKeys.filter(
    (k) => typeof row[k] === "number" && k !== xKeyValue,
  );
  const allowed = typeCompatibility(widget, xKeyValue);

  const save = () => {
    const seriesKeys = series
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    // Keep stackBy, color, and any other config this form doesn't edit,
    // otherwise switching between stacked variants drops the stack.
    const prevSeries = widget.recharts_config.series ?? [];
    const nextSeries = seriesKeys.map((dataKey) => {
      const prev = prevSeries.find((s) => s.dataKey === dataKey);
      return prev ? { ...prev, dataKey } : { dataKey };
    });
    const nextTitle = title.trim() || widget.title;
    onSave(widget.id, {
      title: nextTitle,
      type,
      sql,
      recharts_config: {
        ...widget.recharts_config,
        type,
        title: nextTitle,
        xAxisKey: xAxis.trim() || undefined,
        series: nextSeries,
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
          {WIDGET_TYPES.map((t) => {
            const enabled = allowed[t];
            return (
              <Button
                key={t}
                type="button"
                size="sm"
                variant={type === t ? "default" : "secondary"}
                onClick={() => setType(t)}
                disabled={!enabled}
                title={enabled ? undefined : typeReason(t)}
                className="capitalize disabled:cursor-not-allowed disabled:opacity-40"
              >
                {WIDGET_TYPE_LABELS[t] ?? t}
              </Button>
            );
          })}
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
        {numericKeys.length > 0 && (
          <datalist id="series-options">
            {numericKeys.map((k) => (
              <option key={k} value={k} />
            ))}
          </datalist>
        )}
      </div>

      <div>
        <Label>SQL</Label>
        <Textarea value={sql} onChange={(e) => setSql(e.target.value)} rows={5} className="font-mono" />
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
