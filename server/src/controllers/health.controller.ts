import { NextFunction, Request, Response } from 'express';
import { prisma } from '../config/prisma';
import { sendSuccess } from '../utils/apiResponse';

export async function getHealth(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    sendSuccess(res, {
      message: 'EcoDrop API berjalan normal',
      data: {
        status: 'ok',
        database: 'connected',
        timestamp: new Date().toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
}
