import { NextFunction, Request, Response } from 'express';
import { LedgerType } from '@prisma/client';
import {
  claimMonthlyChallenge,
  getWalletAchievements,
  getWalletSummary,
  listWalletLedger,
} from '../services/wallet.service';
import { sendSuccess } from '../utils/apiResponse';

export async function getMyWalletSummary(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await getWalletSummary(req.user!.id);
    sendSuccess(res, {
      message: 'Ringkasan Eco-Wallet berhasil dimuat',
      data,
    });
  } catch (err) {
    next(err);
  }
}

export async function getMyWalletLedger(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const rawType = typeof req.query.type === 'string' ? req.query.type : undefined;
    const type =
      rawType && Object.values(LedgerType).includes(rawType as LedgerType)
        ? (rawType as LedgerType)
        : undefined;
    const page = Math.max(1, Number(req.query.page ?? 1) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 20) || 20));

    const result = await listWalletLedger(req.user!.id, { type, page, limit });
    sendSuccess(res, {
      message: 'Riwayat mutasi PointLedger berhasil dimuat',
      data: result.items,
      meta: result.meta,
    });
  } catch (err) {
    next(err);
  }
}

export async function getMyWalletAchievements(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await getWalletAchievements(req.user!.id);
    sendSuccess(res, {
      message: 'Data lencana dan tantangan bulanan berhasil dimuat',
      data,
    });
  } catch (err) {
    next(err);
  }
}

export async function postClaimMonthlyChallenge(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await claimMonthlyChallenge(req.user!.id);
    sendSuccess(res, {
      statusCode: 201,
      message: 'Selamat! Bonus +150 PTS Tantangan Bulanan telah masuk ke Eco-Wallet Anda',
      data,
    });
  } catch (err) {
    next(err);
  }
}
