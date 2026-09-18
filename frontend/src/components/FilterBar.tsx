import { useCallback, useEffect, useMemo, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { getFilterOptions } from "../api/client";
import type { FilterSpec } from "../types/filter";
import { Button } from "./ui/button";
import { MultiSelect } from "./ui/multi-select";
import { DatePicker } from "./ui/date-picker";
import { Slider } from "./ui/slider";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";

export type FilterValues = Record<string, (string | number)[]>;

interface FilterBarProps {
  filters: FilterSpec[];
  values: FilterValues;
  onChange: (id: string, values: (string | number)[]) => void;
  onClearAll: () => void;
  connectionId: number | null;
}

/**
 * Slicer panel behind a filter button in the header. Clicking the button opens
 * a dropdown-style panel on top; values apply live as they change (no Apply
 * button) and a Clear all button resets every slicer. Shared by the editor and
 * the public view.
 */
export function FilterBar({
  filters,
  values,
  onChange,
  onClearAll,
  connectionId,
}: FilterBarProps) {
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<Record<string, string[]>>({});
  const [bounds, setBounds] = useState<Record<string, { min: number; max: number }>>({});

  const activeCount = useMemo(
    () => filters.filter((f) => (values[f.id] ?? []).length > 0).length,
    [filters, values],
  );

  const loadOptions = useCallback(
    async (filter: FilterSpec) => {
      if (connectionId == null) return;
      if (filter.type === "multi") {
        if (options[filter.column]) return;
        try {
          const res = await getFilterOptions(connectionId, filter.column);
          setOptions((prev) => ({ ...prev, [filter.column]: res.values }));
        } catch {
          setOptions((prev) => ({ ...prev, [filter.column]: [] }));
        }
      } else if (filter.type === "range") {
        if (bounds[filter.column]) return;
        try {
          const res = await getFilterOptions(connectionId, filter.column, "range");
          if (
            typeof res.min === "number" &&
            typeof res.max === "number" &&
            res.min <= res.max
          ) {
            setBounds((prev) => ({
              ...prev,
              [filter.column]: { min: res.min as number, max: res.max as number },
            }));
          }
        } catch {
          // keep empty bounds → slider falls back to placeholder range
        }
      }
    },
    [connectionId, options, bounds],
  );

  // Fetch options/bounds for slicers when the panel opens.
  useEffect(() => {
    if (open) {
      filters.forEach(loadOptions);
    }
  }, [open, filters, loadOptions]);

  if (filters.length === 0) return null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Dashboard filters"
            className="relative border border-border text-muted-foreground hover:text-foreground"
          >
            <SlidersHorizontal className="h-4 w-4" />
            {activeCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                {activeCount}
              </span>
            )}
          </Button>
        }
      />
      <PopoverContent align="end" sideOffset={8} className="w-[21rem] p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-primary" />
            <span className="text-sm font-semibold uppercase tracking-wide text-foreground">
              Filters
            </span>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={activeCount === 0}
            onClick={onClearAll}
            className="h-7 text-xs text-primary"
          >
            Clear all
          </Button>
        </div>
        {filters.map((filter) => (
          <FilterSlicer
            key={filter.id}
            filter={filter}
            value={(values[filter.id] ?? []) as (string | number)[]}
            options={options[filter.column] ?? []}
            bounds={bounds[filter.column]}
            onChange={(v) => onChange(filter.id, v)}
          />
        ))}
      </PopoverContent>
    </Popover>
  );
}

function FilterSlicer({
  filter,
  value,
  options,
  bounds,
  onChange,
}: {
  filter: FilterSpec;
  value: (string | number)[];
  options: string[];
  bounds?: { min: number; max: number };
  onChange: (value: (string | number)[]) => void;
}) {
  const label = filter.label || unqualified(filter.column);

  if (filter.type === "multi") {
    return (
      <div className="mb-3 last:mb-0">
        <FilterLabel label={label} />
        <MultiSelect
          label={label}
          options={options}
          selected={value.map(String)}
          onToggle={(v) =>
            onChange(
              value.map(String).includes(v)
                ? value.filter((x) => String(x) !== v)
                : [...value, v],
            )
          }
          onClear={() => onChange([])}
        />
      </div>
    );
  }

  if (filter.type === "date") {
    const from = value.length > 0 ? new Date(String(value[0])) : undefined;
    const to = value.length > 1 ? new Date(String(value[1])) : undefined;
    return (
      <div className="mb-3 last:mb-0">
        <FilterLabel label={label} />
        <div className="flex flex-col gap-2">
          <DatePicker
            value={from}
            placeholder="Start date"
            onSelect={(d) =>
              onChange(
                d
                  ? [d.toISOString(), to ? to.toISOString() : d.toISOString()]
                  : [],
              )
            }
          />
          <DatePicker
            value={to}
            placeholder="End date"
            onSelect={(d) =>
              onChange(
                d
                  ? [
                      from ? from.toISOString() : d.toISOString(),
                      d.toISOString(),
                    ]
                  : [],
              )
            }
          />
        </div>
      </div>
    );
  }

  // numeric range: slider with two thumbs spanning the column's min..max
  return (
    <div className="mb-3 last:mb-0">
      <FilterLabel label={label} />
      <RangeSlicer value={value} onChange={onChange} bounds={bounds} />
    </div>
  );
}

function FilterLabel({ label }: { label: string }) {
  return (
    <div className="mb-1 truncate text-xs font-medium uppercase tracking-wide text-muted-foreground">
      {label}
    </div>
  );
}

function RangeSlicer({
  value,
  onChange,
  bounds,
}: {
  value: (string | number)[];
  onChange: (value: (string | number)[]) => void;
  bounds?: { min: number; max: number };
}) {
  const min = bounds?.min ?? 0;
  const max = bounds?.max ?? 100;
  const step = bounds ? stepForRange(min, max) : 1;
  const current: [number, number] =
    value.length >= 2 && typeof value[0] === "number" && typeof value[1] === "number"
      ? [Math.max(min, Math.min(max, value[0])), Math.max(min, Math.min(max, value[1]))]
      : [min, max];
  return (
    <div className="pt-2">
      <Slider
        min={min}
        max={max}
        step={step}
        value={current}
        onValueChange={(v) => {
          const next = Array.isArray(v) ? v : [v, v];
          onChange([next[0], next[1]]);
        }}
        className="py-1"
      />
      <div className="mt-1 flex justify-between text-xs text-muted-foreground">
        <span>{formatBound(current[0])}</span>
        <span>{formatBound(current[1])}</span>
      </div>
    </div>
  );
}

function stepForRange(min: number, max: number): number {
  const span = max - min;
  if (span <= 10) return 1;
  if (span <= 100) return 1;
  if (span <= 1_000) return 10;
  if (span <= 10_000) return 100;
  if (span <= 100_000) return 1_000;
  if (span <= 1_000_000) return 10_000;
  return 100_000;
}

function formatBound(value: number): string {
  return Number.isInteger(value) ? value.toLocaleString() : value.toPrecision(4);
}

function unqualified(column: string): string {
  return column.split(".").pop() ?? column;
}