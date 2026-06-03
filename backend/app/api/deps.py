"""Shim auth: en MVP on prend la première organization de la DB.
À remplacer par un vrai JWT + middleware d'org au prochain sprint."""

from uuid import UUID

from fastapi import Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.models import Organization


async def get_current_org(db: AsyncSession = Depends(get_db)) -> UUID:
    org = (await db.execute(select(Organization).limit(1))).scalar_one_or_none()
    if not org:
        raise HTTPException(status_code=404, detail="No organization in DB (run seed).")
    return org.id
