import type { AgentReply, AgentTurnPayload } from "../types/agent";
import type { AuthResponse, RegisterInput, User } from "../types/user";
import type {
  Connection,
  ConnectionSchema,
  DataDictionary,
  NewConnectionInput,
} from "../types/connection";
import type { Dashboard, PublicDashboard } from "../types/dashboard";
import type { WidgetSpec } from "../types/widget";
import type { FilterSpec } from "../types/filter";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";

// Access token lives in memory only (no localStorage). The refresh token is an
// httpOnly cookie handled by the browser.
let accessToken: string | null = null;
let refreshInFlight: Promise<AuthResponse | null> | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function hasAccessToken(): boolean {
  return accessToken !== null;
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function parseError(response: Response): Promise<ApiError> {
  let detail = response.statusText;
  try {
    const body = await response.json();
    detail = body.detail ?? detail;
  } catch {
    // ignore: keep status text
  }
  return new ApiError(detail, response.status);
}

async function rawRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });
  if (!response.ok) throw await parseError(response);
  return response.json() as Promise<T>;
}

async function request<T>(path: string, init?: RequestInit, retry = true): Promise<T> {
  try {
    return await rawRequest<T>(path, init);
  } catch (error) {
    // Expired access token: refresh once, then replay the request.
    if (retry && !path.startsWith("/auth/") && error instanceof ApiError && error.status === 401) {
      const refreshed = await tryRefresh();
      if (refreshed) return request<T>(path, init, false);
    }
    throw error;
  }
}

async function refreshSession(): Promise<AuthResponse | null> {
  const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
    method: "POST",
    credentials: "include",
  });
  if (!response.ok) {
    accessToken = null;
    window.dispatchEvent(new Event("auth:expired"));
    return null;
  }
  const body = (await response.json()) as AuthResponse;
  accessToken = body.access_token;
  return body;
}

/** Refresh once even if several requests fail at the same time. */
export function tryRefresh(): Promise<AuthResponse | null> {
  if (!refreshInFlight) {
    refreshInFlight = refreshSession().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

async function authRequest(path: string, payload: object): Promise<AuthResponse> {
  const body = await rawRequest<AuthResponse>(path, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  accessToken = body.access_token;
  return body;
}

export function register(payload: RegisterInput): Promise<AuthResponse> {
  return authRequest("/auth/register", payload);
}

export function login(payload: { email: string; password: string }): Promise<AuthResponse> {
  return authRequest("/auth/login", payload);
}

export async function logout(): Promise<void> {
  try {
    await rawRequest("/auth/logout", { method: "POST" });
  } finally {
    accessToken = null;
  }
}

export function getMe(): Promise<User> {
  return request<User>("/auth/me");
}

export function getAuthProviders(): Promise<{ google: boolean }> {
  return request("/auth/providers");
}

export function googleLoginUrl(redirect = "/"): string {
  return `${API_BASE_URL}/auth/google/start?redirect=${encodeURIComponent(redirect)}`;
}

export function updateProfile(full_name: string): Promise<User> {
  return request<User>("/auth/me", {
    method: "PATCH",
    body: JSON.stringify({ full_name }),
  });
}

export function changePassword(payload: {
  current_password: string;
  new_password: string;
}): Promise<{ status: string }> {
  return request("/auth/change-password", {
    method: "POST",
    body: JSON.stringify(payload),
  });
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

export function saveConnection(
  id: number,
  payload: { name?: string; data_dictionary?: DataDictionary | null },
): Promise<Connection> {
  return request<Connection>(`/connections/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function getConnectionSchema(id: number): Promise<ConnectionSchema> {
  return request<ConnectionSchema>(`/connections/${id}/schema`);
}

export function getTablePreview(
  id: number,
  table: string,
): Promise<{ rows: Record<string, unknown>[] }> {
  return request<{ rows: Record<string, unknown>[] }>(
    `/connections/${id}/preview?table=${encodeURIComponent(table)}`,
  );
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

export function getFilterOptions(
  id: number,
  column: string,
  kind: "options" | "range" = "options",
): Promise<{ values: string[]; min?: number | null; max?: number | null }> {
  return request<{ values: string[]; min?: number | null; max?: number | null }>(
    `/connections/${id}/filter-options`,
    {
      method: "POST",
      body: JSON.stringify({ column, kind }),
    },
  );
}

export interface QueryFilter {
  column: string;
  op: "in" | "date" | "range";
  values: (string | number)[];
}

export function runQueryFiltered(
  id: number,
  query: string,
  filters: QueryFilter[],
  limit: number = 100,
): Promise<{ rows: Record<string, unknown>[] }> {
  return request<{ rows: Record<string, unknown>[] }>(
    `/connections/${id}/query-filtered`,
    {
      method: "POST",
      body: JSON.stringify({ query, filters, limit }),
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
    filters?: FilterSpec[];
    connection_id?: number | null;
  },
): Promise<Dashboard> {
  return request<Dashboard>(`/dashboards/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function publishDashboard(id: number): Promise<{ id: number; slug: string }> {
  return request<{ id: number; slug: string }>(`/dashboards/${id}/publish`, {
    method: "POST",
  });
}

export function unpublishDashboard(id: number): Promise<Dashboard> {
  return request<Dashboard>(`/dashboards/${id}/unpublish`, {
    method: "POST",
  });
}

export function getPublishedDashboard(slug: string): Promise<PublicDashboard> {
  return request<PublicDashboard>(`/public/${encodeURIComponent(slug)}`);
}
