import {
  Cart,
  Order,
  Product,
  Shop,
  APPROVAL_STATUS,
  ORDER_STATUS,
  BILL_APPROVAL_STATUS,
  PAYMENT_STATUS,
  ROLES,
} from '../models/index.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { calculateLineTotal, roundMoney } from '../utils/units.js';
import { generateOrderNumber, parsePagination } from '../utils/slug.js';
import { logAudit, createNotification } from '../utils/audit.js';
import { emitToShop, emitToUser, emitToAdmins } from '../sockets/socket.js';
import {
  assertValidTransition,
  deductOrderStockAtomic,
  restoreOrderStock,
  reconcileStockForActualQuantities,
} from '../services/orderService.js';
import { getPaymentGatewayStatus } from '../services/paymentService.js';

export const getPaymentConfig = asyncHandler(async (_req, res) => {
  res.json({ success: true, ...getPaymentGatewayStatus() });
});

export const placeOrder = asyncHandler(async (req, res) => {
  const { deliveryAddress, notes, paymentMethod } = req.body;

  const cart = await Cart.findOne({ customerId: req.user._id });
  if (!cart || !cart.shopId || cart.items.length === 0) {
    throw new AppError('Your shopping cart is empty.', 400, 'EMPTY_CART');
  }

  const shop = await Shop.findOne({ _id: cart.shopId, approvalStatus: APPROVAL_STATUS.APPROVED });
  if (!shop) {
    throw new AppError('Selected store is not available for orders.', 400, 'SHOP_UNAVAILABLE');
  }
  if (!shop.isOpen) {
    throw new AppError(`"${shop.shopName}" is currently closed.`, 400, 'SHOP_CLOSED');
  }

  if (paymentMethod === 'ONLINE') {
    const gateway = getPaymentGatewayStatus();
    if (!gateway.onlinePayment.configured) {
      throw new AppError(
        'Online payment gateway is not configured on this server. Please choose Cash on Delivery.',
        400,
        'PAYMENT_GATEWAY_NOT_CONFIGURED'
      );
    }
  }

  // Re-fetch authoritative prices and stock from MongoDB (never trust client prices)
  const orderItems = [];
  let subtotal = 0;

  for (const cartItem of cart.items) {
    const product = await Product.findOne({ _id: cartItem.productId, shopId: shop._id });
    if (!product || !product.isAvailable) {
      throw new AppError('One of the items in your cart is no longer available.', 409, 'PRODUCT_UNAVAILABLE');
    }
    if (product.stock < cartItem.requestedQuantity) {
      throw new AppError(
        `Insufficient stock for "${product.name}" (available: ${product.stock} ${product.unit}).`,
        409,
        'INSUFFICIENT_STOCK'
      );
    }
    const lineTotal = calculateLineTotal(product.price, product.unitSize, cartItem.requestedQuantity);
    subtotal += lineTotal;
    orderItems.push({
      productId: product._id,
      catalogKey: product.catalogKey,
      nameSnapshot: product.name,
      brandSnapshot: product.brand || '',
      imageSnapshot: product.image || '',
      unit: product.unit,
      unitSize: product.unitSize,
      unitPriceSnapshot: product.price,
      isWeighable: Boolean(product.isWeighable),
      requestedQuantity: cartItem.requestedQuantity,
      actualQuantity: null,
      estimatedLineTotal: lineTotal,
      finalLineTotal: lineTotal,
      stockUnitsDeducted: 0,
    });
  }

  subtotal = roundMoney(subtotal);
  const deliveryFee = roundMoney(shop.deliveryFee || 0);
  const total = roundMoney(subtotal + deliveryFee);

  // Atomically reserve stock before saving order
  await deductOrderStockAtomic(orderItems, shop.ownerId);

  let order;
  try {
    order = await Order.create({
      orderNumber: generateOrderNumber(),
      customerId: req.user._id,
      shopId: shop._id,
      items: orderItems,
      subtotal,
      deliveryFee,
      estimatedTotal: total,
      finalTotal: total,
      deliveryAddress,
      notes: notes || '',
      paymentMethod: paymentMethod || 'COD',
      paymentStatus: PAYMENT_STATUS.PENDING,
      orderStatus: ORDER_STATUS.PENDING,
      billApprovalStatus: BILL_APPROVAL_STATUS.NOT_REQUIRED,
      stockDeducted: true,
      statusHistory: [
        {
          status: ORDER_STATUS.PENDING,
          changedBy: req.user._id,
          role: req.user.role,
          note: 'Order placed by customer',
        },
      ],
    });
  } catch (err) {
    // Restore reserved stock if order persistence fails
    await restoreOrderStock({ items: orderItems, stockDeducted: true });
    throw err;
  }

  // Clear customer cart
  cart.shopId = null;
  cart.items = [];
  await cart.save();

  await logAudit({
    actor: req.user,
    req,
    action: 'ORDER_PLACED',
    targetType: 'Order',
    targetId: order._id,
    summary: `Placed order ${order.orderNumber} at "${shop.shopName}" (₹${total})`,
  });

  await createNotification({
    userId: shop.ownerId,
    title: 'New Incoming Order!',
    message: `Order ${order.orderNumber} received (₹${total.toFixed(2)}).`,
    type: 'ORDER',
    metadata: { orderId: String(order._id), orderNumber: order.orderNumber },
  });

  emitToShop(String(shop._id), 'order:new', order);
  emitToAdmins('admin:order_created', { orderNumber: order.orderNumber, total });

  res.status(201).json({ success: true, order });
});

