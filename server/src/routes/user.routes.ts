import { Router } from 'express';
import { getPublicProfile, patchPassword, patchProfile } from '../controllers/user.controller';
import { authenticate } from '../middlewares/auth';
import { sensitiveActionLimiter } from '../middlewares/rateLimit';
import { validate } from '../middlewares/validate';
import { updatePasswordSchema, updateProfileSchema } from '../validators/user.validator';

const router = Router();

router.get('/:id/public-profile', authenticate, getPublicProfile);
router.patch('/profile', authenticate, validate(updateProfileSchema), patchProfile);
router.patch('/password', authenticate, sensitiveActionLimiter, validate(updatePasswordSchema), patchPassword);

export default router;
