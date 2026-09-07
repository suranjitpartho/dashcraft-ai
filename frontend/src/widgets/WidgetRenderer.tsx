import type { ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { WidgetSpec } from "../types/widget";

const C = {
  grid: "var(--chart-grid)",
  axis: "var(--chart-axis)",
  legend: "var(--text-muted)",
  tooltipBg: "var(--chart-tooltip-bg)",
  tooltipBorder: "var(--chart-tooltip-border)",
};

const legendFormatter = (value: unknown) => (
  <span style={{ color: C.legend, fontSize: 11 }}>{String(value)}</span>
);

const SHADES = [
  "var(--chart-shade-4)", // main accent — always the first slice (like bars)
  "var(--chart-shade-2)",
  "var(--chart-shade-6)",
  "var(--chart-shade-1)",
  "var(--chart-shade-5)",
  "var(--chart-shade-0)",
  "var(--chart-shade-3)",
  "var(--chart-shade-7)",
];

const SERIES = [
  "var(--chart-series-0)",
  "var(--chart-series-1)",
  "var(--chart-series-2)",
  "var(--chart-series-3)",
  "var(--chart-series-4)",
  "var(--chart-series-5)",
];

interface TooltipEntry {
  name?: string;
  value?: unknown;
  color?: string;
  dataKey?: string | number;
}

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: unknown;
}) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div
      className="rounded-lg border px-3 py-2"
      style={{
        background: C.tooltipBg,
        borderColor: C.tooltipBorder,
        borderRadius: 8,
        boxShadow: "0 8px 24px rgba(0, 0, 0, 0.14)",
      }}
    >
      {label != null && String(label).length > 0 && (
        <div className="mb-1.5 border-b pb-1 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
          {String(label)}
        </div>
      )}
      {payload.map((entry, i) => (
        <div
          key={i}
          className="flex items-center justify-between gap-6 py-0.5"
        >
          <span className="flex items-center gap-1.5 text-text-muted">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ background: entry.color ?? "var(--border-strong)" }}
            />
            <span className="text-xs">{String(entry.name ?? "")}</span>
          </span>
          <span className="text-xs font-medium tabular-nums text-text-primary">
            {formatValue(entry.value)}
          </span>
        </div>
      ))}
    </div>
  );
}

function formatValue(value: unknown): string {
  if (typeof value === "number" && !Number.isInteger(value)) {
    return value.toFixed(2);
  }
  return String(value ?? "");
}

function formatAxisTick(value: unknown): string {
  const n = Number(value);
  if (Number.isFinite(n) && Math.abs(n) >= 1000) {
    const abs = Math.abs(n);
    const sign = n < 0 ? "-" : "";
    const suffix = abs >= 1e9 ? "B" : abs >= 1e6 ? "M" : abs >= 1e3 ? "k" : "";
    const scaled = abs >= 1e9 ? abs / 1e9 : abs >= 1e6 ? abs / 1e6 : abs / 1e3;
    const trimmed = Number.isInteger(scaled) ? scaled.toString() : scaled.toFixed(1);
    return `${sign}${trimmed}${suffix}`;
  }
  return formatValue(value);
}

export interface WidgetData {
  widgets: Record<string, unknown>[];
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex h-full flex-col rounded-lg bg-surface-raised p-3">
      <h3 className="mb-2 text-sm font-semibold text-text-primary">{title}</h3>
      <div className="min-h-0 flex-1">{children}</div>
    </div>
  );
}

function XAxisKey(widget: WidgetSpec) {
  return widget.recharts_config.xAxisKey ?? "";
}

function Series(widget: WidgetSpec) {
  return widget.recharts_config.series ?? [];
}

function unit(map: Record<string, unknown>[]): string | number {
  const keys = Object.keys(map[0] ?? {});
  const valueKeys = keys.filter((k) => typeof map[0][k] === "number");
  return valueKeys[0] ?? keys[0] ?? "";
}

