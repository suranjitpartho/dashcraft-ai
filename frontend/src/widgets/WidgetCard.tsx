import type { ReactNode } from "react";

export function WidgetCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex h-full flex-col rounded-lg bg-card p-3">
      <h3 className="mb-2 text-sm font-semibold text-foreground">{title}</h3>
      <div className="min-h-0 flex-1">{children}</div>
    </div>
  );
}
