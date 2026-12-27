import mongoose from 'mongoose';
import { Product, Shop, Category, Cart, APPROVAL_STATUS } from '../models/index.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import {
  normalizeCatalogKey,
  calculateNormalizedPricePerBaseUnit,
  calculateLineTotal,
  roundMoney,
} from '../utils/units.js';
import { parsePagination } from '../utils/slug.js';
import { logAudit } from '../utils/audit.js';
import { getAIAlternatives } from '../services/aiService.js';

function formatTags(tags) {
  if (Array.isArray(tags)) return tags.map((t) => String(t).trim()).filter(Boolean);
  if (typeof tags === 'string') return tags.split(',').map((t) => t.trim()).filter(Boolean);
  return [];
}

function attachNormalizedPrice(product) {
  const obj = product.toObject ? product.toObject() : { ...product };
  const norm = calculateNormalizedPricePerBaseUnit(obj.price, obj.unit, obj.unitSize);
  return { ...obj, normalizedPrice: norm };
}

export const listPublicProducts = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, 24, 100);
  const { search, categoryId, shopId, sort, minPrice, maxPrice, inStock } = req.query;

  const approvedShops = await Shop.find({ approvalStatus: APPROVAL_STATUS.APPROVED }).select('_id');
  const approvedIds = approvedShops.map((s) => s._id);

  const filter = {
    shopId: { $in: approvedIds },
    isAvailable: true,
  };

  if (shopId && mongoose.Types.ObjectId.isValid(shopId)) {
    filter.shopId = shopId;
  }
  if (categoryId && mongoose.Types.ObjectId.isValid(categoryId)) {
    filter.categoryId = categoryId;
  }
  if (inStock === 'true') {
    filter.stock = { $gt: 0 };
  }
  if (minPrice || maxPrice) {
    filter.price = {};
    if (minPrice) filter.price.$gte = Number(minPrice);
    if (maxPrice) filter.price.$lte = Number(maxPrice);
  }
  if (search) {
    const q = search.trim();
    filter.$or = [
      { name: { $regex: q, $options: 'i' } },
      { brand: { $regex: q, $options: 'i' } },
      { tags: { $regex: q, $options: 'i' } },
      { catalogKey: { $regex: q.toLowerCase().replace(/\s+/g, '-'), $options: 'i' } },
    ];
  }

  let sortSpec = { totalSold: -1, createdAt: -1 };
  if (sort === 'price_asc') sortSpec = { price: 1 };
  else if (sort === 'price_desc') sortSpec = { price: -1 };
  else if (sort === 'newest') sortSpec = { createdAt: -1 };
  else if (sort === 'name') sortSpec = { name: 1 };

  const [products, total] = await Promise.all([
    Product.find(filter)
      .sort(sortSpec)
      .skip(skip)
      .limit(limit)
      .populate('categoryId', 'name slug image')
      .populate('shopId', 'shopName address.area deliveryFee avgDeliveryMins isOpen ratingAverage'),
    Product.countDocuments(filter),
  ]);

  res.json({
    success: true,
    products: products.map(attachNormalizedPrice),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

export const getPublicProductDetail = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid product ID', 400, 'INVALID_ID');
  }

  const product = await Product.findById(id)
    .populate('categoryId', 'name slug image')
    .populate('shopId', 'shopName address deliveryFee avgDeliveryMins isOpen ratingAverage approvalStatus');

  if (!product || product.shopId?.approvalStatus !== APPROVAL_STATUS.APPROVED) {
    throw new AppError('Product not found.', 404, 'NOT_FOUND');
  }

  // Same item across other approved stores
  const storeMatches = await Product.find({
    catalogKey: product.catalogKey,
    isAvailable: true,
  })
    .populate('shopId', 'shopName address.area deliveryFee avgDeliveryMins isOpen ratingAverage approvalStatus');

  const approvedMatches = storeMatches
    .filter((p) => p.shopId?.approvalStatus === APPROVAL_STATUS.APPROVED)
    .map(attachNormalizedPrice)
    .sort((a, b) => a.normalizedPrice.pricePerBaseUnit - b.normalizedPrice.pricePerBaseUnit);

  // Build alternatives using AI service (graceful fallback if unavailable)
  let alternativesData = null;
  const approvedShopIds = (await Shop.find({ approvalStatus: APPROVAL_STATUS.APPROVED }).select('_id')).map((s) => s._id);
  const catalogDocs = await Product.find({ shopId: { $in: approvedShopIds }, isAvailable: true, stock: { $gt: 0 } })
    .limit(120)
    .populate('categoryId', 'name')
    .populate('shopId', 'shopName');

  const catalogPayload = catalogDocs.map((p) => ({
    id: String(p._id),
    name: p.name,
    catalog_key: p.catalogKey,
    category: p.categoryId?.name || 'Groceries',
    brand: p.brand || 'Local',
    price: p.price,
    unit: p.unit,
    unit_size: p.unitSize,
    stock: p.stock,
    tags: p.tags || [],
    is_available: p.isAvailable,
    total_sold: p.totalSold || 0,
    shop_id: String(p.shopId?._id || ''),
    shop_name: p.shopId?.shopName || '',
  }));

  alternativesData = await getAIAlternatives({
    targetProduct: {
      id: String(product._id),
      name: product.name,
      catalog_key: product.catalogKey,
      category: product.categoryId?.name || 'Groceries',
      brand: product.brand || 'Local',
      price: product.price,
      unit: product.unit,
      unit_size: product.unitSize,
      stock: product.stock,
      tags: product.tags || [],
      is_available: product.isAvailable,
      total_sold: product.totalSold || 0,
      shop_id: String(product.shopId?._id || ''),
      shop_name: product.shopId?.shopName || '',
    },
    catalog: catalogPayload,
    limit: 5,
  });

  // Hydrate alternative product objects for rich cards
  const altIds = (alternativesData?.alternatives || []).map((a) => a.product_id);
  const altDocs = await Product.find({ _id: { $in: altIds } })
    .populate('shopId', 'shopName address.area deliveryFee')
    .populate('categoryId', 'name');
  const altMap = new Map(altDocs.map((d) => [String(d._id), attachNormalizedPrice(d)]));

  const enrichedAlternatives = (alternativesData?.alternatives || [])
    .map((a) => ({ ...a, product: altMap.get(String(a.product_id)) || null }))
    .filter((a) => a.product);

  res.json({
    success: true,
    product: attachNormalizedPrice(product),
    priceComparison: approvedMatches,
    alternatives: {
      ...alternativesData,
      alternatives: enrichedAlternatives,
    },
  });
});

