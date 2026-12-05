import type { ReactNode } from "react";

export function StatusMessage({ children }: { children: ReactNode }) {
  return <p className="px-1 py-6 text-center text-sm text-muted-foreground">{children}</p>;
}
