import { useAppState } from "../../context/AppState";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "../ui/sheet";
import { ThemeForm } from "./ThemeForm";
import { WidgetForm } from "./WidgetForm";

export function WidgetEditPanel() {
  const { drawer, widgets, theme, setTheme, updateWidget, closeDrawer } = useAppState();

  const isWidgetMode = drawer?.mode === "widget";
  const title = drawer ? (isWidgetMode ? "Edit widget" : "Dashboard theme") : "";
  const widget =
    drawer?.mode === "widget" ? widgets.find((w) => w.id === drawer.widgetId) : undefined;

  return (
    <Sheet
      open={drawer !== null}
      onOpenChange={(open) => {
        if (!open) closeDrawer();
      }}
    >
      <SheetContent side="right" showCloseButton className="w-full p-6 sm:max-w-md">
        <SheetHeader className="p-0">
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>
            {isWidgetMode
              ? "Adjust the widget's rendering and query."
              : "All charts on this dashboard follow this accent."}
          </SheetDescription>
        </SheetHeader>

        {drawer?.mode === "widget" ? (
          widget ? (
            <WidgetForm key={widget.id} widget={widget} onSave={updateWidget} onClose={closeDrawer} />
          ) : (
            <p className="text-sm text-muted-foreground">Widget no longer exists.</p>
          )
        ) : drawer?.mode === "theme" ? (
          <ThemeForm theme={theme} setTheme={setTheme} />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
