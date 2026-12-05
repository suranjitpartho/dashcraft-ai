export interface EditProposal {
  widget_id: string;
  widget: import("./widget").WidgetSpec;
  changes: string[];
}

export interface AgentReply {
  intent: string;
  reply: string;
  widget?: import("./widget").WidgetSpec | null;
  filter?: import("./filter").FilterSpec | null;
  proposal?: EditProposal | null;
  query_result?: Record<string, unknown>[] | null;
}

export interface AgentTurnPayload {
  dashboard_id: number;
  input: string;
  current_widgets?: import("./widget").WidgetSpec[];
  target_widget_id?: string | null;
}
