import crypto from 'crypto';
import {
  LedgerReferenceType,
  LedgerType,
  NotificationType,
  Prisma,
  RedemptionStatus,
  Role,
} from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/appError';
import { CreateRewardInput, UpdateRewardInput } from '../validators/reward.validator';
import { emitToUser } from './sse.service';

function generateClaimCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(6);
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return `RWD-${code}`;
}

export async function listPublicRewards(filters: { category?: string; inStockOnly?: boolean }) {
  return prisma.reward.findMany({
    where: {
      isActive: true,
      ...(filters.category ? { category: { equals: filters.category, mode: 'insensitive' } } : {}),
      ...(filters.inStockOnly ? { stock: { gt: 0 } } : {}),
    },
    orderBy: [{ pointsCost: 'asc' }, { name: 'asc' }],
  });
}

export async function redeemReward(userId: string, rewardId: string, quantity = 1) {
  const safeQty = Math.min(10, Math.max(1, Math.floor(quantity)));

  const result = await prisma.$transaction(async (tx) => {
    // Serialize concurrent redemptions/payouts for the same user.
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;

    const reward = await tx.reward.findUnique({ where: { id: rewardId } });
    if (!reward || !reward.isActive) {
      throw new AppError(404, 'REWARD_NOT_FOUND', 'Reward tidak ditemukan atau sedang tidak aktif');
    }

    const totalCost = reward.pointsCost * safeQty;

    const balanceAgg = await tx.pointLedger.aggregate({
      where: { userId },
      _sum: { amount: true },
    });
    const currentBalance = balanceAgg._sum.amount ?? 0;

    if (currentBalance < totalCost) {
      throw new AppError(
        409,
        'INSUFFICIENT_POINTS',
        `Saldo Eco-Points tidak mencukupi. Dibutuhkan ${totalCost} PTS (${safeQty} item), saldo Anda ${currentBalance} PTS.`
      );
    }

    // Atomic conditional decrement guards against stock race conditions across different users.
    const decremented = await tx.reward.updateMany({
      where: { id: rewardId, isActive: true, stock: { gte: safeQty } },
      data: { stock: { decrement: safeQty } },
    });
    if (decremented.count === 0) {
      throw new AppError(409, 'REWARD_OUT_OF_STOCK', 'Stok reward tidak mencukupi untuk jumlah yang diminta');
    }

    const redemptions = [];
    let runningBalance = currentBalance;

    for (let q = 0; q < safeQty; q++) {
      let claimCode = generateClaimCode();
      for (let i = 0; i < 5; i++) {
        const exists = await tx.rewardRedemption.findUnique({ where: { claimCode }, select: { id: true } });
        if (!exists) break;
        claimCode = generateClaimCode();
      }

      const redemption = await tx.rewardRedemption.create({
        data: {
          userId,
          rewardId,
          pointsSpent: reward.pointsCost,
          claimCode,
          status: RedemptionStatus.PENDING,
        },
        include: {
          reward: { select: { id: true, name: true, category: true, pointsCost: true } },
        },
      });

      runningBalance -= reward.pointsCost;

      await tx.pointLedger.create({
        data: {
          userId,
          type: LedgerType.DEBIT,
          amount: -reward.pointsCost,
          balanceAfter: runningBalance,
          referenceType: LedgerReferenceType.REWARD_REDEMPTION,
          referenceId: redemption.id,
          description: `Penukaran reward: ${reward.name} (${claimCode})`,
        },
      });

      redemptions.push(redemption);
    }

    const firstCode = redemptions[0].claimCode;
    const firstRedemptionId = redemptions[0].id;
    const summaryTitle =
      safeQty > 1 ? `${safeQty}x Klaim Reward Berhasil` : `Klaim Reward ${firstCode} Berhasil`;
    const summaryMessage =
      safeQty > 1
        ? `${totalCost} PTS ditukar untuk ${safeQty}x ${reward.name}. Menunggu pemenuhan admin.`
        : `${totalCost} PTS ditukar untuk ${reward.name}. Menunggu pemenuhan admin.`;

    await tx.notification.create({
      data: {
        userId,
        type: NotificationType.REWARD_REDEEMED,
        title: summaryTitle,
        message: summaryMessage,
        referenceId: firstRedemptionId,
      },
    });

    const [requester, admins] = await Promise.all([
      tx.user.findUnique({ where: { id: userId }, select: { fullName: true } }),
      tx.user.findMany({ where: { role: Role.ADMIN }, select: { id: true } }),
    ]);
    const adminIds = admins.map((a) => a.id);
    const adminMessage = `${requester?.fullName ?? 'Warga'} menukar ${totalCost} PTS untuk ${safeQty}x ${reward.name} (${firstCode}).`;
    if (adminIds.length > 0) {
      await tx.notification.createMany({
        data: adminIds.map((adminId) => ({
          userId: adminId,
          type: NotificationType.REWARD_REDEEMED,
          title: 'Klaim Reward Baru',
          message: adminMessage,
          referenceId: firstRedemptionId,
        })),
      });
    }

    return {
      redemption: redemptions[0],
      redemptions,
      quantity: safeQty,
      newPointsBalance: runningBalance,
      rewardName: reward.name,
      pointsSpent: totalCost,
      title: summaryTitle,
      message: summaryMessage,
      adminIds,
      adminMessage,
    };
  });

  const nowIso = new Date().toISOString();
  emitToUser(userId, 'wallet:updated', {
    balance: result.newPointsBalance,
    delta: -result.pointsSpent,
    ledgerType: LedgerType.DEBIT,
    referenceId: result.redemption.id,
  });
  emitToUser(userId, 'notification:new', {
    type: NotificationType.REWARD_REDEEMED,
    title: result.title,
    message: result.message,
    referenceId: result.redemption.id,
    createdAt: nowIso,
  });

  for (const adminId of result.adminIds) {
    emitToUser(adminId, 'notification:new', {
      type: NotificationType.REWARD_REDEEMED,
      title: 'Klaim Reward Baru',
      message: result.adminMessage,
      referenceId: result.redemption.id,
      createdAt: nowIso,
    });
  }

  return {
    redemption: result.redemption,
    redemptions: result.redemptions,
    quantity: result.quantity,
    newPointsBalance: result.newPointsBalance,
  };
}

