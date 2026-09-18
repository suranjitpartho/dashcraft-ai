import { ChevronDown } from "lucide-react";
import { Button } from "./button";
import { Checkbox } from "./checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";

/**
 * A multi-select dropdown rendered as a populated Popover of Checkboxes.
 * Base UI's Select is single-value only, so a "multi" slicer uses this instead.
 */
export interface MultiSelectProps {
  label: string;
  options: string[];
  selected: string[];
  onToggle: (value: string) => void;
  onClear: () => void;
  disabled?: boolean;
  loading?: boolean;
}

export function MultiSelect({
  label,
  options,
  selected,
  onToggle,
  onClear,
  disabled = false,
  loading = false,
}: MultiSelectProps) {
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="secondary"
            size="default"
            disabled={disabled}
            className="w-full justify-between font-normal"
          >
            <span className="truncate text-foreground">
              {selected.length > 0
                ? `${label} · ${selected.length}`
                : `All ${label.toLowerCase()}`}
            </span>
            <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
          </Button>
        }
      />
      <PopoverContent className="w-(--anchor-width) min-w-64 p-1.5" align="start">
        <div className="mb-1 flex items-center justify-between px-2 py-1">
          <span className="text-xs font-semibold text-foreground">
            {label}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={onClear}
            className="h-6 px-2 text-xs text-primary"
          >
            Clear
          </Button>
        </div>
        <div className="max-h-60 overflow-auto">
          {loading ? (
            <p className="px-2 py-2 text-xs text-muted-foreground">Loading…</p>
          ) : options.length === 0 ? (
            <p className="px-2 py-2 text-xs text-muted-foreground">
              No options available.
            </p>
          ) : (
            options.map((option) => {
              const checked = selected.includes(option);
              return (
                <label
                  key={option}
                  className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm text-foreground transition-colors hover:bg-muted"
                >
                  <Checkbox
                    checked={checked}
                    onCheckedChange={() => onToggle(option)}
                  />
                  <span className="min-w-0 flex-1 truncate">{option}</span>
                </label>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}