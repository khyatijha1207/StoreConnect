from typing import List, Dict
import math
import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.linear_model import LinearRegression

from app.schemas import CatalogProduct, SalesPoint


def _build_product_text(p: CatalogProduct) -> str:
    tags = " ".join(p.tags or [])
    return f"{p.name} {p.category} {p.brand} {p.catalog_key.replace('-', ' ')} {tags}".strip().lower()


def recommend_products(
    purchased_product_ids: List[str],
    purchased_categories: List[str],
    catalog: List[CatalogProduct],
    limit: int = 8,
) -> Dict:
    available = [p for p in catalog if p.is_available and p.stock > 0]
    if not available:
        return {
            "algorithm": "hybrid-tfidf-affinity",
            "recommendations": [],
            "message": "No available products found in catalog.",
        }

    df = pd.DataFrame([p.model_dump() for p in available])
    bought_set = set(purchased_product_ids)

    # Category affinity weights
    cat_counts: Dict[str, int] = {}
    for c in purchased_categories:
        cat_counts[c.lower()] = cat_counts.get(c.lower(), 0) + 1
    max_cat = max(cat_counts.values(), default=1)

    # TF-IDF similarity against customer's purchased items (when history exists)
    texts = [_build_product_text(p) for p in available]
    content_scores = np.zeros(len(available))

    if bought_set:
        history_items = [p for p in catalog if p.id in bought_set]
        if history_items:
            history_text = " ".join(_build_product_text(h) for h in history_items)
            try:
                vectorizer = TfidfVectorizer(ngram_range=(1, 2), stop_words="english")
                tfidf_matrix = vectorizer.fit_transform(texts + [history_text])
                sims = cosine_similarity(tfidf_matrix[-1], tfidf_matrix[:-1]).flatten()
                content_scores = sims
            except ValueError:
                content_scores = np.zeros(len(available))

    # Popularity score normalized 0..1 using log1p
    pops = np.log1p(df["total_sold"].astype(float).values)
    max_pop = float(pops.max()) if pops.size and pops.max() > 0 else 1.0
    pop_norm = pops / max_pop

    results = []
    for idx, p in enumerate(available):
        if p.id in bought_set:
            continue
        cat_affinity = cat_counts.get(p.category.lower(), 0) / max_cat if cat_counts else 0.0
        sim_score = float(content_scores[idx])
        pop_score = float(pop_norm[idx])

        # Weighted hybrid score
        if bought_set or cat_counts:
            score = 0.40 * cat_affinity + 0.35 * sim_score + 0.25 * pop_score
        else:
            score = 0.70 * pop_score + 0.30 * (1.0 / (1.0 + math.log1p(p.price)))

        if sim_score >= 0.2:
            reason = f"Similar to items you bought earlier in {p.category}"
        elif cat_affinity > 0:
            reason = f"Matches your frequent \"{p.category}\" orders"
        elif pop_score >= 0.6:
            reason = "Trending popular pick across approved local stores"
        else:
            reason = f"Great value {p.category.lower()} essential available nearby"

        results.append(
            {
                "product_id": p.id,
                "name": p.name,
                "category": p.category,
                "brand": p.brand,
                "price": round(p.price, 2),
                "shop_id": p.shop_id,
                "shop_name": p.shop_name,
                "score": round(score, 4),
                "breakdown": {
                    "category_affinity": round(cat_affinity, 3),
                    "content_similarity": round(sim_score, 3),
                    "popularity": round(pop_score, 3),
                },
                "reason": reason,
            }
        )

    results.sort(key=lambda x: x["score"], reverse=True)
    return {
        "algorithm": "hybrid-tfidf-affinity-v1",
        "personalized": bool(bought_set or cat_counts),
        "recommendations": results[:limit],
    }


