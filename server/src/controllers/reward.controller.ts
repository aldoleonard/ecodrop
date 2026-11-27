import { NextFunction, Request, Response } from 'express';
import { RedemptionStatus } from '@prisma/client';
import {
  createReward,
  deleteReward,
  fulfillRedemption,
  listAdminRedemptions,
  listAdminRewards,
  listMyRedemptions,
  listPublicRewards,
  redeemReward,
  updateReward,
} from '../services/reward.service';
import { sendSuccess } from '../utils/apiResponse';

export async function getPublicRewards(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const inStockOnly = req.query.inStockOnly === 'true';
    const data = await listPublicRewards({ category, inStockOnly });
    sendSuccess(res, {
      message: 'Katalog reward berhasil dimuat',
      data,
    });
  } catch (err) {
    next(err);
  }
}

export async function postRedeemReward(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const rawQty = Number(req.body?.quantity ?? 1);
    const quantity = Number.isInteger(rawQty) && rawQty >= 1 && rawQty <= 10 ? rawQty : 1;
    const result = await redeemReward(req.user!.id, String(req.params.id), quantity);
    const codes = result.redemptions.map((r) => r.claimCode).join(', ');
    sendSuccess(res, {
      statusCode: 201,
      message:
        quantity > 1
          ? `${quantity} reward berhasil ditukar. Kode klaim: ${codes}`
          : `Reward berhasil ditukar. Kode klaim: ${result.redemption.claimCode}`,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function getMyRedemptions(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await listMyRedemptions(req.user!.id);
    sendSuccess(res, {
      message: 'Riwayat klaim reward Anda berhasil dimuat',
      data,
    });
  } catch (err) {
    next(err);
  }
}

export async function getAdminRewards(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await listAdminRewards();
    sendSuccess(res, {
      message: 'Seluruh katalog reward berhasil dimuat',
      data,
    });
  } catch (err) {
    next(err);
  }
}

export async function postAdminReward(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await createReward(req.body);
    sendSuccess(res, {
      statusCode: 201,
      message: 'Reward berhasil ditambahkan',
      data,
    });
  } catch (err) {
    next(err);
  }
}

export async function patchAdminReward(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await updateReward(String(req.params.id), req.body);
    sendSuccess(res, {
      message: 'Reward berhasil diperbarui',
      data,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteAdminReward(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await deleteReward(String(req.params.id));
    sendSuccess(res, {
      message: 'Reward berhasil dihapus',
      data: null,
    });
  } catch (err) {
    next(err);
  }
}

export async function getAdminRedemptions(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const status = req.query.status as RedemptionStatus | undefined;
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const result = await listAdminRedemptions({ status, page, limit });
    sendSuccess(res, {
      message: 'Daftar klaim reward warga berhasil dimuat',
      data: result.items,
      meta: result.meta,
    });
  } catch (err) {
    next(err);
  }
}

export async function patchFulfillRedemption(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await fulfillRedemption(String(req.params.id), req.user!.id, req.body.notes);
    sendSuccess(res, {
      message: 'Klaim reward ditandai terpenuhi',
      data,
    });
  } catch (err) {
    next(err);
  }
}
