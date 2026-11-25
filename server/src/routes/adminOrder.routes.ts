import { Router } from 'express';
import { Role } from '@prisma/client';
import {
  getAdminOrders,
  getOrderRecommendations,
  patchAdminCancelOrder,
  patchAssignOrder,
} from '../controllers/order.controller';
import { authenticate, authorize } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import {
  adminCancelOrderSchema,
  assignOrderSchema,
  listAdminOrdersSchema,
  orderIdParamSchema,
} from '../validators/order.validator';

const router = Router();

router.use(authenticate, authorize(Role.ADMIN));

router.get('/', validate(listAdminOrdersSchema), getAdminOrders);
router.get('/:id/recommended-collectors', validate(orderIdParamSchema), getOrderRecommendations);
router.patch('/:id/assign', validate(assignOrderSchema), patchAssignOrder);
router.patch('/:id/cancel', validate(adminCancelOrderSchema), patchAdminCancelOrder);

export default router;
