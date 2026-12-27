import { z } from 'zod';
import { ROLES, ALLOWED_UNITS, ORDER_STATUS, APPROVAL_STATUS } from '../models/index.js';

export const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters long'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  note: z.string().max(500).optional().default(''),
});

export const createUserSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  phone: z.string().max(20).optional().default(''),
  role: z.enum([ROLES.CUSTOMER, ROLES.SHOPKEEPER]),
  // Optional initial shop details when creating a shopkeeper
  shopName: z.string().min(2).max(120).optional(),
  shopAddress: z.string().min(4).max(240).optional(),
  shopArea: z.string().max(100).optional(),
  shopCity: z.string().max(100).optional(),
  shopPincode: z.string().max(12).optional(),
});

export const updateUserStatusSchema = z.object({
  isActive: z.boolean(),
});

export const categorySchema = z.object({
  name: z.string().min(2).max(80),
  description: z.string().max(300).optional().default(''),
  image: z.string().max(500).optional().default('/images/cat-vegetables.png'),
  icon: z.string().max(60).optional().default('ShoppingBasket'),
  isActive: z.boolean().optional().default(true),
  sortOrder: z.coerce.number().int().min(0).optional().default(0),
});

export const shopProfileSchema = z.object({
  shopName: z.string().min(2).max(120),
  description: z.string().max(600).optional().default(''),
  address: z.object({
    line1: z.string().min(3).max(200),
    area: z.string().max(100).optional().default(''),
    city: z.string().max(100).optional().default(''),
    state: z.string().max(100).optional().default(''),
    pincode: z.string().max(12).optional().default(''),
  }),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  contactDetails: z
    .object({
      phone: z.string().max(20).optional().default(''),
      email: z.string().max(120).optional().default(''),
      whatsapp: z.string().max(20).optional().default(''),
    })
    .optional(),
  openingHours: z.string().max(100).optional().default('7:00 AM – 10:00 PM'),
  deliveryRadiusKm: z.coerce.number().min(0.5).max(50).optional().default(5),
  deliveryFee: z.coerce.number().min(0).max(500).optional().default(20),
  minOrderAmount: z.coerce.number().min(0).optional().default(100),
  avgDeliveryMins: z.coerce.number().min(5).max(180).optional().default(25),
  isOpen: z.boolean().optional().default(true),
  image: z.string().max(500).optional(),
});

export const shopApprovalSchema = z.object({
  approvalStatus: z.enum([APPROVAL_STATUS.APPROVED, APPROVAL_STATUS.REJECTED, APPROVAL_STATUS.PENDING]),
  rejectionReason: z.string().max(400).optional().default(''),
});

export const productSchema = z.object({
  name: z.string().min(2).max(140),
  catalogKey: z.string().max(160).optional(),
  categoryId: z.string().min(10),
  brand: z.string().max(80).optional().default('Local Fresh'),
  description: z.string().max(800).optional().default(''),
  price: z.coerce.number().positive('Price must be greater than 0'),
  unit: z.enum(ALLOWED_UNITS),
  unitSize: z.coerce.number().positive('Unit size must be greater than 0').default(1),
  stock: z.coerce.number().min(0, 'Stock cannot be negative'),
  lowStockThreshold: z.coerce.number().min(0).default(10),
  image: z.string().max(500).optional().default(''),
  tags: z.union([z.array(z.string()), z.string()]).optional().default([]),
  isAvailable: z.boolean().optional().default(true),
  isWeighable: z.boolean().optional().default(false),
});

export const cartItemSchema = z.object({
  productId: z.string().min(10),
  requestedQuantity: z.coerce.number().positive('Quantity must be greater than 0'),
  replaceShop: z.boolean().optional().default(false),
});

export const updateCartItemSchema = z.object({
  requestedQuantity: z.coerce.number().min(0),
});

export const createOrderSchema = z.object({
  deliveryAddress: z.object({
    label: z.string().max(50).optional().default('Home'),
    line1: z.string().min(3, 'Delivery address is required').max(200),
    area: z.string().max(100).optional().default(''),
    city: z.string().max(100).optional().default(''),
    pincode: z.string().max(12).optional().default(''),
  }),
  notes: z.string().max(400).optional().default(''),
  paymentMethod: z.enum(['COD', 'ONLINE']).optional().default('COD'),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum(Object.values(ORDER_STATUS)),
  note: z.string().max(400).optional().default(''),
});

export const reviseBillSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().min(10),
        actualQuantity: z.coerce.number().positive('Actual quantity must be greater than 0'),
      })
    )
    .min(1),
  note: z.string().max(400).optional().default(''),
});

export const billDecisionSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT']),
  note: z.string().max(400).optional().default(''),
});

export const reviewSchema = z.object({
  orderId: z.string().min(10),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().max(600).optional().default(''),
});

export const complaintSchema = z.object({
  type: z.enum(['COMPLAINT', 'OTHER']).optional().default('COMPLAINT'),
  orderId: z.string().optional().nullable(),
  shopId: z.string().optional().nullable(),
  subject: z.string().min(3).max(140),
  description: z.string().min(10).max(1000),
});

export const resolveComplaintSchema = z.object({
  status: z.enum(['IN_REVIEW', 'RESOLVED', 'REJECTED']),
  adminNote: z.string().max(600).optional().default(''),
});

export const budgetAssistantSchema = z.object({
  budget: z.coerce.number().positive('Budget must be greater than 0').max(100000),
  preferredCategories: z.array(z.string()).optional().default([]),
  shopId: z.string().optional(),
});
