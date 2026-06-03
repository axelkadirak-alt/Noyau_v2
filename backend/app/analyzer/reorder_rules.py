"""Génère le plan de réassort à partir de l'analyse.

Règle métier centrale :
    - DLC courte    → cadence hebdo,     horizon de commande = 7 jours
    - DLC moyenne   → cadence bi-mensuel, horizon = 14 jours
    - DLC longue    → cadence mensuelle, horizon = 30 jours
    - DLC inconnue  → on calque sur la moyenne du fichier (par défaut : bi-mensuel)

Pour chaque produit actif (au moins 1 vente sur 30j), on suggère :
    suggested_qty = avg_daily_qty_last_30d × horizon_jours × (1 + safety_buffer)

`safety_buffer` dépend de la volatilité (seasonality_score) du produit :
    - 0.10 par défaut, +0.20 si très saisonnier.

Priorité :
    1 = DLC courte ET vélocité en hausse           → critique cette semaine
    2 = DLC courte standard, ou moyenne en hausse  → important cette semaine
    3 = DLC longue, ou flop                        → planifier sans urgence"""

from __future__ import annotations

from datetime import date, timedelta

from app.analyzer.types import Cadence, DlcClass, ProductSnapshot, ReorderAction

HORIZON_DAYS: dict[DlcClass, int] = {
    "short": 7,
    "medium": 14,
    "long": 30,
    "unknown": 14,
}

CADENCE: dict[DlcClass, Cadence] = {
    "short": "weekly",
    "medium": "biweekly",
    "long": "monthly",
    "unknown": "biweekly",
}

SAFETY_BUFFER_DEFAULT = 0.10
SAFETY_BUFFER_SEASONAL = 0.30  # appliqué si seasonality_score > 0.6


def _monday_of(d: date) -> date:
    return d - timedelta(days=d.weekday())


def _priority(dlc: DlcClass, velocity_trend_pct: float | None) -> int:
    rising = (velocity_trend_pct or 0) > 15
    if dlc == "short" and rising:
        return 1
    if dlc == "short":
        return 2
    if dlc == "medium" and rising:
        return 2
    return 3


def build_actions(
    products: list[ProductSnapshot],
    product_dlc_map: dict[str, DlcClass],
    today: date | None = None,
) -> tuple[list[ReorderAction], list[ReorderAction]]:
    """Renvoie (actions_cette_semaine, actions_2_prochaines_semaines).

    `product_dlc_map` : sku -> dlc_class, fourni depuis les CategorySnapshot
    (un produit hérite de la DLC majoritaire de sa catégorie)."""

    today = today or date.today()
    this_monday = _monday_of(today)
    next_monday = this_monday + timedelta(days=7)

    this_week: list[ReorderAction] = []
    next_weeks: list[ReorderAction] = []

    for p in products:
        # On ignore les produits sans vente récente
        if p.avg_daily_qty_last_30d <= 0:
            continue

        dlc = product_dlc_map.get(p.sku, "unknown")
        horizon = HORIZON_DAYS[dlc]
        cadence = CADENCE[dlc]

        buffer = SAFETY_BUFFER_SEASONAL if p.seasonality_score > 0.6 else SAFETY_BUFFER_DEFAULT
        qty = round(p.avg_daily_qty_last_30d * horizon * (1 + buffer), 1)

        reason_bits: list[str] = []
        reason_bits.append(f"vélocité 30j = {p.avg_daily_qty_last_30d:.1f}/j")
        if p.velocity_trend_pct is not None:
            sign = "+" if p.velocity_trend_pct >= 0 else ""
            reason_bits.append(f"tendance {sign}{p.velocity_trend_pct:.0f}% vs 90j")
        if p.seasonality_score > 0.6:
            reason_bits.append("forte saisonnalité")
        reason_bits.append(f"DLC {dlc}")

        action = ReorderAction(
            week_start=this_monday,
            category=p.category or "Non catégorisé",
            sku=p.sku,
            product_name=p.name,
            cadence=cadence,
            suggested_qty=qty,
            confidence=round(min(1.0, p.avg_daily_qty_last_90d / max(p.avg_daily_qty_last_30d, 0.1)), 2),
            reason=" · ".join(reason_bits),
            priority=_priority(dlc, p.velocity_trend_pct),
        )

        # DLC courte → toujours dans la semaine. DLC moyenne aussi si le cycle tombe.
        # DLC longue → on la projette sur la prochaine bonne semaine.
        if dlc == "short":
            this_week.append(action)
        elif dlc == "medium":
            # cycle bi-mensuel : on prend la semaine paire ISO
            this_week.append(action) if this_monday.isocalendar().week % 2 == 0 else next_weeks.append(action)
        else:
            next_weeks.append(action.model_copy(update={"week_start": next_monday}))

    this_week.sort(key=lambda a: (a.priority, -a.suggested_qty))
    next_weeks.sort(key=lambda a: (a.priority, -a.suggested_qty))
    return this_week, next_weeks


def product_dlc_from_categories(
    products: list[ProductSnapshot],
    categories: list,
) -> dict[str, DlcClass]:
    """Construit le mapping sku -> dlc en se basant sur la DLC majoritaire de la catégorie."""
    cat_dlc: dict[str, DlcClass] = {c.category: c.dlc_class for c in categories}
    return {p.sku: cat_dlc.get(p.category or "", "unknown") for p in products}
