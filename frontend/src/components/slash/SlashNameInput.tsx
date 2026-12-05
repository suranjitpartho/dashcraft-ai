import type { KeyboardEvent, RefObject } from "react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";

export function SlashNameInput({
  label,
  value,
  onChange,
  onSubmit,
  inputRef,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  inputRef: RefObject<HTMLInputElement | null>;
}) {
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      e.stopPropagation();
      onSubmit();
    }
  };

  return (
    <div className="p-3">
      <label className="mb-1 block text-xs text-muted-foreground">{label}</label>
      <Input
        ref={inputRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder="Enter a name"
      />
      <Button type="button" onClick={onSubmit} disabled={!value.trim()} className="mt-2">
        Save
      </Button>
    </div>
  );
}
