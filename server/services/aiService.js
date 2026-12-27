import axios from 'axios';
import { env } from '../config/env.js';
import { roundMoney } from '../utils/units.js';

const aiClient = axios.create({
  baseURL: env.AI_SERVICE_URL,
  timeout: env.AI_SERVICE_TIMEOUT_MS,
  headers: { 'Content-Type': 'application/json' },
});

export async function checkAIHealth() {
  try {
    const { data } = await aiClient.get('/health');
    return { available: true, details: data };
  } catch (err) {
    return { available: false, reason: err.code || err.message };
  }
}

export async function getAIRecommendations({ customerId, purchasedProductIds, purchasedCategories, catalog, limit = 8 }) {
  try {
    const { data } = await aiClient.post('/ai/recommendations', {
      customer_id: String(customerId || 'guest'),
      purchased_product_ids: purchasedProductIds,
      purchased_categories: purchasedCategories,
      catalog,
      limit,
    });
    return { ...data, source: 'fastapi-ml' };
  } catch {
    // Graceful deterministic fallback so StoreConnect remains fully functional offline
    const boughtSet = new Set(purchasedProductIds);
    const catCount = purchasedCategories.reduce((acc, c) => {
      acc[c] = (acc[c] || 0) + 1;
      return acc;
    }, {});

    const scored = catalog
      .filter((p) => p.is_available && p.stock > 0 && !boughtSet.has(p.id))
      .map((p) => {
        const catScore = (catCount[p.category] || 0) * 2.5;
        const popScore = Math.log1p(p.total_sold || 0);
        return {
          product_id: p.id,
          name: p.name,
          category: p.category,
          brand: p.brand,
          price: p.price,
          score: Number((catScore + popScore).toFixed(3)),
          reason:
            catScore > 0
              ? `Matches your frequent "${p.category}" purchases`
              : 'Popular item across approved local stores',
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);

    return {
      source: 'fallback',
      algorithm: 'popularity-category-fallback',
      note: 'Python AI microservice unavailable; served deterministic local fallback recommendations.',
      recommendations: scored,
    };
  }
}

export async function getAIAlternatives({ targetProduct, catalog, limit = 5 }) {
  try {
    const { data } = await aiClient.post('/ai/alternatives', {
      target_product: targetProduct,
      catalog,
      limit,
    });
    return { ...data, source: 'fastapi-ml' };
  } catch {
    const scored = catalog
      .filter((p) => p.id !== targetProduct.id && p.is_available && p.stock > 0)
      .map((p) => {
        let score = 0;
        const reasons = [];
        if (p.category === targetProduct.category) {
          score += 5;
          reasons.push('Same category');
        }
        if (p.catalog_key && p.catalog_key === targetProduct.catalog_key) {
          score += 6;
          reasons.push('Same grocery item');
        }
        if (p.brand && p.brand.toLowerCase() === (targetProduct.brand || '').toLowerCase()) {
          score += 2;
          reasons.push('Same brand');
        }
        const priceDiffRatio = Math.abs(p.price - targetProduct.price) / Math.max(targetProduct.price, 1);
        if (priceDiffRatio <= 0.25) {
          score += 2.5;
          reasons.push('Similar price range');
        } else if (priceDiffRatio <= 0.5) {
          score += 1;
        }
        return {
          product_id: p.id,
          name: p.name,
          category: p.category,
          brand: p.brand,
          price: p.price,
          shop_id: p.shop_id,
          shop_name: p.shop_name,
          score: Number(score.toFixed(3)),
          reason: reasons.join(' · ') || 'Available nearby alternative',
        };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);

    return {
      source: 'fallback',
      algorithm: 'attribute-price-fallback',
      note: 'Python AI microservice unavailable; served deterministic local fallback alternatives.',
      alternatives: scored,
    };
  }
}

export async function getAIBudgetList({ budget, preferredCategories = [], catalog }) {
  try {
    const { data } = await aiClient.post('/ai/budget-assistant', {
      budget: Number(budget),
      preferred_categories: preferredCategories,
      catalog,
    });
    return { ...data, source: 'fastapi-ml' };
  } catch {
    const maxBudget = Number(budget);
    const available = catalog.filter((p) => p.is_available && p.stock > 0 && p.price <= maxBudget);
    const prefSet = new Set(preferredCategories.map((c) => c.toLowerCase()));

    // Pick lowest-cost essential per category first to guarantee balanced list inside budget
    const byCategory = new Map();
    for (const p of available) {
      const list = byCategory.get(p.category) || [];
      list.push(p);
      byCategory.set(p.category, list);
    }
    for (const list of byCategory.values()) {
      list.sort((a, b) => a.price - b.price);
    }

    const categoriesSorted = [...byCategory.keys()].sort((a, b) => {
      const aPref = prefSet.has(a.toLowerCase()) ? 0 : 1;
      const bPref = prefSet.has(b.toLowerCase()) ? 0 : 1;
      return aPref - bPref;
    });

    const selected = [];
    const usedIds = new Set();
    let total = 0;

    // Pass 1: one item per category
    for (const cat of categoriesSorted) {
      const candidate = byCategory.get(cat).find((p) => p.price + total <= maxBudget);
      if (candidate) {
        selected.push({
          product_id: candidate.id,
          name: candidate.name,
          category: candidate.category,
          brand: candidate.brand,
          shop_id: candidate.shop_id,
          shop_name: candidate.shop_name,
          unit: candidate.unit,
          unit_size: candidate.unit_size,
          quantity: 1,
          unit_price: candidate.price,
          line_total: roundMoney(candidate.price),
          reason: prefSet.has(cat.toLowerCase()) ? 'Preferred category essential' : 'Value essential pick',
        });
        usedIds.add(candidate.id);
        total = roundMoney(total + candidate.price);
      }
    }

    // Pass 2: fill remaining budget with affordable popular staples
    const remainingPool = available
      .filter((p) => !usedIds.has(p.id))
      .sort((a, b) => (b.total_sold || 0) - (a.total_sold || 0) || a.price - b.price);

    for (const p of remainingPool) {
      if (selected.length >= 12) break;
      if (total + p.price <= maxBudget) {
        selected.push({
          product_id: p.id,
          name: p.name,
          category: p.category,
          brand: p.brand,
          shop_id: p.shop_id,
          shop_name: p.shop_name,
          unit: p.unit,
          unit_size: p.unit_size,
          quantity: 1,
          unit_price: p.price,
          line_total: roundMoney(p.price),
          reason: 'Popular addition within budget',
        });
        total = roundMoney(total + p.price);
      }
    }

    return {
      source: 'fallback',
      algorithm: 'category-balanced-greedy-fallback',
      note: 'Python AI microservice unavailable; served deterministic budget planner.',
      budget: maxBudget,
      estimated_total: total,
      remaining_budget: roundMoney(maxBudget - total),
      items: selected,
    };
  }
}

export async function getAIDemandForecast({ salesSeries, horizonDays = 7 }) {
  try {
    const { data } = await aiClient.post('/ai/demand-forecast', {
      sales_series: salesSeries,
      horizon_days: horizonDays,
    });
    return { ...data, source: 'fastapi-ml' };
  } catch {
    if (!salesSeries || salesSeries.length < 5) {
      return {
        source: 'fallback',
        status: 'insufficient_data',
        message: 'At least 5 historical sales data points are required to generate a demand estimate.',
        forecasts: [],
      };
    }
    const avg = salesSeries.reduce((s, d) => s + Number(d.quantity || 0), 0) / salesSeries.length;
    return {
      source: 'fallback',
      status: 'ok',
      algorithm: 'simple-moving-average-fallback',
      note: 'Python AI microservice unavailable; basic moving average used.',
      average_daily_demand: roundMoney(avg),
      horizon_days: horizonDays,
      projected_total: roundMoney(avg * horizonDays),
    };
  }
}
