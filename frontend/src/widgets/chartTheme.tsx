export const CHART_COLORS = {
  grid: "var(--chart-grid)",
  axis: "var(--chart-axis)",
  legend: "var(--muted-foreground)",
  tooltipBg: "var(--chart-tooltip-bg)",
  tooltipBorder: "var(--chart-tooltip-border)",
} as const;

export const SHADES = [
  "var(--chart-shade-4)", // main accent — always the first slice (like bars)
  "var(--chart-shade-2)",
  "var(--chart-shade-6)",
  "var(--chart-shade-1)",
  "var(--chart-shade-5)",
  "var(--chart-shade-0)",
  "var(--chart-shade-3)",
  "var(--chart-shade-7)",
];

export const SERIES = [
  "var(--chart-series-0)",
  "var(--chart-series-1)",
  "var(--chart-series-2)",
  "var(--chart-series-3)",
  "var(--chart-series-4)",
  "var(--chart-series-5)",
];

export const AXIS_TICK = { fontSize: 11 };

export const legendFormatter = (value: unknown) => (
  <span style={{ color: CHART_COLORS.legend, fontSize: 11 }}>{String(value)}</span>
);
