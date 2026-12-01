import { Router } from 'express';
import { Role } from '@prisma/client';
import {
  getBandungLeaderboard,
  getMyOrders,
  getOrderById,
  patchCancelMyOrder,
  patchRescheduleMyOrder,
  postOrder,
  postOrderReview,
} from '../controllers/order.controller';
import { authenticate, authorize } from '../middlewares/auth';
import { sensitiveActionLimiter } from '../middlewares/rateLimit';
import { validate } from '../middlewares/validate';
import {
  createOrderSchema,
  createReviewSchema,
  listMyOrdersSchema,
  orderIdParamSchema,
  rescheduleOrderSchema,
} from '../validators/order.validator';

const router = Router();

router.post('/', authenticate, authorize(Role.USER), sensitiveActionLimiter, validate(createOrderSchema), postOrder);
router.get('/my', authenticate, authorize(Role.USER), validate(listMyOrdersSchema), getMyOrders);
router.get('/leaderboard', authenticate, getBandungLeaderboard);
router.get('/:id', authenticate, validate(orderIdParamSchema), getOrderById);
router.patch('/:id/cancel', authenticate, authorize(Role.USER), validate(orderIdParamSchema), patchCancelMyOrder);
router.patch('/:id/reschedule', authenticate, authorize(Role.USER), validate(rescheduleOrderSchema), patchRescheduleMyOrder);
router.post('/:id/review', authenticate, authorize(Role.USER), validate(createReviewSchema), postOrderReview);

export default router;
