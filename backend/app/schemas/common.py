from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class ProductOut(ORMModel):
    id: UUID
    sku: str
    name: str
    unit: str
    perishable: bool
    is_active: bool


class StockRow(ORMModel):
    product_id: UUID
    sku: str
    name: str
    quantity_on_hand: float
    avg_daily_demand: float
    days_of_cover: float | None
    next_expiry: date | None
    status: str  # ok | low | stockout | overstock | expiring_soon


class SaleOut(ORMModel):
    sold_at: datetime
    product_id: UUID
    quantity: float
    unit_price_eur: float


class ForecastOut(ORMModel):
    product_id: UUID
    forecast_date: date
    horizon_days: int
    predicted_demand: float
    lower_bound: float | None
    upper_bound: float | None
    model_name: str


class ReorderSuggestionOut(ORMModel):
    id: UUID
    product_id: UUID
    sku: str
    name: str
    suggested_qty: float
    reason: str
    days_of_cover: float | None
    supplier_name: str | None
    status: str
