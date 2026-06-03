from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_org
from app.db.session import get_db
from app.models import Product
from app.schemas.common import ProductOut

router = APIRouter(prefix="/products", tags=["products"])


@router.get("", response_model=list[ProductOut])
async def list_products(
    org_id: UUID = Depends(get_current_org),
    db: AsyncSession = Depends(get_db),
    active_only: bool = True,
):
    q = select(Product).where(Product.organization_id == org_id)
    if active_only:
        q = q.where(Product.is_active.is_(True))
    rows = (await db.execute(q.order_by(Product.sku))).scalars().all()
    return rows
