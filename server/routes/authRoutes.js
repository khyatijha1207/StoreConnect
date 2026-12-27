import { Router } from 'express';
import {
  login,
  getMe,
  changePassword,
  updateProfile,
  requestPasswordReset,
  logout,
} from '../controllers/authController.js';
import { authenticate, enforcePasswordChanged } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { loginSchema, changePasswordSchema, forgotPasswordSchema } from '../validators/schemas.js';

const router = Router();

// Strictly NO public registration / self-signup endpoint!
router.post('/login', validate(loginSchema), login);
router.post('/forgot-password', validate(forgotPasswordSchema), requestPasswordReset);

// Authenticated endpoints allowed even when mustChangePassword = true
router.get('/me', authenticate, getMe);
router.post('/change-password', authenticate, validate(changePasswordSchema), changePassword);
router.post('/logout', authenticate, logout);

// Profile update requires password change to be completed
router.put('/profile', authenticate, enforcePasswordChanged, updateProfile);

export default router;
