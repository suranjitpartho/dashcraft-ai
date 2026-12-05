import { useCallback, useState } from "react";
import * as api from "../api/client";
import type { FilterSpec } from "../types/filter";
import type { WidgetSpec } from "../types/widget";
import type { ChatMessage } from "./types";

interface Deps {
  activeDashboardId: number | null;
  activeConnectionId: number | null;
  widgets: WidgetSpec[];
  persistWidgets: (next: WidgetSpec[]) => void;
  addFilter: (filter: FilterSpec) => void;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  setError: (message: string | null) => void;
}

export function useChat({
  activeDashboardId,
  activeConnectionId,
  widgets,
  persistWidgets,
  addFilter,
  busy,
  setBusy,
  setError,
}: Deps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const append = useCallback((message: ChatMessage) => {
    setMessages((prev) => [...prev, message]);
  }, []);

  const pushAssistant = useCallback(
    (text: string) => append({ role: "assistant", content: text }),
    [append],
  );

  const sendMessage = useCallback(
    async (text: string, targetWidgetId: string | null = null) => {
      if (!text.trim() || busy || activeDashboardId === null) return;
      if (activeConnectionId === null) {
        append({
          role: "assistant",
          content:
            "This dashboard has no database. Create a new dashboard and choose a database connection.",
        });
        return;
      }

      const trimmed = text.trim();
      append({ role: "user", content: trimmed });
      setBusy(true);
      setError(null);
      try {
        const reply = await api.runAgentChat({
          dashboard_id: activeDashboardId,
          input: trimmed,
          current_widgets: widgets,
          target_widget_id: targetWidgetId,
        });
        append({ role: "assistant", content: reply.reply, proposal: reply.proposal ?? null });
        if (reply.widget) persistWidgets([...widgets, reply.widget]);
        if (reply.filter) addFilter(reply.filter);
      } catch (err) {
        setError(String(err));
        append({ role: "assistant", content: `Something went wrong: ${String(err)}` });
      } finally {
        setBusy(false);
      }
    },
    [
      activeDashboardId,
      activeConnectionId,
      addFilter,
      append,
      busy,
      persistWidgets,
      setBusy,
      setError,
      widgets,
    ],
  );

  return { messages, sendMessage, pushAssistant };
}
