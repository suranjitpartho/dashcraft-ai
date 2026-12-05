import type { WidgetSpec } from "../types/widget";
import { formatValue } from "../lib/charts/format";
import { defaultValueKey, seriesOf, xAxisKeyOf } from "../lib/charts/config";

export function StatWidget({ widget, data }: { widget: WidgetSpec; data: Record<string, unknown>[] }) {
  const valueKey = seriesOf(widget)[0]?.dataKey ?? defaultValueKey(data);
  const value = data[0]?.[valueKey];
  return (
    <div className="flex h-full flex-col items-center justify-center">
      <div className="text-3xl font-bold" style={{ color: "var(--dashboard-accent)" }}>
        {formatValue(value) || "—"}
      </div>
      <div className="mt-1 text-sm text-muted-foreground">
        {String(data[0]?.[xAxisKeyOf(widget)] ?? valueKey)}
      </div>
    </div>
  );
}
