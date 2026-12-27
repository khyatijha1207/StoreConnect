import {
  User,
  Shop,
  Category,
  Product,
  Order,
  Complaint,
  AuditLog,
  ROLES,
  APPROVAL_STATUS,
  ORDER_STATUS,
} from '../models/index.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { generateTemporaryPassword, hashPassword } from '../utils/password.js';
import { logAudit, createNotification } from '../utils/audit.js';
import { slugify, parsePagination } from '../utils/slug.js';
import { emitToUser, emitToShop } from '../sockets/socket.js';

export const getDashboardStats = asyncHandler(async (_req, res) => {
  const [
    totalCustomers,
    totalShopkeepers,
    activeUsers,
    totalShops,
    approvedShops,
    pendingShops,
    totalProducts,
    totalOrders,
    openComplaints,
    orderStatusAgg,
    revenueAgg,
    recentOrders,
    recentLogs,
  ] = await Promise.all([
    User.countDocuments({ role: ROLES.CUSTOMER }),
    User.countDocuments({ role: ROLES.SHOPKEEPER }),
    User.countDocuments({ isActive: true }),
    Shop.countDocuments(),
    Shop.countDocuments({ approvalStatus: APPROVAL_STATUS.APPROVED }),
    Shop.countDocuments({ approvalStatus: APPROVAL_STATUS.PENDING }),
    Product.countDocuments(),
    Order.countDocuments(),
    Complaint.countDocuments({ status: { $in: ['OPEN', 'IN_REVIEW'] } }),
    Order.aggregate([{ $group: { _id: '$orderStatus', count: { $sum: 1 } } }]),
    Order.aggregate([
      { $match: { orderStatus: { $nin: [ORDER_STATUS.CANCELLED, ORDER_STATUS.REJECTED] } } },
      {
        $group: {
          _id: null,
          grossVolume: { $sum: '$finalTotal' },
          deliveredVolume: {
            $sum: {
              $cond: [{ $eq: ['$orderStatus', ORDER_STATUS.DELIVERED] }, '$finalTotal', 0],
            },
          },
        },
      },
    ]),
    Order.find()
      .sort({ createdAt: -1 })
      .limit(6)
      .populate('customerId', 'name email')
      .populate('shopId', 'shopName'),
    AuditLog.find().sort({ createdAt: -1 }).limit(8),
  ]);

  // 7-day order volume trend
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  sevenDaysAgo.setHours(0, 0, 0, 0);

  const dailyAgg = await Order.aggregate([
    { $match: { createdAt: { $gte: sevenDaysAgo } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        orders: { $sum: 1 },
        revenue: { $sum: '$finalTotal' },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  const dailyMap = new Map(dailyAgg.map((d) => [d._id, d]));
  const trend = [];
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(sevenDaysAgo);
    d.setDate(d.getDate() + i);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' });
    const row = dailyMap.get(key);
    trend.push({
      date: key,
      label,
      orders: row?.orders || 0,
      revenue: Number((row?.revenue || 0).toFixed(2)),
    });
  }

  res.json({
    success: true,
    stats: {
      totalCustomers,
      totalShopkeepers,
      activeUsers,
      totalShops,
      approvedShops,
      pendingShops,
      totalProducts,
      totalOrders,
      openComplaints,
      grossVolume: Number((revenueAgg[0]?.grossVolume || 0).toFixed(2)),
      deliveredVolume: Number((revenueAgg[0]?.deliveredVolume || 0).toFixed(2)),
    },
    ordersByStatus: orderStatusAgg.map((s) => ({ status: s._id, count: s.count })),
    trend,
    recentOrders,
    recentLogs,
  });
});

export const createUserAccount = asyncHandler(async (req, res) => {
  const { name, email, phone, role, shopName, shopAddress, shopArea, shopCity, shopPincode } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new AppError('An account with this email address already exists.', 409, 'EMAIL_EXISTS');
  }

  const temporaryPassword = generateTemporaryPassword(14);
  const passwordHash = await hashPassword(temporaryPassword);

  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    phone: phone?.trim() || '',
    passwordHash,
    role,
    isActive: true,
    mustChangePassword: true,
    createdBy: req.user._id,
  });

  let shop = null;
  if (role === ROLES.SHOPKEEPER && shopName) {
    shop = await Shop.create({
      ownerId: user._id,
      shopName: shopName.trim(),
      slug: `${slugify(shopName)}-${String(user._id).slice(-5)}`,
      address: {
        line1: shopAddress?.trim() || 'Pending address update',
        area: shopArea?.trim() || '',
        city: shopCity?.trim() || 'Bengaluru',
        pincode: shopPincode?.trim() || '',
      },
      contactDetails: {
        phone: phone?.trim() || '',
        email: normalizedEmail,
      },
      approvalStatus: APPROVAL_STATUS.PENDING,
    });
  }

  await logAudit({
    actor: req.user,
    req,
    action: 'USER_CREATED',
    targetType: 'User',
    targetId: user._id,
    summary: `Super Admin created ${role} account for ${user.email}`,
    metadata: { role, createdShop: Boolean(shop) },
  });

  // Temporary password returned ONLY ONCE here — never persisted or logged
  res.status(201).json({
    success: true,
    message: `${role} account created successfully. Share the temporary password securely; it will not be shown again.`,
    user: user.toSafeObject(),
    shop,
    temporaryPassword,
  });
});