export const listMyCustomerOrders = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, 20);
  const [orders, total] = await Promise.all([
    Order.find({ customerId: req.user._id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('shopId', 'shopName address.area contactDetails.phone image'),
    Order.countDocuments({ customerId: req.user._id }),
  ]);
  res.json({ success: true, orders, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

export const listMyShopOrders = asyncHandler(async (req, res) => {
  const shop = await Shop.findOne({ ownerId: req.user._id });
  if (!shop) return res.json({ success: true, orders: [], pagination: { page: 1, limit: 20, total: 0, pages: 0 } });

  const { page, limit, skip } = parsePagination(req.query, 20);
  const filter = { shopId: shop._id };
  if (req.query.status && Object.values(ORDER_STATUS).includes(req.query.status)) {
    filter.orderStatus = req.query.status;
  }

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('customerId', 'name email phone'),
    Order.countDocuments(filter),
  ]);

  res.json({ success: true, orders, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

export const getOrderDetail = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id)
    .populate('customerId', 'name email phone')
    .populate('shopId', 'shopName ownerId address contactDetails deliveryFee avgDeliveryMins image');
  if (!order) throw new AppError('Order not found.', 404, 'NOT_FOUND');

  const isCustomerOwner = String(order.customerId?._id) === String(req.user._id);
  const isShopOwner = String(order.shopId?.ownerId) === String(req.user._id);
  const isAdmin = req.user.role === ROLES.SUPER_ADMIN;

  if (!isCustomerOwner && !isShopOwner && !isAdmin) {
    throw new AppError('You do not have permission to view this order.', 403, 'FORBIDDEN');
  }

  res.json({ success: true, order });
});

export const updateOrderStatusByShopkeeper = asyncHandler(async (req, res) => {
  const { status, note } = req.body;
  const shop = await Shop.findOne({ ownerId: req.user._id });
  if (!shop) throw new AppError('Shop not found.', 404, 'SHOP_NOT_FOUND');

  const order = await Order.findById(req.params.id);
  if (!order) throw new AppError('Order not found.', 404, 'NOT_FOUND');
  if (String(order.shopId) !== String(shop._id)) {
    throw new AppError('You can only update orders belonging to your own shop.', 403, 'FORBIDDEN');
  }

  assertValidTransition(order.orderStatus, status, order);

  if (status === ORDER_STATUS.REJECTED || status === ORDER_STATUS.CANCELLED) {
    await restoreOrderStock(order);
    order.cancelReason = note || 'Order rejected by store';
  }

  if (status === ORDER_STATUS.DELIVERED) {
    if (order.billApprovalStatus === BILL_APPROVAL_STATUS.PENDING) {
      throw new AppError('Cannot deliver order before revised bill approval.', 409, 'BILL_APPROVAL_PENDING');
    }
    order.deliveredAt = new Date();
    if (order.paymentMethod === 'COD') {
      order.paymentStatus = PAYMENT_STATUS.PAID;
      order.paymentMeta.paidAt = new Date();
    }
  }

  order.orderStatus = status;
  order.statusHistory.push({
    status,
    changedBy: req.user._id,
    role: req.user.role,
    note: note || `Status updated to ${status}`,
  });
  await order.save();

  await logAudit({
    actor: req.user,
    req,
    action: 'ORDER_STATUS_UPDATED',
    targetType: 'Order',
    targetId: order._id,
    summary: `Order ${order.orderNumber} status → ${status}`,
  });

  await createNotification({
    userId: order.customerId,
    title: `Order ${status.replace(/_/g, ' ')}`,
    message: `Your order ${order.orderNumber} is now ${status.replace(/_/g, ' ').toLowerCase()}.`,
    type: 'ORDER',
    metadata: { orderId: String(order._id), status },
  });

  emitToUser(String(order.customerId), 'order:status_updated', order);
  emitToShop(String(shop._id), 'order:status_updated', order);

  res.json({ success: true, order });
});

/**
 * Shopkeeper updates actual weighed quantities and generates revised final bill.
 */
export const reviseOrderBill = asyncHandler(async (req, res) => {
  const { items: actualUpdates, note } = req.body;
  const shop = await Shop.findOne({ ownerId: req.user._id });
  if (!shop) throw new AppError('Shop not found.', 404, 'SHOP_NOT_FOUND');

  const order = await Order.findById(req.params.id);
  if (!order) throw new AppError('Order not found.', 404, 'NOT_FOUND');
  if (String(order.shopId) !== String(shop._id)) {
    throw new AppError('You can only revise bills for your own shop orders.', 403, 'FORBIDDEN');
  }

  if (![ORDER_STATUS.ACCEPTED, ORDER_STATUS.PREPARING, ORDER_STATUS.BILL_APPROVAL].includes(order.orderStatus)) {
    throw new AppError(
      `Bills can only be revised when order is ACCEPTED or PREPARING (current: ${order.orderStatus}).`,
      400,
      'INVALID_ORDER_STATE'
    );
  }

  const updateMap = new Map(actualUpdates.map((u) => [String(u.productId), Number(u.actualQuantity)]));
  let newSubtotal = 0;
  let anyChanged = false;

  for (const item of order.items) {
    const newQty = updateMap.has(String(item.productId))
      ? updateMap.get(String(item.productId))
      : item.actualQuantity ?? item.requestedQuantity;

    if (newQty <= 0) {
      throw new AppError(`Actual quantity for "${item.nameSnapshot}" must be greater than 0.`, 400, 'INVALID_QTY');
    }

    if (Math.abs(newQty - item.requestedQuantity) > 0.0001) {
      anyChanged = true;
    }

    // Recalculate strictly on server using stored price snapshot
    item.actualQuantity = newQty;
    item.finalLineTotal = calculateLineTotal(item.unitPriceSnapshot, item.unitSize, newQty);
    newSubtotal += item.finalLineTotal;
  }

  newSubtotal = roundMoney(newSubtotal);
  const newFinalTotal = roundMoney(newSubtotal + Number(order.deliveryFee || 0));

  order.subtotal = newSubtotal;
  order.finalTotal = newFinalTotal;
  order.billRevisionNote = note || '';
  order.billRevisedAt = new Date();

  if (anyChanged || Math.abs(newFinalTotal - order.estimatedTotal) > 0.01) {
    order.orderStatus = ORDER_STATUS.BILL_APPROVAL;
    order.billApprovalStatus = BILL_APPROVAL_STATUS.PENDING;
    order.paymentStatus = PAYMENT_STATUS.AWAITING_BILL_APPROVAL;
    order.statusHistory.push({
      status: ORDER_STATUS.BILL_APPROVAL,
      changedBy: req.user._id,
      role: req.user.role,
      note: note || `Revised final bill sent: ₹${newFinalTotal.toFixed(2)} (was ₹${order.estimatedTotal.toFixed(2)})`,
    });
  } else {
    order.orderStatus = ORDER_STATUS.CONFIRMED;
    order.billApprovalStatus = BILL_APPROVAL_STATUS.NOT_REQUIRED;
    order.statusHistory.push({
      status: ORDER_STATUS.CONFIRMED,
      changedBy: req.user._id,
      role: req.user.role,
      note: 'Final weights matched requested quantities — order confirmed.',
    });
  }

  await order.save();

  await logAudit({
    actor: req.user,
    req,
    action: 'ORDER_BILL_REVISED',
    targetType: 'Order',
    targetId: order._id,
    summary: `Revised bill for ${order.orderNumber}: ₹${order.estimatedTotal} → ₹${order.finalTotal}`,
  });

  await createNotification({
    userId: order.customerId,
    title: anyChanged ? 'Revised Bill Approval Required' : 'Order Weights Confirmed',
    message: anyChanged
      ? `Order ${order.orderNumber} was weighed. Revised total is ₹${order.finalTotal.toFixed(2)} (est. ₹${order.estimatedTotal.toFixed(2)}). Please approve or reject.`
      : `Order ${order.orderNumber} weights matched your request and is confirmed!`,
    type: 'BILL',
    metadata: { orderId: String(order._id), orderNumber: order.orderNumber },
  });

  emitToUser(String(order.customerId), 'order:bill_revised', order);

  res.json({ success: true, order });
});

/**
 * Customer approves or rejects a revised actual-weight bill.
 */
export const respondToRevisedBill = asyncHandler(async (req, res) => {
  const { decision, note } = req.body;
  const order = await Order.findById(req.params.id).populate('shopId', 'ownerId shopName');
  if (!order) throw new AppError('Order not found.', 404, 'NOT_FOUND');

  if (String(order.customerId) !== String(req.user._id)) {
    throw new AppError('You can only approve bills for your own orders.', 403, 'FORBIDDEN');
  }
  if (
    order.orderStatus !== ORDER_STATUS.BILL_APPROVAL ||
    order.billApprovalStatus !== BILL_APPROVAL_STATUS.PENDING
  ) {
    throw new AppError('This order does not have a pending revised bill.', 400, 'NO_PENDING_BILL');
  }

  if (decision === 'APPROVE') {
    await reconcileStockForActualQuantities(order, order.shopId?.ownerId);
    order.billApprovalStatus = BILL_APPROVAL_STATUS.APPROVED;
    order.billApprovedAt = new Date();
    order.orderStatus = ORDER_STATUS.CONFIRMED;
    order.paymentStatus = PAYMENT_STATUS.PENDING;
    order.statusHistory.push({
      status: ORDER_STATUS.CONFIRMED,
      changedBy: req.user._id,
      role: req.user.role,
      note: note || `Customer approved revised bill of ₹${order.finalTotal.toFixed(2)}`,
    });
  } else {
    await restoreOrderStock(order);
    order.billApprovalStatus = BILL_APPROVAL_STATUS.REJECTED;
    order.orderStatus = ORDER_STATUS.CANCELLED;
    order.cancelReason = note || 'Customer rejected the revised bill';
    order.statusHistory.push({
      status: ORDER_STATUS.CANCELLED,
      changedBy: req.user._id,
      role: req.user.role,
      note: order.cancelReason,
    });
  }

  await order.save();

  await logAudit({
    actor: req.user,
    req,
    action: decision === 'APPROVE' ? 'BILL_APPROVED' : 'BILL_REJECTED',
    targetType: 'Order',
    targetId: order._id,
    summary: `Customer ${decision.toLowerCase()}d revised bill for ${order.orderNumber}`,
  });

  if (order.shopId?.ownerId) {
    await createNotification({
      userId: order.shopId.ownerId,
      title: `Revised Bill ${decision === 'APPROVE' ? 'Approved' : 'Rejected'}`,
      message: `Customer ${decision === 'APPROVE' ? 'approved' : 'rejected'} the revised bill for ${order.orderNumber}.`,
      type: 'BILL',
      metadata: { orderId: String(order._id), decision },
    });
    emitToShop(String(order.shopId._id), 'order:bill_responded', order);
  }

  res.json({ success: true, order });
});

export const cancelOrderByCustomer = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).populate('shopId', 'ownerId shopName');
  if (!order) throw new AppError('Order not found.', 404, 'NOT_FOUND');

  if (String(order.customerId) !== String(req.user._id)) {
    throw new AppError('You can only cancel your own orders.', 403, 'FORBIDDEN');
  }
  if (![ORDER_STATUS.PENDING, ORDER_STATUS.ACCEPTED, ORDER_STATUS.BILL_APPROVAL].includes(order.orderStatus)) {
    throw new AppError(
      `Orders in "${order.orderStatus}" status can no longer be cancelled.`,
      400,
      'CANNOT_CANCEL'
    );
  }

  await restoreOrderStock(order);
  order.orderStatus = ORDER_STATUS.CANCELLED;
  order.cancelReason = req.body?.reason || 'Cancelled by customer';
  order.statusHistory.push({
    status: ORDER_STATUS.CANCELLED,
    changedBy: req.user._id,
    role: req.user.role,
    note: order.cancelReason,
  });
  await order.save();

  if (order.shopId?.ownerId) {
    emitToShop(String(order.shopId._id), 'order:status_updated', order);
  }

  res.json({ success: true, order });
});
