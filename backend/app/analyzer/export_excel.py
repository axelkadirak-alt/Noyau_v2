"""Sérialise un AnalyzerReport en classeur Excel multi-feuilles.

Le rapport vit à l'écran (et en JSON dans data/outputs). Les acheteurs veulent
le manipuler dans Excel : trier le réassort, cocher des lignes, l'envoyer au
fournisseur. On produit donc un .xlsx propre, une feuille par section, avec des
en-têtes en français et des largeurs de colonnes lisibles.

openpyxl + pandas sont déjà des dépendances → zéro ajout."""

from __future__ import annotations

from io import BytesIO

import pandas as pd

from app.analyzer.types import AnalyzerReport


def _autosize(writer: pd.ExcelWriter, sheet: str, df: pd.DataFrame) -> None:
    """Largeur de colonne ≈ max(longueur en-tête, contenu), plafonnée."""
    from openpyxl.utils import get_column_letter

    ws = writer.sheets[sheet]
    for i, col in enumerate(df.columns, start=1):
        body = df[col].map(lambda v: len(str(v))).max() if len(df) else 0
        width = min(max(int(body), len(str(col))) + 2, 60)
        ws.column_dimensions[get_column_letter(i)].width = width


def build_xlsx(report: AnalyzerReport) -> bytes:
    """Renvoie les octets d'un .xlsx multi-feuilles à partir du rapport."""
    synthese = pd.DataFrame(
        [
            ("Fichier source", report.source_filename),
            ("Lignes ingérées", report.rows_ingested),
            ("Période — début", report.period_covered[0].isoformat()),
            ("Période — fin", report.period_covered[1].isoformat()),
            ("Nb catégories", len(report.categories)),
            ("Actions cette semaine", len(report.reorder_actions_this_week)),
            ("Actions 2 prochaines sem.", len(report.reorder_actions_next_two_weeks)),
            ("Modèle IA utilisé", report.llm_model_used or "—"),
        ],
        columns=["Indicateur", "Valeur"],
    )

    categories = pd.DataFrame(
        [
            {
                "Catégorie": c.category,
                "DLC": c.dlc_class,
                "SKU distincts": c.distinct_skus,
                "Quantité totale": round(c.total_qty, 1),
                "CA (€)": round(c.total_revenue_eur, 2),
                "Vente/j (30j)": round(c.avg_daily_qty_last_30d, 2),
                "Croissance YoY (%)": None if c.yoy_growth_pct is None else round(c.yoy_growth_pct, 1),
            }
            for c in report.categories
        ]
    )

    def _products(rows) -> pd.DataFrame:
        return pd.DataFrame(
            [
                {
                    "SKU": p.sku,
                    "Produit": p.name,
                    "Catégorie": p.category or "",
                    "Quantité totale": round(p.total_qty, 1),
                    "Vente/j (90j)": round(p.avg_daily_qty_last_90d, 2),
                    "Vente/j (30j)": round(p.avg_daily_qty_last_30d, 2),
                    "Tendance (%)": None if p.velocity_trend_pct is None else round(p.velocity_trend_pct, 1),
                    "Saisonnalité": round(p.seasonality_score, 2),
                    "Dernière vente": p.last_sold.isoformat() if p.last_sold else "",
                }
                for p in rows
            ]
        )

    def _actions(rows) -> pd.DataFrame:
        return pd.DataFrame(
            [
                {
                    "Semaine": a.week_start.isoformat(),
                    "Priorité": a.priority,
                    "Catégorie": a.category,
                    "SKU": a.sku,
                    "Produit": a.product_name,
                    "Cadence": a.cadence,
                    "Qté suggérée": round(a.suggested_qty, 1),
                    "Confiance": round(a.confidence, 2),
                    "Raison": a.reason,
                }
                for a in rows
            ]
        )

    heatmap = pd.DataFrame(
        [
            {
                "Catégorie": h.category,
                "Période": h.period,
                "Quantité": round(h.qty, 1),
                "CA (€)": round(h.revenue_eur, 2),
            }
            for h in report.heatmap_monthly
        ]
    )

    sheets: list[tuple[str, pd.DataFrame]] = [
        ("Synthèse", synthese),
        ("Catégories", categories),
        ("Top produits", _products(report.top_products)),
        ("Flop produits", _products(report.flop_products)),
        ("Réassort - cette semaine", _actions(report.reorder_actions_this_week)),
        ("Réassort - 2 semaines", _actions(report.reorder_actions_next_two_weeks)),
        ("Heatmap mensuelle", heatmap),
    ]

    buf = BytesIO()
    with pd.ExcelWriter(buf, engine="openpyxl") as writer:
        for name, df in sheets:
            # openpyxl plante sur un DataFrame vide sans colonnes → garde-fou
            safe = df if not df.empty else pd.DataFrame({"(vide)": []})
            safe.to_excel(writer, sheet_name=name[:31], index=False)
            _autosize(writer, name[:31], safe)

    return buf.getvalue()
