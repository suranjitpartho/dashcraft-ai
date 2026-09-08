import { format } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { DayPicker, type DateRange } from "react-day-picker";
import "react-day-picker/style.css";
import { Button } from "./button";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";

/**
 * A two-date range picker (react-day-picker in range mode) wrapped in a
 * themed Popover + trigger showing the current period.
 */
export interface DateRangePickerProps {
  value: DateRange | undefined;
  onSelect: (range: DateRange | undefined) => void;
  disabled?: boolean;
}

export function DateRangePicker({
  value,
  onSelect,
  disabled = false,
}: DateRangePickerProps) {
  const label =
    value?.from && value?.to
      ? `${format(value.from, "PP")} – ${format(value.to, "PP")}`
      : value?.from
        ? `From ${format(value.from, "PP")}`
        : "All dates";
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
          <span
            className={
              value?.from && value?.to ? "text-text-primary" : "text-text-muted"
            }
          >
            {label}
          </span>
          <CalendarIcon className="h-4 w-4 shrink-0 text-text-faint" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <DayPicker
          mode="range"
          selected={value}
          onSelect={onSelect}
          min={1}
          className="rdp-themed rounded-xl p-2"
        />
      </PopoverContent>
    </Popover>
  );
}
