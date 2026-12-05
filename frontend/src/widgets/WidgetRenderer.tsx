import type { WidgetSpec } from "../types/widget";
import { BarWidget } from "./BarWidget";
import { LineWidget } from "./LineWidget";
import { PieWidget } from "./PieWidget";
import { StatWidget } from "./StatWidget";
import { TableWidget } from "./TableWidget";
import { WidgetCard } from "./WidgetCard";

export function WidgetRenderer({ widget, data }: { widget: WidgetSpec; data: Record<string, unknown>[] }) {
  return (
    <WidgetCard title={widget.title}>
      <WidgetBody widget={widget} data={data} />
    </WidgetCard>
  );
}

function WidgetBody({ widget, data }: { widget: WidgetSpec; data: Record<string, unknown>[] }) {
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
    case "stat":
      return <StatWidget widget={widget} data={data} />;
    case "table":
    default:
      return <TableWidget data={data} />;
  }
}
