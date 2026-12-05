import { useState, type FormEvent, type KeyboardEvent, useRef, useEffect } from "react";
import { useAppState } from "../../context/AppState";
import { findMentioned, mentionOptionsFor, mentionQuery } from "../../lib/mentions";
import { SlashCommandMenu, type SlashMenuHandle } from "../slash/SlashCommandMenu";
import { Button } from "../ui/button";
import { Textarea } from "../ui/textarea";
import { Banner } from "../ui/banner";
import { MessageBubble } from "../ui/message-bubble";
import { MentionMenu } from "./MentionMenu";
import { ProposalCard } from "./ProposalCard";
import type { WidgetSpec } from "../../types/widget";

export function ChatSidebar() {
  const { messages, busy, error, sendMessage, activeConnectionId, pushAssistant, widgets } =
    useAppState();
  const [draft, setDraft] = useState("");
  const [mentionIndex, setMentionIndex] = useState(0);
  const bottomRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<SlashMenuHandle>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy]);

  const slashOpen = draft.startsWith("/");
  const query = slashOpen ? null : mentionQuery(draft);
  const mentionOptions = query === null ? [] : mentionOptionsFor(query, widgets);
  const mentionOpen = mentionOptions.length > 0;

  const pickMention = (w: WidgetSpec) => {
    const at = draft.lastIndexOf("@");
    setDraft(`${draft.slice(0, at)}@${w.title} `);
    setMentionIndex(0);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (slashOpen || mentionOpen || busy || !draft.trim()) return;
    if (activeConnectionId === null) {
      pushAssistant("This dashboard has no database yet. Use /connect to add one, then /use-db to assign it.");
      return;
    }
    const target = findMentioned(draft, widgets);
    sendMessage(draft, target?.id ?? null);
    setDraft("");
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (slashOpen) {
      menuRef.current?.onKeyDown(e);
      return;
    }
    if (mentionOpen) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setMentionIndex((i) => (i + 1) % mentionOptions.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setMentionIndex((i) => (i - 1 + mentionOptions.length) % mentionOptions.length);
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        pickMention(mentionOptions[mentionIndex] ?? mentionOptions[0]);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setDraft(draft.slice(0, draft.lastIndexOf("@")));
        return;
      }
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      (e.target as HTMLTextAreaElement).form?.requestSubmit();
    }
  };

  return (
    <aside className="flex h-full w-96 flex-col border-r border-border bg-background">
      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {messages.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Ask for a chart, e.g. “Show total revenue per month.” Type{" "}
            <span className="font-semibold text-primary">/</span> for commands, or{" "}
            <span className="font-semibold text-primary">@</span> to edit a chart.
          </p>
        )}
        {messages.map((m, i) => (
          <div key={i} className="space-y-2">
            <MessageBubble role={m.role}>{m.content}</MessageBubble>
            {m.proposal && <ProposalCard proposal={m.proposal} />}
          </div>
        ))}
        {busy && <Banner variant="loading">Thinking…</Banner>}
        {error && !busy && <Banner variant="error">{error}</Banner>}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={submit} className="relative border-t border-border p-3">
        {slashOpen && (
          <SlashCommandMenu ref={menuRef} input={draft} setInput={setDraft} onFeedback={pushAssistant} />
        )}
        {mentionOpen && (
          <MentionMenu options={mentionOptions} activeIndex={mentionIndex} onPick={pickMention} />
        )}
        <Textarea
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            setMentionIndex(0);
          }}
          onKeyDown={onKeyDown}
          rows={2}
          disabled={busy}
          placeholder={
            activeConnectionId === null
              ? "No database for this dashboard. Try /connect or /use-db…"
              : "Describe your chart, or @ a chart to edit it…"
          }
          className="resize-none"
        />
        <Button type="submit" disabled={busy || !draft.trim()} className="mt-2 w-full disabled:cursor-not-allowed">
          Send
        </Button>
      </form>
    </aside>
  );
}
