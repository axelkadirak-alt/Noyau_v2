"""Calculs statistiques en pandas. Pas de LLM ici, juste de la data.

Sortie : CategorySnapshot, ProductSnapshot, HeatmapCell, SeasonalityPattern."""

from __future__ import annotations

from datetime import timedelta

import numpy as np
import pandas as pd

from app.analyzer.types import (
    CategorySnapshot,
    DlcClass,
    HeatmapCell,
    ProductSnapshot,
    SeasonalityPattern,
)


def _dominant_dlc(series: pd.Series) -> DlcClass:
    """Renvoie la classe DLC majoritaire d'un groupe."""
    if series.empty:
        return "unknown"
    counts = series.value_counts()
    return counts.index[0]  # type: ignore[return-value]


def _safe_pct(curr: float, prev: float) -> float | None:
    if prev is None or prev == 0 or pd.isna(prev):
        return None
    return float((curr - prev) / prev * 100)


def category_snapshots(df: pd.DataFrame) -> list[CategorySnapshot]:
    if df.empty:
        return []
    today = df["date"].max()
    cutoff_30 = today - timedelta(days=30)

    by_cat_last_30 = df[df["date"] >= cutoff_30].groupby("category", dropna=False)["quantity"].sum() / 30.0

    # Year-over-year : on compare l'année en cours À DATE (YTD) avec la MÊME fenêtre
    # calendaire de l'année précédente. Sinon on compare une année partielle (ex. jan→juin)
    # à une année pleine, ce qui donne un faux -58% uniforme sur toutes les catégories.
    last_year = today.year
    doy_cutoff = today.dayofyear
    df_ly  = df[df["year"] == last_year]
    df_ly1 = df[(df["year"] == last_year - 1) & (df["date"].dt.dayofyear <= doy_cutoff)]
    yoy_ly  = df_ly.groupby("category", dropna=False)["quantity"].sum()
    yoy_ly1 = df_ly1.groupby("category", dropna=False)["quantity"].sum()

    snaps: list[CategorySnapshot] = []
    grouped = df.groupby("category", dropna=False)
    for category, g in grouped:
        cat = str(category) if pd.notna(category) else "Non catégorisé"
        snaps.append(
            CategorySnapshot(
                category=cat,
                total_qty=float(g["quantity"].sum()),
                total_revenue_eur=float(g["revenue_eur"].sum()),
                distinct_skus=int(g["sku"].nunique()),
                dlc_class=_dominant_dlc(g["dlc_class"]),
                avg_daily_qty_last_30d=float(by_cat_last_30.get(category, 0.0)),
                yoy_growth_pct=_safe_pct(
                    float(yoy_ly.get(category, 0.0)),
                    float(yoy_ly1.get(category, 0.0)),
                ),
            )
        )
    return sorted(snaps, key=lambda s: s.total_revenue_eur, reverse=True)


def _seasonality_score(daily_qty: pd.Series) -> float:
    """0 si plat, ~1 si très saisonnier. coefficient de variation borné."""
    if daily_qty.empty:
        return 0.0
    mean = daily_qty.mean()
    if mean <= 0:
        return 0.0
    cv = daily_qty.std() / mean
    return float(min(1.0, cv / 2.0))