function BarWidget({ widget, data }: { widget: WidgetSpec; data: Record<string, unknown>[] }) {
  const xKey = XAxisKey(widget);
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 10, right: 20, bottom: 10, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={C.grid} />
        <XAxis dataKey={xKey} stroke={C.axis} tick={{ fontSize: 11 }} />
        <YAxis stroke={C.axis} tick={{ fontSize: 11 }} tickFormatter={formatAxisTick} width={45} />
        <Tooltip
          content={<ChartTooltip />}
          cursor={{ fill: "var(--chart-shade-4)", fillOpacity: 0.08 }}
        />
        <Legend formatter={legendFormatter} iconSize={10} />
        {Series(widget).map((s, i) => (
          <Bar
            key={s.dataKey}
            dataKey={s.dataKey}
            fill={SERIES[i % SERIES.length]}
            radius={[4, 4, 0, 0]}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

function LineWidget({ widget, data }: { widget: WidgetSpec; data: Record<string, unknown>[] }) {
  const xKey = XAxisKey(widget);
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 10, right: 20, bottom: 10, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={C.grid} />
        <XAxis dataKey={xKey} stroke={C.axis} tick={{ fontSize: 11 }} />
        <YAxis stroke={C.axis} tick={{ fontSize: 11 }} tickFormatter={formatAxisTick} width={45} />
        <Tooltip content={<ChartTooltip />} />
        <Legend formatter={legendFormatter} iconSize={10} />
        {Series(widget).map((s, i) => (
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

function PieWidget({ widget, data }: { widget: WidgetSpec; data: Record<string, unknown>[] }) {
  const series = Series(widget);
  const valueKey = series[0]?.dataKey ?? unit(data);
  const nameKey = XAxisKey(widget) || (data[0] ? Object.keys(data[0]).find((k) => k !== valueKey) ?? valueKey : valueKey);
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

function TableWidget({ data }: { data: Record<string, unknown>[] }) {
  const columns = data.length ? Object.keys(data[0]) : [];
  return (
    <div className="h-full overflow-auto rounded-lg">
      <table className="w-full text-sm text-text-primary">
        <thead className="sticky top-0 bg-surface-nested text-left">
          <tr>
            {columns.map((col) => (
              <th key={col} className="border-b-2 px-3 py-2 font-semibold capitalize" style={{ borderColor: "var(--dashboard-accent)" }}>{col}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, i) => (
            <tr key={i} className="odd:bg-surface-nested">
              {columns.map((col) => (
                <td key={col} className="px-3 py-1.5">{formatValue(row[col])}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function StatWidget({ widget, data }: { widget: WidgetSpec; data: Record<string, unknown>[] }) {
  const series = Series(widget);
  const valueKey = series[0]?.dataKey ?? unit(data);
  const value = data[0]?.[valueKey];
  return (
    <div className="flex h-full flex-col items-center justify-center">
      <div
        className="text-3xl font-bold"
        style={{ color: "var(--dashboard-accent)" }}
      >
        {formatValue(value) || "—"}
      </div>
      <div className="mt-1 text-sm text-text-muted">{String(data[0]?.[XAxisKey(widget)] ?? valueKey)}</div>
    </div>
  );
}

export function WidgetRenderer({ widget, data }: { widget: WidgetSpec; data: Record<string, unknown>[] }) {
  const inner = (() => {
    switch (widget.type) {
      case "bar":
        return <BarWidget widget={widget} data={data} />;
      case "line":
        return <LineWidget widget={widget} data={data} />;
      case "pie":
        return <PieWidget widget={widget} data={data} />;
      case "table":
        return <TableWidget data={data} />;
      case "stat":
        return <StatWidget widget={widget} data={data} />;
      default:
        return <TableWidget data={data} />;
    }
  })();
  return <Card title={widget.title}>{inner}</Card>;
}
