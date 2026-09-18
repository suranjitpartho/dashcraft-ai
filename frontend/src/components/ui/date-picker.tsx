import { format } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { Button } from "./button";
import { Calendar } from "./calendar";
import { Popover, PopoverContent, PopoverTrigger } from "./popover";

export interface DatePickerProps {
  value?: Date;
  onSelect: (date: Date | undefined) => void;
  placeholder?: string;
  disabled?: boolean;
}

export function DatePicker({
  value,
  onSelect,
  placeholder = "Pick a date",
  disabled = false,
}: DatePickerProps) {
  const now = new Date();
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
            <span className={value ? "text-foreground" : "text-muted-foreground"}>
              {value ? format(value, "PPP") : placeholder}
            </span>
            <CalendarIcon className="h-4 w-4 text-muted-foreground" />
          </Button>
        }
      />
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={value}
          onSelect={onSelect}
          autoFocus
          captionLayout="dropdown"
          startMonth={new Date(now.getFullYear() - 5, 0, 1)}
          endMonth={new Date(now.getFullYear() + 1, 11, 31)}
        />
      </PopoverContent>
    </Popover>
  );
}