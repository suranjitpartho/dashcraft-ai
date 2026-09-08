import * as React from "react";

type Variant = "info" | "loading" | "error";

const VARIANT_CLASSES: Record<Variant, string> = {
  info: "bg-surface-nested text-text-muted",
  loading: "bg-surface-nested text-text-muted",
  error: "bg-danger-bg text-danger",
};

export interface BannerProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: Variant;
}

export const Banner = React.forwardRef<HTMLDivElement, BannerProps>(
  ({ className = "", variant = "info", ...props }, ref) => (
    <div
      ref={ref}
      role={variant === "error" ? "alert" : undefined}
      className={`mr-6 max-w-full rounded-lg px-2.5 py-1.5 text-[13px] ${VARIANT_CLASSES[variant]} ${className}`}
      {...props}
    />
  ),
);
Banner.displayName = "Banner";
