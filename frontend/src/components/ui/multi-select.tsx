import { Check, ChevronDown } from "lucide-react";
import { Button } from "./button";
import { Checkbox } from "./checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";

/**
 * A multi-select dropdown rendered as a populated Popover of Checkboxes.
 * Radix's Select is single-value only, so a "multi" slicer uses this instead.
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
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="secondary"
          size="md"
          disabled={disabled}
          className="w-full justify-between font-normal"
        >
          <span className="truncate text-text-primary">
            {selected.length > 0
              ? `${label} · ${selected.length}`
              : `All ${label.toLowerCase()}`}
          </span>
          <ChevronDown className="h-4 w-4 shrink-0 text-text-faint" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-1.5" align="start">
        <div className="mb-1 flex items-center justify-between px-2 py-1">
          <span className="text-[12px] font-semibold text-text-primary">
            {label}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClear}
            className="h-6 px-2 text-[11px] text-accent"
          >
            Clear
          </Button>
        </div>
        <div className="max-h-60 overflow-auto">
          {loading ? (
            <p className="px-2 py-2 text-[12px] text-text-faint">Loading…</p>
          ) : options.length === 0 ? (
            <p className="px-2 py-2 text-[12px] text-text-faint">
              No options available.
            </p>
          ) : (
            options.map((option) => {
              const checked = selected.includes(option);
              return (
                <label
                  key={option}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-[13px] text-text-primary transition-colors hover:bg-surface-hover"
                >
                  <Checkbox
                    checked={checked}
                    onCheckedChange={() => onToggle(option)}
                  />
                  <span className="min-w-0 flex-1 truncate">{option}</span>
                  <span
                    className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center ${checked ? "text-accent" : "text-transparent"}`}
                  >
                    <Check className="h-3.5 w-3.5" />
                  </span>
                </label>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
