import type { WidgetSpec, WidgetType } from "../../types/widget";
import { hasRepeatedX, seriesOf, type Row } from "./config";

export const WIDGET_TYPES: WidgetType[] = [
  "bar",
  "stacked-bar",
  "hbar",
  "hbar-stacked",
  "line",
  "pie",
  "table",
  "stat",
];

export type TypeCompatibility = Record<WidgetType, boolean>;

/**
 * Which chart types make sense for a widget's data. Stacking needs a group
 * column or 2+ numeric series; line and pie misrepresent grouped data; stat
 * needs a single row. The widget's current type is always allowed so the user
 * is never trapped.
 */
export function typeCompatibility(
  widget: WidgetSpec,
  xKey: string | undefined = widget.recharts_config.xAxisKey,
): TypeCompatibility {
  const data: Row[] = widget.data ?? [];
  const first = data[0] ?? {};
  const numericKeys = Object.keys(first).filter(
    (k) => typeof first[k] === "number" && k !== xKey,
  );
  const configuredNumeric = seriesOf(widget).filter((s) =>
    numericKeys.includes(s.dataKey),
  ).length;
  const numericSeriesCount = Math.max(configuredNumeric, numericKeys.length);

  const stackBy =
    widget.recharts_config.stackBy ??
    seriesOf(widget).find((s) => s.stackBy)?.stackBy;
  const hasGroup = Boolean(stackBy) || hasRepeatedX(data, xKey ?? "");

  const allowed: TypeCompatibility = {
    bar: true,
    hbar: true,
    "stacked-bar": hasGroup || numericSeriesCount >= 2,
    "hbar-stacked": hasGroup || numericSeriesCount >= 2,
    line: !hasGroup,
    pie: !hasGroup && numericSeriesCount <= 1,
    table: true,
    stat: data.length === 1,
  };
  allowed[widget.type] = true;
  return allowed;
}

export function typeReason(t: WidgetType): string {
  if (t === "stacked-bar" || t === "hbar-stacked")
    return "Needs a group column or 2+ numeric series.";
  if (t === "line") return "Not available for stacked or grouped data.";
  if (t === "pie") return "Needs a single numeric series.";
  if (t === "stat") return "Only for a single-row result.";
  return "Not compatible with this widget's data.";
}
