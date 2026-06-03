"use client";

import useSWR from "swr";
import { fetcher } from "@/lib/api";
import type { ReorderSuggestion, StockRow } from "@/lib/types";
import Link from "next/link";

export default function DashboardPage() {
  const { data: stock = [] } = useSWR<StockRow[]>("/stock", fetcher);
  const { data: reorder = [] } = useSWR<ReorderSuggestion[]>("/forecast/reorder/suggestions", fetcher);

  const stockouts = stock.filter((s) => s.status === "stockout").length;
  const low = stock.filter((s) => s.status === "low").length;
  const expiring = stock.filter((s) => s.status === "expiring_soon").length;
  const totalValue = 0; // TODO: à brancher quand on aura l'endpoint /stock/value

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Tableau de bord</h1>
        <p className="text-muted text-sm">Vue d'ensemble du stock et des actions à mener</p>
      </header>

      <div className="grid grid-cols-4 gap-4">
        <Kpi label="Ruptures" value={stockouts} accent="danger" href="/stock" />
        <Kpi label="Stock bas" value={low} accent="warn" href="/stock" />
        <Kpi label="DLC proches" value={expiring} accent="warn" href="/stock" />
        <Kpi label="Suggestions de réassort" value={reorder.length} accent="primary" href="/forecast" />
      </div>

      <section className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-medium">Top 10 suggestions de réassort</h2>
          <Link href="/forecast" className="text-sm text-primary">Tout voir →</Link>
        </div>
        <table className="w-full text-sm">
          <thead className="text-muted text-left">
            <tr>
              <th className="py-2">SKU</th>
              <th>Produit</th>
              <th>Fournisseur</th>
              <th className="text-right">Qté suggérée</th>
              <th className="text-right">Jours de couv.</th>
              <th>Raison</th>
            </tr>
          </thead>
          <tbody>
            {reorder.slice(0, 10).map((r) => (
              <tr key={r.id} className="border-t border-border">
                <td className="py-2 font-mono text-xs">{r.sku}</td>
                <td>{r.name}</td>
                <td className="text-muted">{r.supplier_name ?? "—"}</td>
                <td className="text-right">{r.suggested_qty}</td>
                <td className="text-right">{r.days_of_cover?.toFixed(1) ?? "—"}</td>
                <td className="text-muted">{r.reason}</td>
              </tr>
            ))}
            {reorder.length === 0 && (
              <tr><td colSpan={6} className="py-6 text-center text-muted">
                Aucune suggestion. Lance le calcul via <span className="font-mono">/forecast</span>.
              </td></tr>
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}

function Kpi({ label, value, accent, href }: { label: string; value: number; accent: "primary" | "warn" | "danger"; href: string }) {
  const color = accent === "danger" ? "text-danger" : accent === "warn" ? "text-warn" : "text-primary";
  return (
    <Link href={href} className="card hover:border-primary/40 transition">
      <div className="text-muted text-xs uppercase tracking-wider">{label}</div>
      <div className={`text-3xl font-semibold mt-2 ${color}`}>{value}</div>
    </Link>
  );
}
