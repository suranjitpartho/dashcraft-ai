import type { WidgetSpec } from "../types/widget";
import { DashboardLayout } from "./DashboardLayout";

export function DashboardCanvas({
  widgets,
  onLayoutChange,
}: {
  widgets: WidgetSpec[];
  onLayoutChange: (widgets: WidgetSpec[]) => void;
}) {
  return (
    <DashboardLayout
      widgets={widgets}
      interactive
      onLayoutChange={onLayoutChange}
      empty={
        <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-border bg-surface-raised text-text-muted">
          Ask the sidebar to add your first chart.
        </div>
      }
    />
  );
}
