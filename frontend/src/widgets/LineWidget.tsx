import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { WidgetSpec } from "../types/widget";
import { formatAxisTick } from "../lib/charts/format";
import { seriesOf, xAxisKeyOf } from "../lib/charts/config";
import { ChartTooltip } from "./ChartTooltip";
import { AXIS_TICK, CHART_COLORS, SERIES, legendFormatter } from "./chartTheme";

export function LineWidget({ widget, data }: { widget: WidgetSpec; data: Record<string, unknown>[] }) {
  const xKey = xAxisKeyOf(widget);
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 10, right: 20, bottom: 10, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
        <XAxis dataKey={xKey} stroke={CHART_COLORS.axis} tick={AXIS_TICK} />
        <YAxis stroke={CHART_COLORS.axis} tick={AXIS_TICK} tickFormatter={formatAxisTick} width={45} />
        <Tooltip content={<ChartTooltip />} />
        <Legend formatter={legendFormatter} iconSize={10} />
        {seriesOf(widget).map((s, i) => (
          <Line
            key={s.dataKey}
            type="monotone"
            dataKey={s.dataKey}
            stroke={SERIES[i % SERIES.length]}
            strokeWidth={2}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
