import {
  useState,
  useEffect,
  useRef,
  type KeyboardEvent,
  forwardRef,
  useImperativeHandle,
} from "react";
import { useAppState } from "../context/AppState";
import type { SlashCommand } from "../slash/commands";
import { matchCommands } from "../slash/commands";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import {
  Command,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "../components/ui/command";
import { getConnectionSchema } from "../api/client";
import type { FilterType } from "../types/filter";

const NUMERIC_TYPES = [
  "tinyint", "smallint", "mediumint", "int", "integer", "bigint",
  "decimal", "numeric", "float", "double", "real", "year",
];

/** Map a column's SQL type to the slicer control best suited to it. */
function inferFilterType(sqlType: string): FilterType {
  const t = sqlType.toLowerCase();
  if (["date", "datetime", "timestamp", "time"].includes(t)) {
    return "date";
  }
  if (NUMERIC_TYPES.includes(t)) {
    return "range";
  }
  return "multi";
}

type Target =
  | { kind: "widget"; id: string }
  | { kind: "connection"; id: number }
  | { kind: "name"; value: string }
  | { kind: "filter-column"; value: string; type: string }
  | { kind: "filter"; id: string }
  | null;

type Step =
  | { kind: "pick-command" }
  | { kind: "pick-widget"; command: SlashCommand }
  | { kind: "pick-connection"; command: SlashCommand }
  | { kind: "enter-name"; command: SlashCommand }
  | { kind: "pick-connection-for-new"; command: SlashCommand; name: string }
  | { kind: "pick-filter-column"; command: SlashCommand }
  | { kind: "pick-filter"; command: SlashCommand }
  | { kind: "busy" };

const NAME_LABELS: Record<string, string> = {
  rename: "New dashboard name",
  new: "Dashboard name",
};

export interface SlashMenuHandle {
  onKeyDown: (e: KeyboardEvent) => void;
}

export const SlashCommandMenu = forwardRef<
  SlashMenuHandle,
  {
    input: string;
    setInput: (value: string) => void;
    onFeedback: (text: string) => void;
  }
>(function SlashCommandMenu({ input, setInput, onFeedback }, ref) {
  const {
    widgets,
    connections,
    filters,
    activeConnectionId,
    removeWidget,
    refreshDashboard,
    openWidgetEdit,
    openThemeEdit,
    createDashboard,
    renameDashboard,
    publishActive,
    unpublishActive,
    addFilter,
    removeFilter,
  } = useAppState();
  const [step, setStep] = useState<Step>({ kind: "pick-command" });
  const [value, setValue] = useState("");
  const [highlight, setHighlight] = useState(0);
  const [schemaColumns, setSchemaColumns] = useState<
    { column: string; type: string }[]
  >([]);
  const [loadingSchema, setLoadingSchema] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Reliably focus the name field on the enter-name step; `autoFocus` can be
  // unreliable when the step is swapped under the same button press.
  useEffect(() => {
    if (step.kind === "enter-name") {
      nameInputRef.current?.focus();
    }
  }, [step]);

  // Keep the highlighted row visible when navigating a scrollable list with
  // the arrow keys; without this, highlights move off-screen with no scroll.
  useEffect(() => {
    const row =
      listRef.current?.querySelectorAll<HTMLElement>('[data-slot="command-item"]')[
        highlight
      ];
    row?.scrollIntoView({ block: "nearest" });
  }, [highlight, step]);

  const matches = matchCommands(input);

  function close() {
    setStep({ kind: "pick-command" });
    setHighlight(0);
    setValue("");
    setInput("");
  }

  const startCommand = (command: SlashCommand) => {
    setHighlight(0);
    if (command.needsFilterColumn) {
      if (activeConnectionId === null) {
        onFeedback("This dashboard has no database to filter on.");
        close();
        return;
      }
      loadSchemaColumns();
      setStep({ kind: "pick-filter-column", command });
    } else if (command.needsFilter) {
      if (filters.length === 0) {
        onFeedback("There are no filters yet. Use /filter to add one.");
        close();
        return;
      }
      setStep({ kind: "pick-filter", command });
    } else if (command.needsWidget) {
      if (widgets.length === 0) {
        onFeedback("There are no widgets to act on.");
        close();
        return;
      }
      setStep({ kind: "pick-widget", command });
    } else if (command.needsConnection) {
      if (connections.length === 0) {
        onFeedback("No databases yet. Use /connect to add one.");
        close();
        return;
      }
      setStep({ kind: "pick-connection", command });
    } else if (command.needsTarget) {
      setStep({ kind: "enter-name", command });
    } else {
      runCommand(command, null);
    }
  };

  const loadSchemaColumns = async () => {
    if (activeConnectionId === null) return;
    setLoadingSchema(true);
    try {
      const schema = await getConnectionSchema(activeConnectionId);
      const cols = schema.tables.flatMap((t) =>
        t.columns.map((c) => ({ column: `${t.name}.${c.name}`, type: c.type })),
      );
      setSchemaColumns(cols);
    } catch (err) {
      setSchemaColumns([]);
      onFeedback(String(err));
    } finally {
      setLoadingSchema(false);
    }
  };

  const pickFilterColumn = (
    command: SlashCommand,
    { column, type }: { column: string; type: string },
  ) => {
    runCommand(command, { kind: "filter-column", value: column, type });
  };

  const pickFilter = (command: SlashCommand, filterId: string) => {
    runCommand(command, { kind: "filter", id: filterId });
  };

  const pickWidget = (command: SlashCommand, widgetId: string) => {
    runCommand(command, { kind: "widget", id: widgetId });
  };

  const pickConnection = (command: SlashCommand, connectionId: number) => {
    runCommand(command, { kind: "connection", id: connectionId });
  };

  const runCommand = async (command: SlashCommand, target: Target) => {
    setStep({ kind: "busy" });
    switch (command.name) {
      case "edit":
        if (target?.kind === "widget") openWidgetEdit(target.id);
        break;
      case "remove":
        if (target?.kind === "widget") {
          removeWidget(target.id);
          onFeedback("Removed widget.");
        }
        break;
      case "refresh": {
        const summary = await refreshDashboard();
        onFeedback(summary);
        break;
      }
      case "rename":
        if (target?.kind === "name") {
          renameDashboard(target.value);
          onFeedback(`Renamed dashboard to “${target.value}”.`);
        }
        break;
      case "theme":
        openThemeEdit();
        break;
      case "new":
        // name + connection captured by pick-connection-for-new step
        break;
      case "publish": {
        const url = await publishActive();
        if (url) {
          onFeedback(`Published. Share this link: ${url}`);
        } else {
          onFeedback("Could not publish the dashboard.");
        }
        break;
      }
      case "unpublish":
        await unpublishActive();
        onFeedback("Dashboard unpublished.");
        break;
      case "filter": {
        if (target?.kind === "filter-column") {
          const label = target.value.split(".").pop() ?? target.value;
          addFilter({
            id: `f-${Date.now()}`,
            column: target.value,
            label,
            type: inferFilterType(target.type),
            values: [],
          });
          onFeedback(`Added a “${label}” filter.`);
        }
        break;
      }
      case "remove-filter": {
        if (target?.kind === "filter") {
          removeFilter(target.id);
          onFeedback("Removed filter.");
        }
        break;
      }
    }
    close();
  };

  const pickConnectionForNew = async (connectionId: number) => {
    if (step.kind !== "pick-connection-for-new") return;
    setStep({ kind: "busy" });
    await createDashboard(step.name, connectionId);
    onFeedback(`Created dashboard “${step.name}”.`);
    close();
  };

  const submitName = () => {
    if (step.kind !== "enter-name") return;
    if (step.command.needsConnectionForNew) {
      if (connections.length === 0) {
        onFeedback("No databases yet. Open the Data view to add one.");
        close();
        return;
      }
      setHighlight(0);
      setStep({
        kind: "pick-connection-for-new",
        command: step.command,
        name: value,
      });
      return;
    }
    runCommand(step.command, { kind: "name", value });
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (step.kind === "enter-name") return;

    if (e.key === "Escape") {
      e.preventDefault();
      close();
      return;
    }

    let count = 0;
    if (step.kind === "pick-command") count = matches.length;
    else if (step.kind === "pick-widget") count = widgets.length;
    else if (step.kind === "pick-connection" || step.kind === "pick-connection-for-new")
      count = connections.length;
    else if (step.kind === "pick-filter-column") count = schemaColumns.length;
    else if (step.kind === "pick-filter") count = filters.length;
    if (count === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlight((h) => (h + 1) % count);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlight((h) => (h - 1 + count) % count);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (step.kind === "pick-command") {
        const command = matches[highlight];
        if (command) startCommand(command);
      } else if (step.kind === "pick-widget") {
        const widget = widgets[highlight];
        if (widget) pickWidget(step.command, widget.id);
      } else if (step.kind === "pick-connection") {
        const connection = connections[highlight];
        if (connection) pickConnection(step.command, connection.id);
      } else if (step.kind === "pick-connection-for-new") {
        const connection = connections[highlight];
        if (connection) pickConnectionForNew(connection.id);
      } else if (step.kind === "pick-filter-column") {
        const column = schemaColumns[highlight];
        if (column) pickFilterColumn(step.command, column);
      } else if (step.kind === "pick-filter") {
        const filter = filters[highlight];
        if (filter) pickFilter(step.command, filter.id);
      }
    }
  };

  useImperativeHandle(ref, () => ({ onKeyDown }));

  const token = input.trim().replace(/^\//, "").toLowerCase();

  const highlightedClass = "bg-accent text-accent-foreground";

  return (
    <div
      ref={listRef}
      className="absolute bottom-full left-4 right-4 z-30 mb-2 overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-2xl"
    >
      <Command>
        <CommandList>
          {step.kind === "pick-command" ? (
            <>
              <CommandEmpty>No command matches “{token}”.</CommandEmpty>
              {matches.map((command, i) => (
                <CommandItem
                  key={command.name}
                  className={i === highlight ? highlightedClass : undefined}
                  onMouseEnter={() => setHighlight(i)}
                  onClick={() => startCommand(command)}
                >
                  <span className="min-w-0 flex-1">
                    <span className="font-semibold text-primary">
                      /{command.name}
                    </span>
                    <span className="ml-2 text-muted-foreground">
                      {command.description}
                    </span>
                  </span>
                  <span className="text-xs text-muted-foreground">↵</span>
                </CommandItem>
              ))}
            </>
          ) : step.kind === "pick-widget" ? (
            <CommandGroup heading={`Select a widget to /${step.command.name}`}>
              {widgets.map((w, i) => (
                <CommandItem
                  key={w.id}
                  className={i === highlight ? highlightedClass : undefined}
                  onMouseEnter={() => setHighlight(i)}
                  onClick={() => pickWidget(step.command, w.id)}
                >
                  <span className="min-w-0 flex-1 truncate">{w.title}</span>
                  <span className="text-xs text-muted-foreground">
                    {w.type}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          ) : step.kind === "pick-connection" ||
            step.kind === "pick-connection-for-new" ? (
            <CommandGroup heading="Select a database">
              {connections.map((c, i) => (
                <CommandItem
                  key={c.id}
                  className={i === highlight ? highlightedClass : undefined}
                  onMouseEnter={() => setHighlight(i)}
                  onClick={() =>
                    step.kind === "pick-connection-for-new"
                      ? pickConnectionForNew(c.id)
                      : pickConnection(step.command, c.id)
                  }
                >
                  <span className="min-w-0 flex-1 truncate">{c.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {c.database_name}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          ) : step.kind === "pick-filter-column" ? (
            <>
              {loadingSchema ? (
                <div className="px-2 py-1.5 text-xs text-muted-foreground">
                  Loading schema…
                </div>
              ) : (
                <CommandGroup heading="Select a column to filter on (table.column)">
                  {schemaColumns.map(({ column, type }, i) => (
                    <CommandItem
                      key={column}
                      className={i === highlight ? highlightedClass : undefined}
                      onMouseEnter={() => setHighlight(i)}
                      onClick={() =>
                        pickFilterColumn(step.command, { column, type })
                      }
                    >
                      <span className="min-w-0 flex-1 truncate">{column}</span>
                      <span className="text-xs text-muted-foreground">
                        {type}
                      </span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
            </>
          ) : step.kind === "pick-filter" ? (
            <CommandGroup heading="Select a filter">
              {filters.map((f, i) => (
                <CommandItem
                  key={f.id}
                  className={i === highlight ? highlightedClass : undefined}
                  onMouseEnter={() => setHighlight(i)}
                  onClick={() => pickFilter(step.command, f.id)}
                >
                  <span className="min-w-0 flex-1 truncate">{f.label}</span>
                  <span className="text-xs text-muted-foreground">
                    {f.column}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          ) : null}
        </CommandList>
      </Command>

      {step.kind === "enter-name" && (
        <div className="p-3">
          <label className="mb-1 block text-xs text-muted-foreground">
            {NAME_LABELS[step.command.name] ?? "Name"}
          </label>
          <Input
            ref={nameInputRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                e.stopPropagation();
                submitName();
              }
            }}
            placeholder="Enter a name"
          />
          <Button
            type="button"
            onClick={() => submitName()}
            disabled={!value.trim()}
            className="mt-2"
          >
            Save
          </Button>
        </div>
      )}

      {step.kind === "busy" && (
        <div className="px-3 py-2 text-sm text-muted-foreground">Working…</div>
      )}
    </div>
  );
});