"use client";

import useSWR from "swr";
import { fetcher } from "@/lib/api";
import type { Mover, SalesPoint } from "@/lib/types";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";

export default function SalesPage() {
  const { data: series = [] } = useSWR<SalesPoint[]>("/sales/timeseries?days=90", fetcher);
  const { data: movers = [] } = useSWR<Mover[]>("/sales/trends/movers", fetcher);

  const chartData = series.map((p) => ({
    date: new Date(p.ts).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" }),
    qty: p.qty,
    revenue: Math.round(p.revenue_eur),
  }));

  const up = [...movers].sort((a, b) => (b.delta_pct ?? -Infinity) - (a.delta_pct ?? -Infinity)).slice(0, 5);
  const down = [...movers].sort((a, b) => (a.delta_pct ?? Infinity) - (b.delta_pct ?? Infinity)).slice(0, 5);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Ventes & trends</h1>
        <p className="text-muted text-sm">90 derniers jours, comparé au 28 jours précédents</p>
      </header>

      <section className="card">
        <h2 className="text-lg font-medium mb-4">Volume de ventes (qté / jour)</h2>
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={chartData}>
            <CartesianGrid stroke="#1E2330" strokeDasharray="3 3" />
            <XAxis dataKey="date" stroke="#8A92A6" fontSize={11} />
            <YAxis stroke="#8A92A6" fontSize={11} />
            <Tooltip contentStyle={{ background: "#12151C", border: "1px solid #1E2330" }} />
            <Line type="monotone" dataKey="qty" stroke="#5AB58A" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </section>

      <div className="grid grid-cols-2 gap-4">
        <MoversList title="Top en hausse" rows={up} positive />
        <MoversList title="Top en baisse" rows={down} positive={false} />
      </div>
    </div>
  );
}

function MoversList({ title, rows, positive }: { title: string; rows: Mover[]; positive: boolean }) {
  return (
    <div className="card">
      <h3 className="text-md font-medium mb-3">{title}</h3>
      <ul className="space-y-2 text-sm">
        {rows.map((r) => (
          <li key={r.sku} className="flex justify-between border-b border-border/50 pb-1">
            <span>
              <span className="font-mono text-xs text-muted mr-2">{r.sku}</span>
              {r.name}
            </span>
            <span className={r.delta_pct == null ? "text-muted" : r.delta_pct >= 0 ? "text-primary" : "text-danger"}>
              {r.delta_pct == null ? "—" : `${r.delta_pct > 0 ? "+" : ""}${r.delta_pct.toFixed(0)}%`}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
