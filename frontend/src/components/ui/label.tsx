import * as React from "react";

export interface LabelProps extends React.LabelHTMLAttributes<HTMLLabelElement> {}

export const Label = React.forwardRef<HTMLLabelElement, LabelProps>(
  ({ className = "", ...props }, ref) => (
    <label
      ref={ref}
      className={`mb-1 block text-xs text-text-muted ${className}`}
      {...props}
    />
  ),
);
Label.displayName = "Label";
