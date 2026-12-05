import type { ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { WidgetSpec } from "../types/widget";

const C = {
  grid: "var(--chart-grid)",
  axis: "var(--chart-axis)",
  legend: "var(--muted-foreground)",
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
        <div className="mb-1.5 border-b pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {String(label)}
        </div>
      )}
      {payload.map((entry, i) => (
        <div
          key={i}
          className="flex items-center justify-between gap-6 py-0.5"
        >
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ background: entry.color ?? "var(--border)" }}
            />
            <span className="text-xs">{String(entry.name ?? "")}</span>
          </span>
          <span className="text-xs font-medium tabular-nums text-foreground">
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

function formatCategoryTick(value: unknown): string {
  const s = String(value ?? "");
  return s.length > 22 ? `${s.slice(0, 21)}…` : s;
}

export interface WidgetData {
  widgets: Record<string, unknown>[];
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex h-full flex-col rounded-lg bg-card p-3">
      <h3 className="mb-2 text-sm font-semibold text-foreground">{title}</h3>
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

interface BarSegment {
  key: string;
  name: string;
}

/**
 * Resolve the bars to draw. Normally each configured series is one bar.
 * But when the query returns long format (one row per x-category *per*
 * group, e.g. year + gender + count) and a `stackBy` column is provided,
 * pivot those group values into one column each so they stack (or group)
 * under a single x-axis tick instead of repeating it.
 */
function resolveBars(
  widget: WidgetSpec,
  data: Record<string, unknown>[],
): { rows: Record<string, unknown>[]; bars: BarSegment[] } {
  const xKey = XAxisKey(widget);
  const series = Series(widget);
  const stacked =
    widget.type === "stacked-bar" || widget.type === "hbar-stacked";
  let stackBy =
    series.find((s) => s.stackBy)?.stackBy ?? widget.recharts_config.stackBy;

  const keys = data[0] ? Object.keys(data[0]) : [];
  const numericKeys = keys.filter(
    (k) => typeof data[0][k] === "number" && k !== xKey,
  );

  // Self-heal: older edits dropped stackBy from long-format widgets. When the
  // x axis repeats and there is a non-numeric group column, recover it so a
  // chart can be reverted to stacked without regenerating.
  if (stacked && !stackBy && data.length > 0) {
    const seen = new Set<string>();
    let duplicateX = false;
    for (const row of data) {
      const key = String(row[xKey] ?? "");
      if (seen.has(key)) {
        duplicateX = true;
        break;
      }
      seen.add(key);
    }
    const groupKey = keys.find(
      (k) => k !== xKey && typeof data[0][k] !== "number",
    );
    if (duplicateX && groupKey) stackBy = groupKey;
  }

  const isLongFormat =
    !!stackBy && data.length > 0 && data[0][stackBy] !== undefined;

  if (!stackBy || !isLongFormat) {
    return {
      rows: data,
      bars: series.map((s) => ({ key: s.dataKey, name: s.dataKey })),
    };
  }

  const configuredValueKey = series[0]?.dataKey;
  const valueKey =
    configuredValueKey && numericKeys.includes(configuredValueKey)
      ? configuredValueKey
      : (numericKeys[0] ?? unit(data));
  const groups: string[] = [];
  const buckets = new Map<string, Record<string, unknown>>();

  for (const row of data) {
    const xVal = row[xKey];
    const bucketKey = String(xVal ?? "");
    let bucket = buckets.get(bucketKey);
    if (!bucket) {
      bucket = { [xKey]: xVal };
      buckets.set(bucketKey, bucket);
    }
    const group = String(row[stackBy] ?? "");
    if (!groups.includes(group)) groups.push(group);
    const value = Number(row[valueKey] ?? 0);
    const prev = Number(bucket[group] ?? 0);
    bucket[group] = prev + (Number.isFinite(value) ? value : 0);
  }

  for (const bucket of buckets.values()) {
    for (const group of groups) {
      if (bucket[group] === undefined) bucket[group] = 0;
    }
  }

  return {
    rows: Array.from(buckets.values()),
    bars: groups.map((g) => ({ key: g, name: g })),
  };
}

function BarWidget({ widget, data }: { widget: WidgetSpec; data: Record<string, unknown>[] }) {
  const xKey = XAxisKey(widget);
  const stacked = widget.type === "stacked-bar" || widget.type === "hbar-stacked";
  const horizontal = widget.type === "hbar" || widget.type === "hbar-stacked";
  const { rows, bars } = resolveBars(widget, data);
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart
        data={rows}
        layout={horizontal ? "vertical" : "horizontal"}
        margin={{ top: 10, right: 20, bottom: 10, left: 0 }}
      >
        <CartesianGrid strokeDasharray="3 3" stroke={C.grid} />
        {horizontal ? (
          <>
            <XAxis
              type="number"
              stroke={C.axis}
              tick={{ fontSize: 11 }}
              tickFormatter={formatAxisTick}
            />
            <YAxis
              type="category"
              dataKey={xKey}
              stroke={C.axis}
              tick={{ fontSize: 11 }}
              tickFormatter={formatCategoryTick}
              width={Math.max(60, Math.min(140, (xKey.length + 4) * 8))}
            />
          </>
        ) : (
          <>
            <XAxis dataKey={xKey} stroke={C.axis} tick={{ fontSize: 11 }} />
            <YAxis
              stroke={C.axis}
              tick={{ fontSize: 11 }}
              tickFormatter={formatAxisTick}
              width={45}
            />
          </>
        )}
        <Tooltip
          content={<ChartTooltip />}
          cursor={{ fill: "var(--chart-shade-4)", fillOpacity: 0.08 }}
        />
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
      <table className="w-full text-sm text-foreground">
        <thead className="sticky top-0 bg-muted text-left">
          <tr>
            {columns.map((col) => (
              <th key={col} className="border-b-2 px-3 py-2 font-semibold capitalize" style={{ borderColor: "var(--dashboard-accent)" }}>{col}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, i) => (
            <tr key={i} className="odd:bg-muted">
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
      <div className="mt-1 text-sm text-muted-foreground">{String(data[0]?.[XAxisKey(widget)] ?? valueKey)}</div>
    </div>
  );
}

export function WidgetRenderer({ widget, data }: { widget: WidgetSpec; data: Record<string, unknown>[] }) {
  const inner = (() => {
    switch (widget.type) {
      case "bar":
      case "stacked-bar":
      case "hbar":
      case "hbar-stacked":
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
