// Mock data pour le mode démo — calqué sur les réponses du backend FastAPI.
// Remplacé en prod par les vrais endpoints. Activer en laissant NEXT_PUBLIC_API_URL vide.

import type { Mover, Product, ReorderSuggestion, SalesPoint, StockRow } from "@/lib/types";

const SKU_DEFS = [
  { sku: "SKU-0001", name: "Huile d'olive vierge extra 5L", unit: "carton", perishable: false },
  { sku: "SKU-0002", name: "Riz basmati 5kg", unit: "carton", perishable: false },
  { sku: "SKU-0003", name: "Pois chiches secs 5kg", unit: "carton", perishable: false },
  { sku: "SKU-0004", name: "Lentilles vertes 5kg", unit: "carton", perishable: false },
  { sku: "SKU-0005", name: "Semoule moyenne 5kg", unit: "carton", perishable: false },
  { sku: "SKU-0006", name: "Sucre blanc 5kg", unit: "carton", perishable: false },
  { sku: "SKU-0007", name: "Farine T55 25kg", unit: "carton", perishable: false },
  { sku: "SKU-0008", name: "Concentré tomate 4/4", unit: "carton", perishable: false },
  { sku: "SKU-0009", name: "Tomates pelées 4/4", unit: "carton", perishable: false },
  { sku: "SKU-0010", name: "Olives noires sèches 5kg", unit: "carton", perishable: false },
  { sku: "SKU-0011", name: "Viande hachée 15% 5kg", unit: "carton", perishable: true },
  { sku: "SKU-0012", name: "Poulet entier 1.5kg", unit: "carton", perishable: true },
  { sku: "SKU-0013", name: "Merguez fraîches 5kg", unit: "carton", perishable: true },
  { sku: "SKU-0014", name: "Brick feuilles paquet 10", unit: "carton", perishable: true },
  { sku: "SKU-0015", name: "Fromage feta 1kg", unit: "carton", perishable: true },
  { sku: "SKU-0016", name: "Yaourt nature 1kg", unit: "carton", perishable: true },
  { sku: "SKU-0017", name: "Coca-Cola 33cl x24", unit: "pack", perishable: false },
  { sku: "SKU-0018", name: "Eau minérale 1.5L x6", unit: "pack", perishable: false },
  { sku: "SKU-0019", name: "Jus orange 1L x6", unit: "pack", perishable: false },
  { sku: "SKU-0020", name: "Thé à la menthe boîte 100g", unit: "carton", perishable: false },
];

const SUPPLIERS = ["Metro Cash & Carry", "Pomona Terre Azur", "Producteur Local Bio"];

// Utilitaire pour des IDs stables
const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const fmt = (d: Date) => d.toISOString().slice(0, 10);

export function getProducts(): Product[] {
  return SKU_DEFS.map((p, i) => ({
    id: uid(i + 1),
    sku: p.sku,
    name: p.name,
    unit: p.unit,
    perishable: p.perishable,
    is_active: true,
  }));
}

// Statuts variés pour rendre le dashboard parlant
const STATUS_MAP: Array<{ status: StockRow["status"]; qoh: number; daily: number; expiryDays?: number }> = [
  { status: "ok",           qoh: 150, daily: 6,  expiryDays: 300 },
  { status: "ok",           qoh: 220, daily: 10, expiryDays: 300 },
  { status: "low",          qoh: 35,  daily: 4,  expiryDays: 300 },
  { status: "ok",           qoh: 80,  daily: 5,  expiryDays: 300 },
  { status: "overstock",    qoh: 600, daily: 7,  expiryDays: 300 },
  { status: "ok",           qoh: 200, daily: 9,  expiryDays: 300 },
  { status: "ok",           qoh: 130, daily: 6,  expiryDays: 300 },
  { status: "low",          qoh: 28,  daily: 3,  expiryDays: 300 },
  { status: "ok",           qoh: 90,  daily: 4,  expiryDays: 300 },
  { status: "ok",           qoh: 110, daily: 5,  expiryDays: 300 },
  { status: "expiring_soon",qoh: 45,  daily: 8,  expiryDays: 2   },
  { status: "stockout",     qoh: 0,   daily: 12, expiryDays: 7   },
  { status: "expiring_soon",qoh: 30,  daily: 9,  expiryDays: 3   },
  { status: "ok",           qoh: 70,  daily: 4,  expiryDays: 5   },
  { status: "stockout",     qoh: 0,   daily: 6,  expiryDays: 7   },
  { status: "low",          qoh: 22,  daily: 3,  expiryDays: 5   },
  { status: "overstock",    qoh: 800, daily: 11, expiryDays: 300 },
  { status: "ok",           qoh: 320, daily: 14, expiryDays: 300 },
  { status: "low",          qoh: 26,  daily: 5,  expiryDays: 300 },
  { status: "ok",           qoh: 50,  daily: 2,  expiryDays: 300 },
];

