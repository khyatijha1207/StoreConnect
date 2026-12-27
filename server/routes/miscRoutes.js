import { Router } from 'express';
import {
  submitReview,
  listMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  createComplaint,
  listMyComplaints,
  getAIStatus,
  getRecommendations,
  generateBudgetShoppingList,
} from '../controllers/miscController.js';
import { authenticate, enforcePasswordChanged, optionalAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { reviewSchema, complaintSchema, budgetAssistantSchema } from '../validators/schemas.js';
import { ROLES } from '../models/index.js';

const router = Router();

// AI endpoints (recommendations gracefully personalized when logged in)
router.get('/ai/status', getAIStatus);
router.get('/ai/recommendations', optionalAuth, getRecommendations);
router.post('/ai/budget-assistant', optionalAuth, validate(budgetAssistantSchema), generateBudgetShoppingList);

// Protected user endpoints
router.post('/reviews', authenticate, enforcePasswordChanged, requireRole(ROLES.CUSTOMER), validate(reviewSchema), submitReview);

router.get('/notifications', authenticate, enforcePasswordChanged, listMyNotifications);
router.patch('/notifications/read-all', authenticate, enforcePasswordChanged, markAllNotificationsRead);
router.patch('/notifications/:id/read', authenticate, enforcePasswordChanged, markNotificationRead);

router.post('/complaints', authenticate, enforcePasswordChanged, validate(complaintSchema), createComplaint);
router.get('/complaints/my', authenticate, enforcePasswordChanged, listMyComplaints);

export default router;
