import mongoose from 'mongoose';
import { Shop, Product, Order, Review, Category, APPROVAL_STATUS, ORDER_STATUS } from '../models/index.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { slugify } from '../utils/slug.js';
import { logAudit } from '../utils/audit.js';
import { emitToAdmins } from '../sockets/socket.js';
import { getAIDemandForecast } from '../services/aiService.js';

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (v) => (v * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
}

export const listPublicCategories = asyncHandler(async (_req, res) => {
  const categories = await Category.find({ isActive: true }).sort({ sortOrder: 1, name: 1 });
  res.json({ success: true, categories });
});

export const listPublicShops = asyncHandler(async (req, res) => {
  const { search, lat, lng, maxKm } = req.query;
  const filter = { approvalStatus: APPROVAL_STATUS.APPROVED };
  if (search) {
    const q = search.trim();
    filter.$or = [
      { shopName: { $regex: q, $options: 'i' } },
      { 'address.area': { $regex: q, $options: 'i' } },
      { 'address.city': { $regex: q, $options: 'i' } },
    ];
  }

  let shops = await Shop.find(filter).sort({ ratingAverage: -1, createdAt: -1 }).lean();

  const productCounts = await Product.aggregate([
    { $match: { isAvailable: true, shopId: { $in: shops.map((s) => s._id) } } },
    { $group: { _id: '$shopId', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(productCounts.map((p) => [String(p._id), p.count]));

  const userLat = lat ? Number(lat) : null;
  const userLng = lng ? Number(lng) : null;

  shops = shops.map((s) => {
    const [sLng, sLat] = s.location?.coordinates || [77.6412, 12.9716];
    const distanceKm =
      userLat !== null && userLng !== null && !Number.isNaN(userLat) && !Number.isNaN(userLng)
        ? haversineKm(userLat, userLng, sLat, sLng)
        : null;
    return {
      ...s,
      productCount: countMap.get(String(s._id)) || 0,
      distanceKm,
    };
  });

  if (maxKm && userLat !== null) {
    const limitKm = Number(maxKm);
    shops = shops.filter((s) => s.distanceKm === null || s.distanceKm <= limitKm);
  }
  if (userLat !== null) {
    shops.sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));
  }

  res.json({ success: true, shops });
});

export const getPublicShopDetail = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid shop ID', 400, 'INVALID_ID');
  }
  const shop = await Shop.findOne({ _id: id, approvalStatus: APPROVAL_STATUS.APPROVED });
  if (!shop) throw new AppError('Approved shop not found.', 404, 'NOT_FOUND');

  const [products, reviews] = await Promise.all([
    Product.find({ shopId: shop._id, isAvailable: true })
      .populate('categoryId', 'name slug')
      .sort({ totalSold: -1, name: 1 }),
    Review.find({ shopId: shop._id })
      .sort({ createdAt: -1 })
      .limit(12)
      .populate('customerId', 'name'),
  ]);

  res.json({ success: true, shop, products, reviews });
});

export const getMyShop = asyncHandler(async (req, res) => {
  const shop = await Shop.findOne({ ownerId: req.user._id });
  res.json({ success: true, shop });
});

export const upsertMyShop = asyncHandler(async (req, res) => {
  const {
    shopName,
    description,
    address,
    lat,
    lng,
    contactDetails,
    openingHours,
    deliveryRadiusKm,
    deliveryFee,
    minOrderAmount,
    avgDeliveryMins,
    isOpen,
    image,
  } = req.body;

  let shop = await Shop.findOne({ ownerId: req.user._id });
  const coords = [
    Number.isFinite(lng) ? lng : shop?.location?.coordinates?.[0] ?? 77.6412,
    Number.isFinite(lat) ? lat : shop?.location?.coordinates?.[1] ?? 12.9716,
  ];

  if (!shop) {
    shop = await Shop.create({
      ownerId: req.user._id,
      shopName: shopName.trim(),
      slug: `${slugify(shopName)}-${String(req.user._id).slice(-5)}`,
      description,
      address,
      location: { type: 'Point', coordinates: coords },
      contactDetails: contactDetails || { email: req.user.email, phone: req.user.phone || '' },
      openingHours,
      deliveryRadiusKm,
      deliveryFee,
      minOrderAmount,
      avgDeliveryMins,
      isOpen,
      image: image || '/images/local-store.png',
      approvalStatus: APPROVAL_STATUS.PENDING,
    });

    await logAudit({
      actor: req.user,
      req,
      action: 'SHOP_SUBMITTED',
      targetType: 'Shop',
      targetId: shop._id,
      summary: `Shopkeeper submitted new shop "${shop.shopName}" for approval`,
    });

    emitToAdmins('admin:shop_pending', { shopId: shop._id, shopName: shop.shopName });
  } else {
    shop.shopName = shopName.trim();
    shop.description = description ?? shop.description;
    shop.address = address;
    shop.location = { type: 'Point', coordinates: coords };
    if (contactDetails) shop.contactDetails = contactDetails;
    if (openingHours) shop.openingHours = openingHours;
    if (deliveryRadiusKm !== undefined) shop.deliveryRadiusKm = deliveryRadiusKm;
    if (deliveryFee !== undefined) shop.deliveryFee = deliveryFee;
    if (minOrderAmount !== undefined) shop.minOrderAmount = minOrderAmount;
    if (avgDeliveryMins !== undefined) shop.avgDeliveryMins = avgDeliveryMins;
    if (isOpen !== undefined) shop.isOpen = isOpen;
    if (image) shop.image = image;
    await shop.save();

    await logAudit({
      actor: req.user,
      req,
      action: 'SHOP_UPDATED',
      targetType: 'Shop',
      targetId: shop._id,
      summary: `Shopkeeper updated shop "${shop.shopName}"`,
    });
  }

  res.json({ success: true, shop });
});

