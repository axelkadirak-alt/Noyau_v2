export type DlcClass = "short" | "medium" | "long" | "unknown";
export type Cadence = "weekly" | "biweekly" | "monthly" | "on_demand";

export type CategorySnapshot = {
  category: string;
  total_qty: number;
  total_revenue_eur: number;
  distinct_skus: number;
  dlc_class: DlcClass;
  avg_daily_qty_last_30d: number;
  yoy_growth_pct: number | null;
};

export type ProductSnapshot = {
  sku: string;
  name: string;
  category: string | null;
  total_qty: number;
  avg_daily_qty_last_90d: number;
  avg_daily_qty_last_30d: number;
  velocity_trend_pct: number | null;
  seasonality_score: number;
  last_sold: string | null;
};

export type ReorderAction = {
  week_start: string;
  category: string;
  sku: string;
  product_name: string;
  cadence: Cadence;
  suggested_qty: number;
  confidence: number;
  reason: string;
  priority: number;
};

export type HeatmapCell = {
  category: string;
  period: string;
  qty: number;
  revenue_eur: number;
};

export type SeasonalityPattern = {
  by_dow: Record<number, number>;
  by_month: Record<number, number>;
};

export type AnalyzerReport = {
  source_filename: string;
  rows_ingested: number;
  period_covered: [string, string];
  categories: CategorySnapshot[];
  top_products: ProductSnapshot[];
  flop_products: ProductSnapshot[];
  heatmap_monthly: HeatmapCell[];
  seasonality: SeasonalityPattern;
  reorder_actions_this_week: ReorderAction[];
  reorder_actions_next_two_weeks: ReorderAction[];
  narrative: string | null;
  llm_model_used: string | null;
};
