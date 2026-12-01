import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import {
  handleDisbursementWebhook,
  verifyWebhookSignature,
} from '../services/disbursement.service';
import { sendSuccess } from '../utils/apiResponse';
import { AppError } from '../utils/appError';

const disbursementWebhookSchema = z.object({
  externalReference: z.string().trim().min(4).max(100),
  status: z.enum(['COMPLETED', 'FAILED']),
  failureReason: z.string().trim().max(300).optional(),
});

const router = Router();

router.post('/disbursement', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const signature = req.header('x-ecodrop-signature');
    const rawPayload = JSON.stringify(req.body ?? {});

    if (!verifyWebhookSignature(rawPayload, signature)) {
      throw new AppError(401, 'INVALID_WEBHOOK_SIGNATURE', 'Tanda tangan webhook tidak valid');
    }

    const parsed = disbursementWebhookSchema.safeParse(req.body);
    if (!parsed.success) {
      throw parsed.error;
    }

    const result = await handleDisbursementWebhook(parsed.data);
    sendSuccess(res, {
      message: result.idempotent
        ? 'Webhook sudah pernah diproses (idempotent)'
        : 'Webhook disbursement berhasil diproses',
      data: {
        payoutId: result.payout.id,
        status: result.payout.status,
        gatewayStatus: result.payout.gatewayStatus,
        idempotent: result.idempotent,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
