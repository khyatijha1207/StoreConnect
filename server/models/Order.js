import mongoose from 'mongoose';
import { ALLOWED_UNITS } from './Product.js';

export const ORDER_STATUS = Object.freeze({
  PENDING: 'PENDING',
  ACCEPTED: 'ACCEPTED',
  PREPARING: 'PREPARING',
  BILL_APPROVAL: 'BILL_APPROVAL',
  CONFIRMED: 'CONFIRMED',
  OUT_FOR_DELIVERY: 'OUT_FOR_DELIVERY',
  DELIVERED: 'DELIVERED',
  REJECTED: 'REJECTED',
  CANCELLED: 'CANCELLED',
});

export const BILL_APPROVAL_STATUS = Object.freeze({
  NOT_REQUIRED: 'NOT_REQUIRED',
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
});

export const PAYMENT_STATUS = Object.freeze({
  PENDING: 'PENDING',
  AWAITING_BILL_APPROVAL: 'AWAITING_BILL_APPROVAL',
  PAID: 'PAID',
  FAILED: 'FAILED',
  REFUNDED: 'REFUNDED',
});

const orderItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    catalogKey: { type: String, default: '' },
    nameSnapshot: { type: String, required: true },
    brandSnapshot: { type: String, default: '' },
    imageSnapshot: { type: String, default: '' },
    unit: { type: String, enum: ALLOWED_UNITS, required: true },
    unitSize: { type: Number, required: true, min: 0.01 },
    unitPriceSnapshot: { type: Number, required: true, min: 0 },
    isWeighable: { type: Boolean, default: false },
    requestedQuantity: { type: Number, required: true, min: 0.01 },
    actualQuantity: { type: Number, default: null },
    estimatedLineTotal: { type: Number, required: true, min: 0 },
    finalLineTotal: { type: Number, required: true, min: 0 },
    // Stock units deducted from Product.stock (expressed in `unit`)
    stockUnitsDeducted: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, enum: Object.values(ORDER_STATUS), required: true },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, required: true },
    note: { type: String, trim: true, default: '' },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shop',
      required: true,
      index: true,
    },
    items: { type: [orderItemSchema], required: true },
    subtotal: { type: Number, required: true, min: 0 },
    deliveryFee: { type: Number, required: true, min: 0, default: 0 },
    estimatedTotal: { type: Number, required: true, min: 0 },
    finalTotal: { type: Number, required: true, min: 0 },
    deliveryAddress: {
      label: { type: String, default: 'Home' },
      line1: { type: String, required: true },
      area: { type: String, default: '' },
      city: { type: String, default: '' },
      pincode: { type: String, default: '' },
    },
    notes: { type: String, trim: true, maxlength: 400, default: '' },
    paymentMethod: {
      type: String,
      enum: ['COD', 'ONLINE'],
      default: 'COD',
    },
    paymentStatus: {
      type: String,
      enum: Object.values(PAYMENT_STATUS),
      default: PAYMENT_STATUS.PENDING,
    },
    paymentMeta: {
      gateway: { type: String, default: 'COD' },
      gatewayOrderId: { type: String, default: '' },
      gatewayPaymentId: { type: String, default: '' },
      paidAt: { type: Date, default: null },
    },
    orderStatus: {
      type: String,
      enum: Object.values(ORDER_STATUS),
      default: ORDER_STATUS.PENDING,
      index: true,
    },
    billApprovalStatus: {
      type: String,
      enum: Object.values(BILL_APPROVAL_STATUS),
      default: BILL_APPROVAL_STATUS.NOT_REQUIRED,
    },
    billRevisionNote: { type: String, trim: true, maxlength: 400, default: '' },
    billRevisedAt: { type: Date, default: null },
    billApprovedAt: { type: Date, default: null },
    stockDeducted: { type: Boolean, default: false },
    cancelReason: { type: String, trim: true, maxlength: 400, default: '' },
    statusHistory: { type: [statusHistorySchema], default: [] },
    deliveredAt: { type: Date, default: null },
  },
  { timestamps: true }
);

orderSchema.index({ customerId: 1, createdAt: -1 });
orderSchema.index({ shopId: 1, orderStatus: 1, createdAt: -1 });

export const Order = mongoose.model('Order', orderSchema);
