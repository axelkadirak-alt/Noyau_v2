"""Types partagés par les étapes du pipeline. Pydantic pour pouvoir
sérialiser directement en réponse FastAPI."""

from __future__ import annotations

from datetime import date
from typing import Literal

from pydantic import BaseModel

DlcClass = Literal["short", "medium", "long", "unknown"]
Cadence = Literal["weekly", "biweekly", "monthly", "on_demand"]


class CategorySnapshot(BaseModel):
    category: str
    total_qty: float
    total_revenue_eur: float
    distinct_skus: int
    dlc_class: DlcClass
    avg_daily_qty_last_30d: float
    yoy_growth_pct: float | None


class ProductSnapshot(BaseModel):
    sku: str
    name: str
    category: str | None
    total_qty: float
    avg_daily_qty_last_90d: float
    avg_daily_qty_last_30d: float
    velocity_trend_pct: float | None    # variation 30j vs 90j en %
    seasonality_score: float            # 0 = plat, 1 = très saisonnier
    last_sold: date | None


class SeasonalityPattern(BaseModel):
    """Coefficient multiplicateur par maille temporelle.
    >1 = pic, <1 = creux, base = 1.0."""

    by_dow: dict[int, float]   # 0=lundi, 6=dimanche
    by_month: dict[int, float] # 1=janvier, 12=décembre


class ReorderAction(BaseModel):
    """Une ligne d'action concrète : « cette semaine, recommander X de Y »."""

    week_start: date
    category: str
    sku: str
    product_name: str
    cadence: Cadence
    suggested_qty: float
    confidence: float            # 0..1
    reason: str                  # justification courte lisible
    priority: int                # 1 = critique, 3 = nice-to-have


class HeatmapCell(BaseModel):
    category: str
    period: str   # ex "2025-03" ou "2025-W12"
    qty: float
    revenue_eur: float


class AnalyzerReport(BaseModel):
    source_filename: str
    rows_ingested: int
    period_covered: tuple[date, date]

    categories: list[CategorySnapshot]
    top_products: list[ProductSnapshot]
    flop_products: list[ProductSnapshot]
    heatmap_monthly: list[HeatmapCell]
    seasonality: SeasonalityPattern

    reorder_actions_this_week: list[ReorderAction]
    reorder_actions_next_two_weeks: list[ReorderAction]

    narrative: str | None = None      # résumé LLM, optionnel
    llm_model_used: str | None = None
