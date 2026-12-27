# Development, Flexible Billing & Security Notes

## Security Checklist Implemented
- **Password Hashing**: `bcryptjs` with cost factor `12`.
- **CSPRNG Temporary Passwords**: Generated via `node:crypto.randomInt` with Fisher-Yates shuffle guaranteeing uppercase, lowercase, numeric, and symbol diversity.
- **No Plaintext Exposure**: `passwordHash` uses `select: false` plus `toJSON`/`toObject` transforms. Temporary passwords are returned strictly once in creation/reset responses and never logged.
- **JWT + DB Authority**: Every authenticated request re-fetches the user from MongoDB to verify `isActive`, `role`, and `mustChangePassword` — client-supplied roles or stale tokens are never trusted.
- **Ownership Checks**: Shopkeepers can only edit/delete products and update orders belonging to their own `shopId`. Customers can only view/cancel/approve their own orders.
- **Server-Side Pricing**: Checkout and revised bill calculations exclusively use MongoDB `Product.price` / `Order.items.unitPriceSnapshot`.
- **Hardening**: Helmet headers, CORS allowlist, Zod request validation, Multer MIME/size restriction (3 MB), and Express rate limiting.
- **Audit Logging**: Sensitive events (bootstrap, login, logout, password change, user creation/reset/deactivation, shop approval, bill revision/approval, complaints) are recorded in `AuditLog`.

## Flexible Actual-Weight Billing Math
Every product defines `price` for `unitSize` units of `unit` (`kg`, `g`, `L`, `ml`, `pcs`):

```
lineTotal = round2(unitPriceSnapshot × (actualQuantity / unitSize))
```

Example:
- Listed price: `₹25` per `500 g` (`unitPriceSnapshot = 25`, `unitSize = 500`, `unit = 'g'`).
- Customer orders `500 g` → estimated line total = `₹25.00`.
- Shopkeeper weighs `620 g` → server recalculates `25 × (620 / 500) = ₹31.00`.
- Order status moves to `BILL_APPROVAL`; stock stays reserved at `500 g`.
- Dispatch (`OUT_FOR_DELIVERY` / `DELIVERED`) is **blocked** while `billApprovalStatus === 'PENDING'`.
- Customer clicks **Approve** → server atomically deducts the extra `120 g` delta and moves order to `CONFIRMED`.
- Customer clicks **Reject** → server restores the original `500 g` stock and marks order `CANCELLED`.

## AI Microservice Algorithms (`ai-service/app/engine.py`)
1. **Recommendations**: Hybrid score combining category purchase affinity (40%), TF-IDF cosine similarity against purchase history text (35%), and normalized log-popularity (25%).
2. **Alternatives**: Filters in-stock items and scores by exact `catalog_key` match, category match, brand match, TF-IDF cosine similarity, and price-proximity ratio.
3. **Budget Assistant**: Deduplicates by `catalog_key` (choosing lowest price per staple), ensures category-balanced coverage (preferred categories first), and fills remaining budget greedily by value-per-rupee `((1 + log1p(total_sold)) / sqrt(price))` with a hard invariant `estimated_total <= budget`.
4. **Demand Forecasting**: Fits `sklearn.linear_model.LinearRegression` on daily sales history; returns `status: "insufficient_data"` whenever fewer than 5 data points exist.