/**
 * Smart Cross-Store Price Comparison grouped by canonical `catalogKey`.
 */
export const comparePrices = asyncHandler(async (req, res) => {
  const { q, categoryId, limit = 20 } = req.query;
  const approvedShops = await Shop.find({ approvalStatus: APPROVAL_STATUS.APPROVED }).select(
    '_id shopName address.area deliveryFee avgDeliveryMins isOpen ratingAverage'
  );
  const approvedIds = approvedShops.map((s) => s._id);

  const filter = { shopId: { $in: approvedIds }, isAvailable: true };
  if (categoryId && mongoose.Types.ObjectId.isValid(categoryId)) filter.categoryId = categoryId;
  if (q) {
    const query = q.trim();
    filter.$or = [
      { name: { $regex: query, $options: 'i' } },
      { catalogKey: { $regex: query.toLowerCase().replace(/\s+/g, '-'), $options: 'i' } },
      { brand: { $regex: query, $options: 'i' } },
    ];
  }

  const products = await Product.find(filter)
    .populate('shopId', 'shopName address.area deliveryFee avgDeliveryMins isOpen ratingAverage')
    .populate('categoryId', 'name slug');

  const grouped = new Map();
  for (const p of products) {
    const key = p.catalogKey;
    const entry = grouped.get(key) || {
      catalogKey: key,
      name: p.name,
      category: p.categoryId?.name || 'Groceries',
      image: p.image,
      offers: [],
    };
    const norm = calculateNormalizedPricePerBaseUnit(p.price, p.unit, p.unitSize);
    if (!entry.image && p.image) entry.image = p.image;
    entry.offers.push({
      productId: p._id,
      shopId: p.shopId?._id,
      shopName: p.shopId?.shopName,
      area: p.shopId?.address?.area || '',
      isOpen: p.shopId?.isOpen,
      deliveryFee: p.shopId?.deliveryFee || 0,
      ratingAverage: p.shopId?.ratingAverage || 0,
      productName: p.name,
      brand: p.brand,
      price: p.price,
      unit: p.unit,
      unitSize: p.unitSize,
      stock: p.stock,
      inStock: p.stock > 0,
      normalizedPrice: norm,
    });
    grouped.set(key, entry);
  }

  const comparisons = [...grouped.values()]
    .map((group) => {
      group.offers.sort(
        (a, b) => a.normalizedPrice.pricePerBaseUnit - b.normalizedPrice.pricePerBaseUnit
      );
      const lowestOffer = group.offers.find((o) => o.inStock) || group.offers[0];
      const highestOffer = group.offers[group.offers.length - 1];
      const maxSavings =
        lowestOffer && highestOffer
          ? roundMoney(
              highestOffer.normalizedPrice.pricePerBaseUnit -
                lowestOffer.normalizedPrice.pricePerBaseUnit
            )
          : 0;
      return {
        ...group,
        storeCount: group.offers.length,
        lowestPricePerBaseUnit: lowestOffer?.normalizedPrice?.pricePerBaseUnit ?? null,
        baseUnitLabel: lowestOffer?.normalizedPrice?.label ?? '',
        lowestShopName: lowestOffer?.shopName ?? '',
        maxSavingsPerBaseUnit: Math.max(0, maxSavings),
      };
    })
    .sort((a, b) => b.storeCount - a.storeCount || b.maxSavingsPerBaseUnit - a.maxSavingsPerBaseUnit)
    .slice(0, Number(limit) || 20);

  res.json({ success: true, comparisons });
});

