import { useState, type FormEvent, type KeyboardEvent, useRef, useEffect } from "react";
import { useAppState } from "../context/AppState";
import { SlashCommandMenu, type SlashMenuHandle } from "./SlashCommandMenu";
import { Button } from "../components/ui/button";
import { Textarea } from "../components/ui/textarea";
import { Banner } from "../components/ui/banner";
import { MessageBubble } from "../components/ui/message-bubble";
import { WidgetRenderer } from "../widgets/WidgetRenderer";
import type { EditProposal } from "../types/agent";
import type { WidgetSpec } from "../types/widget";

const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Text after an unfinished "@" at the caret end, e.g. "@risk" → "risk". */
function mentionQuery(draft: string): string | null {
  const m = /@([^@]*)$/.exec(draft);
  return m ? m[1] : null;
}

/** Find the widget mentioned anywhere in the draft (spaces/case ignored). */
function findMentioned(draft: string, widgets: WidgetSpec[]): WidgetSpec | null {
  const haystack = normalize(draft.slice(draft.lastIndexOf("@")));
  if (!draft.includes("@")) return null;
  const sorted = [...widgets].sort((a, b) => normalize(b.title).length - normalize(a.title).length);
  return sorted.find((w) => normalize(w.title) && haystack.includes(normalize(w.title))) ?? null;
}

function ProposalCard({ proposal }: { proposal: EditProposal }) {
  const { updateWidget } = useAppState();
  const [status, setStatus] = useState<"pending" | "applied" | "discarded">("pending");

  const apply = () => {
    const w = proposal.widget;
    updateWidget(proposal.widget_id, {
      title: w.title,
      type: w.type,
      sql: w.sql,
      recharts_config: w.recharts_config,
      data: w.data,
    });
    setStatus("applied");
  };

  return (
    <div className="mr-6 space-y-2 rounded-lg border border-border bg-card p-3">
      <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Proposed edit
      </div>
      {proposal.changes.length > 0 && (
        <ul className="list-disc space-y-0.5 pl-4 text-xs text-foreground">
          {proposal.changes.map((c, i) => (
            <li key={i}>{c}</li>
          ))}
        </ul>
      )}
      <div className="h-48 rounded-md border border-border">
        <WidgetRenderer widget={proposal.widget} data={proposal.widget.data ?? []} />
      </div>
      {status === "pending" ? (
        <div className="flex gap-2">
          <Button type="button" size="sm" onClick={apply} className="flex-1">
            Apply
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => setStatus("discarded")}
            className="flex-1"
          >
            Discard
          </Button>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          {status === "applied" ? "Applied to the canvas." : "Discarded."}
        </p>
      )}
    </div>
  );
}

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
  const mentionOptions =
    query === null
      ? []
      : widgets.filter((w) => normalize(w.title).includes(normalize(query)));
  const mentionOpen = query !== null && mentionOptions.length > 0;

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

  const feedback = (text: string) => pushAssistant(text);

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
          <SlashCommandMenu
            ref={menuRef}
            input={draft}
            setInput={setDraft}
            onFeedback={feedback}
          />
        )}
        {mentionOpen && (
          <div className="absolute bottom-full left-3 right-3 mb-2 max-h-56 overflow-y-auto rounded-lg border border-border bg-popover p-1 shadow-md">
            {mentionOptions.map((w, i) => (
              <button
                key={w.id}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  pickMention(w);
                }}
                className={`block w-full truncate rounded-md px-2 py-1.5 text-left text-sm ${
                  i === mentionIndex ? "bg-accent text-accent-foreground" : "text-popover-foreground"
                }`}
              >
                @{w.title}
                <span className="ml-2 text-xs text-muted-foreground">{w.type}</span>
              </button>
            ))}
          </div>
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
