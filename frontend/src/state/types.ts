import type { EditProposal } from "../types/agent";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  proposal?: EditProposal | null;
}

export type DrawerState = { mode: "widget"; widgetId: string } | { mode: "theme" } | null;

export type View = "canvas" | "data";
