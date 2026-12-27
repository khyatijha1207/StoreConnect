import { Router } from 'express';
import {
  getPaymentConfig,
  placeOrder,
  listMyCustomerOrders,
  listMyShopOrders,
  getOrderDetail,
  updateOrderStatusByShopkeeper,
  reviseOrderBill,
  respondToRevisedBill,
  cancelOrderByCustomer,
} from '../controllers/orderController.js';
import { authenticate, enforcePasswordChanged, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createOrderSchema,
  updateOrderStatusSchema,
  reviseBillSchema,
  billDecisionSchema,
} from '../validators/schemas.js';
import { ROLES } from '../models/index.js';

const router = Router();

router.get('/payment-config', getPaymentConfig);

router.use(authenticate, enforcePasswordChanged);

// Customer endpoints
router.post('/', requireRole(ROLES.CUSTOMER), validate(createOrderSchema), placeOrder);
router.get('/my', requireRole(ROLES.CUSTOMER), listMyCustomerOrders);
router.post('/:id/bill-decision', requireRole(ROLES.CUSTOMER), validate(billDecisionSchema), respondToRevisedBill);
router.post('/:id/cancel', requireRole(ROLES.CUSTOMER), cancelOrderByCustomer);

// Shopkeeper endpoints
router.get('/shop', requireRole(ROLES.SHOPKEEPER), listMyShopOrders);
router.patch(
  '/:id/status',
  requireRole(ROLES.SHOPKEEPER),
  validate(updateOrderStatusSchema),
  updateOrderStatusByShopkeeper
);
router.post('/:id/revise-bill', requireRole(ROLES.SHOPKEEPER), validate(reviseBillSchema), reviseOrderBill);

// Scoped detail (customer owner, shop owner, or super admin)
router.get('/:id', getOrderDetail);

export default router;
