import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { WidgetSpec } from "../types/widget";
import { defaultValueKey, seriesOf, xAxisKeyOf } from "../lib/charts/config";
import { ChartTooltip } from "./ChartTooltip";
import { SHADES, legendFormatter } from "./chartTheme";

export function PieWidget({ widget, data }: { widget: WidgetSpec; data: Record<string, unknown>[] }) {
  const valueKey = seriesOf(widget)[0]?.dataKey ?? defaultValueKey(data);
  const nameKey =
    xAxisKeyOf(widget) ||
    (data[0] ? Object.keys(data[0]).find((k) => k !== valueKey) ?? valueKey : valueKey);

  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Tooltip content={<ChartTooltip />} />
        <Legend formatter={legendFormatter} iconSize={10} />
        <Pie data={data} dataKey={valueKey} nameKey={nameKey} innerRadius={40} outerRadius={90} paddingAngle={2} stroke="none">
          {data.map((_, i) => (
            <Cell key={i} fill={SHADES[i % SHADES.length]} stroke="none" />
          ))}
        </Pie>
      </PieChart>
    </ResponsiveContainer>
  );
}
