import { useState, type FormEvent, type KeyboardEvent, useRef, useEffect } from "react";
import { useAppState } from "../context/AppState";
import { ConnectionPicker } from "./ConnectionPicker";

export function ChatSidebar() {
  const { messages, busy, error, sendMessage, activeConnectionId } =
    useAppState();
  const [draft, setDraft] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (busy || !draft.trim()) return;
    sendMessage(draft);
    setDraft("");
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      (e.target as HTMLTextAreaElement).form?.requestSubmit();
    }
  };

  return (
    <aside className="flex h-full w-80 flex-col border-r border-slate-800 bg-slate-950">
      <div className="border-b border-slate-800 p-4">
        <ConnectionPicker />
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {messages.length === 0 && (
          <p className="text-sm text-slate-500">
            Ask for a chart, e.g. “Show total revenue per month.”
          </p>
        )}
        {messages.map((m, i) => (
          <div
            key={i}
            className={`max-w-full rounded-lg px-3 py-2 text-sm ${
              m.role === "user"
                ? "ml-6 bg-indigo-600 text-white"
                : "mr-6 bg-slate-800 text-slate-200"
            }`}
          >
            {m.content}
          </div>
        ))}
        {busy && (
          <div className="mr-6 max-w-full rounded-lg bg-slate-800 px-3 py-2 text-sm text-slate-400">
            Thinking…
          </div>
        )}
        {error && !busy && (
          <div className="mr-6 max-w-full rounded-lg bg-red-900/40 px-3 py-2 text-sm text-red-200">
            {error}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={submit} className="border-t border-slate-800 p-4">
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          rows={2}
          disabled={busy || activeConnectionId === null}
          placeholder={
            activeConnectionId === null
              ? "Connect a database first…"
              : "Describe your chart…"
          }
          className="w-full resize-none rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-indigo-500"
        />
        <button
          type="submit"
          disabled={busy || !draft.trim() || activeConnectionId === null}
          className="mt-2 w-full rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </aside>
  );
}
