import {
  useState,
  useEffect,
  useRef,
  type KeyboardEvent,
  forwardRef,
  useImperativeHandle,
} from "react";
import { useAppState } from "../../context/AppState";
import type { SlashCommand } from "../../slash/commands";
import { matchCommands } from "../../slash/commands";
import { getConnectionSchema } from "../../api/client";
import { inferFilterType } from "../../lib/filters";
import { SlashItemList, type SlashItem } from "./SlashItemList";
import { SlashNameInput } from "./SlashNameInput";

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

const newFilterId = () => `f-${Date.now()}`;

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
  const [schemaColumns, setSchemaColumns] = useState<{ column: string; type: string }[]>([]);
  const [loadingSchema, setLoadingSchema] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Reliably focus the name field on the enter-name step; `autoFocus` can be
  // unreliable when the step is swapped under the same button press.
  useEffect(() => {
    if (step.kind === "enter-name") nameInputRef.current?.focus();
  }, [step]);

  // Keep the highlighted row visible when navigating with the arrow keys.
  useEffect(() => {
    const row = listRef.current?.querySelectorAll<HTMLElement>('[data-slot="command-item"]')[highlight];
    row?.scrollIntoView({ block: "nearest" });
  }, [highlight, step]);

  const matches = matchCommands(input);
  const token = input.trim().replace(/^\//, "").toLowerCase();

  function close() {
    setStep({ kind: "pick-command" });
    setHighlight(0);
    setValue("");
    setInput("");
  }

  const loadSchemaColumns = async () => {
    if (activeConnectionId === null) return;
    setLoadingSchema(true);
    try {
      const schema = await getConnectionSchema(activeConnectionId);
      setSchemaColumns(
        schema.tables.flatMap((t) =>
          t.columns.map((c) => ({ column: `${t.name}.${c.name}`, type: c.type })),
        ),
      );
    } catch (err) {
      setSchemaColumns([]);
      onFeedback(String(err));
    } finally {
      setLoadingSchema(false);
    }
  };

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
      case "refresh":
        onFeedback(await refreshDashboard());
        break;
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
        onFeedback(url ? `Published. Share this link: ${url}` : "Could not publish the dashboard.");
        break;
      }
      case "unpublish":
        await unpublishActive();
        onFeedback("Dashboard unpublished.");
        break;
      case "filter":
        if (target?.kind === "filter-column") {
          const label = target.value.split(".").pop() ?? target.value;
          addFilter({
            id: newFilterId(),
            column: target.value,
            label,
            type: inferFilterType(target.type),
            values: [],
          });
          onFeedback(`Added a “${label}” filter.`);
        }
        break;
      case "remove-filter":
        if (target?.kind === "filter") {
          removeFilter(target.id);
          onFeedback("Removed filter.");
        }
        break;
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
      setStep({ kind: "pick-connection-for-new", command: step.command, name: value });
      return;
    }
    runCommand(step.command, { kind: "name", value });
  };

  /** Rows for the current list step; null when the step shows no list. */
  const buildItems = (): { items: SlashItem[]; heading?: string; emptyText?: string } | null => {
    switch (step.kind) {
      case "pick-command":
        return {
          items: matches.map((c) => ({
            key: c.name,
            primary: (
              <>
                <span className="font-normal text-foreground">/{c.name}</span>
                <span className="ml-2 text-muted-foreground">{c.description}</span>
              </>
            ),
            secondary: "↵",
            onSelect: () => startCommand(c),
          })),
          emptyText: `No command matches “${token}”.`,
        };
      case "pick-widget": {
        const command = step.command;
        return {
          heading: `Select a widget to /${command.name}`,
          items: widgets.map((w) => ({
            key: w.id,
            primary: w.title,
            secondary: w.type,
            onSelect: () => runCommand(command, { kind: "widget", id: w.id }),
          })),
        };
      }
      case "pick-connection":
        return {
          heading: "Select a database",
          items: connections.map((c) => ({
            key: String(c.id),
            primary: c.name,
            secondary: c.database_name,
            onSelect: () => runCommand(step.command, { kind: "connection", id: c.id }),
          })),
        };
      case "pick-connection-for-new":
        return {
          heading: "Select a database",
          items: connections.map((c) => ({
            key: String(c.id),
            primary: c.name,
            secondary: c.database_name,
            onSelect: () => pickConnectionForNew(c.id),
          })),
        };
      case "pick-filter-column": {
        const command = step.command;
        return {
          heading: "Select a column to filter on (table.column)",
          items: schemaColumns.map(({ column, type }) => ({
            key: column,
            primary: column,
            secondary: type,
            onSelect: () => runCommand(command, { kind: "filter-column", value: column, type }),
          })),
        };
      }
      case "pick-filter": {
        const command = step.command;
        return {
          heading: "Select a filter",
          items: filters.map((f) => ({
            key: f.id,
            primary: f.label,
            secondary: f.column,
            onSelect: () => runCommand(command, { kind: "filter", id: f.id }),
          })),
        };
      }
      default:
        return null;
    }
  };

  const list = buildItems();
  const items = list?.items ?? [];

  const onKeyDown = (e: KeyboardEvent) => {
    if (step.kind === "enter-name") return;

    if (e.key === "Escape") {
      e.preventDefault();
      close();
      return;
    }

    if (items.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlight((h) => (h + 1) % items.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlight((h) => (h - 1 + items.length) % items.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      items[highlight]?.onSelect();
    }
  };

  useImperativeHandle(ref, () => ({ onKeyDown }));

  return (
    <div className="absolute bottom-full left-4 right-4 z-30 mb-2 overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-2xl">
      {list && (
        <SlashItemList
          listRef={listRef}
          items={items}
          highlight={highlight}
          onHighlight={setHighlight}
          heading={list.heading}
          emptyText={list.emptyText}
          loading={step.kind === "pick-filter-column" && loadingSchema}
          loadingText="Loading schema…"
        />
      )}

      {step.kind === "enter-name" && (
        <SlashNameInput
          label={NAME_LABELS[step.command.name] ?? "Name"}
          value={value}
          onChange={setValue}
          onSubmit={submitName}
          inputRef={nameInputRef}
        />
      )}

      {step.kind === "busy" && (
        <div className="px-3 py-2 text-sm text-muted-foreground">Working…</div>
      )}
    </div>
  );
});
