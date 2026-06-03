from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_org
from app.db.session import get_db
from app.schemas.common import StockRow

router = APIRouter(prefix="/stock", tags=["stock"])


# Service-level cible et seuils (à rendre configurables par org plus tard)
SAFETY_DAYS = 7
OVERSTOCK_DAYS = 60
LOW_DAYS = 14


@router.get("", response_model=list[StockRow])
async def stock_dashboard(
    org_id: UUID = Depends(get_current_org),
    db: AsyncSession = Depends(get_db),
):
    """Vue tableau de bord stock : pour chaque produit, stock courant,
    demande moyenne 28j, jours de couverture, statut, prochaine DLC."""

    sql = text("""
        WITH stock AS (
            SELECT product_id, SUM(quantity) AS qoh, MIN(expires_at) FILTER (WHERE quantity > 0) AS next_expiry
            FROM inventory_lots
            WHERE organization_id = :org
            GROUP BY product_id
        ),
        demand AS (
            SELECT product_id, COALESCE(SUM(quantity), 0) / 28.0 AS avg_daily
            FROM sales
            WHERE organization_id = :org
              AND sold_at >= NOW() - INTERVAL '28 days'
            GROUP BY product_id
        )
        SELECT
            p.id            AS product_id,
            p.sku           AS sku,
            p.name          AS name,
            COALESCE(s.qoh, 0)::float        AS quantity_on_hand,
            COALESCE(d.avg_daily, 0)::float  AS avg_daily_demand,
            CASE WHEN COALESCE(d.avg_daily, 0) > 0
                 THEN (COALESCE(s.qoh, 0) / d.avg_daily)::float
                 ELSE NULL END               AS days_of_cover,
            s.next_expiry,
            CASE
                WHEN COALESCE(s.qoh, 0) <= 0                                          THEN 'stockout'
                WHEN s.next_expiry IS NOT NULL AND s.next_expiry <= CURRENT_DATE + 3  THEN 'expiring_soon'
                WHEN COALESCE(d.avg_daily, 0) > 0
                     AND s.qoh / d.avg_daily < :low_days                              THEN 'low'
                WHEN COALESCE(d.avg_daily, 0) > 0
                     AND s.qoh / d.avg_daily > :over_days                             THEN 'overstock'
                ELSE 'ok'
            END AS status
        FROM products p
        LEFT JOIN stock  s ON s.product_id = p.id
        LEFT JOIN demand d ON d.product_id = p.id
        WHERE p.organization_id = :org AND p.is_active
        ORDER BY
            CASE
                WHEN COALESCE(s.qoh, 0) <= 0 THEN 0
                WHEN s.next_expiry IS NOT NULL AND s.next_expiry <= CURRENT_DATE + 3 THEN 1
                WHEN COALESCE(d.avg_daily, 0) > 0 AND s.qoh / d.avg_daily < :low_days THEN 2
                ELSE 3
            END,
            p.sku
    """)
    result = await db.execute(sql, {"org": str(org_id), "low_days": LOW_DAYS, "over_days": OVERSTOCK_DAYS})
    return [dict(row._mapping) for row in result]
