import { useState, type FormEvent, type KeyboardEvent, useRef, useEffect } from "react";
import { useAppState } from "../context/AppState";
import { SlashCommandMenu, type SlashMenuHandle } from "./SlashCommandMenu";
import { Button } from "../components/ui/button";
import { Textarea } from "../components/ui/textarea";
import { Banner } from "../components/ui/banner";
import { MessageBubble } from "../components/ui/message-bubble";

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
    <aside className="flex h-full w-72 flex-col border-r border-border bg-background">
      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {messages.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Ask for a chart, e.g. “Show total revenue per month.” Type{" "}
            <span className="font-semibold text-primary">/</span> for commands.
          </p>
        )}
        {messages.map((m, i) => (
          <MessageBubble key={i} role={m.role}>
            {m.content}
          </MessageBubble>
        ))}
        {busy && <Banner variant="loading">Thinking…</Banner>}
        {error && !busy && <Banner variant="error">{error}</Banner>}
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
        <Textarea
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
          className="resize-none"
        />
        <Button
          type="submit"
          disabled={busy || !draft.trim()}
          className="mt-2 w-full disabled:cursor-not-allowed"
        >
          Send
        </Button>
      </form>
    </aside>
  );
}
