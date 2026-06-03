"use client";

import type { HeatmapCell } from "@/lib/analyzer";

export function HeatmapVentes({ cells }: { cells: HeatmapCell[] }) {
  // Build axes
  const periods = Array.from(new Set(cells.map((c) => c.period))).sort();
  const categories = Array.from(new Set(cells.map((c) => c.category)));

  // Index for fast lookup
  const idx = new Map<string, HeatmapCell>();
  cells.forEach((c) => idx.set(`${c.category}|${c.period}`, c));

  // Color scale per category : min/max revenue
  const maxByCategory = new Map<string, number>();
  cells.forEach((c) => {
    maxByCategory.set(c.category, Math.max(maxByCategory.get(c.category) ?? 0, c.revenue_eur));
  });

  return (
    <div className="card overflow-x-auto">
      <h3 className="text-md font-medium mb-3">Cartographie des ventes — catégories × mois</h3>
      <table className="text-xs">
        <thead>
          <tr>
            <th className="text-left text-muted pr-3 sticky left-0 bg-panel">Catégorie</th>
            {periods.map((p) => (
              <th key={p} className="px-1 py-1 text-muted font-normal">{p.slice(2)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {categories.map((cat) => {
            const max = maxByCategory.get(cat) ?? 1;
            return (
              <tr key={cat}>
                <td className="pr-3 py-1 sticky left-0 bg-panel max-w-[180px] truncate" title={cat}>{cat}</td>
                {periods.map((p) => {
                  const c = idx.get(`${cat}|${p}`);
                  const intensity = c ? Math.min(1, c.revenue_eur / max) : 0;
                  const bg = c ? `rgba(90, 181, 138, ${0.08 + 0.7 * intensity})` : "transparent";
                  return (
                    <td
                      key={p}
                      title={c ? `${cat} · ${p} : ${Math.round(c.revenue_eur)} € (${c.qty.toFixed(0)} qty)` : "—"}
                      style={{ background: bg }}
                      className="w-9 h-7 border border-border/30"
                    />
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="text-xs text-muted mt-3">Plus c'est foncé, plus le chiffre d'affaires du mois est élevé pour cette catégorie.</div>
    </div>
  );
}
