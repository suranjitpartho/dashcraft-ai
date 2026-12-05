export type WidgetType =
  | "bar"
  | "stacked-bar"
  | "hbar"
  | "hbar-stacked"
  | "line"
  | "pie"
  | "table"
  | "stat";
export type WidgetLayout = { x: number; y: number; w: number; h: number };

export interface SeriesSpec {
  dataKey: string;
  color?: string;
  /**
   * Long-format stacking column. When set, the distinct values of this
   * column become the stacked segments (and legend labels) for each
   * x-axis category, e.g. {dataKey: "patient_count", stackBy: "gender"}.
   */
  stackBy?: string;
}

export interface RechartsConfig {
  type: WidgetType;
  title?: string;
  xAxisKey?: string;
  series?: SeriesSpec[];
  /** Optional top-level long-format stacking column. */
  stackBy?: string;
  /** Short subtext under a stat value, e.g. "patients in 2025". */
  caption?: string;
}

export interface WidgetSpec {
  id: string;
  type: WidgetType;
  title: string;
  sql?: string;
  layout: WidgetLayout;
  recharts_config: RechartsConfig;
  data?: Record<string, unknown>[];
}
