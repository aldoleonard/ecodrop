import { Router } from 'express';
import { Role } from '@prisma/client';
import { getHealth } from '../controllers/health.controller';
import { authenticate, authorize } from '../middlewares/auth';
import { sendSuccess } from '../utils/apiResponse';
import { adminAnalyticsRouter, adminReportsRouter } from './adminAnalytics.routes';
import adminOrderRoutes from './adminOrder.routes';
import adminPayoutRoutes from './adminPayout.routes';
import { adminRedemptionRouter, adminRewardRouter } from './adminReward.routes';
import adminUserRoutes from './adminUser.routes';
import authRoutes from './auth.routes';
import collectorOrderRoutes from './collectorOrder.routes';
import dropPointRoutes from './dropPoint.routes';
import notificationRoutes from './notification.routes';
import orderRoutes from './order.routes';
import payoutRoutes from './payout.routes';
import rewardRoutes from './reward.routes';
import sseRoutes from './sse.routes';
import userRoutes from './user.routes';
import walletRoutes from './wallet.routes';
import wasteCategoryRoutes from './wasteCategory.routes';
import webhookRoutes from './webhook.routes';

const router = Router();

router.get('/health', getHealth);
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/waste-categories', wasteCategoryRoutes);
router.use('/drop-points', dropPointRoutes);
router.use('/orders', orderRoutes);
router.use('/admin/orders', adminOrderRoutes);
router.use('/collector', collectorOrderRoutes);
router.use('/wallet', walletRoutes);
router.use('/rewards', rewardRoutes);
router.use('/admin/rewards', adminRewardRouter);
router.use('/admin/redemptions', adminRedemptionRouter);
router.use('/payouts', payoutRoutes);
router.use('/admin/payouts', adminPayoutRoutes);
router.use('/admin/users', adminUserRoutes);
router.use('/admin/analytics', adminAnalyticsRouter);
router.use('/admin/reports', adminReportsRouter);
router.use('/notifications', notificationRoutes);
router.use('/sse', sseRoutes);
router.use('/webhooks', webhookRoutes);

router.get('/admin/health', authenticate, authorize(Role.ADMIN), (_req, res) => {
  sendSuccess(res, {
    message: 'Akses Admin terverifikasi',
    data: { role: Role.ADMIN, status: 'ok' },
  });
});

export default router;
