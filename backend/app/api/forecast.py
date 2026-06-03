from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_org
from app.db.session import get_db
from app.schemas.common import ForecastOut, ReorderSuggestionOut
from app.services.forecasting import forecast_product
from app.services.reorder import generate_reorder_suggestions

router = APIRouter(prefix="/forecast", tags=["forecast"])


@router.get("/{product_id}", response_model=list[ForecastOut])
async def forecast_one(
    product_id: UUID,
    horizon_days: int = Query(14, ge=1, le=90),
    org_id: UUID = Depends(get_current_org),
    db: AsyncSession = Depends(get_db),
):
    points = await forecast_product(db, org_id, product_id, horizon_days=horizon_days)
    return [
        ForecastOut(
            product_id=product_id,
            forecast_date=p.forecast_date,
            horizon_days=p.horizon_days,
            predicted_demand=p.predicted_demand,
            lower_bound=p.lower_bound,
            upper_bound=p.upper_bound,
            model_name="baseline_dow_v1",
        )
        for p in points
    ]


@router.post("/reorder/refresh")
async def refresh_reorder(
    org_id: UUID = Depends(get_current_org),
    db: AsyncSession = Depends(get_db),
):
    n = await generate_reorder_suggestions(db, org_id)
    return {"inserted": n}


@router.get("/reorder/suggestions", response_model=list[ReorderSuggestionOut])
async def list_reorder(
    org_id: UUID = Depends(get_current_org),
    db: AsyncSession = Depends(get_db),
):
    sql = text("""
        SELECT
            rs.id, rs.product_id, p.sku, p.name,
            rs.suggested_qty::float, rs.reason::text AS reason,
            rs.days_of_cover::float, s.name AS supplier_name, rs.status
        FROM reorder_suggestions rs
        JOIN products p   ON p.id = rs.product_id
        LEFT JOIN suppliers s ON s.id = rs.supplier_id
        WHERE rs.organization_id = :org AND rs.status = 'open'
        ORDER BY rs.days_of_cover NULLS FIRST, p.sku
    """)
    rows = (await db.execute(sql, {"org": str(org_id)})).all()
    return [dict(r._mapping) for r in rows]
