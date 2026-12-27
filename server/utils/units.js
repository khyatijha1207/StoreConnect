export function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function normalizeCatalogKey(name, brand = '') {
  const base = `${name || ''}`.toLowerCase().trim()
    .replace(/\([^)]*\)/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (base) return base;
  return `${brand || 'item'}`.toLowerCase().replace(/[^a-z0-9]+/g, '-');
}

/**
 * Converts a quantity in `unit` to a canonical base unit so cross-store prices
 * can be compared apples-to-apples (e.g., 500 g vs 1 kg -> both compare per kg).
 */
export function getUnitMeta(unit) {
  switch (unit) {
    case 'kg':
      return { baseUnit: 'kg', factor: 1, label: 'per kg' };
    case 'g':
      return { baseUnit: 'kg', factor: 0.001, label: 'per kg' };
    case 'L':
      return { baseUnit: 'L', factor: 1, label: 'per L' };
    case 'ml':
      return { baseUnit: 'L', factor: 0.001, label: 'per L' };
    case 'pcs':
    default:
      return { baseUnit: 'pcs', factor: 1, label: 'per piece' };
  }
}

export function calculateNormalizedPricePerBaseUnit(price, unit, unitSize = 1) {
  const { baseUnit, factor, label } = getUnitMeta(unit);
  const baseQty = Number(unitSize || 1) * factor;
  const pricePerBaseUnit = baseQty > 0 ? roundMoney(Number(price) / baseQty) : roundMoney(price);
  return { baseUnit, pricePerBaseUnit, label };
}

/**
 * Calculates line total for a quantity expressed in the product's own `unit`.
 * Example: price = ₹40 for unitSize = 500 g. Customer gets 560 g -> 40 * (560 / 500) = ₹44.80.
 */
export function calculateLineTotal(unitPrice, unitSize, quantity) {
  const safeSize = Number(unitSize) > 0 ? Number(unitSize) : 1;
  return roundMoney(Number(unitPrice) * (Number(quantity) / safeSize));
}
