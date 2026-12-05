import { formatValue } from "../lib/charts/format";
import { CHART_COLORS } from "./chartTheme";

interface TooltipEntry {
  name?: string;
  value?: unknown;
  color?: string;
  dataKey?: string | number;
}

export function ChartTooltip({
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
        background: CHART_COLORS.tooltipBg,
        borderColor: CHART_COLORS.tooltipBorder,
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
        <div key={i} className="flex items-center justify-between gap-6 py-0.5">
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
