import type { WidgetSpec } from "../../types/widget";

export function MentionMenu({
  options,
  activeIndex,
  onPick,
}: {
  options: WidgetSpec[];
  activeIndex: number;
  onPick: (w: WidgetSpec) => void;
}) {
  return (
    <div className="absolute bottom-full left-3 right-3 mb-2 max-h-56 overflow-y-auto rounded-lg border border-border bg-popover p-1 shadow-md">
      {options.map((w, i) => (
        <button
          key={w.id}
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            onPick(w);
          }}
          className={`block w-full truncate rounded-md px-2 py-1.5 text-left text-sm ${
            i === activeIndex ? "bg-accent text-accent-foreground" : "text-popover-foreground"
          }`}
        >
          @{w.title}
          <span className="ml-2 text-xs text-muted-foreground">{w.type}</span>
        </button>
      ))}
    </div>
  );
}
