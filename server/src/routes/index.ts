import { Router } from 'express';
import { Role } from '@prisma/client';
import { getHealth } from '../controllers/health.controller';
import { authenticate, authorize } from '../middlewares/auth';
import { sendSuccess } from '../utils/apiResponse';
import authRoutes from './auth.routes';
import userRoutes from './user.routes';

const router = Router();

router.get('/health', getHealth);
router.use('/auth', authRoutes);
router.use('/users', userRoutes);

router.get('/admin/health', authenticate, authorize(Role.ADMIN), (_req, res) => {
  sendSuccess(res, {
    message: 'Akses Admin terverifikasi',
    data: { role: Role.ADMIN, status: 'ok' },
  });
});

export default router;
