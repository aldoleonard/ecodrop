import { LedgerReferenceType, LedgerType, OrderStatus, PayoutStatus } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/appError';
import { emitToUser } from './sse.service';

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

const MONTHLY_CHALLENGE_TARGET_CATEGORIES = 3;
const MONTHLY_CHALLENGE_REWARD_POINTS = 150;

function getCurrentMonthInfo() {
  const now = new Date();
  const year = now.getFullYear();
  const monthIdx = now.getMonth();
  const monthKey = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
  const monthLabel = now.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  const startOfMonth = new Date(year, monthIdx, 1, 0, 0, 0, 0);
  const endOfMonth = new Date(year, monthIdx + 1, 0, 23, 59, 59, 999);
  return {
    monthKey,
    monthLabel,
    referenceId: `ECO_CHALLENGE_${monthKey}`,
    startOfMonth,
    endOfMonth,
  };
}

export async function getWalletAchievements(userId: string) {
  const { monthKey, monthLabel, referenceId, startOfMonth, endOfMonth } = getCurrentMonthInfo();

  const [completedOrders, claimedEntry] = await Promise.all([
    prisma.order.findMany({
      where: { userId, status: OrderStatus.COMPLETED },
      select: {
        id: true,
        completedAt: true,
        updatedAt: true,
        totalActualWeightKg: true,
        totalEstimatedWeightKg: true,
        totalCo2SavedKg: true,
        items: {
          select: {
            wasteCategory: { select: { name: true, slug: true } },
          },
        },
      },
    }),
    prisma.pointLedger.findFirst({
      where: { userId, referenceId },
      select: { id: true, createdAt: true },
    }),
  ]);

  let totalWeightKg = 0;
  let totalCo2Kg = 0;
  const allTimeCategories = new Set<string>();
  const monthlyCategories = new Set<string>();
  let hasEWaste = false;
  let hasCookingOil = false;

  for (const order of completedOrders) {
    totalWeightKg += Number(order.totalActualWeightKg ?? order.totalEstimatedWeightKg);
    totalCo2Kg += Number(order.totalCo2SavedKg ?? 0);

    const finishedDate = order.completedAt ?? order.updatedAt;
    const isThisMonth = finishedDate >= startOfMonth && finishedDate <= endOfMonth;

    for (const item of order.items) {
      const catName = item.wasteCategory.name;
      const slugLower = `${item.wasteCategory.slug} ${catName}`.toLowerCase();
      allTimeCategories.add(catName);
      if (isThisMonth) monthlyCategories.add(catName);
      if (slugLower.includes('e-waste') || slugLower.includes('elektronik')) hasEWaste = true;
      if (slugLower.includes('jelantah') || slugLower.includes('minyak')) hasCookingOil = true;
    }
  }

  const completedCount = completedOrders.length;
  const hasSpecialWaste = hasEWaste || hasCookingOil;
  const badges = [
    {
      id: 'first-order',
      title: 'Setoran Pertama',
      description: 'Menyelesaikan minimal 1 setoran daur ulang terverifikasi.',
      unlocked: completedCount >= 1,
      progressText: completedCount >= 1 ? 'Tercapai' : '0/1 setoran',
    },
    {
      id: 'consistent-3',
      title: 'Rutin 3x Setor',
      description: 'Menyelesaikan minimal 3 kali setoran daur ulang secara konsisten.',
      unlocked: completedCount >= 3,
      progressText: completedCount >= 3 ? 'Tercapai' : `${completedCount}/3 setoran`,
    },
    {
      id: 'variety-sorter',
      title: 'Pilah 3 Kategori',
      description: 'Menyetor minimal 3 kategori limbah berbeda yang sudah terpilah.',
      unlocked: allTimeCategories.size >= 3,
      progressText: allTimeCategories.size >= 3 ? 'Tercapai' : `${allTimeCategories.size}/3 kategori`,
    },
    {
      id: 'special-waste',
      title: 'Penyelamat Limbah Khusus',
      description: 'Menyetor limbah elektronik (E-Waste) atau minyak jelantah.',
      unlocked: hasSpecialWaste,
      progressText: hasSpecialWaste ? 'Tercapai' : 'Belum setor E-Waste / Jelantah',
    },
    {
      id: 'weight-20',
      title: 'Target 20 kg',
      description: 'Mengumpulkan minimal 20 kg total limbah terverifikasi di Bandung.',
      unlocked: totalWeightKg >= 20,
      progressText: totalWeightKg >= 20 ? 'Tercapai' : `${Math.round(totalWeightKg * 10) / 10}/20 kg`,
    },
    {
      id: 'co2-40',
      title: 'Penjaga 40 kg CO₂e',
      description: 'Mencegah minimal 40 kg emisi karbon kumulatif dari daur ulang.',
      unlocked: totalCo2Kg >= 40,
      progressText: totalCo2Kg >= 40 ? 'Tercapai' : `${Math.round(totalCo2Kg * 10) / 10}/40 kg CO₂e`,
    },
  ];

  const monthlyCategoryList = Array.from(monthlyCategories);
  const progressCount = monthlyCategoryList.length;
  const claimed = Boolean(claimedEntry);
  const canClaim = progressCount >= MONTHLY_CHALLENGE_TARGET_CATEGORIES && !claimed;

  return {
    unlockedCount: badges.filter((b) => b.unlocked).length,
    totalBadges: badges.length,
    badges,
    monthlyChallenge: {
      monthKey,
      monthLabel,
      title: `Tantangan ${monthLabel}`,
      description: 'Setor minimal 3 kategori limbah berbeda yang terverifikasi bulan ini untuk klaim bonus poin.',
      targetCategories: MONTHLY_CHALLENGE_TARGET_CATEGORIES,
      completedCategories: monthlyCategoryList,
      progressCount,
      rewardPoints: MONTHLY_CHALLENGE_REWARD_POINTS,
      canClaim,
      claimed,
      claimedAt: claimedEntry?.createdAt ?? null,
    },
  };
}

