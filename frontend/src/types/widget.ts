export type WidgetType = "bar" | "line" | "pie" | "table" | "stat";
export type WidgetLayout = { x: number; y: number; w: number; h: number };

export interface SeriesSpec {
  dataKey: string;
  color?: string;
}

export interface RechartsConfig {
  type: WidgetType;
  title?: string;
  xAxisKey?: string;
  series?: SeriesSpec[];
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
