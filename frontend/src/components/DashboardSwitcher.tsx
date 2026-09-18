import { useState } from "react";
import { Check } from "lucide-react";
import { useAppState } from "../context/AppState";
import { Button } from "../components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../components/ui/dropdown-menu";

export function DashboardSwitcher() {
  const {
    dashboards,
    activeDashboardId,
    activeDashboard,
    selectDashboard,
    publishActive,
    unpublishActive,
  } = useAppState();
  const [copied, setCopied] = useState(false);

  const isPublished = activeDashboard?.is_published ?? false;
  const publishedUrl = activeDashboard?.slug
    ? `${
        (import.meta.env.VITE_PUBLIC_BASE_URL ?? window.location.origin)
          .toString()
          .replace(/\/$/, "")
      }/p/${activeDashboard.slug}`
    : null;

  const copyUrl = async () => {
    if (!publishedUrl) return;
    try {
      await navigator.clipboard.writeText(publishedUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard unavailable
    }
  };

  const togglePublish = async () => {
    if (isPublished) {
      await unpublishActive();
    } else {
      await publishActive();
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="secondary"
            size="sm"
            className="h-8 max-w-60"
            aria-label="Switch dashboard"
          >
            <span className="max-w-40 truncate font-semibold">
              {activeDashboard?.name ?? "Dashboards"}
            </span>
            {isPublished && (
              <span className="rounded bg-success-bg px-1.5 py-0.5 text-[10px] font-bold uppercase text-success">
                Live
              </span>
            )}
            <span className="text-xs text-muted-foreground">▾</span>
          </Button>
        }
      />

      <DropdownMenuContent className="w-72" align="start">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="px-3 py-2 text-xs uppercase tracking-wide text-muted-foreground">
            Dashboards
          </DropdownMenuLabel>
        </DropdownMenuGroup>

        <div className="max-h-60 overflow-y-auto p-1">
          {dashboards.map((d) => (
            <DropdownMenuItem
              key={d.id}
              onSelect={() => selectDashboard(d.id)}
              className="justify-between"
            >
              <span className="truncate">{d.name}</span>
              {d.id === activeDashboardId && (
                <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
              )}
            </DropdownMenuItem>
          ))}
        </div>

        {activeDashboard && (
          <>
            <DropdownMenuSeparator />
            <div className="p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground">
                  Public link
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant={isPublished ? "destructive" : "default"}
                  onClick={togglePublish}
                >
                  {isPublished ? "Unpublish" : "Publish"}
                </Button>
              </div>
              {isPublished && publishedUrl ? (
                <div className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate rounded-lg border border-border bg-muted px-2.5 py-1.5 text-xs text-muted-foreground">
                    {publishedUrl}
                  </span>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={copyUrl}
                    className="shrink-0"
                  >
                    {copied ? "Copied" : "Copy"}
                  </Button>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Generate a shareable link to view this dashboard as a final
                  product.
                </p>
              )}
            </div>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
