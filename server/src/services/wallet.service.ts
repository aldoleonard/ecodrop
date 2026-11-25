import { LedgerType, OrderStatus, PayoutStatus } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../config/prisma';

export async function getWalletSummary(userId: string) {
  const [balanceAgg, earnedAgg, spentAgg, pendingHoldAgg, impactAgg] = await Promise.all([
    prisma.pointLedger.aggregate({
      where: { userId },
      _sum: { amount: true },
    }),
    prisma.pointLedger.aggregate({
      where: { userId, type: LedgerType.CREDIT },
      _sum: { amount: true },
    }),
    prisma.pointLedger.aggregate({
      where: { userId, type: LedgerType.DEBIT },
      _sum: { amount: true },
    }),
    prisma.payoutRequest.aggregate({
      where: { userId, status: PayoutStatus.PENDING },
      _sum: { pointsAmount: true },
    }),
    prisma.order.aggregate({
      where: { userId, status: OrderStatus.COMPLETED },
      _sum: {
        totalActualWeightKg: true,
        totalCo2SavedKg: true,
      },
      _count: { _all: true },
    }),
  ]);

  return {
    pointsBalance: balanceAgg._sum.amount ?? 0,
    totalEarned: earnedAgg._sum.amount ?? 0,
    totalSpent: Math.abs(spentAgg._sum.amount ?? 0),
    pendingHoldPoints: pendingHoldAgg._sum.pointsAmount ?? 0,
    totalWeightKg: Number(impactAgg._sum.totalActualWeightKg ?? 0),
    totalCo2Kg: Number(impactAgg._sum.totalCo2SavedKg ?? 0),
    completedOrdersCount: impactAgg._count._all,
    minPayoutPoints: env.MIN_PAYOUT_POINTS,
    pointToIdrRate: env.POINT_TO_IDR_RATE,
  };
}

export async function listWalletLedger(
  userId: string,
  options: { type?: LedgerType; page: number; limit: number }
) {
  const where = {
    userId,
    ...(options.type ? { type: options.type } : {}),
  };

  const skip = (options.page - 1) * options.limit;
  const [total, items] = await Promise.all([
    prisma.pointLedger.count({ where }),
    prisma.pointLedger.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: options.limit,
    }),
  ]);

  return {
    items,
    meta: {
      page: options.page,
      limit: options.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / options.limit)),
    },
  };
}
