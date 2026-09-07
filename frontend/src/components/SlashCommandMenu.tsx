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

type Target =
  | { kind: "widget"; id: string }
  | { kind: "connection"; id: number }
  | { kind: "name"; value: string }
  | null;

type Step =
  | { kind: "pick-command" }
  | { kind: "pick-widget"; command: SlashCommand }
  | { kind: "pick-connection"; command: SlashCommand }
  | { kind: "enter-name"; command: SlashCommand }
  | { kind: "pick-connection-for-new"; command: SlashCommand; name: string }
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
    removeWidget,
    refreshDashboard,
    openWidgetEdit,
    openThemeEdit,
    createDashboard,
    renameDashboard,
    publishActive,
    unpublishActive,
  } = useAppState();
  const [step, setStep] = useState<Step>({ kind: "pick-command" });
  const [value, setValue] = useState("");
  const [highlight, setHighlight] = useState(0);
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
    const row = listRef.current?.querySelectorAll<HTMLElement>("button")[highlight];
    row?.scrollIntoView({ block: "nearest" });
  }, [highlight, step]);

  const matches = matchCommands(input);

  function close() {
    setStep({ kind: "pick-command" });
    setValue("");
    setInput("");
  }

  const startCommand = (command: SlashCommand) => {
    setHighlight(0);
    if (command.needsWidget) {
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
      }
    }
  };

  useImperativeHandle(ref, () => ({ onKeyDown }));

  const token = input.trim().replace(/^\//, "").toLowerCase();

  return (
    <div className="absolute bottom-full left-4 right-4 z-30 mb-2 overflow-hidden rounded-xl border border-border bg-surface-raised shadow-2xl">
      {step.kind === "pick-command" && (
        <div className="max-h-60 overflow-y-auto p-1" ref={listRef}>
          {matches.length === 0 && (
            <div className="px-3 py-2 text-sm text-text-faint">
              No command matches “{token}”.
            </div>
          )}
          {matches.map((command, i) => (
            <button
              key={command.name}
              type="button"
              onMouseEnter={() => setHighlight(i)}
              onClick={() => startCommand(command)}
              className={`flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-left text-[13px] ${
                i === highlight
                  ? "bg-surface-hover text-text-primary"
                  : "text-text-primary"
              }`}
            >
              <span>
                <span className="font-semibold text-accent">
                  /{command.name}
                </span>
                <span className="ml-2 text-text-muted">
                  {command.description}
                </span>
              </span>
              <span className="text-xs text-text-faint">↵</span>
            </button>
          ))}
        </div>
      )}

      {step.kind === "pick-widget" && (
        <div className="p-2">
          <div className="px-2 pb-1 text-xs uppercase tracking-wide text-text-muted">
            Select a widget to /{step.command.name}
          </div>
          <div className="max-h-60 overflow-y-auto" ref={listRef}>
            {widgets.map((w, i) => (
              <button
                key={w.id}
                type="button"
                onMouseEnter={() => setHighlight(i)}
                onClick={() => pickWidget(step.command, w.id)}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[13px] ${
                  i === highlight
                    ? "bg-surface-hover text-text-primary"
                    : "text-text-primary"
                }`}
              >
                <span>{w.title}</span>
                <span className="text-xs text-text-faint">{w.type}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {step.kind === "pick-connection" && (
        <div className="p-2">
          <div className="px-2 pb-1 text-xs uppercase tracking-wide text-text-muted">
            Select a database to /{step.command.name}
          </div>
          <div className="max-h-60 overflow-y-auto" ref={listRef}>
            {connections.map((c, i) => (
              <button
                key={c.id}
                type="button"
                onMouseEnter={() => setHighlight(i)}
                onClick={() => pickConnection(step.command, c.id)}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[13px] ${
                  i === highlight
                    ? "bg-surface-hover text-text-primary"
                    : "text-text-primary"
                }`}
              >
                <span>{c.name}</span>
                <span className="text-xs text-text-faint">{c.database_name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {step.kind === "pick-connection-for-new" && (
        <div className="p-2">
          <div className="px-2 pb-1 text-xs uppercase tracking-wide text-text-muted">
            Choose a database for “{step.name}”
          </div>
          <div className="max-h-60 overflow-y-auto" ref={listRef}>
            {connections.map((c, i) => (
              <button
                key={c.id}
                type="button"
                onMouseEnter={() => setHighlight(i)}
                onClick={() => pickConnectionForNew(c.id)}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[13px] ${
                  i === highlight
                    ? "bg-surface-hover text-text-primary"
                    : "text-text-primary"
                }`}
              >
                <span>{c.name}</span>
                <span className="text-xs text-text-faint">{c.database_name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {step.kind === "enter-name" && (
        <div className="p-3">
          <label className="mb-1 block text-xs text-text-muted">
            {NAME_LABELS[step.command.name] ?? "Name"}
          </label>
          <input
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
            className="w-full rounded-lg border border-border bg-surface-nested px-2.5 py-1.5 text-[13px] text-text-primary outline-none focus:border-border-strong"
          />
          <button
            type="button"
            onClick={() => submitName()}
            disabled={!value.trim()}
            className="mt-2 rounded-lg bg-accent px-3 py-1.5 text-[13px] font-semibold text-accent-contrast hover:bg-accent-hover disabled:opacity-50"
          >
            Save
          </button>
        </div>
      )}

      {step.kind === "busy" && (
        <div className="px-3 py-2 text-sm text-text-muted">Working…</div>
      )}
    </div>
  );
});