def find_alternatives(
    target: CatalogProduct,
    catalog: List[CatalogProduct],
    limit: int = 5,
) -> Dict:
    candidates = [
        p for p in catalog if p.id != target.id and p.is_available and p.stock > 0
    ]
    if not candidates:
        return {
            "algorithm": "tfidf-attribute-price-v1",
            "alternatives": [],
        }

    target_text = _build_product_text(target)
    cand_texts = [_build_product_text(c) for c in candidates]

    try:
        vectorizer = TfidfVectorizer(ngram_range=(1, 2), stop_words="english")
        matrix = vectorizer.fit_transform([target_text] + cand_texts)
        sims = cosine_similarity(matrix[0:1], matrix[1:]).flatten()
    except ValueError:
        sims = np.zeros(len(candidates))

    ranked = []
    for idx, c in enumerate(candidates):
        score = 0.0
        reasons: List[str] = []

        same_key = bool(target.catalog_key and c.catalog_key == target.catalog_key)
        same_cat = c.category.lower() == target.category.lower()
        same_brand = c.brand.lower() == target.brand.lower()
        sim_val = float(sims[idx])

        if same_key:
            score += 0.45
            reasons.append("Exact same item at another store")
        if same_cat:
            score += 0.25
            reasons.append("Same category")
        if same_brand:
            score += 0.12
            reasons.append("Same brand")

        price_diff_ratio = abs(c.price - target.price) / max(target.price, 1.0)
        price_score = max(0.0, 1.0 - price_diff_ratio)
        if price_diff_ratio <= 0.25:
            reasons.append("Similar price range")
        elif c.price < target.price:
            reasons.append("Lower price option")

        score += 0.25 * sim_val + 0.18 * price_score

        if score >= 0.18:
            ranked.append(
                {
                    "product_id": c.id,
                    "name": c.name,
                    "category": c.category,
                    "brand": c.brand,
                    "price": round(c.price, 2),
                    "shop_id": c.shop_id,
                    "shop_name": c.shop_name,
                    "similarity": round(sim_val, 3),
                    "score": round(score, 4),
                    "reason": " · ".join(reasons) if reasons else "Relevant in-stock alternative",
                }
            )

    ranked.sort(key=lambda x: x["score"], reverse=True)
    return {
        "algorithm": "tfidf-attribute-price-v1",
        "alternatives": ranked[:limit],
    }


