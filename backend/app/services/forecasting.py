"""Forecasting de demande.

V1 = baseline naïve : moyenne mobile 28 jours + saisonnalité hebdo (multiplicateur DOW).
V2 prévue = statsforecast (AutoETS / SeasonalNaive / AutoARIMA) en batch nocturne.

L'API expose `forecast_product` qui retourne une prédiction par jour sur N jours.
On garde la baseline en sync code car elle sert aussi de fallback si le modèle ML
échoue ou si le SKU a < 28 jours d'historique."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta
from uuid import UUID

import pandas as pd
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession


@dataclass
class ForecastPoint:
    forecast_date: date
    horizon_days: int
    predicted_demand: float
    lower_bound: float | None
    upper_bound: float | None


async def _load_history(db: AsyncSession, org_id: UUID, product_id: UUID, days: int = 120) -> pd.DataFrame:
    sql = text("""
        SELECT date_trunc('day', sold_at)::date AS d, SUM(quantity)::float AS qty
        FROM sales
        WHERE organization_id = :org
          AND product_id = :pid
          AND sold_at >= NOW() - (:days || ' days')::interval
        GROUP BY d
        ORDER BY d
    """)
    result = await db.execute(sql, {"org": str(org_id), "pid": str(product_id), "days": str(days)})
    rows = [dict(r._mapping) for r in result]
    if not rows:
        return pd.DataFrame(columns=["d", "qty"])
    df = pd.DataFrame(rows)
    df["d"] = pd.to_datetime(df["d"])
    return df.set_index("d").sort_index()


def _baseline_forecast(history: pd.DataFrame, horizon_days: int) -> list[ForecastPoint]:
    if history.empty:
        today = date.today()
        return [
            ForecastPoint(today + timedelta(days=i + 1), i + 1, 0.0, 0.0, 0.0)
            for i in range(horizon_days)
        ]

    # Combler les jours sans vente avec 0 pour ne pas surestimer
    full_idx = pd.date_range(history.index.min(), history.index.max(), freq="D")
    daily = history["qty"].reindex(full_idx, fill_value=0.0)

    overall_mean = float(daily.tail(28).mean())
    overall_std = float(daily.tail(28).std() or 0.0)

    dow_mean = daily.groupby(daily.index.dayofweek).mean()
    grand_mean = float(dow_mean.mean() or 1e-9)
    dow_factor = {int(k): float(v) / grand_mean if grand_mean else 1.0 for k, v in dow_mean.items()}

    today = date.today()
    points: list[ForecastPoint] = []
    for i in range(horizon_days):
        d = today + timedelta(days=i + 1)
        factor = dow_factor.get(d.weekday(), 1.0)
        mu = max(0.0, overall_mean * factor)
        sigma = overall_std * factor
        points.append(
            ForecastPoint(
                forecast_date=d,
                horizon_days=i + 1,
                predicted_demand=round(mu, 3),
                lower_bound=round(max(0.0, mu - 1.96 * sigma), 3),
                upper_bound=round(mu + 1.96 * sigma, 3),
            )
        )
    return points


async def forecast_product(
    db: AsyncSession, org_id: UUID, product_id: UUID, horizon_days: int = 14
) -> list[ForecastPoint]:
    history = await _load_history(db, org_id, product_id)
    return _baseline_forecast(history, horizon_days)
