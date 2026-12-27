import { Router } from 'express';
import {
  getDashboardStats,
  createUserAccount,
  listUsers,
  updateUserStatus,
  resetUserPassword,
  listAllShops,
  updateShopApproval,
  createCategory,
  updateCategory,
  deleteCategory,
  listAllOrders,
  listComplaints,
  resolveComplaint,
  listAuditLogs,
} from '../controllers/adminController.js';
import { authenticate, enforcePasswordChanged, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createUserSchema,
  updateUserStatusSchema,
  shopApprovalSchema,
  categorySchema,
  resolveComplaintSchema,
} from '../validators/schemas.js';
import { ROLES } from '../models/index.js';

const router = Router();

// All admin routes require SUPER_ADMIN + completed password change
router.use(authenticate, enforcePasswordChanged, requireRole(ROLES.SUPER_ADMIN));

router.get('/stats', getDashboardStats);

router.get('/users', listUsers);
router.post('/users', validate(createUserSchema), createUserAccount);
router.patch('/users/:id/status', validate(updateUserStatusSchema), updateUserStatus);
router.post('/users/:id/reset-password', resetUserPassword);

router.get('/shops', listAllShops);
router.patch('/shops/:id/approval', validate(shopApprovalSchema), updateShopApproval);

router.post('/categories', validate(categorySchema), createCategory);
router.put('/categories/:id', validate(categorySchema.partial()), updateCategory);
router.delete('/categories/:id', deleteCategory);

router.get('/orders', listAllOrders);
router.get('/complaints', listComplaints);
router.patch('/complaints/:id', validate(resolveComplaintSchema), resolveComplaint);
router.get('/audit-logs', listAuditLogs);

export default router;
