"""Génération des suggestions de réassort.

Logique V1 simple :
  - On calcule la demande prévue sur (lead_time + safety_days) jours
  - On compare au stock courant
  - Si stock < demande prévue, on suggère qty = demande - stock, arrondi au pack/MOQ du fournisseur préféré"""

from __future__ import annotations

import math
from uuid import UUID

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.services.forecasting import forecast_product

SAFETY_DAYS = 7


async def generate_reorder_suggestions(db: AsyncSession, org_id: UUID) -> int:
    """Calcule et insère les suggestions ouvertes. Retourne le nombre inséré."""

    # Stock courant + fournisseur préféré
    sql_products = text("""
        SELECT
            p.id AS product_id,
            p.sku,
            w.id AS warehouse_id,
            COALESCE(s.qoh, 0)::float AS qoh,
            sp.supplier_id,
            COALESCE(sp.pack_size, 1) AS pack_size,
            COALESCE(sp.moq, 1) AS moq,
            COALESCE(sup.lead_time_days, 7) AS lead_time
        FROM products p
        CROSS JOIN warehouses w
        LEFT JOIN (
            SELECT product_id, SUM(quantity) AS qoh
            FROM inventory_lots
            WHERE organization_id = :org
            GROUP BY product_id
        ) s ON s.product_id = p.id
        LEFT JOIN supplier_products sp
               ON sp.product_id = p.id AND sp.is_preferred = TRUE
        LEFT JOIN suppliers sup ON sup.id = sp.supplier_id
        WHERE p.organization_id = :org
          AND w.organization_id = :org
          AND p.is_active
    """)
    rows = (await db.execute(sql_products, {"org": str(org_id)})).all()

    inserted = 0
    # Nettoie les suggestions ouvertes précédentes (on régénère à chaque run)
    await db.execute(
        text("DELETE FROM reorder_suggestions WHERE organization_id = :org AND status = 'open'"),
        {"org": str(org_id)},
    )

    for row in rows:
        m = row._mapping
        product_id: UUID = m["product_id"]
        horizon = int(m["lead_time"]) + SAFETY_DAYS

        forecast = await forecast_product(db, org_id, product_id, horizon_days=horizon)
        expected_demand = sum(p.predicted_demand for p in forecast)
        qoh = float(m["qoh"])
        deficit = expected_demand - qoh

        if deficit <= 0:
            continue

        # Arrondir au pack/MOQ
        pack = int(m["pack_size"])
        moq = int(m["moq"])
        qty = max(moq, int(math.ceil(deficit / pack) * pack))
        days_of_cover = qoh / (expected_demand / horizon) if expected_demand > 0 else None

        await db.execute(
            text("""
                INSERT INTO reorder_suggestions
                    (organization_id, product_id, warehouse_id, supplier_id, suggested_qty, reason, days_of_cover)
                VALUES (:org, :pid, :wid, :sid, :qty, :reason, :doc)
            """),
            {
                "org": str(org_id),
                "pid": str(product_id),
                "wid": str(m["warehouse_id"]),
                "sid": str(m["supplier_id"]) if m["supplier_id"] else None,
                "qty": qty,
                "reason": "below_safety_stock" if qoh > 0 else "stockout_risk",
                "doc": round(days_of_cover, 2) if days_of_cover is not None else None,
            },
        )
        inserted += 1

    await db.commit()
    return inserted
