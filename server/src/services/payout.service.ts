import {
  LedgerReferenceType,
  LedgerType,
  NotificationType,
  PayoutStatus,
  Prisma,
  Role,
} from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/appError';
import { CreatePayoutInput } from '../validators/payout.validator';
import { emitToUser } from './sse.service';

export async function createPayoutRequest(userId: string, input: CreatePayoutInput) {
  const result = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;

    const balanceAgg = await tx.pointLedger.aggregate({
      where: { userId },
      _sum: { amount: true },
    });
    const currentBalance = balanceAgg._sum.amount ?? 0;

    if (currentBalance < input.pointsAmount) {
      throw new AppError(
        409,
        'INSUFFICIENT_POINTS',
        `Saldo tidak mencukupi. Saldo aktif ${currentBalance} PTS, diajukan ${input.pointsAmount} PTS.`
      );
    }

    const rupiahEquivalent = input.pointsAmount * env.POINT_TO_IDR_RATE;
    const nextBalance = currentBalance - input.pointsAmount;

    const payout = await tx.payoutRequest.create({
      data: {
        userId,
        pointsAmount: input.pointsAmount,
        rupiahEquivalent,
        destinationType: input.destinationType,
        providerName: input.providerName,
        accountNumber: input.accountNumber,
        accountHolderName: input.accountHolderName,
        status: PayoutStatus.PENDING,
      },
    });

    await tx.pointLedger.create({
      data: {
        userId,
        type: LedgerType.HOLD,
        amount: -input.pointsAmount,
        balanceAfter: nextBalance,
        referenceType: LedgerReferenceType.PAYOUT_REQUEST,
        referenceId: payout.id,
        description: `Penarikan simulasi ke ${input.providerName} (${input.accountNumber}) — ditahan`,
      },
    });

    await tx.notification.create({
      data: {
        userId,
        type: NotificationType.PAYOUT_REQUESTED,
        title: 'Pengajuan Tarik Poin Diterima',
        message: `${input.pointsAmount} PTS (Rp ${rupiahEquivalent.toLocaleString('id-ID')}) sedang ditahan menunggu verifikasi admin.`,
        referenceId: payout.id,
      },
    });

    const [requester, admins] = await Promise.all([
      tx.user.findUnique({ where: { id: userId }, select: { fullName: true } }),
      tx.user.findMany({ where: { role: Role.ADMIN }, select: { id: true } }),
    ]);
    const adminIds = admins.map((a) => a.id);
    const adminMessage = `${requester?.fullName ?? 'Warga'} mengajukan penarikan ${input.pointsAmount} PTS (Rp ${rupiahEquivalent.toLocaleString('id-ID')}) ke ${input.providerName}.`;
    if (adminIds.length > 0) {
      await tx.notification.createMany({
        data: adminIds.map((adminId) => ({
          userId: adminId,
          type: NotificationType.PAYOUT_REQUESTED,
          title: 'Pengajuan Payout Baru',
          message: adminMessage,
          referenceId: payout.id,
        })),
      });
    }

    return { payout, newPointsBalance: nextBalance, adminIds, adminMessage };
  });

  const nowIso = new Date().toISOString();
  emitToUser(userId, 'wallet:updated', {
    balance: result.newPointsBalance,
    delta: -input.pointsAmount,
    ledgerType: LedgerType.HOLD,
    referenceId: result.payout.id,
  });
  emitToUser(userId, 'notification:new', {
    type: NotificationType.PAYOUT_REQUESTED,
    title: 'Pengajuan Tarik Poin Diterima',
    message: `${input.pointsAmount} PTS ditahan untuk penarikan ke ${input.providerName}.`,
    referenceId: result.payout.id,
    createdAt: nowIso,
  });

  for (const adminId of result.adminIds) {
    emitToUser(adminId, 'notification:new', {
      type: NotificationType.PAYOUT_REQUESTED,
      title: 'Pengajuan Payout Baru',
      message: result.adminMessage,
      referenceId: result.payout.id,
      createdAt: nowIso,
    });
  }

  return { payout: result.payout, newPointsBalance: result.newPointsBalance };
}

export async function listMyPayouts(userId: string) {
  return prisma.payoutRequest.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
  });
}

