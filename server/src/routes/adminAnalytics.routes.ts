import { Router } from 'express';
import { Role } from '@prisma/client';
import { getAnalyticsOverview, getOrdersCsvExport } from '../controllers/analytics.controller';
import { authenticate, authorize } from '../middlewares/auth';

export const adminAnalyticsRouter = Router();
adminAnalyticsRouter.use(authenticate, authorize(Role.ADMIN));
adminAnalyticsRouter.get('/overview', getAnalyticsOverview);

export const adminReportsRouter = Router();
adminReportsRouter.use(authenticate, authorize(Role.ADMIN));
adminReportsRouter.get('/orders/export', getOrdersCsvExport);
