import * as React from "react";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className = "", ...props }, ref) => {
    return (
      <input
        ref={ref}
        className={`w-full rounded-lg border border-border bg-surface-nested px-2.5 py-1.5 text-[13px] text-text-primary outline-none transition-colors placeholder:text-text-faint focus:border-border-strong focus:ring-2 focus:ring-ring ${className}`}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";
