import * as React from "react";

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className = "", ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        className={`w-full resize-y rounded-lg border border-border bg-surface-nested px-2.5 py-1.5 text-[13px] leading-relaxed text-text-primary outline-none transition-colors placeholder:text-text-faint focus:border-border-strong focus:ring-2 focus:ring-ring ${className}`}
        {...props}
      />
    );
  },
);
Textarea.displayName = "Textarea";
