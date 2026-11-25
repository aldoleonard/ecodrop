import { Router } from 'express';
import { Role } from '@prisma/client';
import {
  deleteAdminReward,
  getAdminRedemptions,
  getAdminRewards,
  patchAdminReward,
  patchFulfillRedemption,
  postAdminReward,
} from '../controllers/reward.controller';
import { authenticate, authorize } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import {
  createRewardSchema,
  fulfillRedemptionSchema,
  listAdminRedemptionsSchema,
  rewardIdParamSchema,
  updateRewardSchema,
} from '../validators/reward.validator';

export const adminRewardRouter = Router();
adminRewardRouter.use(authenticate, authorize(Role.ADMIN));
adminRewardRouter.get('/', getAdminRewards);
adminRewardRouter.post('/', validate(createRewardSchema), postAdminReward);
adminRewardRouter.patch('/:id', validate(updateRewardSchema), patchAdminReward);
adminRewardRouter.delete('/:id', validate(rewardIdParamSchema), deleteAdminReward);

export const adminRedemptionRouter = Router();
adminRedemptionRouter.use(authenticate, authorize(Role.ADMIN));
adminRedemptionRouter.get('/', validate(listAdminRedemptionsSchema), getAdminRedemptions);
adminRedemptionRouter.patch('/:id/fulfill', validate(fulfillRedemptionSchema), patchFulfillRedemption);
