import { useState, type FormEvent, type KeyboardEvent, useRef, useEffect } from "react";
import { useAppState } from "../context/AppState";
import { SlashCommandMenu, type SlashMenuHandle } from "./SlashCommandMenu";

export function ChatSidebar() {
  const { messages, busy, error, sendMessage, activeConnectionId, pushAssistant } =
    useAppState();
  const [draft, setDraft] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<SlashMenuHandle>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy]);

  const slashOpen = draft.startsWith("/");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (slashOpen || busy || !draft.trim()) return;
    if (activeConnectionId === null) {
      pushAssistant("This dashboard has no database yet. Use /connect to add one, then /use-db to assign it.");
      return;
    }
    sendMessage(draft);
    setDraft("");
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (slashOpen) {
      menuRef.current?.onKeyDown(e);
      return;
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      (e.target as HTMLTextAreaElement).form?.requestSubmit();
    }
  };

  const feedback = (text: string) => pushAssistant(text);

  return (
    <aside className="flex h-full w-72 flex-col border-r border-border bg-surface">
      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {messages.length === 0 && (
          <p className="text-[13px] text-text-muted">
            Ask for a chart, e.g. “Show total revenue per month.” Type{" "}
            <span className="font-semibold text-accent">/</span> for commands.
          </p>
        )}
        {messages.map((m, i) => (
          <div
            key={i}
            className={`max-w-full rounded-lg px-2.5 py-1.5 text-[13px] ${
              m.role === "user"
                ? "ml-6 bg-accent text-accent-contrast"
                : "mr-6 bg-surface-nested text-text-primary"
            }`}
          >
            {m.content}
          </div>
        ))}
        {busy && (
          <div className="mr-6 max-w-full rounded-lg bg-surface-nested px-2.5 py-1.5 text-[13px] text-text-muted">
            Thinking…
          </div>
        )}
        {error && !busy && (
          <div className="mr-6 max-w-full rounded-lg bg-danger-bg px-2.5 py-1.5 text-[13px] text-danger">
            {error}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={submit} className="relative border-t border-border p-3">
        {slashOpen && (
          <SlashCommandMenu
            ref={menuRef}
            input={draft}
            setInput={setDraft}
            onFeedback={feedback}
          />
        )}
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          rows={2}
          disabled={busy}
          placeholder={
            activeConnectionId === null
              ? "No database for this dashboard. Try /connect or /use-db…"
              : "Describe your chart…"
          }
          className="w-full resize-none rounded-lg border border-border bg-surface-nested px-2.5 py-1.5 text-[13px] text-text-primary outline-none placeholder:text-text-faint focus:border-border-strong"
        />
        <button
          type="submit"
          disabled={busy || !draft.trim()}
          className="mt-2 w-full rounded-lg bg-accent px-3 py-1.5 text-[13px] font-semibold text-accent-contrast transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </aside>
  );
}
