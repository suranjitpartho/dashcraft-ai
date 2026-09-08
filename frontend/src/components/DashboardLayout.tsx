import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import RGL, { type Layout } from "react-grid-layout";
import "react-grid-layout/css/styles.css";
import { useMediaQuery } from "../hooks/useMediaQuery";
import type { WidgetSpec } from "../types/widget";
import { WidgetRenderer } from "../widgets/WidgetRenderer";

const PORTRAIT_QUERY = "(max-width: 767px)";
/**
 * The public (render-only) canvas is a fixed-natural-width stage that is
 * centered on the viewport, so wide screens show balanced side gutters rather
 * than edge-to-edge content. It only scales DOWN when the viewport is narrower
 * than the cap, so laptop and monitor layouts both keep left/right margins.
 */
const PUBLIC_CANVAS_WIDTH = 1280;
const REFERENCE_WIDTH = 1440;

const rowHeight = 60;
const margin: [number, number] = [16, 16];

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

/**
 * Interactive editor grid: proven WidthProvider(Responsive) single-12-col
 * path scaled by width/REFERENCE_WIDTH. Only rowHeight/margin are scaled
 * plus each widget's chart content via an inner transform — the widget
 * chrome (drag handle + resize grip) stays untransformed, so drag/resize
 * math remains 1:1.
 */
function EditableGrid({
  widgets,
  onLayoutChange,
}: {
  widgets: WidgetSpec[];
  onLayoutChange: (widgets: WidgetSpec[]) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState(REFERENCE_WIDTH);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () =>
      setContainerWidth(el.clientWidth || REFERENCE_WIDTH);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const scale = Math.min(containerWidth, REFERENCE_WIDTH) / REFERENCE_WIDTH;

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
    <div ref={containerRef} className="h-full w-full">
      <ResponsiveGridLayout
        className="layout"
        layouts={layouts}
        breakpoints={{ lg: 1200 }}
        cols={{ lg: 12 }}
        rowHeight={rowHeight * scale}
        margin={[margin[0] * scale, margin[1] * scale]}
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
            <div
              style={
                scale !== 1
                  ? {
                      width: `${100 / scale}%`,
                      height: `${100 / scale}%`,
                      transform: `scale(${scale})`,
                      transformOrigin: "top left",
                    }
                  : { width: "100%", height: "100%" }
              }
            >
              <WidgetRenderer widget={widget} data={widget.data ?? []} />
            </div>
          </div>
        ))}
      </ResponsiveGridLayout>
    </div>
  );
}

/**
 * Render-only (public) grid: fixed 1440px reference stage wrapped in a
 * scale-to-fit so the authored proportions hold on any landscape screen.
 * Non-interactive, so the CSS transform never interferes with drag math.
 */
function StaticScaledGrid({ widgets }: { widgets: WidgetSpec[] }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState(REFERENCE_WIDTH);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () =>
      setContainerWidth(el.clientWidth || REFERENCE_WIDTH);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const layout = widgets.map(
    (w): Layout => ({
      i: w.id,
      x: w.layout.x,
      y: w.layout.y,
      w: w.layout.w,
      h: w.layout.h,
    }),
  );
  const maxBottom = widgets.reduce(
    (m, w) => Math.max(m, w.layout.y + w.layout.h),
    0,
  );
  const gridHeight =
    maxBottom * rowHeight +
    Math.max(0, maxBottom - 1) * margin[1] +
    margin[1] * 2;
  // Scale the natural canvas down only when the viewport can't hold it at
  // full width; never scale it up, so both laptops and monitors keep margins.
  const scale = Math.min(1, containerWidth / PUBLIC_CANVAS_WIDTH);

  return (
    <div ref={containerRef} className="flex h-full w-full justify-center overflow-auto p-6">
      <div
        className="shrink-0"
        style={{ width: PUBLIC_CANVAS_WIDTH * scale, height: gridHeight * scale }}
      >
        <div
          style={{
            width: PUBLIC_CANVAS_WIDTH,
            height: gridHeight,
            transform: `scale(${scale})`,
            transformOrigin: "top left",
          }}
        >
          <RGL
            className="layout"
            layout={layout}
            width={PUBLIC_CANVAS_WIDTH}
            cols={12}
            rowHeight={rowHeight}
            margin={margin}
            isDraggable={false}
            isResizable={false}
          >
            {widgets.map((widget) => (
              <div key={widget.id} className="relative h-full">
                <WidgetRenderer widget={widget} data={widget.data ?? []} />
              </div>
            ))}
          </RGL>
        </div>
      </div>
    </div>
  );
}

/** Portrait: widgets stacked one-per-row, full width, ordered by y then x. */
function PortraitStack({ widgets }: { widgets: WidgetSpec[] }) {
  const ordered = [...widgets].sort(
    (a, b) => a.layout.y - b.layout.y || a.layout.x - b.layout.x,
  );
  return (
    <div className="flex flex-col gap-4 px-4 py-4">
      {ordered.map((widget) => (
        <div
          key={widget.id}
          style={{ height: widget.layout.h * rowHeight }}
          className="w-full"
        >
          <WidgetRenderer widget={widget} data={widget.data ?? []} />
        </div>
      ))}
    </div>
  );
}

export interface DashboardLayoutProps {
  widgets: WidgetSpec[];
  /** Enable drag/resize editing. Public view passes false (render-only). */
  interactive?: boolean;
  onLayoutChange?: (widgets: WidgetSpec[]) => void;
  empty?: ReactNode;
}

export function DashboardLayout({
  widgets,
  interactive = true,
  onLayoutChange,
  empty,
}: DashboardLayoutProps) {
  const isPortrait = useMediaQuery(PORTRAIT_QUERY);

  if (widgets.length === 0) {
    return empty ? <>{empty}</> : null;
  }

  if (isPortrait) {
    return <PortraitStack widgets={widgets} />;
  }

  if (interactive && onLayoutChange) {
    return <EditableGrid widgets={widgets} onLayoutChange={onLayoutChange} />;
  }

  return <StaticScaledGrid widgets={widgets} />;
}