def build_budget_list(
    budget: float,
    preferred_categories: List[str],
    catalog: List[CatalogProduct],
) -> Dict:
    max_budget = round(float(budget), 2)
    available = [
        p for p in catalog if p.is_available and p.stock > 0 and p.price <= max_budget
    ]
    if not available:
        return {
            "algorithm": "category-balanced-value-optimizer",
            "budget": max_budget,
            "estimated_total": 0.0,
            "remaining_budget": max_budget,
            "items": [],
            "message": "No available products fit within this budget.",
        }

    # Deduplicate by catalog_key picking the lowest-priced offering per staple
    best_by_key: Dict[str, CatalogProduct] = {}
    for p in available:
        key = p.catalog_key or p.id
        if key not in best_by_key or p.price < best_by_key[key].price:
            best_by_key[key] = p

    deduped = list(best_by_key.values())
    df = pd.DataFrame([p.model_dump() for p in deduped])
    df["value_score"] = (1.0 + np.log1p(df["total_sold"].astype(float))) / np.sqrt(df["price"].astype(float))

    pref_set = {c.lower() for c in preferred_categories}
    selected: List[Dict] = []
    used_ids = set()
    running_total = 0.0

    # Phase 1: Ensure balanced coverage (one top-value pick per category, preferred first)
    categories = sorted(
        df["category"].unique().tolist(),
        key=lambda c: (0 if c.lower() in pref_set else 1, c),
    )

    for cat in categories:
        cat_rows = df[df["category"] == cat].sort_values(by=["price", "value_score"], ascending=[True, False])
        for _, row in cat_rows.iterrows():
            price = round(float(row["price"]), 2)
            if running_total + price <= max_budget:
                selected.append(
                    {
                        "product_id": row["id"],
                        "name": row["name"],
                        "category": row["category"],
                        "brand": row["brand"],
                        "shop_id": row["shop_id"],
                        "shop_name": row["shop_name"],
                        "unit": row["unit"],
                        "unit_size": float(row["unit_size"]),
                        "quantity": 1,
                        "unit_price": price,
                        "line_total": price,
                        "reason": (
                            "Preferred category essential"
                            if cat.lower() in pref_set
                            else "Best-value category staple"
                        ),
                    }
                )
                used_ids.add(row["id"])
                running_total = round(running_total + price, 2)
                break

    # Phase 2: Fill remaining budget maximizing value-per-rupee without exceeding budget
    remaining_df = df[~df["id"].isin(used_ids)].sort_values(by=["value_score", "price"], ascending=[False, True])
    for _, row in remaining_df.iterrows():
        if len(selected) >= 15:
            break
        price = round(float(row["price"]), 2)
        if running_total + price <= max_budget:
            selected.append(
                {
                    "product_id": row["id"],
                    "name": row["name"],
                    "category": row["category"],
                    "brand": row["brand"],
                    "shop_id": row["shop_id"],
                    "shop_name": row["shop_name"],
                    "unit": row["unit"],
                    "unit_size": float(row["unit_size"]),
                    "quantity": 1,
                    "unit_price": price,
                    "line_total": price,
                    "reason": "High-value popular pick within remaining budget",
                }
            )
            running_total = round(running_total + price, 2)

    # Hard guarantee invariant: total <= budget
    assert running_total <= max_budget + 1e-6

    return {
        "algorithm": "category-balanced-value-optimizer-v1",
        "budget": max_budget,
        "estimated_total": round(running_total, 2),
        "remaining_budget": round(max(0.0, max_budget - running_total), 2),
        "category_count": len({item["category"] for item in selected}),
        "items": selected,
    }


def forecast_demand(sales_series: List[SalesPoint], horizon_days: int = 7) -> Dict:
    if len(sales_series) < 5:
        return {
            "status": "insufficient_data",
            "algorithm": "linear-regression-trend-v1",
            "data_points": len(sales_series),
            "message": (
                f"Need at least 5 historical sales data points to estimate demand "
                f"(currently {len(sales_series)}). Accurate forecasting requires more order history."
            ),
            "forecasts": [],
        }

    df = pd.DataFrame([s.model_dump() for s in sales_series])
    df["date"] = pd.to_datetime(df["date"], errors="coerce")
    df = df.dropna(subset=["date"]).sort_values("date").reset_index(drop=True)

    if len(df) < 5:
        return {
            "status": "insufficient_data",
            "algorithm": "linear-regression-trend-v1",
            "data_points": len(df),
            "message": "Insufficient valid dated sales records for demand forecasting.",
            "forecasts": [],
        }

    X = np.arange(len(df)).reshape(-1, 1)
    y = df["quantity"].astype(float).values

    model = LinearRegression()
    model.fit(X, y)

    future_X = np.arange(len(df), len(df) + horizon_days).reshape(-1, 1)
    preds = np.maximum(0.0, model.predict(future_X))

    last_date = df["date"].iloc[-1]
    forecasts = []
    for i, val in enumerate(preds):
        d = (last_date + pd.Timedelta(days=i + 1)).strftime("%Y-%m-%d")
        forecasts.append({"date": d, "predicted_quantity": round(float(val), 2)})

    return {
        "status": "ok",
        "algorithm": "linear-regression-trend-v1",
        "data_points": len(df),
        "historical_mean": round(float(np.mean(y)), 2),
        "trend_slope": round(float(model.coef_[0]), 4),
        "horizon_days": horizon_days,
        "projected_total": round(float(np.sum(preds)), 2),
        "note": "Basic linear trend estimate on limited history; treat as directional guidance only.",
        "forecasts": forecasts,
    }
