import type { SeriesSpec, WidgetSpec } from "../../types/widget";

export type Row = Record<string, unknown>;

export function xAxisKeyOf(widget: WidgetSpec): string {
  return widget.recharts_config.xAxisKey ?? "";
}

export function seriesOf(widget: WidgetSpec): SeriesSpec[] {
  return widget.recharts_config.series ?? [];
}

/** First numeric column, falling back to the first column of any kind. */
export function defaultValueKey(data: Row[]): string {
  const first = data[0] ?? {};
  const keys = Object.keys(first);
  return keys.find((k) => typeof first[k] === "number") ?? keys[0] ?? "";
}

/** True when the same x-axis value appears on more than one row (long format). */
export function hasRepeatedX(data: Row[], xKey: string): boolean {
  if (!xKey) return false;
  const seen = new Set<string>();
  for (const row of data) {
    const v = String(row[xKey] ?? "");
    if (seen.has(v)) return true;
    seen.add(v);
  }
  return false;
}
