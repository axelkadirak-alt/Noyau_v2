"use client";

import useSWR, { mutate } from "swr";
import { api, fetcher } from "@/lib/api";
import type { ReorderSuggestion } from "@/lib/types";
import { useState } from "react";

export default function ForecastPage() {
  const { data: rows = [] } = useSWR<ReorderSuggestion[]>("/forecast/reorder/suggestions", fetcher);
  const [busy, setBusy] = useState(false);

  async function refresh() {
    setBusy(true);
    try {
      await api("/forecast/reorder/refresh", { method: "POST" });
      await mutate("/forecast/reorder/suggestions");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <header className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Réassort & forecast</h1>
          <p className="text-muted text-sm">Suggestions calculées à partir du forecast baseline (DOW × moyenne mobile 28j)</p>
        </div>
        <button
          onClick={refresh}
          disabled={busy}
          className="bg-primary/90 hover:bg-primary text-bg font-medium text-sm rounded-md px-4 py-2 disabled:opacity-50"
        >
          {busy ? "Calcul…" : "Recalculer"}
        </button>
      </header>

      <div className="card overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="text-muted text-left bg-bg/50">
            <tr>
              <th className="py-3 px-4">SKU</th>
              <th>Produit</th>
              <th>Fournisseur</th>
              <th className="text-right">Qté</th>
              <th className="text-right">Jours de couv.</th>
              <th>Raison</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-border">
                <td className="py-2 px-4 font-mono text-xs">{r.sku}</td>
                <td>{r.name}</td>
                <td className="text-muted">{r.supplier_name ?? "—"}</td>
                <td className="text-right">{r.suggested_qty}</td>
                <td className="text-right">{r.days_of_cover?.toFixed(1) ?? "—"}</td>
                <td className="text-muted">{r.reason}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-muted">
                  Aucune suggestion. Clique sur « Recalculer ».
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