export async function claimMonthlyChallenge(userId: string) {
  const { monthLabel, referenceId } = getCurrentMonthInfo();
  const achievements = await getWalletAchievements(userId);
  const challenge = achievements.monthlyChallenge;

  if (challenge.claimed) {
    throw new AppError(409, 'CHALLENGE_ALREADY_CLAIMED', 'Bonus tantangan bulan ini sudah pernah diklaim');
  }
  if (!challenge.canClaim) {
    throw new AppError(
      400,
      'CHALLENGE_INCOMPLETE',
      `Setor ${challenge.targetCategories - challenge.progressCount} kategori limbah lagi bulan ini untuk klaim bonus`
    );
  }

  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.pointLedger.findFirst({
      where: { userId, referenceId },
      select: { id: true },
    });
    if (existing) {
      throw new AppError(409, 'CHALLENGE_ALREADY_CLAIMED', 'Bonus tantangan bulan ini sudah pernah diklaim');
    }

    const balanceAgg = await tx.pointLedger.aggregate({
      where: { userId },
      _sum: { amount: true },
    });
    const currentBalance = balanceAgg._sum.amount ?? 0;
    const balanceAfter = currentBalance + MONTHLY_CHALLENGE_REWARD_POINTS;

    const entry = await tx.pointLedger.create({
      data: {
        userId,
        type: LedgerType.CREDIT,
        amount: MONTHLY_CHALLENGE_REWARD_POINTS,
        balanceAfter,
        referenceType: LedgerReferenceType.ORDER,
        referenceId,
        description: `Bonus Tantangan Bulanan EcoDrop (${monthLabel})`,
      },
    });

    return { entry, pointsBalance: balanceAfter };
  });

  emitToUser(userId, 'wallet:updated', {
    pointsBalance: result.pointsBalance,
    updatedAt: new Date().toISOString(),
  });

  return result;
}