export const listUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, 20);
  const filter = {};

  if (req.query.role && Object.values(ROLES).includes(req.query.role)) {
    filter.role = req.query.role;
  }
  if (req.query.isActive === 'true') filter.isActive = true;
  if (req.query.isActive === 'false') filter.isActive = false;
  if (req.query.search) {
    const q = req.query.search.trim();
    filter.$or = [
      { name: { $regex: q, $options: 'i' } },
      { email: { $regex: q, $options: 'i' } },
      { phone: { $regex: q, $options: 'i' } },
    ];
  }

  const [users, total] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('createdBy', 'name email'),
    User.countDocuments(filter),
  ]);

  res.json({
    success: true,
    users,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { isActive } = req.body;

  if (String(req.user._id) === String(id)) {
    throw new AppError('You cannot deactivate your own Super Admin account.', 400, 'CANNOT_DEACTIVATE_SELF');
  }

  const user = await User.findById(id);
  if (!user) throw new AppError('User not found.', 404, 'NOT_FOUND');

  user.isActive = isActive;
  await user.save();

  await logAudit({
    actor: req.user,
    req,
    action: isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
    targetType: 'User',
    targetId: user._id,
    summary: `Account ${isActive ? 'activated' : 'deactivated'} for ${user.email}`,
  });

  res.json({
    success: true,
    message: `Account ${isActive ? 'activated' : 'deactivated'} successfully.`,
    user: user.toSafeObject(),
  });
});

export const resetUserPassword = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const user = await User.findById(id);
  if (!user) throw new AppError('User not found.', 404, 'NOT_FOUND');

  const temporaryPassword = generateTemporaryPassword(14);
  user.passwordHash = await hashPassword(temporaryPassword);
  user.mustChangePassword = true;
  await user.save();

  await logAudit({
    actor: req.user,
    req,
    action: 'USER_PASSWORD_RESET',
    targetType: 'User',
    targetId: user._id,
    summary: `Temporary password reset issued for ${user.email}`,
  });

  // Resolve any open password reset requests for this email
  await Complaint.updateMany(
    { requesterEmail: user.email, type: 'PASSWORD_RESET_REQUEST', status: 'OPEN' },
    {
      status: 'RESOLVED',
      adminNote: 'Temporary password reset issued by Super Admin.',
      resolvedBy: req.user._id,
      resolvedAt: new Date(),
    }
  );

  res.json({
    success: true,
    message: 'Temporary password generated. Share it securely; it is shown only once.',
    user: user.toSafeObject(),
    temporaryPassword,
  });
});

export const listAllShops = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, 20);
  const filter = {};
  if (req.query.status && Object.values(APPROVAL_STATUS).includes(req.query.status)) {
    filter.approvalStatus = req.query.status;
  }
  if (req.query.search) {
    const q = req.query.search.trim();
    filter.$or = [
      { shopName: { $regex: q, $options: 'i' } },
      { 'address.area': { $regex: q, $options: 'i' } },
      { 'address.city': { $regex: q, $options: 'i' } },
    ];
  }

  const [shops, total] = await Promise.all([
    Shop.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('ownerId', 'name email phone isActive'),
    Shop.countDocuments(filter),
  ]);

  res.json({
    success: true,
    shops,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

export const updateShopApproval = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { approvalStatus, rejectionReason } = req.body;

  const shop = await Shop.findById(id);
  if (!shop) throw new AppError('Shop not found.', 404, 'NOT_FOUND');

  shop.approvalStatus = approvalStatus;
  shop.rejectionReason = approvalStatus === APPROVAL_STATUS.REJECTED ? rejectionReason || '' : '';
  if (approvalStatus === APPROVAL_STATUS.APPROVED) {
    shop.approvedBy = req.user._id;
    shop.approvedAt = new Date();
  }
  await shop.save();

  await logAudit({
    actor: req.user,
    req,
    action: `SHOP_${approvalStatus}`,
    targetType: 'Shop',
    targetId: shop._id,
    summary: `Shop "${shop.shopName}" marked as ${approvalStatus}`,
    metadata: { rejectionReason: shop.rejectionReason },
  });

  await createNotification({
    userId: shop.ownerId,
    title: `Shop ${approvalStatus === APPROVAL_STATUS.APPROVED ? 'Approved!' : approvalStatus}`,
    message:
      approvalStatus === APPROVAL_STATUS.APPROVED
        ? `Your shop "${shop.shopName}" is now live on StoreConnect.`
        : `Your shop "${shop.shopName}" status was updated to ${approvalStatus}.${
            shop.rejectionReason ? ` Reason: ${shop.rejectionReason}` : ''
          }`,
    type: 'SHOP',
    metadata: { shopId: String(shop._id), approvalStatus },
  });

  emitToShop(String(shop._id), 'shop:approval_updated', {
    shopId: shop._id,
    approvalStatus,
    rejectionReason: shop.rejectionReason,
  });

  res.json({
    success: true,
    message: `Shop status updated to ${approvalStatus}.`,
    shop,
  });
});

