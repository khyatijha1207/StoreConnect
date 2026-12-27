import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

SAMPLE_CATALOG = [
    {
        "id": "p1",
        "name": "Fresh Red Tomatoes",
        "catalog_key": "fresh-red-tomatoes",
        "category": "Fresh Vegetables",
        "brand": "FarmDirect",
        "price": 32,
        "unit": "kg",
        "unit_size": 1,
        "stock": 40,
        "tags": ["tomato", "fresh", "organic"],
        "is_available": True,
        "total_sold": 80,
        "shop_id": "s1",
        "shop_name": "Green Basket Kirana",
    },
    {
        "id": "p2",
        "name": "Fresh Red Tomatoes",
        "catalog_key": "fresh-red-tomatoes",
        "category": "Fresh Vegetables",
        "brand": "LocalFresh",
        "price": 28,
        "unit": "kg",
        "unit_size": 1,
        "stock": 25,
        "tags": ["tomato", "daily"],
        "is_available": True,
        "total_sold": 60,
        "shop_id": "s2",
        "shop_name": "Sunrise Mart",
    },
    {
        "id": "p3",
        "name": "Royal Basmati Rice",
        "catalog_key": "basmati-rice",
        "category": "Rice, Dal & Atta",
        "brand": "Heritage",
        "price": 120,
        "unit": "kg",
        "unit_size": 1,
        "stock": 30,
        "tags": ["rice", "grain", "staple"],
        "is_available": True,
        "total_sold": 140,
        "shop_id": "s1",
        "shop_name": "Green Basket Kirana",
    },
    {
        "id": "p4",
        "name": "Toned Fresh Milk",
        "catalog_key": "toned-milk",
        "category": "Dairy & Eggs",
        "brand": "Nandini",
        "price": 26,
        "unit": "ml",
        "unit_size": 500,
        "stock": 50,
        "tags": ["milk", "dairy", "morning"],
        "is_available": True,
        "total_sold": 220,
        "shop_id": "s1",
        "shop_name": "Green Basket Kirana",
    },
    {
        "id": "p5",
        "name": "Fresh Green Apples",
        "catalog_key": "green-apples",
        "category": "Seasonal Fruits",
        "brand": "Orchard",
        "price": 160,
        "unit": "kg",
        "unit_size": 1,
        "stock": 18,
        "tags": ["apple", "fruit", "healthy"],
        "is_available": True,
        "total_sold": 55,
        "shop_id": "s2",
        "shop_name": "Sunrise Mart",
    },
]


def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_recommendations_excludes_purchased():
    res = client.post(
        "/ai/recommendations",
        json={
            "customer_id": "c1",
            "purchased_product_ids": ["p1"],
            "purchased_categories": ["Fresh Vegetables"],
            "catalog": SAMPLE_CATALOG,
            "limit": 4,
        },
    )
    assert res.status_code == 200
    data = res.json()
    ids = [r["product_id"] for r in data["recommendations"]]
    assert "p1" not in ids
    assert len(ids) > 0


def test_alternatives_finds_same_item_other_store():
    res = client.post(
        "/ai/alternatives",
        json={"target_product": SAMPLE_CATALOG[0], "catalog": SAMPLE_CATALOG, "limit": 3},
    )
    assert res.status_code == 200
    alts = res.json()["alternatives"]
    assert len(alts) >= 1
    assert alts[0]["product_id"] == "p2"


def test_budget_assistant_never_exceeds_budget():
    budget = 200.0
    res = client.post(
        "/ai/budget-assistant",
        json={
            "budget": budget,
            "preferred_categories": ["Dairy & Eggs", "Fresh Vegetables"],
            "catalog": SAMPLE_CATALOG,
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["estimated_total"] <= budget
    assert data["remaining_budget"] >= 0
    assert len(data["items"]) >= 2


def test_demand_forecast_reports_insufficient_data():
    res = client.post(
        "/ai/demand-forecast",
        json={
            "sales_series": [
                {"date": "2026-12-01", "quantity": 5},
                {"date": "2026-12-02", "quantity": 7},
            ],
            "horizon_days": 5,
        },
    )
    assert res.status_code == 200
    assert res.json()["status"] == "insufficient_data"


def test_demand_forecast_succeeds_with_enough_history():
    res = client.post(
        "/ai/demand-forecast",
        json={
            "sales_series": [
                {"date": "2026-12-01", "quantity": 10},
                {"date": "2026-12-02", "quantity": 12},
                {"date": "2026-12-03", "quantity": 13},
                {"date": "2026-12-04", "quantity": 15},
                {"date": "2026-12-05", "quantity": 16},
                {"date": "2026-12-06", "quantity": 18},
            ],
            "horizon_days": 7,
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert len(data["forecasts"]) == 7
    assert data["projected_total"] > 0
