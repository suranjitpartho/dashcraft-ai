import * as React from "react";

type Variant = "info" | "loading" | "error";

const VARIANT_CLASSES: Record<Variant, string> = {
  info: "bg-muted text-muted-foreground",
  loading: "bg-muted text-muted-foreground",
  error: "bg-destructive/10 text-destructive",
};

export interface BannerProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: Variant;
}

export const Banner = React.forwardRef<HTMLDivElement, BannerProps>(
  ({ className = "", variant = "info", ...props }, ref) => (
    <div
      ref={ref}
      role={variant === "error" ? "alert" : undefined}
      className={`mr-6 max-w-full rounded-lg px-3 py-2 text-sm ${VARIANT_CLASSES[variant]} ${className}`}
      {...props}
    />
  ),
);
Banner.displayName = "Banner";