export function getStockRows(): StockRow[] {
  const today = new Date();
  return SKU_DEFS.map((p, i) => {
    const m = STATUS_MAP[i];
    const dayMs = 24 * 60 * 60 * 1000;
    const expiry = new Date(today.getTime() + m.expiryDays! * dayMs);
    return {
      product_id: uid(i + 1),
      sku: p.sku,
      name: p.name,
      quantity_on_hand: m.qoh,
      avg_daily_demand: m.daily,
      days_of_cover: m.daily > 0 ? Number((m.qoh / m.daily).toFixed(1)) : null,
      next_expiry: p.perishable ? fmt(expiry) : null,
      status: m.status,
    };
  }).sort((a, b) => {
    const order = { stockout: 0, expiring_soon: 1, low: 2, overstock: 3, ok: 4 };
    return order[a.status] - order[b.status];
  });
}

export function getReorderSuggestions(): ReorderSuggestion[] {
  const stock = getStockRows();
  const critical = stock.filter((s) => s.status === "stockout" || s.status === "low" || s.status === "expiring_soon");
  return critical.map((s, i) => {
    const supplier = SUPPLIERS[i % SUPPLIERS.length];
    const horizonDays = 14;
    const expectedDemand = s.avg_daily_demand * horizonDays;
    const deficit = Math.max(6, Math.ceil((expectedDemand - s.quantity_on_hand) / 6) * 6);
    return {
      id: uid(1000 + i),
      product_id: s.product_id,
      sku: s.sku,
      name: s.name,
      suggested_qty: deficit,
      reason: s.status === "stockout" ? "stockout_risk" : s.status === "expiring_soon" ? "expiring_soon" : "below_safety_stock",
      days_of_cover: s.days_of_cover,
      supplier_name: supplier,
      status: "open",
    };
  });
}

export function getSalesTimeseries(days = 90): SalesPoint[] {
  const out: SalesPoint[] = [];
  const today = new Date();
  for (let i = days; i >= 1; i--) {
    const d = new Date(today.getTime() - i * 24 * 60 * 60 * 1000);
    const dow = d.getDay();
    const base = 180 + 40 * Math.sin(i / 7);
    const weekend = dow === 5 || dow === 6 ? 1.3 : 1.0;
    const trend = 1 + (days - i) / (days * 4); // légère croissance
    const noise = 0.85 + Math.random() * 0.3;
    const qty = Math.round(base * weekend * trend * noise);
    const revenue = qty * (12 + Math.random() * 8);
    out.push({ ts: d.toISOString(), qty, revenue_eur: Math.round(revenue) });
  }
  return out;
}

export function getMovers(): Mover[] {
  // Mix de hausses et baisses pour le top movers
  return [
    { sku: "SKU-0017", name: "Coca-Cola 33cl x24", current_qty: 1240, previous_qty: 760, delta_pct: 63 },
    { sku: "SKU-0018", name: "Eau minérale 1.5L x6", current_qty: 980, previous_qty: 620, delta_pct: 58 },
    { sku: "SKU-0013", name: "Merguez fraîches 5kg", current_qty: 320, previous_qty: 220, delta_pct: 45 },
    { sku: "SKU-0011", name: "Viande hachée 15% 5kg", current_qty: 410, previous_qty: 310, delta_pct: 32 },
    { sku: "SKU-0019", name: "Jus orange 1L x6", current_qty: 280, previous_qty: 215, delta_pct: 30 },
    { sku: "SKU-0005", name: "Semoule moyenne 5kg", current_qty: 195, previous_qty: 190, delta_pct: 2 },
    { sku: "SKU-0006", name: "Sucre blanc 5kg", current_qty: 220, previous_qty: 240, delta_pct: -8 },
    { sku: "SKU-0007", name: "Farine T55 25kg", current_qty: 175, previous_qty: 205, delta_pct: -15 },
    { sku: "SKU-0020", name: "Thé à la menthe boîte 100g", current_qty: 95,  previous_qty: 130, delta_pct: -27 },
    { sku: "SKU-0014", name: "Brick feuilles paquet 10",   current_qty: 70,  previous_qty: 105, delta_pct: -33 },
    { sku: "SKU-0004", name: "Lentilles vertes 5kg", current_qty: 110, previous_qty: 175, delta_pct: -37 },
  ];
}
