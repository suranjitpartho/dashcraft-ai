import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { WidgetSpec } from "../types/widget";
import { formatAxisTick, formatCategoryTick } from "../lib/charts/format";
import { xAxisKeyOf } from "../lib/charts/config";
import { isStackedType, resolveBars } from "../lib/charts/bars";
import { ChartTooltip } from "./ChartTooltip";
import { AXIS_TICK, CHART_COLORS, SERIES, legendFormatter } from "./chartTheme";

export function BarWidget({ widget, data }: { widget: WidgetSpec; data: Record<string, unknown>[] }) {
  const xKey = xAxisKeyOf(widget);
  const stacked = isStackedType(widget);
  const horizontal = widget.type === "hbar" || widget.type === "hbar-stacked";
  const { rows, bars } = resolveBars(widget, data);

  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart
        data={rows}
        layout={horizontal ? "vertical" : "horizontal"}
        margin={{ top: 10, right: 20, bottom: 10, left: 0 }}
      >
        <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
        {horizontal ? (
          <>
            <XAxis type="number" stroke={CHART_COLORS.axis} tick={AXIS_TICK} tickFormatter={formatAxisTick} />
            <YAxis
              type="category"
              dataKey={xKey}
              stroke={CHART_COLORS.axis}
              tick={AXIS_TICK}
              tickFormatter={formatCategoryTick}
              width={Math.max(60, Math.min(140, (xKey.length + 4) * 8))}
            />
          </>
        ) : (
          <>
            <XAxis dataKey={xKey} stroke={CHART_COLORS.axis} tick={AXIS_TICK} />
            <YAxis stroke={CHART_COLORS.axis} tick={AXIS_TICK} tickFormatter={formatAxisTick} width={45} />
          </>
        )}
        <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--chart-shade-4)", fillOpacity: 0.08 }} />
        <Legend formatter={legendFormatter} iconSize={10} />
        {bars.map((b, i) => (
          <Bar
            key={b.key}
            dataKey={b.key}
            name={b.name}
            fill={SERIES[i % SERIES.length]}
            stackId={stacked ? "stack" : undefined}
            radius={4}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
