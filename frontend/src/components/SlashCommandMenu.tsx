import { useState, type FormEvent, type KeyboardEvent, forwardRef, useImperativeHandle } from "react";
import { useAppState } from "../context/AppState";
import type { SlashCommand } from "../slash/commands";
import { matchCommands } from "../slash/commands";

type Step =
  | { kind: "pick-command" }
  | { kind: "pick-widget"; command: SlashCommand }
  | { kind: "enter-title"; command: SlashCommand; widgetId: string }
  | { kind: "busy" };

export interface SlashMenuHandle {
  onKeyDown: (e: KeyboardEvent) => void;
}

export const SlashCommandMenu = forwardRef<SlashMenuHandle, {
  input: string;
  setInput: (value: string) => void;
  onFeedback: (text: string) => void;
}>(function SlashCommandMenu(
  { input, setInput, onFeedback },
  ref,
) {
  const {
    widgets,
    removeWidget,
    renameWidget,
    refreshDashboard,
    openWidgetEdit,
    openThemeEdit,
  } = useAppState();
  const [step, setStep] = useState<Step>({ kind: "pick-command" });
  const [title, setTitle] = useState("");
  const [highlight, setHighlight] = useState(0);

  const matches = matchCommands(input);

  function close() {
    setStep({ kind: "pick-command" });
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
    } else {
      runCommand(command, null, "");
    }
  };

  const pickWidget = (command: SlashCommand, widgetId: string) => {
    if (command.needsTitle) {
      setStep({ kind: "enter-title", command, widgetId });
    } else {
      runCommand(command, widgetId, "");
    }
  };

  const runCommand = async (
    command: SlashCommand,
    widgetId: string | null,
    newTitle: string,
  ) => {
    setStep({ kind: "busy" });
    if (command.name === "edit" && widgetId) {
      openWidgetEdit(widgetId);
    } else if (command.name === "remove" && widgetId) {
      removeWidget(widgetId);
      onFeedback("Removed widget.");
    } else if (command.name === "rename" && widgetId) {
      renameWidget(widgetId, newTitle);
      onFeedback(`Renamed widget to “${newTitle}”.`);
    } else if (command.name === "refresh") {
      const summary = await refreshDashboard();
      onFeedback(summary);
    } else if (command.name === "theme") {
      openThemeEdit();
    }
    close();
  };

  const submitTitle = (e: FormEvent) => {
    e.preventDefault();
    if (step.kind !== "enter-title") return;
    runCommand(step.command, step.widgetId, title);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (step.kind === "enter-title") return;

    if (e.key === "Escape") {
      e.preventDefault();
      close();
      return;
    }

    let count = 0;
    if (step.kind === "pick-command") count = matches.length;
    else if (step.kind === "pick-widget") count = widgets.length;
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
      }
    }
  };

  useImperativeHandle(ref, () => ({ onKeyDown }));

  const token = input.trim().replace(/^\//, "").toLowerCase();

  return (
    <div className="absolute bottom-full left-4 right-4 z-30 mb-2 overflow-hidden rounded-xl border border-border bg-surface-raised shadow-2xl">
      {step.kind === "pick-command" && (
        <div className="max-h-60 overflow-y-auto p-1">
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
              className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm ${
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
          <div className="max-h-60 overflow-y-auto">
            {widgets.map((w, i) => (
              <button
                key={w.id}
                type="button"
                onMouseEnter={() => setHighlight(i)}
                onClick={() => pickWidget(step.command, w.id)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm ${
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

      {step.kind === "enter-title" && (
        <form onSubmit={submitTitle} className="p-3">
          <label className="mb-1 block text-xs text-text-muted">
            New title
          </label>
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Enter new widget title"
            className="w-full rounded-lg border border-border bg-surface-nested px-3 py-2 text-sm text-text-primary outline-none focus:border-accent"
          />
          <button
            type="submit"
            disabled={!title.trim()}
            className="mt-2 rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-accent-contrast hover:bg-accent-hover disabled:opacity-50"
          >
            Rename
          </button>
        </form>
      )}

      {step.kind === "busy" && (
        <div className="px-3 py-2 text-sm text-text-muted">Working…</div>
      )}
    </div>
  );
});
