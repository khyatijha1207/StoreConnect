import { Router } from 'express';
import {
  listPublicProducts,
  getPublicProductDetail,
  comparePrices,
  compareCartAcrossStores,
  listMyShopProducts,
  createMyProduct,
  updateMyProduct,
  deleteMyProduct,
  uploadProductImage,
} from '../controllers/productController.js';
import { authenticate, enforcePasswordChanged, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { uploadImage } from '../middleware/upload.js';
import { productSchema } from '../validators/schemas.js';
import { ROLES } from '../models/index.js';

const router = Router();

// Public browsing & price comparison
router.get('/', listPublicProducts);
router.get('/compare', comparePrices);

// Authenticated customer cart comparison
router.get(
  '/compare-cart',
  authenticate,
  enforcePasswordChanged,
  requireRole(ROLES.CUSTOMER),
  compareCartAcrossStores
);

// Shopkeeper inventory management
router.get(
  '/mine',
  authenticate,
  enforcePasswordChanged,
  requireRole(ROLES.SHOPKEEPER),
  listMyShopProducts
);
router.post(
  '/mine',
  authenticate,
  enforcePasswordChanged,
  requireRole(ROLES.SHOPKEEPER),
  validate(productSchema),
  createMyProduct
);
router.put(
  '/mine/:id',
  authenticate,
  enforcePasswordChanged,
  requireRole(ROLES.SHOPKEEPER),
  validate(productSchema.partial()),
  updateMyProduct
);
router.delete(
  '/mine/:id',
  authenticate,
  enforcePasswordChanged,
  requireRole(ROLES.SHOPKEEPER),
  deleteMyProduct
);
router.post(
  '/upload',
  authenticate,
  enforcePasswordChanged,
  requireRole(ROLES.SHOPKEEPER, ROLES.SUPER_ADMIN),
  uploadImage.single('image'),
  uploadProductImage
);

// Dynamic product detail route (placed after static routes)
router.get('/:id', getPublicProductDetail);

export default router;
