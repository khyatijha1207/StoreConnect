from typing import List, Optional
from pydantic import BaseModel, Field


class CatalogProduct(BaseModel):
    id: str
    name: str
    catalog_key: str = ""
    category: str = "Groceries"
    brand: str = "Local"
    price: float = Field(..., gt=0)
    unit: str = "pcs"
    unit_size: float = Field(default=1.0, gt=0)
    stock: float = Field(default=0, ge=0)
    tags: List[str] = Field(default_factory=list)
    is_available: bool = True
    total_sold: float = Field(default=0, ge=0)
    shop_id: str = ""
    shop_name: str = ""


class RecommendationRequest(BaseModel):
    customer_id: str = "guest"
    purchased_product_ids: List[str] = Field(default_factory=list)
    purchased_categories: List[str] = Field(default_factory=list)
    catalog: List[CatalogProduct] = Field(default_factory=list)
    limit: int = Field(default=8, ge=1, le=20)


class AlternativesRequest(BaseModel):
    target_product: CatalogProduct
    catalog: List[CatalogProduct] = Field(default_factory=list)
    limit: int = Field(default=5, ge=1, le=15)


class BudgetRequest(BaseModel):
    budget: float = Field(..., gt=0, le=200000)
    preferred_categories: List[str] = Field(default_factory=list)
    catalog: List[CatalogProduct] = Field(default_factory=list)


class SalesPoint(BaseModel):
    date: str
    quantity: float = Field(..., ge=0)


class DemandForecastRequest(BaseModel):
    sales_series: List[SalesPoint] = Field(default_factory=list)
    horizon_days: int = Field(default=7, ge=1, le=30)