export const getShopkeeperDashboard = asyncHandler(async (req, res) => {
  const shop = await Shop.findOne({ ownerId: req.user._id });
  if (!shop) {
    return res.json({
      success: true,
      hasShop: false,
      shop: null,
      stats: null,
      lowStockProducts: [],
      bestSellers: [],
      salesTrend: [],
      recentOrders: [],
    });
  }

  const [products, orders] = await Promise.all([
    Product.find({ shopId: shop._id }).populate('categoryId', 'name'),
    Order.find({ shopId: shop._id }).sort({ createdAt: -1 }).populate('customerId', 'name phone'),
  ]);

  const lowStockProducts = products.filter((p) => p.stock <= p.lowStockThreshold);
  const outOfStockCount = products.filter((p) => p.stock === 0).length;
  const pendingOrders = orders.filter((o) => o.orderStatus === ORDER_STATUS.PENDING).length;
  const billApprovalPending = orders.filter((o) => o.orderStatus === ORDER_STATUS.BILL_APPROVAL).length;
  const activeOrders = orders.filter((o) =>
    [ORDER_STATUS.ACCEPTED, ORDER_STATUS.PREPARING, ORDER_STATUS.BILL_APPROVAL, ORDER_STATUS.CONFIRMED, ORDER_STATUS.OUT_FOR_DELIVERY].includes(o.orderStatus)
  ).length;

  const validOrders = orders.filter(
    (o) => ![ORDER_STATUS.CANCELLED, ORDER_STATUS.REJECTED].includes(o.orderStatus)
  );
  const totalRevenue = validOrders.reduce((sum, o) => sum + Number(o.finalTotal || 0), 0);

  // Best-selling products
  const productSalesMap = new Map();
  for (const order of validOrders) {
    for (const item of order.items) {
      const key = String(item.productId);
      const prev = productSalesMap.get(key) || {
        productId: key,
        name: item.nameSnapshot,
        unit: item.unit,
        quantitySold: 0,
        revenue: 0,
      };
      prev.quantitySold += Number(item.actualQuantity ?? item.requestedQuantity);
      prev.revenue += Number(item.finalLineTotal || 0);
      productSalesMap.set(key, prev);
    }
  }
  const bestSellers = [...productSalesMap.values()]
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 6);

  // 7-day sales trend
  const start = new Date();
  start.setDate(start.getDate() - 6);
  start.setHours(0, 0, 0, 0);

  const dayMap = new Map();
  for (const o of validOrders) {
    if (o.createdAt >= start) {
      const key = o.createdAt.toISOString().slice(0, 10);
      const cur = dayMap.get(key) || { revenue: 0, orders: 0 };
      cur.revenue += Number(o.finalTotal || 0);
      cur.orders += 1;
      dayMap.set(key, cur);
    }
  }

  const salesTrend = [];
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    const key = d.toISOString().slice(0, 10);
    const row = dayMap.get(key) || { revenue: 0, orders: 0 };
    salesTrend.push({
      date: key,
      label: d.toLocaleDateString('en-IN', { weekday: 'short' }),
      revenue: Number(row.revenue.toFixed(2)),
      orders: row.orders,
    });
  }

  // Optional AI Demand Forecast on daily orders quantity
  const forecastSeries = [...dayMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, v]) => ({ date, quantity: v.orders }));
  const demandForecast = await getAIDemandForecast({ salesSeries: forecastSeries, horizonDays: 7 });

  return res.json({
    success: true,
    hasShop: true,
    shop,
    stats: {
      totalProducts: products.length,
      lowStockCount: lowStockProducts.length,
      outOfStockCount,
      totalOrders: orders.length,
      pendingOrders,
      activeOrders,
      billApprovalPending,
      totalRevenue: Number(totalRevenue.toFixed(2)),
    },
    lowStockProducts: lowStockProducts.slice(0, 8),
    bestSellers,
    salesTrend,
    demandForecast,
    recentOrders: orders.slice(0, 8),
  });
});
