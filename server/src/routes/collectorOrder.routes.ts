import { Router } from 'express';
import { Role } from '@prisma/client';
import {
  getCollectorManifest,
  getDropOffByCode,
  patchOrderOnTheWay,
  postVerifyOrder,
} from '../controllers/order.controller';
import { authenticate, authorize } from '../middlewares/auth';
import { uploadProofImage } from '../middlewares/upload.middleware';
import { validate } from '../middlewares/validate';
import {
  bookingCodeParamSchema,
  listCollectorOrdersSchema,
  orderIdParamSchema,
} from '../validators/order.validator';

const router = Router();

router.get(
  '/orders',
  authenticate,
  authorize(Role.COLLECTOR),
  validate(listCollectorOrdersSchema),
  getCollectorManifest
);
router.get(
  '/dropoff/:bookingCode',
  authenticate,
  authorize(Role.COLLECTOR, Role.ADMIN),
  validate(bookingCodeParamSchema),
  getDropOffByCode
);
router.patch(
  '/orders/:id/on-the-way',
  authenticate,
  authorize(Role.COLLECTOR),
  validate(orderIdParamSchema),
  patchOrderOnTheWay
);
router.post(
  '/orders/:id/verify',
  authenticate,
  authorize(Role.COLLECTOR),
  validate(orderIdParamSchema),
  uploadProofImage,
  postVerifyOrder
);

export default router;
