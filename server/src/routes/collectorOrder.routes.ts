import { Router } from 'express';
import { Role } from '@prisma/client';
import {
  getAvailablePickups,
  getCollectorManifest,
  getDropOffByCode,
  getMyCollectorReputation,
  patchClaimOrder,
  patchCollectorCancelOrder,
  patchCourierLocation,
  patchDeclineOrder,
  patchOrderOnTheWay,
  postVerifyOrder,
} from '../controllers/order.controller';
import { authenticate, authorize } from '../middlewares/auth';
import { uploadProofImage } from '../middlewares/upload.middleware';
import { validate } from '../middlewares/validate';
import {
  bookingCodeParamSchema,
  collectorCancelOrderSchema,
  declineOrderSchema,
  listCollectorOrdersSchema,
  orderIdParamSchema,
  updateCourierLocationSchema,
} from '../validators/order.validator';

const router = Router();

router.get(
  '/reputation',
  authenticate,
  authorize(Role.COLLECTOR),
  getMyCollectorReputation
);
router.get(
  '/orders',
  authenticate,
  authorize(Role.COLLECTOR),
  validate(listCollectorOrdersSchema),
  getCollectorManifest
);
router.get(
  '/orders/available',
  authenticate,
  authorize(Role.COLLECTOR),
  getAvailablePickups
);
router.patch(
  '/orders/:id/claim',
  authenticate,
  authorize(Role.COLLECTOR),
  validate(orderIdParamSchema),
  patchClaimOrder
);
router.patch(
  '/orders/:id/decline',
  authenticate,
  authorize(Role.COLLECTOR),
  validate(declineOrderSchema),
  patchDeclineOrder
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
router.patch(
  '/orders/:id/location',
  authenticate,
  authorize(Role.COLLECTOR),
  validate(updateCourierLocationSchema),
  patchCourierLocation
);
router.patch(
  '/orders/:id/cancel',
  authenticate,
  authorize(Role.COLLECTOR),
  validate(collectorCancelOrderSchema),
  patchCollectorCancelOrder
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