export async function listAdminPayouts(query: { status?: PayoutStatus; page: number; limit: number }) {
  const where: Prisma.PayoutRequestWhereInput = query.status ? { status: query.status } : {};
  const skip = (query.page - 1) * query.limit;

  const [total, items, pendingSummary] = await Promise.all([
    prisma.payoutRequest.count({ where }),
    prisma.payoutRequest.findMany({
      where,
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      skip,
      take: query.limit,
      include: {
        user: { select: { id: true, fullName: true, email: true, phone: true } },
        processedBy: { select: { id: true, fullName: true } },
      },
    }),
    prisma.payoutRequest.aggregate({
      where: { status: PayoutStatus.PENDING },
      _count: { _all: true },
      _sum: { pointsAmount: true, rupiahEquivalent: true },
    }),
  ]);

  return {
    items,
    pendingSummary: {
      count: pendingSummary._count._all,
      totalPoints: pendingSummary._sum.pointsAmount ?? 0,
      totalRupiah: pendingSummary._sum.rupiahEquivalent ?? 0,
    },
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function processPayoutRequest(
  payoutId: string,
  adminId: string,
  noteText: string,
  proofUrl?: string
) {
  const updated = await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "PayoutRequest" WHERE "id" = ${payoutId} FOR UPDATE
    `;
    if (locked.length === 0) {
      throw new AppError(404, 'PAYOUT_NOT_FOUND', 'Pengajuan penarikan tidak ditemukan');
    }

    const current = await tx.payoutRequest.findUnique({ where: { id: payoutId } });
    if (!current) {
      throw new AppError(404, 'PAYOUT_NOT_FOUND', 'Pengajuan penarikan tidak ditemukan');
    }
    if (current.status !== PayoutStatus.PENDING) {
      throw new AppError(
        409,
        'PAYOUT_ALREADY_FINALIZED',
        `Pengajuan penarikan sudah berstatus ${current.status} dan tidak dapat diproses ulang`
      );
    }

    const fullNotes = proofUrl ? `${noteText} | Bukti: ${proofUrl}` : noteText;

    const next = await tx.payoutRequest.update({
      where: { id: payoutId },
      data: {
        status: PayoutStatus.PROCESSED,
        adminNotes: fullNotes,
        processedById: adminId,
        processedAt: new Date(),
      },
      include: {
        user: { select: { id: true, fullName: true, email: true } },
        processedBy: { select: { id: true, fullName: true } },
      },
    });

    await tx.notification.create({
      data: {
        userId: current.userId,
        type: NotificationType.PAYOUT_PROCESSED,
        title: 'Penarikan Poin Selesai Diproses',
        message: `Penarikan Rp ${current.rupiahEquivalent.toLocaleString('id-ID')} ke ${current.providerName} telah diproses. Ref: ${noteText}`,
        referenceId: current.id,
      },
    });

    return next;
  });

  const nowIso = new Date().toISOString();
  emitToUser(updated.userId, 'wallet:updated', {
    delta: 0,
    ledgerType: 'PAYOUT_PROCESSED',
    referenceId: updated.id,
  });
  emitToUser(updated.userId, 'notification:new', {
    type: NotificationType.PAYOUT_PROCESSED,
    title: 'Penarikan Poin Selesai Diproses',
    message: `Penarikan ke ${updated.providerName} telah diproses. Ref: ${noteText}`,
    referenceId: updated.id,
    createdAt: nowIso,
  });

  return updated;
}

export async function rejectPayoutRequest(payoutId: string, adminId: string, rejectionReason: string) {
  const result = await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "PayoutRequest" WHERE "id" = ${payoutId} FOR UPDATE
    `;
    if (locked.length === 0) {
      throw new AppError(404, 'PAYOUT_NOT_FOUND', 'Pengajuan penarikan tidak ditemukan');
    }

    const current = await tx.payoutRequest.findUnique({ where: { id: payoutId } });
    if (!current) {
      throw new AppError(404, 'PAYOUT_NOT_FOUND', 'Pengajuan penarikan tidak ditemukan');
    }
    if (current.status !== PayoutStatus.PENDING) {
      throw new AppError(
        409,
        'PAYOUT_ALREADY_FINALIZED',
        `Pengajuan penarikan sudah berstatus ${current.status} dan tidak dapat ditolak`
      );
    }

    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${current.userId} FOR UPDATE`;
    const balanceAgg = await tx.pointLedger.aggregate({
      where: { userId: current.userId },
      _sum: { amount: true },
    });
    const nextBalance = (balanceAgg._sum.amount ?? 0) + current.pointsAmount;

    const updated = await tx.payoutRequest.update({
      where: { id: payoutId },
      data: {
        status: PayoutStatus.REJECTED,
        adminNotes: rejectionReason,
        processedById: adminId,
        processedAt: new Date(),
      },
      include: {
        user: { select: { id: true, fullName: true, email: true } },
        processedBy: { select: { id: true, fullName: true } },
      },
    });

    await tx.pointLedger.create({
      data: {
        userId: current.userId,
        type: LedgerType.REFUND,
        amount: current.pointsAmount,
        balanceAfter: nextBalance,
        referenceType: LedgerReferenceType.PAYOUT_REQUEST,
        referenceId: current.id,
        description: `Pengembalian poin (penarikan ke ${current.providerName} ditolak: ${rejectionReason})`,
      },
    });

    await tx.notification.create({
      data: {
        userId: current.userId,
        type: NotificationType.PAYOUT_REJECTED,
        title: 'Pengajuan Tarik Poin Ditolak (Poin Dikembalikan)',
        message: `${current.pointsAmount} PTS telah dikembalikan ke saldo Anda. Alasan: ${rejectionReason}`,
        referenceId: current.id,
      },
    });

    return { payout: updated, newPointsBalance: nextBalance };
  });

  const nowIso = new Date().toISOString();
  emitToUser(result.payout.userId, 'wallet:updated', {
    balance: result.newPointsBalance,
    delta: result.payout.pointsAmount,
    ledgerType: LedgerType.REFUND,
    referenceId: result.payout.id,
  });
  emitToUser(result.payout.userId, 'notification:new', {
    type: NotificationType.PAYOUT_REJECTED,
    title: 'Pengajuan Tarik Poin Ditolak (Poin Dikembalikan)',
    message: `${result.payout.pointsAmount} PTS dikembalikan ke saldo Anda. Alasan: ${rejectionReason}`,
    referenceId: result.payout.id,
    createdAt: nowIso,
  });

  return result;
}
