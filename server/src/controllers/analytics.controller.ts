import { NextFunction, Request, Response } from 'express';
import { OrderMode, OrderStatus } from '@prisma/client';
import { exportOrdersCsv, getAdminAnalyticsOverview } from '../services/analytics.service';
import { sendSuccess } from '../utils/apiResponse';

export async function getAnalyticsOverview(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const months = Number(req.query.months ?? 6);
    const data = await getAdminAnalyticsOverview(Number.isNaN(months) ? 6 : months);
    sendSuccess(res, {
      message: 'Ringkasan analitik berhasil dimuat',
      data,
    });
  } catch (err) {
    next(err);
  }
}

export async function getOrdersCsvExport(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const rawStatus = typeof req.query.status === 'string' ? req.query.status : undefined;
    const status =
      rawStatus && Object.values(OrderStatus).includes(rawStatus as OrderStatus)
        ? (rawStatus as OrderStatus)
        : undefined;
    const rawMode = typeof req.query.mode === 'string' ? req.query.mode : undefined;
    const mode =
      rawMode && Object.values(OrderMode).includes(rawMode as OrderMode)
        ? (rawMode as OrderMode)
        : undefined;

    const csv = await exportOrdersCsv({
      startDate: typeof req.query.startDate === 'string' && req.query.startDate ? req.query.startDate : undefined,
      endDate: typeof req.query.endDate === 'string' && req.query.endDate ? req.query.endDate : undefined,
      status,
      mode,
      dropPointId:
        typeof req.query.dropPointId === 'string' && req.query.dropPointId ? req.query.dropPointId : undefined,
    });

    const todayStr = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="ecodrop-orders-report-${todayStr}.csv"`);
    res.status(200).send(csv);
  } catch (err) {
    next(err);
  }
}
