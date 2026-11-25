import { Router } from 'express';
import { patchPassword, patchProfile } from '../controllers/user.controller';
import { authenticate } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import { updatePasswordSchema, updateProfileSchema } from '../validators/user.validator';

const router = Router();

router.patch('/profile', authenticate, validate(updateProfileSchema), patchProfile);
router.patch('/password', authenticate, validate(updatePasswordSchema), patchPassword);

export default router;
