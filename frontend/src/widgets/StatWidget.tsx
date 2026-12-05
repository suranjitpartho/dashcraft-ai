import type { WidgetSpec } from "../types/widget";
import { formatValue } from "../lib/charts/format";
import { defaultValueKey, seriesOf } from "../lib/charts/config";

export function StatWidget({ widget, data }: { widget: WidgetSpec; data: Record<string, unknown>[] }) {
  const valueKey = seriesOf(widget)[0]?.dataKey ?? defaultValueKey(data);
  const value = data[0]?.[valueKey];
  const caption = widget.recharts_config.caption?.trim();
  return (
    <div className="flex h-full flex-col items-center justify-center">
      <div className="text-3xl font-bold" style={{ color: "var(--dashboard-accent)" }}>
        {formatValue(value) || "—"}
      </div>
      {caption && <div className="mt-1 text-sm text-muted-foreground">{caption}</div>}
    </div>
  );
}