/**
 * Compares estimated cost of the authenticated customer's current cart across all approved shops.
 */
export const compareCartAcrossStores = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne({ customerId: req.user._id }).populate('items.productId');
  if (!cart || cart.items.length === 0) {
    return res.json({ success: true, storeComparisons: [], cartItemsCount: 0 });
  }

  const approvedShops = await Shop.find({ approvalStatus: APPROVAL_STATUS.APPROVED });
  const catalogKeys = cart.items.map((i) => i.productId?.catalogKey).filter(Boolean);

  const candidateProducts = await Product.find({
    shopId: { $in: approvedShops.map((s) => s._id) },
    catalogKey: { $in: catalogKeys },
    isAvailable: true,
  });

  const byShop = new Map();
  for (const p of candidateProducts) {
    const sid = String(p.shopId);
    const map = byShop.get(sid) || new Map();
    map.set(p.catalogKey, p);
    byShop.set(sid, map);
  }

  const storeComparisons = approvedShops
    .map((shop) => {
      const shopProducts = byShop.get(String(shop._id)) || new Map();
      let subtotal = 0;
      let matchedCount = 0;
      const missingItems = [];

      for (const item of cart.items) {
        const key = item.productId?.catalogKey;
        const match = shopProducts.get(key);
        if (match && match.stock >= item.requestedQuantity) {
          subtotal += calculateLineTotal(match.price, match.unitSize, item.requestedQuantity);
          matchedCount += 1;
        } else {
          missingItems.push(item.productId?.name || 'Item');
        }
      }

      const completeMatch = matchedCount === cart.items.length;
      return {
        shopId: shop._id,
        shopName: shop.shopName,
        area: shop.address?.area || '',
        isOpen: shop.isOpen,
        avgDeliveryMins: shop.avgDeliveryMins,
        deliveryFee: shop.deliveryFee,
        matchedCount,
        totalItems: cart.items.length,
        completeMatch,
        missingItems,
        estimatedSubtotal: roundMoney(subtotal),
        estimatedTotal: roundMoney(subtotal + (matchedCount > 0 ? shop.deliveryFee : 0)),
      };
    })
    .filter((s) => s.matchedCount > 0)
    .sort((a, b) => {
      if (a.completeMatch !== b.completeMatch) return a.completeMatch ? -1 : 1;
      return a.estimatedTotal - b.estimatedTotal;
    });

  res.json({
    success: true,
    cartItemsCount: cart.items.length,
    storeComparisons,
  });
});

