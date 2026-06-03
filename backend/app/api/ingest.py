"""Ingestion CSV — endpoint pour uploader un fichier de ventes ou de stock.

CSV de ventes attendu (header obligatoire) :
    sold_at,product_sku,customer_name,quantity,unit_price_eur

CSV de stock attendu :
    product_sku,warehouse_code,quantity,cost_eur_unit,expires_at,batch_number"""

import csv
import io
from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_org
from app.db.session import get_db

router = APIRouter(prefix="/ingest", tags=["ingest"])


async def _read_csv(file: UploadFile) -> csv.DictReader:
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(400, "Format attendu : .csv")
    content = (await file.read()).decode("utf-8-sig")
    return csv.DictReader(io.StringIO(content))


@router.post("/sales")
async def ingest_sales(
    file: UploadFile = File(...),
    org_id: UUID = Depends(get_current_org),
    db: AsyncSession = Depends(get_db),
):
    reader = await _read_csv(file)
    inserted = 0
    errors: list[str] = []

    for i, row in enumerate(reader, start=2):
        try:
            product = (await db.execute(
                text("SELECT id FROM products WHERE organization_id = :org AND sku = :sku"),
                {"org": str(org_id), "sku": row["product_sku"].strip()},
            )).first()
            if not product:
                errors.append(f"Ligne {i}: SKU inconnu {row['product_sku']}")
                continue

            customer_id = None
            if cust_name := row.get("customer_name", "").strip():
                cust = (await db.execute(
                    text("SELECT id FROM customers WHERE organization_id = :org AND name = :n"),
                    {"org": str(org_id), "n": cust_name},
                )).first()
                customer_id = cust[0] if cust else None

            await db.execute(
                text("""
                    INSERT INTO sales (organization_id, sold_at, customer_id, product_id, quantity, unit_price_eur, channel)
                    VALUES (:org, :sold_at, :cust, :pid, :qty, :price, 'CSV')
                """),
                {
                    "org": str(org_id),
                    "sold_at": datetime.fromisoformat(row["sold_at"]),
                    "cust": str(customer_id) if customer_id else None,
                    "pid": str(product[0]),
                    "qty": float(row["quantity"]),
                    "price": float(row["unit_price_eur"]),
                },
            )
            inserted += 1
        except Exception as e:  # noqa: BLE001
            errors.append(f"Ligne {i}: {e}")

    await db.commit()
    return {"inserted": inserted, "errors": errors[:50], "error_count": len(errors)}


@router.post("/stock")
async def ingest_stock(
    file: UploadFile = File(...),
    org_id: UUID = Depends(get_current_org),
    db: AsyncSession = Depends(get_db),
):
    reader = await _read_csv(file)
    inserted = 0
    errors: list[str] = []

    for i, row in enumerate(reader, start=2):
        try:
            product = (await db.execute(
                text("SELECT id FROM products WHERE organization_id = :org AND sku = :sku"),
                {"org": str(org_id), "sku": row["product_sku"].strip()},
            )).first()
            if not product:
                errors.append(f"Ligne {i}: SKU inconnu {row['product_sku']}")
                continue

            wh = (await db.execute(
                text("SELECT id FROM warehouses WHERE organization_id = :org AND code = :c"),
                {"org": str(org_id), "c": row["warehouse_code"].strip()},
            )).first()
            if not wh:
                errors.append(f"Ligne {i}: Entrepôt inconnu {row['warehouse_code']}")
                continue

            await db.execute(
                text("""
                    INSERT INTO inventory_lots
                        (organization_id, product_id, warehouse_id, batch_number, quantity, cost_eur_unit, expires_at)
                    VALUES (:org, :pid, :wid, :batch, :qty, :cost, :exp)
                """),
                {
                    "org": str(org_id),
                    "pid": str(product[0]),
                    "wid": str(wh[0]),
                    "batch": row.get("batch_number") or None,
                    "qty": float(row["quantity"]),
                    "cost": float(row["cost_eur_unit"]) if row.get("cost_eur_unit") else None,
                    "exp": row.get("expires_at") or None,
                },
            )
            inserted += 1
        except Exception as e:  # noqa: BLE001
            errors.append(f"Ligne {i}: {e}")

    await db.commit()
    return {"inserted": inserted, "errors": errors[:50], "error_count": len(errors)}