export async function listMyRedemptions(userId: string) {
  return prisma.rewardRedemption.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    include: {
      reward: { select: { id: true, name: true, category: true, description: true } },
    },
  });
}

export async function listAdminRewards() {
  const rows = await prisma.reward.findMany({
    orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
    include: {
      _count: { select: { redemptions: true } },
    },
  });
  return rows.map((r) => ({
    ...r,
    redemptionCount: r._count.redemptions,
  }));
}

export async function createReward(input: CreateRewardInput) {
  return prisma.reward.create({
    data: {
      name: input.name,
      description: input.description,
      category: input.category.toUpperCase(),
      pointsCost: input.pointsCost,
      stock: input.stock,
      imageUrl: input.imageUrl ?? null,
      isActive: input.isActive,
    },
  });
}

export async function updateReward(id: string, input: UpdateRewardInput) {
  const existing = await prisma.reward.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'REWARD_NOT_FOUND', 'Reward tidak ditemukan');
  }

  return prisma.reward.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.category !== undefined ? { category: input.category.toUpperCase() } : {}),
      ...(input.pointsCost !== undefined ? { pointsCost: input.pointsCost } : {}),
      ...(input.stock !== undefined ? { stock: input.stock } : {}),
      ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
  });
}

export async function deleteReward(id: string) {
  const existing = await prisma.reward.findUnique({
    where: { id },
    include: { _count: { select: { redemptions: true } } },
  });
  if (!existing) {
    throw new AppError(404, 'REWARD_NOT_FOUND', 'Reward tidak ditemukan');
  }
  if (existing._count.redemptions > 0) {
    throw new AppError(
      409,
      'REWARD_HAS_REDEMPTIONS',
      'Reward sudah pernah diklaim warga. Nonaktifkan reward alih-alih menghapus permanen.'
    );
  }
  await prisma.reward.delete({ where: { id } });
}

export async function listAdminRedemptions(query: {
  status?: RedemptionStatus;
  page: number;
  limit: number;
}) {
  const where: Prisma.RewardRedemptionWhereInput = query.status ? { status: query.status } : {};
  const skip = (query.page - 1) * query.limit;

  const [total, items] = await Promise.all([
    prisma.rewardRedemption.count({ where }),
    prisma.rewardRedemption.findMany({
      where,
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      skip,
      take: query.limit,
      include: {
        user: { select: { id: true, fullName: true, email: true, phone: true } },
        reward: { select: { id: true, name: true, category: true } },
        fulfilledBy: { select: { id: true, fullName: true } },
      },
    }),
  ]);

  return {
    items,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function fulfillRedemption(redemptionId: string, adminId: string, notes?: string) {
  const updated = await prisma.$transaction(async (tx) => {
    const current = await tx.rewardRedemption.findUnique({
      where: { id: redemptionId },
      include: { reward: { select: { name: true } } },
    });
    if (!current) {
      throw new AppError(404, 'REDEMPTION_NOT_FOUND', 'Klaim reward tidak ditemukan');
    }
    if (current.status === RedemptionStatus.FULFILLED) {
      throw new AppError(409, 'ALREADY_FULFILLED', 'Klaim reward ini sudah terpenuhi sebelumnya');
    }

    const next = await tx.rewardRedemption.update({
      where: { id: redemptionId },
      data: {
        status: RedemptionStatus.FULFILLED,
        fulfilledById: adminId,
        fulfilledAt: new Date(),
      },
      include: {
        user: { select: { id: true, fullName: true, email: true } },
        reward: { select: { id: true, name: true, category: true } },
        fulfilledBy: { select: { id: true, fullName: true } },
      },
    });

    await tx.notification.create({
      data: {
        userId: current.userId,
        type: NotificationType.REWARD_FULFILLED,
        title: `Reward ${current.claimCode} Telah Terpenuhi`,
        message: notes
          ? `${current.reward.name} siap digunakan. Catatan: ${notes}`
          : `${current.reward.name} telah dipenuhi oleh admin.`,
        referenceId: current.id,
      },
    });

    return next;
  });

  const nowIso = new Date().toISOString();
  emitToUser(updated.userId, 'notification:new', {
    type: NotificationType.REWARD_FULFILLED,
    title: `Reward ${updated.claimCode} Telah Terpenuhi`,
    message: notes
      ? `${updated.reward.name} siap digunakan. Catatan: ${notes}`
      : `${updated.reward.name} telah dipenuhi oleh admin.`,
    referenceId: updated.id,
    createdAt: nowIso,
  });

  return updated;
}
