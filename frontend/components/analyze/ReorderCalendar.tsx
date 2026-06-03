"use client";

import type { ReorderAction } from "@/lib/analyzer";

function priorityClass(p: number) {
  if (p === 1) return "badge-stockout";
  if (p === 2) return "badge-low";
  return "badge-over";
}

function priorityLabel(p: number) {
  return p === 1 ? "Critique" : p === 2 ? "Important" : "À planifier";
}

function cadenceLabel(c: ReorderAction["cadence"]) {
  return c === "weekly" ? "Hebdo" : c === "biweekly" ? "Bi-mensuel" : c === "monthly" ? "Mensuel" : "À la demande";
}

export function ReorderCalendar({
  thisWeek,
  nextWeeks,
}: {
  thisWeek: ReorderAction[];
  nextWeeks: ReorderAction[];
}) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <Column title={`À commander cette semaine (${thisWeek.length})`} actions={thisWeek} accent />
      <Column title={`À planifier sur 2 semaines (${nextWeeks.length})`} actions={nextWeeks} />
    </div>
  );
}

function Column({ title, actions, accent = false }: { title: string; actions: ReorderAction[]; accent?: boolean }) {
  return (
    <div className="card">
      <h3 className={`text-md font-medium mb-3 ${accent ? "text-primary" : ""}`}>{title}</h3>
      {actions.length === 0 ? (
        <p className="text-muted text-sm">Aucune action.</p>
      ) : (
        <ul className="space-y-2 text-sm">
          {actions.map((a, i) => (
            <li key={`${a.sku}-${i}`} className="border-b border-border/40 pb-2 last:border-b-0">
              <div className="flex justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="truncate"><span className="font-mono text-xs text-muted">{a.sku}</span> {a.product_name}</div>
                  <div className="text-xs text-muted mt-0.5">{a.category} · {cadenceLabel(a.cadence)}</div>
                  <div className="text-xs text-muted mt-0.5">{a.reason}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-semibold">{a.suggested_qty}</div>
                  <span className={`badge ${priorityClass(a.priority)} mt-1 inline-block`}>{priorityLabel(a.priority)}</span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
