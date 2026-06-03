from datetime import datetime, timedelta
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_org
from app.db.session import get_db

router = APIRouter(prefix="/sales", tags=["sales"])


@router.get("/timeseries")
async def sales_timeseries(
    org_id: UUID = Depends(get_current_org),
    db: AsyncSession = Depends(get_db),
    product_id: UUID | None = None,
    days: int = Query(90, ge=7, le=365),
    bucket: str = Query("1 day", pattern="^(1 hour|1 day|1 week)$"),
):
    """Série temporelle agrégée — utilise time_bucket de TimescaleDB."""
    where_product = "AND product_id = :product_id" if product_id else ""
    sql = text(f"""
        SELECT
            time_bucket(:bucket, sold_at) AS ts,
            SUM(quantity)::float        AS qty,
            SUM(quantity * unit_price_eur)::float AS revenue_eur
        FROM sales
        WHERE organization_id = :org
          AND sold_at >= NOW() - (:days || ' days')::interval
          {where_product}
        GROUP BY ts
        ORDER BY ts
    """)
    params = {"org": str(org_id), "bucket": bucket, "days": str(days)}
    if product_id:
        params["product_id"] = str(product_id)
    result = await db.execute(sql, params)
    return [dict(r._mapping) for r in result]


@router.get("/trends/movers")
async def top_movers(
    org_id: UUID = Depends(get_current_org),
    db: AsyncSession = Depends(get_db),
    window_days: int = 28,
    compare_window_days: int = 28,
    limit: int = 20,
):
    """Top movers : produits qui ont le plus monté/baissé entre la fenêtre
    [-2W, -W] et la fenêtre récente [-W, now]."""
    now = datetime.utcnow()
    sql = text("""
        WITH curr AS (
            SELECT product_id, SUM(quantity) AS q
            FROM sales
            WHERE organization_id = :org
              AND sold_at >= :curr_from
            GROUP BY product_id
        ),
        prev AS (
            SELECT product_id, SUM(quantity) AS q
            FROM sales
            WHERE organization_id = :org
              AND sold_at >= :prev_from AND sold_at < :curr_from
            GROUP BY product_id
        )
        SELECT
            p.sku, p.name,
            COALESCE(curr.q, 0)::float AS current_qty,
            COALESCE(prev.q, 0)::float AS previous_qty,
            CASE WHEN COALESCE(prev.q, 0) > 0
                 THEN ((curr.q - prev.q) / prev.q * 100.0)::float
                 ELSE NULL END AS delta_pct
        FROM products p
        LEFT JOIN curr ON curr.product_id = p.id
        LEFT JOIN prev ON prev.product_id = p.id
        WHERE p.organization_id = :org
        ORDER BY delta_pct DESC NULLS LAST
        LIMIT :limit
    """)
    result = await db.execute(
        sql,
        {
            "org": str(org_id),
            "curr_from": now - timedelta(days=window_days),
            "prev_from": now - timedelta(days=window_days + compare_window_days),
            "limit": limit,
        },
    )
    return [dict(r._mapping) for r in result]
