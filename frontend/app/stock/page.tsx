"use client";

import useSWR from "swr";
import { fetcher } from "@/lib/api";
import { StatusBadge } from "@/components/StatusBadge";
import type { StockRow } from "@/lib/types";
import { useState } from "react";

export default function StockPage() {
  const { data: rows = [], isLoading } = useSWR<StockRow[]>("/stock", fetcher);
  const [filter, setFilter] = useState<string>("all");

  const filtered = rows.filter((r) => (filter === "all" ? true : r.status === filter));

  return (
    <div className="space-y-4">
      <header className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Stock</h1>
          <p className="text-muted text-sm">Position courante par SKU, classée par criticité</p>
        </div>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="bg-panel border border-border rounded-md px-3 py-2 text-sm"
        >
          <option value="all">Tous ({rows.length})</option>
          <option value="stockout">Ruptures</option>
          <option value="low">Bas</option>
          <option value="expiring_soon">DLC proches</option>
          <option value="overstock">Surstock</option>
          <option value="ok">OK</option>
        </select>
      </header>

      <div className="card overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="text-muted text-left bg-bg/50">
            <tr>
              <th className="py-3 px-4">SKU</th>
              <th>Produit</th>
              <th className="text-right">Stock</th>
              <th className="text-right">Demande / j</th>
              <th className="text-right">Jours de couv.</th>
              <th>DLC</th>
              <th>Statut</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={7} className="py-8 text-center text-muted">Chargement…</td></tr>}
            {filtered.map((r) => (
              <tr key={r.product_id} className="border-t border-border">
                <td className="py-2 px-4 font-mono text-xs">{r.sku}</td>
                <td>{r.name}</td>
                <td className="text-right">{r.quantity_on_hand.toFixed(0)}</td>
                <td className="text-right text-muted">{r.avg_daily_demand.toFixed(1)}</td>
                <td className="text-right">{r.days_of_cover?.toFixed(1) ?? "—"}</td>
                <td className="text-muted text-xs">{r.next_expiry ?? "—"}</td>
                <td><StatusBadge status={r.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
