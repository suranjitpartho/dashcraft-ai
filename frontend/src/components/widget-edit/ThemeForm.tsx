import type { CSSProperties } from "react";
import { DASHBOARD_ACCENTS, getAccent } from "../../theme/dashboardAccents";
import { Button } from "../ui/button";

export function ThemeForm({
  theme,
  setTheme,
}: {
  theme: string;
  setTheme: (id: string) => void;
}) {
  const current = getAccent(theme);
  return (
    <div>
      <p className="mb-3 text-sm text-muted-foreground">
        Pick an accent. All charts on this dashboard follow it — no per-widget
        color picking.
      </p>
      <div className="grid grid-cols-2 gap-2">
        {DASHBOARD_ACCENTS.map((acc) => {
          const selected = acc.id === current.id;
          return (
            <Button
              key={acc.id}
              type="button"
              variant={selected ? "outline" : "ghost"}
              size="sm"
              onClick={() => setTheme(acc.id)}
              className="justify-start gap-2 border"
            >
              <span
                className="h-4 w-4 shrink-0 rounded-full"
                style={accentSwatch(acc.accent)}
              />
              <span className="truncate text-foreground">{acc.label}</span>
            </Button>
          );
        })}
      </div>
    </div>
  );
}

function accentSwatch(hex: string): CSSProperties {
  return { background: hex };
}
