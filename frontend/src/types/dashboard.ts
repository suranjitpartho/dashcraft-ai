import type { WidgetSpec } from "./widget";
import type { FilterSpec } from "./filter";

export const DEFAULT_DASHBOARD_ID = 1;

export interface Dashboard {
  id: number;
  name: string;
  theme: string;
  widgets: WidgetSpec[];
  filters: FilterSpec[];
  updated_at: string;
  connection_id: number | null;
  slug: string | null;
  is_published: boolean;
}

export interface PublicDashboard {
  name: string;
  theme: string;
  connection_id: number | null;
  widgets: WidgetSpec[];
  filters: FilterSpec[];
}
