import { Router } from 'express';
import { Role } from '@prisma/client';
import {
  getMyOrders,
  getOrderById,
  patchCancelMyOrder,
  postOrder,
} from '../controllers/order.controller';
import { authenticate, authorize } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import {
  createOrderSchema,
  listMyOrdersSchema,
  orderIdParamSchema,
} from '../validators/order.validator';

const router = Router();

router.post('/', authenticate, authorize(Role.USER), validate(createOrderSchema), postOrder);
router.get('/my', authenticate, authorize(Role.USER), validate(listMyOrdersSchema), getMyOrders);
router.get('/:id', authenticate, validate(orderIdParamSchema), getOrderById);
router.patch('/:id/cancel', authenticate, authorize(Role.USER), validate(orderIdParamSchema), patchCancelMyOrder);

export default router;
