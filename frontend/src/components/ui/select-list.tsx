import * as React from "react";

/**
 * Shared selection-list primitives.
 *
 * Covers the repeated "scrollable list of selectable rows with a highlighted
 * cursor" pattern used by the slash-command menu and the database sidebar.
 * The same mouse/keyboard highlight interaction is implemented once here
 * instead of being hand-rolled per call site.
 */

export interface SelectListProps
  extends React.HTMLAttributes<HTMLDivElement> {
  /** Max-height + scroll before cells overflow. */
  maxHeight?: string;
}

export const SelectList = React.forwardRef<HTMLDivElement, SelectListProps>(
  ({ className = "", maxHeight, ...props }, ref) => (
    <div
      ref={ref}
      className={`overflow-y-auto ${maxHeight ?? "max-h-60"} ${className}`}
      {...props}
    />
  ),
);
SelectList.displayName = "SelectList";

export interface SelectListRowProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Move the keyboard/mouse highlight cursor to this row. */
  highlighted?: boolean;
  /** Visual style. "menu" = flat highlight, "card" = bordered selectable tile. */
  variant?: "menu" | "card";
}

export const SelectListRow = React.forwardRef<
  HTMLButtonElement,
  SelectListRowProps
>(({ className = "", highlighted = false, variant = "menu", onMouseEnter, ...props }, ref) => {
  const style =
    variant === "card"
      ? `block w-full rounded-lg border px-3 py-2 text-left text-[13px] transition ${
          highlighted
            ? "border-border-strong bg-surface-raised text-text-primary"
            : "border-transparent text-text-muted hover:bg-surface-hover hover:text-text-primary"
        }`
      : `flex w-full select-none items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] transition-colors ${
          highlighted
            ? "bg-surface-hover text-text-primary"
            : "text-text-primary"
        }`;

  return (
    <button
      ref={ref}
      type="button"
      onMouseEnter={(e) => {
        onMouseEnter?.(e);
      }}
      className={`${style} ${className}`}
      {...props}
    />
  );
});
SelectListRow.displayName = "SelectListRow";
