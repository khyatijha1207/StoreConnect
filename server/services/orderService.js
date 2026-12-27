import { Product, ORDER_STATUS, BILL_APPROVAL_STATUS } from '../models/index.js';
import { AppError } from '../utils/errors.js';
import { createNotification } from '../utils/audit.js';
import { emitToShop } from '../sockets/socket.js';

export const ALLOWED_TRANSITIONS = Object.freeze({
  [ORDER_STATUS.PENDING]: [ORDER_STATUS.ACCEPTED, ORDER_STATUS.REJECTED, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.ACCEPTED]: [ORDER_STATUS.PREPARING, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.PREPARING]: [ORDER_STATUS.BILL_APPROVAL, ORDER_STATUS.CONFIRMED, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.BILL_APPROVAL]: [ORDER_STATUS.CONFIRMED, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.CONFIRMED]: [ORDER_STATUS.OUT_FOR_DELIVERY, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.OUT_FOR_DELIVERY]: [ORDER_STATUS.DELIVERED],
  [ORDER_STATUS.DELIVERED]: [],
  [ORDER_STATUS.REJECTED]: [],
  [ORDER_STATUS.CANCELLED]: [],
});

export function assertValidTransition(currentStatus, nextStatus, order = null) {
  const allowed = ALLOWED_TRANSITIONS[currentStatus] || [];
  if (!allowed.includes(nextStatus)) {
    throw new AppError(
      `Invalid order status transition from ${currentStatus} to ${nextStatus}`,
      400,
      'INVALID_ORDER_TRANSITION'
    );
  }
  if (
    order &&
    order.billApprovalStatus === BILL_APPROVAL_STATUS.PENDING &&
    [ORDER_STATUS.CONFIRMED, ORDER_STATUS.OUT_FOR_DELIVERY, ORDER_STATUS.DELIVERED].includes(nextStatus)
  ) {
    throw new AppError(
      'Customer must approve the revised bill before proceeding with confirmation or delivery.',
      409,
      'BILL_APPROVAL_PENDING'
    );
  }
}

/**
 * Atomically decrements stock for every item to prevent overselling.
 * If any item fails stock check, rolls back previously decremented items.
 */
export async function deductOrderStockAtomic(items, shopOwnerId = null) {
  const deducted = [];
  try {
    for (const item of items) {
      const qtyToDeduct = Number(item.actualQuantity ?? item.requestedQuantity);
      const updated = await Product.findOneAndUpdate(
        { _id: item.productId, stock: { $gte: qtyToDeduct } },
        { $inc: { stock: -qtyToDeduct, totalSold: qtyToDeduct } },
        { new: true }
      );
      if (!updated) {
        throw new AppError(
          `Insufficient stock for "${item.nameSnapshot}". Please adjust quantity or try another store.`,
          409,
          'INSUFFICIENT_STOCK'
        );
      }
      item.stockUnitsDeducted = qtyToDeduct;
      deducted.push({ productId: item.productId, qty: qtyToDeduct });

      if (shopOwnerId && updated.stock <= updated.lowStockThreshold) {
        emitToShop(String(updated.shopId), 'inventory:low_stock', {
          productId: updated._id,
          name: updated.name,
          stock: updated.stock,
          unit: updated.unit,
          threshold: updated.lowStockThreshold,
        });
        createNotification({
          userId: shopOwnerId,
          title: 'Low Stock Alert',
          message: `"${updated.name}" is running low (${updated.stock} ${updated.unit} remaining).`,
          type: 'LOW_STOCK',
          metadata: { productId: String(updated._id) },
        });
      }
    }
  } catch (err) {
    // Compensating rollback for atomicity on standalone MongoDB instances
    for (const row of deducted) {
      await Product.updateOne(
        { _id: row.productId },
        { $inc: { stock: row.qty, totalSold: -row.qty } }
      );
    }
    throw err;
  }
}

/**
 * Safely restores stock for eligible cancelled/rejected orders.
 */
export async function restoreOrderStock(order) {
  if (!order.stockDeducted) return;
  for (const item of order.items) {
    const qty = Number(item.stockUnitsDeducted || item.actualQuantity || item.requestedQuantity);
    if (qty > 0) {
      await Product.updateOne(
        { _id: item.productId },
        { $inc: { stock: qty, totalSold: -qty } }
      );
    }
  }
  order.stockDeducted = false;
}

/**
 * Adjusts stock when customer approves a revised actual-weight bill.
 * Positive delta means actual > requested (deduct extra atomically).
 * Negative delta means actual < requested (return surplus to stock).
 */
export async function reconcileStockForActualQuantities(order, shopOwnerId = null) {
  const adjustments = [];
  try {
    for (const item of order.items) {
      const targetQty = Number(item.actualQuantity ?? item.requestedQuantity);
      const alreadyDeducted = Number(item.stockUnitsDeducted || 0);
      const delta = Number((targetQty - alreadyDeducted).toFixed(4));
      if (delta === 0) continue;

      if (delta > 0) {
        const updated = await Product.findOneAndUpdate(
          { _id: item.productId, stock: { $gte: delta } },
          { $inc: { stock: -delta, totalSold: delta } },
          { new: true }
        );
        if (!updated) {
          throw new AppError(
            `Not enough remaining stock to cover revised weight for "${item.nameSnapshot}".`,
            409,
            'INSUFFICIENT_STOCK'
          );
        }
        adjustments.push({ productId: item.productId, delta });
        item.stockUnitsDeducted = targetQty;

        if (shopOwnerId && updated.stock <= updated.lowStockThreshold) {
          createNotification({
            userId: shopOwnerId,
            title: 'Low Stock Alert',
            message: `"${updated.name}" is down to ${updated.stock} ${updated.unit}.`,
            type: 'LOW_STOCK',
            metadata: { productId: String(updated._id) },
          });
        }
      } else {
        await Product.updateOne(
          { _id: item.productId },
          { $inc: { stock: Math.abs(delta), totalSold: delta } }
        );
        adjustments.push({ productId: item.productId, delta });
        item.stockUnitsDeducted = targetQty;
      }
    }
  } catch (err) {
    for (const adj of adjustments) {
      await Product.updateOne(
        { _id: adj.productId },
        { $inc: { stock: adj.delta, totalSold: -adj.delta } }
      );
    }
    throw err;
  }
}
