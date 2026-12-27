import {
  Review,
  Shop,
  Order,
  Notification,
  Complaint,
  Product,
  User,
  ROLES,
  APPROVAL_STATUS,
  ORDER_STATUS,
} from '../models/index.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { createNotification, logAudit } from '../utils/audit.js';
import { checkAIHealth, getAIRecommendations, getAIBudgetList } from '../services/aiService.js';
import { emitToAdmins } from '../sockets/socket.js';

// --- Reviews ---
export const submitReview = asyncHandler(async (req, res) => {
  const { orderId, rating, comment } = req.body;
  const order = await Order.findById(orderId);
  if (!order) throw new AppError('Order not found.', 404, 'NOT_FOUND');
  if (String(order.customerId) !== String(req.user._id)) {
    throw new AppError('You can only review your own orders.', 403, 'FORBIDDEN');
  }
  if (order.orderStatus !== ORDER_STATUS.DELIVERED) {
    throw new AppError('You can review a store only after your order is delivered.', 400, 'NOT_DELIVERED');
  }

  const review = await Review.create({
    customerId: req.user._id,
    shopId: order.shopId,
    orderId: order._id,
    rating,
    comment: comment || '',
  });

  // Update aggregate rating on shop
  const agg = await Review.aggregate([
    { $match: { shopId: order.shopId } },
    { $group: { _id: '$shopId', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  if (agg.length > 0) {
    await Shop.findByIdAndUpdate(order.shopId, {
      ratingAverage: Number(agg[0].avg.toFixed(1)),
      ratingCount: agg[0].count,
    });
  }

  res.status(201).json({ success: true, review });
});

// --- Notifications ---
export const listMyNotifications = asyncHandler(async (req, res) => {
  const notifications = await Notification.find({ userId: req.user._id })
    .sort({ createdAt: -1 })
    .limit(40);
  const unreadCount = await Notification.countDocuments({ userId: req.user._id, isRead: false });
  res.json({ success: true, notifications, unreadCount });
});

export const markNotificationRead = asyncHandler(async (req, res) => {
  await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    { isRead: true }
  );
  res.json({ success: true });
});

export const markAllNotificationsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ userId: req.user._id, isRead: false }, { isRead: true });
  res.json({ success: true });
});

// --- Complaints ---
export const createComplaint = asyncHandler(async (req, res) => {
  const { type, orderId, shopId, subject, description } = req.body;
  const complaint = await Complaint.create({
    userId: req.user._id,
    requesterEmail: req.user.email,
    type: type || 'COMPLAINT',
    orderId: orderId || null,
    shopId: shopId || null,
    subject,
    description,
    status: 'OPEN',
  });

  const admins = await User.find({ role: ROLES.SUPER_ADMIN, isActive: true }).select('_id');
  for (const admin of admins) {
    createNotification({
      userId: admin._id,
      title: 'New Complaint Submitted',
      message: `${req.user.name} submitted: "${subject}"`,
      type: 'COMPLAINT',
      metadata: { complaintId: String(complaint._id) },
    });
  }
  emitToAdmins('admin:complaint_created', complaint);

  await logAudit({
    actor: req.user,
    req,
    action: 'COMPLAINT_CREATED',
    targetType: 'Complaint',
    targetId: complaint._id,
    summary: `Submitted complaint "${subject}"`,
  });

  res.status(201).json({ success: true, complaint });
});

export const listMyComplaints = asyncHandler(async (req, res) => {
  const complaints = await Complaint.find({ userId: req.user._id }).sort({ createdAt: -1 });
  res.json({ success: true, complaints });
});

// --- AI Microservice Endpoints (with graceful offline fallbacks) ---
async function buildCatalogPayload(shopId = null) {
  const approvedShops = await Shop.find({ approvalStatus: APPROVAL_STATUS.APPROVED }).select('_id shopName');
  const filter = {
    shopId: shopId ? shopId : { $in: approvedShops.map((s) => s._id) },
    isAvailable: true,
    stock: { $gt: 0 },
  };
  const products = await Product.find(filter)
    .limit(200)
    .populate('categoryId', 'name')
    .populate('shopId', 'shopName');

  const payload = products.map((p) => ({
    id: String(p._id),
    name: p.name,
    catalog_key: p.catalogKey,
    category: p.categoryId?.name || 'Groceries',
    brand: p.brand || 'Local Fresh',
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

  return { products, payload };
}

export const getAIStatus = asyncHandler(async (_req, res) => {
  const status = await checkAIHealth();
  res.json({ success: true, aiService: status });
});

export const getRecommendations = asyncHandler(async (req, res) => {
  const limit = Math.min(12, Math.max(2, Number(req.query.limit) || 8));
  const { products, payload } = await buildCatalogPayload();

  let purchasedProductIds = [];
  let purchasedCategories = [];

  if (req.user) {
    const orders = await Order.find({ customerId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(20)
      .populate({
        path: 'items.productId',
        populate: { path: 'categoryId', select: 'name' },
      });
    for (const order of orders) {
      for (const item of order.items) {
        if (item.productId) {
          purchasedProductIds.push(String(item.productId._id));
          if (item.productId.categoryId?.name) {
            purchasedCategories.push(item.productId.categoryId.name);
          }
        }
      }
    }
  }

  const aiResult = await getAIRecommendations({
    customerId: req.user?._id || 'guest',
    purchasedProductIds,
    purchasedCategories,
    catalog: payload,
    limit,
  });

  const prodMap = new Map(products.map((p) => [String(p._id), p]));
  const enriched = (aiResult.recommendations || [])
    .map((r) => ({ ...r, product: prodMap.get(String(r.product_id)) || null }))
    .filter((r) => r.product);

  res.json({
    success: true,
    ...aiResult,
    recommendations: enriched,
  });
});

export const generateBudgetShoppingList = asyncHandler(async (req, res) => {
  const { budget, preferredCategories, shopId } = req.body;
  const { products, payload } = await buildCatalogPayload(shopId || null);

  const aiResult = await getAIBudgetList({
    budget,
    preferredCategories,
    catalog: payload,
  });

  const prodMap = new Map(products.map((p) => [String(p._id), p]));
  const items = (aiResult.items || []).map((item) => ({
    ...item,
    image: prodMap.get(String(item.product_id))?.image || '',
  }));

  res.json({
    success: true,
    ...aiResult,
    items,
  });
});
