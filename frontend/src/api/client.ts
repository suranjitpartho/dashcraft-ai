import type { AgentReply, AgentTurnPayload } from "../types/agent";
import type { Connection, NewConnectionInput } from "../types/connection";
import type { Dashboard } from "../types/dashboard";
import type { WidgetSpec } from "../types/widget";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!response.ok) {
    let detail = response.statusText;
    try {
      const body = await response.json();
      detail = body.detail ?? detail;
    } catch {
      // ignore: keep status text
    }
    throw new Error(detail);
  }
  return response.json() as Promise<T>;
}

export function listConnections(): Promise<Connection[]> {
  return request<Connection[]>("/connections");
}

export function createConnection(payload: NewConnectionInput): Promise<Connection> {
  return request<Connection>("/connections", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function testConnection(id: number): Promise<{ status: string }> {
  return request<{ status: string }>(`/connections/${id}/test`, {
    method: "POST",
  });
}

export function runQuery(
  id: number,
  query: string,
  limit: number = 100,
): Promise<{ rows: Record<string, unknown>[] }> {
  return request<{ rows: Record<string, unknown>[] }>(
    `/connections/${id}/query`,
    {
      method: "POST",
      body: JSON.stringify({ query, limit }),
    },
  );
}

export function runAgentChat(payload: AgentTurnPayload): Promise<AgentReply> {
  return request<AgentReply>("/agent/chat", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function getDashboard(id: number): Promise<Dashboard> {
  return request<Dashboard>(`/dashboards/${id}`);
}

export function listDashboards(): Promise<Dashboard[]> {
  return request<Dashboard[]>("/dashboards");
}

export function createDashboard(payload: {
  name?: string;
  connection_id?: number | null;
}): Promise<Dashboard> {
  return request<Dashboard>("/dashboards", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function deleteDashboard(id: number): Promise<Dashboard> {
  return request<Dashboard>(`/dashboards/${id}`, {
    method: "DELETE",
  });
}

export function saveDashboard(
  id: number,
  payload: {
    name?: string;
    theme?: string;
    widgets?: WidgetSpec[];
    connection_id?: number | null;
  },
): Promise<Dashboard> {
  return request<Dashboard>(`/dashboards/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}
