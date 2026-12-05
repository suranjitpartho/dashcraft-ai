import type { ReactNode, RefObject } from "react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
} from "../ui/command";

export interface SlashItem {
  key: string;
  primary: ReactNode;
  secondary?: ReactNode;
  onSelect: () => void;
}

export function SlashItemList({
  items,
  highlight,
  onHighlight,
  heading,
  emptyText,
  loading,
  loadingText = "Loading…",
  listRef,
}: {
  items: SlashItem[];
  highlight: number;
  onHighlight: (index: number) => void;
  heading?: string;
  emptyText?: string;
  loading?: boolean;
  loadingText?: string;
  listRef: RefObject<HTMLDivElement | null>;
}) {
  const rows = items.map((item, i) => (
    <CommandItem
      key={item.key}
      className={`py-1 text-xs ${i === highlight ? "bg-accent text-accent-foreground" : ""}`}
      onMouseEnter={() => onHighlight(i)}
      onClick={item.onSelect}
    >
      <span className="min-w-0 flex-1 truncate">{item.primary}</span>
      {item.secondary !== undefined && (
        <span className="ml-2 shrink-0 text-xs text-muted-foreground">{item.secondary}</span>
      )}
    </CommandItem>
  ));

  return (
    <div ref={listRef}>
      <Command>
        <CommandList>
          {loading ? (
            <div className="px-2 py-1.5 text-xs text-muted-foreground">{loadingText}</div>
          ) : heading ? (
            <CommandGroup heading={heading}>{rows}</CommandGroup>
          ) : (
            <>
              {emptyText && items.length === 0 && <CommandEmpty>{emptyText}</CommandEmpty>}
              {rows}
            </>
          )}
        </CommandList>
      </Command>
    </div>
  );
}