// --- Shopkeeper Product CRUD (ownership strictly enforced) ---

export const listMyShopProducts = asyncHandler(async (req, res) => {
  const shop = await Shop.findOne({ ownerId: req.user._id });
  if (!shop) {
    return res.json({ success: true, products: [], lowStockCount: 0 });
  }
  const products = await Product.find({ shopId: shop._id })
    .populate('categoryId', 'name slug')
    .sort({ createdAt: -1 });

  res.json({
    success: true,
    products: products.map(attachNormalizedPrice),
    lowStockCount: products.filter((p) => p.stock <= p.lowStockThreshold).length,
  });
});

export const createMyProduct = asyncHandler(async (req, res) => {
  const shop = await Shop.findOne({ ownerId: req.user._id });
  if (!shop) {
    throw new AppError('Please complete your shop profile before adding products.', 400, 'SHOP_REQUIRED');
  }
  const category = await Category.findById(req.body.categoryId);
  if (!category) throw new AppError('Selected category does not exist.', 400, 'INVALID_CATEGORY');

  const catalogKey = req.body.catalogKey?.trim()
    ? normalizeCatalogKey(req.body.catalogKey)
    : normalizeCatalogKey(req.body.name, req.body.brand);

  const product = await Product.create({
    ...req.body,
    shopId: shop._id,
    catalogKey,
    tags: formatTags(req.body.tags),
    image: req.body.image || category.image || '/images/cat-vegetables.jpg',
  });

  await logAudit({
    actor: req.user,
    req,
    action: 'PRODUCT_CREATED',
    targetType: 'Product',
    targetId: product._id,
    summary: `Added product "${product.name}" (₹${product.price}/${product.unitSize}${product.unit})`,
  });

  res.status(201).json({ success: true, product: attachNormalizedPrice(product) });
});

export const updateMyProduct = asyncHandler(async (req, res) => {
  const shop = await Shop.findOne({ ownerId: req.user._id });
  if (!shop) throw new AppError('Shop not found.', 404, 'SHOP_NOT_FOUND');

  const product = await Product.findById(req.params.id);
  if (!product) throw new AppError('Product not found.', 404, 'NOT_FOUND');
  if (String(product.shopId) !== String(shop._id)) {
    throw new AppError('You can only modify products in your own shop.', 403, 'FORBIDDEN');
  }

  const updates = { ...req.body };
  if (updates.tags !== undefined) updates.tags = formatTags(updates.tags);
  if (updates.catalogKey) updates.catalogKey = normalizeCatalogKey(updates.catalogKey);
  else if (updates.name) updates.catalogKey = normalizeCatalogKey(updates.name, updates.brand || product.brand);

  Object.assign(product, updates);
  await product.save();

  await logAudit({
    actor: req.user,
    req,
    action: 'PRODUCT_UPDATED',
    targetType: 'Product',
    targetId: product._id,
    summary: `Updated product "${product.name}"`,
  });

  res.json({ success: true, product: attachNormalizedPrice(product) });
});

export const deleteMyProduct = asyncHandler(async (req, res) => {
  const shop = await Shop.findOne({ ownerId: req.user._id });
  if (!shop) throw new AppError('Shop not found.', 404, 'SHOP_NOT_FOUND');

  const product = await Product.findById(req.params.id);
  if (!product) throw new AppError('Product not found.', 404, 'NOT_FOUND');
  if (String(product.shopId) !== String(shop._id)) {
    throw new AppError('You can only delete products from your own shop.', 403, 'FORBIDDEN');
  }

  await product.deleteOne();
  await logAudit({
    actor: req.user,
    req,
    action: 'PRODUCT_DELETED',
    targetType: 'Product',
    targetId: product._id,
    summary: `Deleted product "${product.name}"`,
  });

  res.json({ success: true, message: 'Product deleted.' });
});

export const uploadProductImage = asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError('Please choose an image file to upload.', 400, 'NO_FILE');
  const imageUrl = `/uploads/${req.file.filename}`;
  res.json({ success: true, imageUrl });
});
