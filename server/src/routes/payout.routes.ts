import { Router } from 'express';
import { Role } from '@prisma/client';
import { getMyPayouts, postPayout } from '../controllers/payout.controller';
import { authenticate, authorize } from '../middlewares/auth';
import { sensitiveActionLimiter } from '../middlewares/rateLimit';
import { validate } from '../middlewares/validate';
import { createPayoutSchema } from '../validators/payout.validator';

const router = Router();

router.use(authenticate, authorize(Role.USER));
router.post('/', sensitiveActionLimiter, validate(createPayoutSchema), postPayout);
router.get('/my', getMyPayouts);

export default router;
