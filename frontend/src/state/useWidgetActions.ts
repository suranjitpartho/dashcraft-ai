import { useCallback } from "react";
import type { WidgetSpec } from "../types/widget";

interface Deps {
  widgets: WidgetSpec[];
  persistWidgets: (next: WidgetSpec[]) => void;
}

export function useWidgetActions({ widgets, persistWidgets }: Deps) {
  const updateWidget = useCallback(
    (id: string, patch: Partial<WidgetSpec>) => {
      persistWidgets(widgets.map((w) => (w.id === id ? { ...w, ...patch } : w)));
    },
    [persistWidgets, widgets],
  );

  const removeWidget = useCallback(
    (id: string) => {
      persistWidgets(widgets.filter((w) => w.id !== id));
    },
    [persistWidgets, widgets],
  );

  const renameWidget = useCallback(
    (id: string, title: string) => {
      const clean = title.trim();
      if (clean) updateWidget(id, { title: clean });
    },
    [updateWidget],
  );

  /**
   * Only layout changes flow through here; data updates come via refresh or
   * the agent. Merge the new layout onto the raw widgets so filtered display
   * data is never persisted over the source of truth.
   */
  const onLayoutChange = useCallback(
    (next: WidgetSpec[]) => {
      const nextLayout = new Map(next.map((w) => [w.id, w.layout]));
      persistWidgets(
        widgets.map((w) => (nextLayout.has(w.id) ? { ...w, layout: nextLayout.get(w.id)! } : w)),
      );
    },
    [persistWidgets, widgets],
  );

  return { updateWidget, removeWidget, renameWidget, onLayoutChange };
}
