import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.schemas import (
    RecommendationRequest,
    AlternativesRequest,
    BudgetRequest,
    DemandForecastRequest,
)
from app.engine import (
    recommend_products,
    find_alternatives,
    build_budget_list,
    forecast_demand,
)

app = FastAPI(
    title="StoreConnect AI Microservice",
    description="Explainable grocery recommendations, alternative suggestions, budget planner & demand forecasting.",
    version="1.0.0",
)

allowed_origins = [
    o.strip()
    for o in os.getenv("ALLOWED_ORIGINS", "http://localhost:5000,http://localhost:5173").split(",")
    if o.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "service": "StoreConnect AI Microservice",
        "version": "1.0.0",
    }


@app.post("/ai/recommendations")
def api_recommendations(req: RecommendationRequest):
    return recommend_products(
        purchased_product_ids=req.purchased_product_ids,
        purchased_categories=req.purchased_categories,
        catalog=req.catalog,
        limit=req.limit,
    )


@app.post("/ai/alternatives")
def api_alternatives(req: AlternativesRequest):
    return find_alternatives(
        target=req.target_product,
        catalog=req.catalog,
        limit=req.limit,
    )


@app.post("/ai/budget-assistant")
def api_budget_assistant(req: BudgetRequest):
    return build_budget_list(
        budget=req.budget,
        preferred_categories=req.preferred_categories,
        catalog=req.catalog,
    )


@app.post("/ai/demand-forecast")
def api_demand_forecast(req: DemandForecastRequest):
    return forecast_demand(
        sales_series=req.sales_series,
        horizon_days=req.horizon_days,
    )
