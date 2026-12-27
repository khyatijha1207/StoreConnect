import { Router } from 'express';
import {
  listPublicCategories,
  listPublicShops,
  getPublicShopDetail,
  getMyShop,
  upsertMyShop,
  getShopkeeperDashboard,
} from '../controllers/shopController.js';
import { authenticate, enforcePasswordChanged, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { shopProfileSchema } from '../validators/schemas.js';
import { ROLES } from '../models/index.js';

const router = Router();

// Public marketplace discovery routes
router.get('/categories', listPublicCategories);
router.get('/public', listPublicShops);
router.get('/public/:id', getPublicShopDetail);

// Shopkeeper-only own shop management
router.get('/me', authenticate, enforcePasswordChanged, requireRole(ROLES.SHOPKEEPER), getMyShop);
router.put(
  '/me',
  authenticate,
  enforcePasswordChanged,
  requireRole(ROLES.SHOPKEEPER),
  validate(shopProfileSchema),
  upsertMyShop
);
router.get(
  '/me/dashboard',
  authenticate,
  enforcePasswordChanged,
  requireRole(ROLES.SHOPKEEPER),
  getShopkeeperDashboard
);

export default router;
