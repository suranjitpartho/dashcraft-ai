export interface DashboardAccent {
  id: string;
  label: string;
  accent: string;
}

export const DASHBOARD_ACCENTS: DashboardAccent[] = [
  { id: "indigo", label: "Indigo", accent: "#6366f1" },
  { id: "blue", label: "Blue", accent: "#3b82f6" },
  { id: "emerald", label: "Emerald", accent: "#10b981" },
  { id: "teal", label: "Teal", accent: "#14b8a6" },
  { id: "amber", label: "Amber", accent: "#f59e0b" },
  { id: "orange", label: "Orange", accent: "#f97316" },
  { id: "rose", label: "Rose", accent: "#f43f5e" },
  { id: "pink", label: "Pink", accent: "#ec4899" },
  { id: "violet", label: "Violet", accent: "#8b5cf6" },
  { id: "slate", label: "Slate", accent: "#64748b" },
];

export const DEFAULT_ACCENT_ID = "indigo";

export function getAccent(id: string): DashboardAccent {
  return DASHBOARD_ACCENTS.find((a) => a.id === id) ?? DASHBOARD_ACCENTS[0];
}
