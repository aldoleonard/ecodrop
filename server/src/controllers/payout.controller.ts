import { NextFunction, Request, Response } from 'express';
import { PayoutStatus } from '@prisma/client';
import { removeUploadedFileSafe } from '../middlewares/upload.middleware';
import {
  createPayoutRequest,
  listAdminPayouts,
  listMyPayouts,
  processPayoutRequest,
  rejectPayoutRequest,
} from '../services/payout.service';
import { sendSuccess } from '../utils/apiResponse';
import { processPayoutPayloadSchema } from '../validators/payout.validator';

export async function postPayout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await createPayoutRequest(req.user!.id, req.body);
    sendSuccess(res, {
      statusCode: 201,
      message: 'Pengajuan penarikan poin berhasil dibuat dan saldo telah dikunci',
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function getMyPayouts(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await listMyPayouts(req.user!.id);
    sendSuccess(res, {
      message: 'Riwayat pengajuan penarikan poin berhasil dimuat',
      data,
    });
  } catch (err) {
    next(err);
  }
}

export async function getAdminPayouts(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const status = req.query.status as PayoutStatus | undefined;
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const result = await listAdminPayouts({ status, page, limit });
    sendSuccess(res, {
      message: 'Daftar pengajuan penarikan poin berhasil dimuat',
      data: {
        items: result.items,
        pendingSummary: result.pendingSummary,
      },
      meta: result.meta,
    });
  } catch (err) {
    next(err);
  }
}

export async function patchProcessPayout(req: Request, res: Response, next: NextFunction): Promise<void> {
  const uploadedPath = req.file?.path;
  try {
    const parsed = processPayoutPayloadSchema.safeParse({
      transferReference: req.body?.transferReference || undefined,
      adminNotes: req.body?.adminNotes || undefined,
    });
    if (!parsed.success) {
      throw parsed.error;
    }

    const noteText = [parsed.data.transferReference, parsed.data.adminNotes].filter(Boolean).join(' — ');
    const proofUrl = req.file ? `/uploads/proofs/${req.file.filename}` : undefined;
    const data = await processPayoutRequest(String(req.params.id), req.user!.id, noteText, proofUrl);

    sendSuccess(res, {
      message: 'Pengajuan penarikan poin berhasil diproses',
      data,
    });
  } catch (err) {
    removeUploadedFileSafe(uploadedPath);
    next(err);
  }
}

export async function patchRejectPayout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await rejectPayoutRequest(
      String(req.params.id),
      req.user!.id,
      req.body.rejectionReason
    );
    sendSuccess(res, {
      message: 'Pengajuan penarikan ditolak dan poin telah dikembalikan ke saldo warga',
      data: result,
    });
  } catch (err) {
    next(err);
  }
}
