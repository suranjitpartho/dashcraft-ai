export interface AgentReply {
  intent: string;
  reply: string;
  widget?: import("./widget").WidgetSpec | null;
  query_result?: Record<string, unknown>[] | null;
}

export interface AgentTurnPayload {
  connection_id: number;
  input: string;
  data_dictionary?: string;
  current_widgets?: import("./widget").WidgetSpec[];
}