def product_snapshots(
    df: pd.DataFrame, top_n: int = 25
) -> tuple[list[ProductSnapshot], list[ProductSnapshot], list[ProductSnapshot]]:
    """Renvoie (tous_les_produits, top_n_par_qté, flops).

    `tous_les_produits` alimente le réassort (on veut un plan sur TOUT le catalogue
    actif, pas seulement les plus gros vendeurs) ; `top` et `flop` servent l'affichage."""
    if df.empty:
        return [], [], []
    today = df["date"].max()
    cutoff_30 = today - timedelta(days=30)
    cutoff_90 = today - timedelta(days=90)

    by_sku = df.groupby(["sku", "product_name"], dropna=False)

    snaps: list[ProductSnapshot] = []
    for (sku, name), g in by_sku:
        cat = g["category"].dropna().iloc[0] if g["category"].notna().any() else None
        q30 = g[g["date"] >= cutoff_30]["quantity"].sum() / 30.0
        q90 = g[g["date"] >= cutoff_90]["quantity"].sum() / 90.0
        trend = _safe_pct(float(q30), float(q90))

        daily = g.groupby(g["date"].dt.date)["quantity"].sum()
        season = _seasonality_score(daily)
        last_sold = g["date"].max().date() if not g.empty else None

        snaps.append(
            ProductSnapshot(
                sku=str(sku),
                name=str(name),
                category=str(cat) if cat else None,
                total_qty=float(g["quantity"].sum()),
                avg_daily_qty_last_90d=float(q90),
                avg_daily_qty_last_30d=float(q30),
                velocity_trend_pct=trend,
                seasonality_score=season,
                last_sold=last_sold,
            )
        )

    snaps_sorted = sorted(snaps, key=lambda s: s.total_qty, reverse=True)
    tops = snaps_sorted[:top_n]

    # "Flop" = produits encore actifs mais avec forte chute récente
    flops = sorted(
        [s for s in snaps if s.avg_daily_qty_last_90d > 0 and (s.velocity_trend_pct or 0) < -25],
        key=lambda s: s.velocity_trend_pct or 0,
    )[:top_n]

    return snaps_sorted, tops, flops


def dlc_by_sku(df: pd.DataFrame) -> dict[str, str]:
    """DLC dominante PAR PRODUIT, calculée sur les lignes de vente enrichies.

    Indispensable quand le fichier n'a pas de colonne catégorie : la DLC vient
    alors du nom produit (cf. enrich), et c'est CE niveau qu'on veut pour le
    réassort — pas la DLC agrégée de la (seule) catégorie."""
    if df.empty or "dlc_class" not in df:
        return {}
    dom = df.groupby("sku")["dlc_class"].agg(
        lambda s: s.value_counts().index[0] if len(s) else "unknown"
    )
    return {str(k): str(v) for k, v in dom.items()}


def monthly_heatmap(df: pd.DataFrame) -> list[HeatmapCell]:
    if df.empty:
        return []
    g = df.groupby(["category", "period_month"], dropna=False).agg(
        qty=("quantity", "sum"),
        revenue=("revenue_eur", "sum"),
    ).reset_index()
    return [
        HeatmapCell(
            category=str(r["category"]) if pd.notna(r["category"]) else "Non catégorisé",
            period=str(r["period_month"]),
            qty=float(r["qty"]),
            revenue_eur=float(r["revenue"]),
        )
        for _, r in g.iterrows()
    ]


def seasonality(df: pd.DataFrame) -> SeasonalityPattern:
    if df.empty:
        return SeasonalityPattern(by_dow={}, by_month={})

    dow_sum   = df.groupby("dow")["quantity"].mean()
    month_sum = df.groupby("month")["quantity"].mean()

    def _to_factor(s: pd.Series) -> dict[int, float]:
        if s.empty:
            return {}
        base = float(s.mean()) or 1.0
        return {int(k): round(float(v) / base, 3) for k, v in s.items()}

    return SeasonalityPattern(by_dow=_to_factor(dow_sum), by_month=_to_factor(month_sum))


def run_full_analysis(df: pd.DataFrame) -> dict:
    """Pratique : retourne un dict prêt à intégrer dans AnalyzerReport."""
    all_products, tops, flops = product_snapshots(df)
    return {
        "categories":      category_snapshots(df),
        "all_products":    all_products,   # alimente le réassort (catalogue actif complet)
        "top_products":    tops,
        "flop_products":   flops,
        "heatmap_monthly": monthly_heatmap(df),
        "seasonality":     seasonality(df),
        "period_covered":  (df["date"].min().date(), df["date"].max().date()),
        "rows_ingested":   len(df),
    }
