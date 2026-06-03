"use client";

import { useState } from "react";
import { Upload, Download } from "lucide-react";

import { API_URL } from "@/lib/api";
import type { AnalyzerReport } from "@/lib/analyzer";

import { HeatmapVentes } from "@/components/analyze/HeatmapVentes";
import { ReorderCalendar } from "@/components/analyze/ReorderCalendar";
import { NarrativeBox } from "@/components/analyze/NarrativeBox";

export default function AnalyzePage() {
  const [file, setFile] = useState<File | null>(null);
  const [llm, setLlm] = useState(true);
  const [report, setReport] = useState<AnalyzerReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!file) return;
    setBusy(true);
    setError(null);
    setReport(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const url = `${API_URL}/api/analyze/upload?llm=${llm}`;
      const res = await fetch(url, { method: "POST", body: fd });
      if (!res.ok) {
        const body = await res.text();
        throw new Error(`${res.status} — ${body.slice(0, 300)}`);
      }
      const data = (await res.json()) as AnalyzerReport;
      setReport(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function exportXlsx() {
    if (!report) return;
    setExporting(true);
    setError(null);
    try {
      const res = await fetch(`${API_URL}/api/analyze/export`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(report),
      });
      if (!res.ok) throw new Error(`${res.status} — ${(await res.text()).slice(0, 200)}`);
      const blob = await res.blob();
      const base = report.source_filename.replace(/\.[^.]+$/, "") || "rapport";
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `rapport_${base}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(a.href);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Analyser un Excel de ventes</h1>
        <p className="text-muted text-sm">
          Upload tes ventes (2024 + 2025 + 2026), reçois le plan de commandes de la semaine.
        </p>
      </header>

      <section className="card">
        <div className="flex flex-col sm:flex-row gap-4 sm:items-end">
          <label className="flex-1 cursor-pointer">
            <div className="text-xs text-muted mb-1">Fichier .xlsx</div>
            <div className="bg-bg/50 border border-dashed border-border rounded-md px-3 py-3 flex items-center gap-2">
              <Upload size={16} className="text-muted" />
              <span className="truncate text-sm">
                {file ? file.name : "Glisse ton fichier ici ou clique"}
              </span>
            </div>
            <input
              type="file"
              accept=".xlsx,.xlsm"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={llm} onChange={(e) => setLlm(e.target.checked)} />
            Résumé LLM (Gemini Flash)
          </label>
          <button
            onClick={submit}
            disabled={!file || busy}
            className="bg-primary/90 hover:bg-primary text-bg font-medium text-sm rounded-md px-5 py-2 disabled:opacity-50"
          >
            {busy ? "Analyse…" : "Analyser"}
          </button>
        </div>

        {error && (
          <div className="mt-3 text-sm text-danger border border-danger/30 bg-danger/10 rounded-md p-3 whitespace-pre-wrap">
            {error}
          </div>
        )}
      </section>

      {report && (
        <>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Résultat</h2>
            <button
              onClick={exportXlsx}
              disabled={exporting}
              className="flex items-center gap-2 border border-border hover:bg-bg/50 text-sm rounded-md px-4 py-2 disabled:opacity-50"
            >
              <Download size={15} />
              {exporting ? "Export…" : "Exporter Excel"}
            </button>
          </div>

          <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Kpi label="Lignes ingérées" value={report.rows_ingested.toLocaleString("fr-FR")} />
            <Kpi label="Période" value={`${report.period_covered[0]} → ${report.period_covered[1]}`} small />
            <Kpi label="Catégories" value={report.categories.length} />
            <Kpi label="Actions cette semaine" value={report.reorder_actions_this_week.length} accent />
          </section>

          {report.narrative && <NarrativeBox text={report.narrative} model={report.llm_model_used} />}

          <ReorderCalendar
            thisWeek={report.reorder_actions_this_week}
            nextWeeks={report.reorder_actions_next_two_weeks}
          />

          <HeatmapVentes cells={report.heatmap_monthly} />

          <section className="card">
            <h3 className="text-md font-medium mb-3">Top 10 catégories (CA)</h3>
            <table className="w-full text-sm">
              <thead className="text-muted text-left">
                <tr>
                  <th className="py-1">Catégorie</th>
                  <th>DLC</th>
                  <th className="text-right">SKU</th>
                  <th className="text-right">CA</th>
                  <th className="text-right">Vente / j (30d)</th>
                  <th className="text-right">YoY</th>
                </tr>
              </thead>
              <tbody>
                {report.categories.slice(0, 10).map((c) => (
                  <tr key={c.category} className="border-t border-border">
                    <td className="py-1">{c.category}</td>
                    <td className="text-muted text-xs">{c.dlc_class}</td>
                    <td className="text-right">{c.distinct_skus}</td>
                    <td className="text-right">{Math.round(c.total_revenue_eur).toLocaleString("fr-FR")} €</td>
                    <td className="text-right text-muted">{c.avg_daily_qty_last_30d.toFixed(1)}</td>
                    <td className={`text-right ${(c.yoy_growth_pct ?? 0) >= 0 ? "text-primary" : "text-danger"}`}>
                      {c.yoy_growth_pct == null ? "—" : `${c.yoy_growth_pct > 0 ? "+" : ""}${c.yoy_growth_pct.toFixed(0)}%`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  );
}

function Kpi({ label, value, accent, small }: { label: string; value: number | string; accent?: boolean; small?: boolean }) {
  return (
    <div className="card">
      <div className="text-muted text-xs uppercase tracking-wider">{label}</div>
      <div className={`${small ? "text-base" : "text-2xl"} font-semibold mt-2 ${accent ? "text-primary" : ""}`}>{value}</div>
    </div>
  );
}
