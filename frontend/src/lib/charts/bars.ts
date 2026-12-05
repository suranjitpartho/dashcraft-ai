import type { WidgetSpec } from "../../types/widget";
import {
  defaultValueKey,
  hasRepeatedX,
  seriesOf,
  xAxisKeyOf,
  type Row,
} from "./config";

export interface BarSegment {
  key: string;
  name: string;
}

export function isStackedType(widget: WidgetSpec): boolean {
  return widget.type === "stacked-bar" || widget.type === "hbar-stacked";
}

/**
 * Find the long-format group column (e.g. "gender") that should split bars.
 * Uses the explicit `stackBy` when present; otherwise recovers it for stacked
 * widgets whose x-axis repeats, so older edits that dropped `stackBy` still
 * render stacked.
 */
export function detectStackBy(widget: WidgetSpec, data: Row[]): string | undefined {
  const explicit =
    seriesOf(widget).find((s) => s.stackBy)?.stackBy ??
    widget.recharts_config.stackBy;
  if (explicit || !isStackedType(widget) || data.length === 0) return explicit;

  const xKey = xAxisKeyOf(widget);
  if (!hasRepeatedX(data, xKey)) return undefined;
  const first = data[0];
  return Object.keys(first).find(
    (k) => k !== xKey && typeof first[k] !== "number",
  );
}

/**
 * Resolve the bars to draw. Normally each configured series is one bar.
 * For long-format data (one row per x-category *per* group) with a group
 * column, pivot the group values into one column each so they stack or group
 * under a single x-axis tick instead of repeating it.
 */
export function resolveBars(
  widget: WidgetSpec,
  data: Row[],
): { rows: Row[]; bars: BarSegment[] } {
  const xKey = xAxisKeyOf(widget);
  const series = seriesOf(widget);
  const stackBy = detectStackBy(widget, data);
  const isLongFormat = !!stackBy && data.length > 0 && data[0][stackBy] !== undefined;

  if (!stackBy || !isLongFormat) {
    return {
      rows: data,
      bars: series.map((s) => ({ key: s.dataKey, name: s.dataKey })),
    };
  }

  const first = data[0];
  const numericKeys = Object.keys(first).filter(
    (k) => typeof first[k] === "number" && k !== xKey,
  );
  const configuredValueKey = series[0]?.dataKey;
  const valueKey =
    configuredValueKey && numericKeys.includes(configuredValueKey)
      ? configuredValueKey
      : (numericKeys[0] ?? defaultValueKey(data));

  const groups: string[] = [];
  const buckets = new Map<string, Row>();
  for (const row of data) {
    const bucketKey = String(row[xKey] ?? "");
    let bucket = buckets.get(bucketKey);
    if (!bucket) {
      bucket = { [xKey]: row[xKey] };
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
