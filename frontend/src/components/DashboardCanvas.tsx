import RGL, { type Layout } from "react-grid-layout";
import "react-grid-layout/css/styles.css";
import type { WidgetSpec } from "../types/widget";
import { WidgetRenderer } from "../widgets/WidgetRenderer";

const ResponsiveGridLayout = RGL.WidthProvider(RGL.Responsive);

function applyPosition(
  widgets: WidgetSpec[],
  layout: Layout[],
): WidgetSpec[] {
  const positions = new Map<string, Layout>();
  layout.forEach((l) => positions.set(l.i, l));
  return widgets.map((w) => {
    const pos = positions.get(w.id);
    if (!pos) return w;
    return {
      ...w,
      layout: { x: pos.x, y: pos.y, w: pos.w, h: pos.h },
    };
  });
}

export function DashboardCanvas({
  widgets,
  onLayoutChange,
}: {
  widgets: WidgetSpec[];
  onLayoutChange: (widgets: WidgetSpec[]) => void;
}) {
  const layouts = {
    lg: widgets.map(
      (w): Layout => ({
        i: w.id,
        x: w.layout.x,
        y: w.layout.y,
        w: w.layout.w,
        h: w.layout.h,
      }),
    ),
  };

  return (
    <ResponsiveGridLayout
      className="layout"
      layouts={layouts}
      breakpoints={{ lg: 1200, md: 996, sm: 768 }}
      cols={{ lg: 12, md: 10, sm: 6 }}
      rowHeight={60}
      margin={[16, 16]}
      draggableHandle=".drag-handle"
      onDragStop={(layout: Layout[]) =>
        onLayoutChange(applyPosition(widgets, layout))
      }
      onResizeStop={(layout: Layout[]) =>
        onLayoutChange(applyPosition(widgets, layout))
      }
    >
      {widgets.map((widget) => (
        <div key={widget.id} className="relative h-full">
          <div className="drag-handle absolute left-0 right-0 top-0 z-10 flex h-5 cursor-move items-center justify-center gap-0.5 rounded-t-lg">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="h-0.5 w-0.5 rounded-full bg-border-strong"
              />
            ))}
          </div>
          <WidgetRenderer widget={widget} data={widget.data ?? []} />
        </div>
      ))}
    </ResponsiveGridLayout>
  );
}
