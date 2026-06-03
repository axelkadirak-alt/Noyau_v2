export type StockRow = {
  product_id: string;
  sku: string;
  name: string;
  quantity_on_hand: number;
  avg_daily_demand: number;
  days_of_cover: number | null;
  next_expiry: string | null;
  status: "ok" | "low" | "stockout" | "overstock" | "expiring_soon";
};

export type Product = {
  id: string;
  sku: string;
  name: string;
  unit: string;
  perishable: boolean;
  is_active: boolean;
};

export type ReorderSuggestion = {
  id: string;
  product_id: string;
  sku: string;
  name: string;
  suggested_qty: number;
  reason: string;
  days_of_cover: number | null;
  supplier_name: string | null;
  status: string;
};

export type SalesPoint = {
  ts: string;
  qty: number;
  revenue_eur: number;
};

export type Mover = {
  sku: string;
  name: string;
  current_qty: number;
  previous_qty: number;
  delta_pct: number | null;
};

export type ForecastPoint = {
  product_id: string;
  forecast_date: string;
  horizon_days: number;
  predicted_demand: number;
  lower_bound: number | null;
  upper_bound: number | null;
};
