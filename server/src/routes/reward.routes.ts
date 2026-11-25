import { Router } from 'express';
import { Role } from '@prisma/client';
import {
  getMyRedemptions,
  getPublicRewards,
  postRedeemReward,
} from '../controllers/reward.controller';
import { authenticate, authorize } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import { rewardIdParamSchema } from '../validators/reward.validator';

const router = Router();

router.get('/', getPublicRewards);
router.get('/my-redemptions', authenticate, authorize(Role.USER), getMyRedemptions);
router.post('/:id/redeem', authenticate, authorize(Role.USER), validate(rewardIdParamSchema), postRedeemReward);

export default router;
