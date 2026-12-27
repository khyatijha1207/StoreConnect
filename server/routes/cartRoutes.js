import { Router } from 'express';
import {
  getCart,
  addToCart,
  updateCartItem,
  removeCartItem,
  clearCart,
} from '../controllers/cartController.js';
import { authenticate, enforcePasswordChanged, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { cartItemSchema, updateCartItemSchema } from '../validators/schemas.js';
import { ROLES } from '../models/index.js';

const router = Router();

router.use(authenticate, enforcePasswordChanged, requireRole(ROLES.CUSTOMER));

router.get('/', getCart);
router.post('/items', validate(cartItemSchema), addToCart);
router.patch('/items/:productId', validate(updateCartItemSchema), updateCartItem);
router.delete('/items/:productId', removeCartItem);
router.delete('/', clearCart);

export default router;
