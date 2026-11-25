import { Router } from 'express';
import { Role } from '@prisma/client';
import {
  getAdminPayouts,
  patchProcessPayout,
  patchRejectPayout,
} from '../controllers/payout.controller';
import { authenticate, authorize } from '../middlewares/auth';
import { uploadProofImage } from '../middlewares/upload.middleware';
import { validate } from '../middlewares/validate';
import {
  listAdminPayoutsSchema,
  payoutIdParamSchema,
  rejectPayoutSchema,
} from '../validators/payout.validator';

const router = Router();

router.use(authenticate, authorize(Role.ADMIN));

router.get('/', validate(listAdminPayoutsSchema), getAdminPayouts);
router.patch('/:id/process', validate(payoutIdParamSchema), uploadProofImage, patchProcessPayout);
router.patch('/:id/reject', validate(rejectPayoutSchema), patchRejectPayout);

export default router;
