import crypto from 'crypto';
import {
  LedgerReferenceType,
  LedgerType,
  NotificationType,
  PayoutStatus,
} from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/appError';
import { emitToUser } from './sse.service';

export interface DisbursementRequest {
  payoutId: string;
  idempotencyKey: string;
  amountIdr: number;
  providerName: string;
  accountNumber: string;
  accountHolderName: string;
}

export interface DisbursementDispatchResult {
  provider: string;
  externalReference: string;
  gatewayStatus: 'DISPATCHED';
  note: string;
}

export interface DisbursementProvider {
  readonly name: string;
  createDisbursement(req: DisbursementRequest): Promise<DisbursementDispatchResult>;
}

export function signWebhookPayload(rawPayload: string, secret = env.DISBURSEMENT_WEBHOOK_SECRET): string {
  return crypto.createHmac('sha256', secret).update(rawPayload).digest('hex');
}

export function verifyWebhookSignature(
  rawPayload: string,
  signatureHeader?: string,
  secret = env.DISBURSEMENT_WEBHOOK_SECRET
): boolean {
  if (!signatureHeader) return false;
  const expected = signWebhookPayload(rawPayload, secret);
  const actualBuf = Buffer.from(signatureHeader.trim(), 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

class SimulatedDisbursementProvider implements DisbursementProvider {
  readonly name = 'SIMULATOR';

  async createDisbursement(req: DisbursementRequest): Promise<DisbursementDispatchResult> {
    const shortId = req.payoutId.replace(/-/g, '').slice(0, 10).toUpperCase();
    return {
      provider: this.name,
      externalReference: `SIM-DISB-${shortId}`,
      gatewayStatus: 'DISPATCHED',
      note: `Disbursement Sandbox (${req.providerName} ${req.accountNumber}) dikirim`,
    };
  }
}

class XenditSandboxProvider implements DisbursementProvider {
  readonly name = 'XENDIT_SANDBOX';

  async createDisbursement(req: DisbursementRequest): Promise<DisbursementDispatchResult> {
    if (!env.XENDIT_SECRET_KEY) {
      throw new AppError(
        503,
        'GATEWAY_NOT_CONFIGURED',
        'XENDIT_SECRET_KEY belum dikonfigurasi pada server'
      );
    }

    const externalReference = `XND-ECO-${req.payoutId.replace(/-/g, '').slice(0, 12).toUpperCase()}`;
    const authHeader = `Basic ${Buffer.from(`${env.XENDIT_SECRET_KEY}:`).toString('base64')}`;

    const response = await fetch('https://api.xendit.co/disbursements', {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
        'X-IDEMPOTENCY-KEY': req.idempotencyKey,
      },
      body: JSON.stringify({
        external_id: externalReference,
        amount: req.amountIdr,
        bank_code: req.providerName.toUpperCase().replace(/\s+/g, '_'),
        account_holder_name: req.accountHolderName,
        account_number: req.accountNumber,
        description: `EcoDrop Payout ${req.payoutId.slice(0, 8)}`,
      }),
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      throw new AppError(
        502,
        'GATEWAY_DISPATCH_FAILED',
        `Xendit Sandbox menolak permintaan disbursement (${response.status}): ${errBody.slice(0, 160)}`
      );
    }

    return {
      provider: this.name,
      externalReference,
      gatewayStatus: 'DISPATCHED',
      note: `Disbursement Xendit Sandbox (${externalReference}) dikirim`,
    };
  }
}

export function getDisbursementProvider(): DisbursementProvider {
  if (env.DISBURSEMENT_PROVIDER === 'XENDIT_SANDBOX') {
    return new XenditSandboxProvider();
  }
  return new SimulatedDisbursementProvider();
}

export async function dispatchPayoutViaGateway(payoutId: string, adminId: string) {
  const provider = getDisbursementProvider();

  const current = await prisma.payoutRequest.findUnique({ where: { id: payoutId } });
  if (!current) {
    throw new AppError(404, 'PAYOUT_NOT_FOUND', 'Pengajuan penarikan tidak ditemukan');
  }
  if (current.status !== PayoutStatus.PENDING) {
    throw new AppError(
      409,
      'PAYOUT_ALREADY_FINALIZED',
      `Pengajuan penarikan sudah berstatus ${current.status}`
    );
  }
  if (current.externalReference) {
    throw new AppError(
      409,
      'DISBURSEMENT_ALREADY_DISPATCHED',
      `Disbursement sudah dikirim ke gateway dengan referensi ${current.externalReference}`
    );
  }

  const dispatchResult = await provider.createDisbursement({
    payoutId: current.id,
    idempotencyKey: `ecodrop-payout-${current.id}`,
    amountIdr: current.rupiahEquivalent,
    providerName: current.providerName,
    accountNumber: current.accountNumber,
    accountHolderName: current.accountHolderName,
  });

  const updated = await prisma.payoutRequest.update({
    where: { id: payoutId },
    data: {
      disbursementProvider: dispatchResult.provider,
      externalReference: dispatchResult.externalReference,
      gatewayStatus: dispatchResult.gatewayStatus,
      processedById: adminId,
      adminNotes: dispatchResult.note,
    },
    include: {
      user: { select: { id: true, fullName: true, email: true, phone: true } },
      processedBy: { select: { id: true, fullName: true } },
    },
  });

  // In SIMULATOR mode (non-test), settle via verified HMAC-SHA256 webhook callback after 1.5s
  if (provider.name === 'SIMULATOR' && env.NODE_ENV !== 'test') {
    const webhookBody = {
      externalReference: dispatchResult.externalReference,
      status: 'COMPLETED' as const,
    };
    const rawPayload = JSON.stringify(webhookBody);
    const signature = signWebhookPayload(rawPayload);

    setTimeout(() => {
      if (verifyWebhookSignature(rawPayload, signature)) {
        handleDisbursementWebhook(webhookBody).catch((err) => {
          console.error('[Disbursement Simulator] Failed to settle webhook:', err);
        });
      }
    }, 1500);
  }

  return updated;
}

export async function handleDisbursementWebhook(payload: {
  externalReference: string;
  status: 'COMPLETED' | 'FAILED';
  failureReason?: string;
}) {
  const result = await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "PayoutRequest" WHERE "externalReference" = ${payload.externalReference} FOR UPDATE
    `;
    if (locked.length === 0) {
      throw new AppError(404, 'PAYOUT_REF_NOT_FOUND', 'Referensi disbursement tidak ditemukan');
    }

    const payout = await tx.payoutRequest.findUniqueOrThrow({
      where: { id: locked[0].id },
    });

    // Idempotent webhook handling: ignore duplicate deliveries once finalized
    if (payout.status !== PayoutStatus.PENDING) {
      return { payout, idempotent: true, newPointsBalance: null as number | null };
    }

    if (payload.status === 'COMPLETED') {
      const updated = await tx.payoutRequest.update({
        where: { id: payout.id },
        data: {
          status: PayoutStatus.PROCESSED,
          gatewayStatus: 'COMPLETED',
          processedAt: new Date(),
          adminNotes: `Disbursement ${payout.disbursementProvider ?? 'GATEWAY'} selesai (${payout.externalReference})`,
        },
      });

      await tx.notification.create({
        data: {
          userId: payout.userId,
          type: NotificationType.PAYOUT_PROCESSED,
          title: 'Pencairan Dana Berhasil',
          message: `Rp ${payout.rupiahEquivalent.toLocaleString('id-ID')} telah dikirim ke ${payout.providerName} (${payout.accountNumber}) melalui gateway (${payout.externalReference}).`,
          referenceId: payout.id,
        },
      });

      return { payout: updated, idempotent: false, newPointsBalance: null as number | null };
    }

    // FAILED -> mark REJECTED and refund held points atomically
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${payout.userId} FOR UPDATE`;
    const balanceAgg = await tx.pointLedger.aggregate({
      where: { userId: payout.userId },
      _sum: { amount: true },
    });
    const nextBalance = (balanceAgg._sum.amount ?? 0) + payout.pointsAmount;
    const reason = payload.failureReason?.trim() || 'Transfer ditolak oleh penyedia pembayaran';

    const updated = await tx.payoutRequest.update({
      where: { id: payout.id },
      data: {
        status: PayoutStatus.REJECTED,
        gatewayStatus: 'FAILED',
        processedAt: new Date(),
        adminNotes: `Disbursement gagal (${payout.externalReference}): ${reason}`,
      },
    });

    await tx.pointLedger.create({
      data: {
        userId: payout.userId,
        type: LedgerType.REFUND,
        amount: payout.pointsAmount,
        balanceAfter: nextBalance,
        referenceType: LedgerReferenceType.PAYOUT_REQUEST,
        referenceId: payout.id,
        description: `Pengembalian poin karena disbursement gagal: ${reason}`,
      },
    });

    await tx.notification.create({
      data: {
        userId: payout.userId,
        type: NotificationType.PAYOUT_REJECTED,
        title: 'Pencairan Dana Gagal',
        message: `${payout.pointsAmount} PTS dikembalikan ke saldo Anda. Alasan: ${reason}`,
        referenceId: payout.id,
      },
    });

    return { payout: updated, idempotent: false, newPointsBalance: nextBalance };
  });

  if (!result.idempotent) {
    const nowIso = new Date().toISOString();
    if (result.payout.status === PayoutStatus.PROCESSED) {
      emitToUser(result.payout.userId, 'notification:new', {
        type: NotificationType.PAYOUT_PROCESSED,
        title: 'Pencairan Dana Berhasil',
        message: `Rp ${result.payout.rupiahEquivalent.toLocaleString('id-ID')} telah dikirim melalui gateway (${result.payout.externalReference}).`,
        referenceId: result.payout.id,
        createdAt: nowIso,
      });
    } else if (result.newPointsBalance !== null) {
      emitToUser(result.payout.userId, 'wallet:updated', {
        balance: result.newPointsBalance,
        delta: result.payout.pointsAmount,
        ledgerType: LedgerType.REFUND,
        referenceId: result.payout.id,
      });
      emitToUser(result.payout.userId, 'notification:new', {
        type: NotificationType.PAYOUT_REJECTED,
        title: 'Pencairan Dana Gagal',
        message: `${result.payout.pointsAmount} PTS dikembalikan ke saldo Anda.`,
        referenceId: result.payout.id,
        createdAt: nowIso,
      });
    }
  }

  return result;
}