export const createCategory = asyncHandler(async (req, res) => {
  const { name, description, image, icon, isActive, sortOrder } = req.body;
  const slug = slugify(name);
  const category = await Category.create({
    name: name.trim(),
    slug,
    description,
    image,
    icon,
    isActive,
    sortOrder,
  });

  await logAudit({
    actor: req.user,
    req,
    action: 'CATEGORY_CREATED',
    targetType: 'Category',
    targetId: category._id,
    summary: `Created category "${category.name}"`,
  });

  res.status(201).json({ success: true, category });
});

export const updateCategory = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const updates = { ...req.body };
  if (updates.name) updates.slug = slugify(updates.name);
  const category = await Category.findByIdAndUpdate(id, updates, { new: true, runValidators: true });
  if (!category) throw new AppError('Category not found.', 404, 'NOT_FOUND');

  await logAudit({
    actor: req.user,
    req,
    action: 'CATEGORY_UPDATED',
    targetType: 'Category',
    targetId: category._id,
    summary: `Updated category "${category.name}"`,
  });

  res.json({ success: true, category });
});

export const deleteCategory = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const used = await Product.countDocuments({ categoryId: id });
  if (used > 0) {
    throw new AppError(
      `Cannot delete category while ${used} products belong to it. Deactivate it instead.`,
      400,
      'CATEGORY_IN_USE'
    );
  }
  const category = await Category.findByIdAndDelete(id);
  if (!category) throw new AppError('Category not found.', 404, 'NOT_FOUND');

  await logAudit({
    actor: req.user,
    req,
    action: 'CATEGORY_DELETED',
    targetType: 'Category',
    targetId: id,
    summary: `Deleted category "${category.name}"`,
  });

  res.json({ success: true, message: 'Category deleted.' });
});

export const listAllOrders = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, 20);
  const filter = {};
  if (req.query.status && Object.values(ORDER_STATUS).includes(req.query.status)) {
    filter.orderStatus = req.query.status;
  }
  if (req.query.search) {
    filter.orderNumber = { $regex: req.query.search.trim(), $options: 'i' };
  }

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('customerId', 'name email phone')
      .populate('shopId', 'shopName address.area'),
    Order.countDocuments(filter),
  ]);

  res.json({
    success: true,
    orders,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

export const listComplaints = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, 20);
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.type) filter.type = req.query.type;

  const [complaints, total] = await Promise.all([
    Complaint.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('userId', 'name email role')
      .populate('orderId', 'orderNumber orderStatus')
      .populate('shopId', 'shopName'),
    Complaint.countDocuments(filter),
  ]);

  res.json({
    success: true,
    complaints,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

export const resolveComplaint = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status, adminNote } = req.body;
  const complaint = await Complaint.findById(id);
  if (!complaint) throw new AppError('Complaint not found.', 404, 'NOT_FOUND');

  complaint.status = status;
  complaint.adminNote = adminNote || '';
  complaint.resolvedBy = req.user._id;
  if (status === 'RESOLVED' || status === 'REJECTED') {
    complaint.resolvedAt = new Date();
  }
  await complaint.save();

  await logAudit({
    actor: req.user,
    req,
    action: 'COMPLAINT_UPDATED',
    targetType: 'Complaint',
    targetId: complaint._id,
    summary: `Complaint "${complaint.subject}" updated to ${status}`,
  });

  if (complaint.userId) {
    createNotification({
      userId: complaint.userId,
      title: 'Complaint Update',
      message: `Your request "${complaint.subject}" is now ${status}.`,
      type: 'COMPLAINT',
      metadata: { complaintId: String(complaint._id) },
    });
    emitToUser(String(complaint.userId), 'complaint:updated', complaint);
  }

  res.json({ success: true, complaint });
});

export const listAuditLogs = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, 30, 100);
  const filter = {};
  if (req.query.action) filter.action = { $regex: req.query.action.trim(), $options: 'i' };
  if (req.query.role) filter.actorRole = req.query.role;

  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('actorId', 'name email role'),
    AuditLog.countDocuments(filter),
  ]);

  res.json({
    success: true,
    logs,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});
