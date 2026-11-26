import { Router } from 'express';
import { Role } from '@prisma/client';
import {
  getBandungLeaderboard,
  getMyOrders,
  getOrderById,
  patchCancelMyOrder,
  postOrder,
  postOrderReview,
} from '../controllers/order.controller';
import { authenticate, authorize } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import {
  createOrderSchema,
  createReviewSchema,
  listMyOrdersSchema,
  orderIdParamSchema,
} from '../validators/order.validator';

const router = Router();

router.post('/', authenticate, authorize(Role.USER), validate(createOrderSchema), postOrder);
router.get('/my', authenticate, authorize(Role.USER), validate(listMyOrdersSchema), getMyOrders);
router.get('/leaderboard', authenticate, getBandungLeaderboard);
router.get('/:id', authenticate, validate(orderIdParamSchema), getOrderById);
router.patch('/:id/cancel', authenticate, authorize(Role.USER), validate(orderIdParamSchema), patchCancelMyOrder);
router.post('/:id/review', authenticate, authorize(Role.USER), validate(createReviewSchema), postOrderReview);

export default router;
