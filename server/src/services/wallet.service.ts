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

function getCurrentMonthInfo() {
  const now = new Date();
  const year = now.getFullYear();
  const monthIdx = now.getMonth();
  const monthKey = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
  const monthLabel = now.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  const startOfMonth = new Date(year, monthIdx, 1, 0, 0, 0, 0);
  const endOfMonth = new Date(year, monthIdx + 1, 0, 23, 59, 59, 999);

  // Rotate monthly challenge theme automatically by calendar month so missions stay fresh
  const cycle = monthIdx % 3;
  const challengeTemplate =
    cycle === 0
      ? {
          kind: 'CATEGORIES' as const,
          target: 3,
          rewardPoints: 150,
          unit: 'kategori',
          description: 'Setor minimal 3 kategori limbah berbeda yang terverifikasi bulan ini untuk klaim bonus poin.',
        }
      : cycle === 1
        ? {
            kind: 'WEIGHT' as const,
            target: 10,
            rewardPoints: 200,
            unit: 'kg',
            description: 'Kumpulkan minimal 10 kg limbah daur ulang terverifikasi selama bulan ini untuk klaim bonus poin.',
          }
        : {
            kind: 'ORDERS' as const,
            target: 3,
            rewardPoints: 175,
            unit: 'setoran',
            description: 'Selesaikan minimal 3 kali setoran (jemput rumah atau setor mandiri) bulan ini untuk klaim bonus poin.',
          };

  return {
    monthKey,
    monthLabel,
    referenceId: `ECO_CHALLENGE_${monthKey}`,
    startOfMonth,
    endOfMonth,
    challengeTemplate,
  };
}

export async function getWalletAchievements(userId: string) {
  const { monthKey, monthLabel, referenceId, startOfMonth, endOfMonth, challengeTemplate } =
    getCurrentMonthInfo();

  const [completedOrders, claimedEntry] = await Promise.all([
    prisma.order.findMany({
      where: { userId, status: OrderStatus.COMPLETED },
      select: {
        id: true,
        mode: true,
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
  let monthlyWeightKg = 0;
  let monthlyOrdersCount = 0;
  let selfDropOffCount = 0;
  const allTimeCategories = new Set<string>();
  const monthlyCategories = new Set<string>();
  let hasEWaste = false;
  let hasCookingOil = false;

  for (const order of completedOrders) {
    const orderKg = Number(order.totalActualWeightKg ?? order.totalEstimatedWeightKg);
    totalWeightKg += orderKg;
    totalCo2Kg += Number(order.totalCo2SavedKg ?? 0);
    if (order.mode === 'SELF_DROPOFF') selfDropOffCount += 1;

    const finishedDate = order.completedAt ?? order.updatedAt;
    const isThisMonth = finishedDate >= startOfMonth && finishedDate <= endOfMonth;
    if (isThisMonth) {
      monthlyWeightKg += orderKg;
      monthlyOrdersCount += 1;
    }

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
      id: 'loyal-8',
      title: 'Warga Aktif 8x',
      description: 'Menjaga kebiasaan daur ulang hingga 8 kali setoran selesai.',
      unlocked: completedCount >= 8,
      progressText: completedCount >= 8 ? 'Tercapai' : `${completedCount}/8 setoran`,
    },
    {
      id: 'variety-sorter',
      title: 'Pilah 3 Kategori',
      description: 'Menyetor minimal 3 kategori limbah berbeda yang sudah terpilah.',
      unlocked: allTimeCategories.size >= 3,
      progressText: allTimeCategories.size >= 3 ? 'Tercapai' : `${allTimeCategories.size}/3 kategori`,
    },
    {
      id: 'master-sorter',
      title: 'Pilah 5 Kategori',
      description: 'Menguasai pemilahan rumah tangga untuk 5 kategori limbah berbeda.',
      unlocked: allTimeCategories.size >= 5,
      progressText: allTimeCategories.size >= 5 ? 'Tercapai' : `${allTimeCategories.size}/5 kategori`,
    },
    {
      id: 'special-waste',
      title: 'Limbah Khusus',
      description: 'Menyetor limbah elektronik (E-Waste) atau minyak jelantah.',
      unlocked: hasSpecialWaste,
      progressText: hasSpecialWaste ? 'Tercapai' : 'Belum setor khusus',
    },
    {
      id: 'self-dropoff-hero',
      title: 'Mandiri ke Drop-Point',
      description: 'Mengantar langsung minimal 1 setoran mandiri ke Drop-Point Bandung.',
      unlocked: selfDropOffCount >= 1,
      progressText: selfDropOffCount >= 1 ? 'Tercapai' : '0/1 mandiri',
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
  const progressCount =
    challengeTemplate.kind === 'CATEGORIES'
      ? monthlyCategoryList.length
      : challengeTemplate.kind === 'WEIGHT'
        ? Math.round(monthlyWeightKg * 10) / 10
        : monthlyOrdersCount;

  const claimed = Boolean(claimedEntry);
  const canClaim = progressCount >= challengeTemplate.target && !claimed;

  return {
    unlockedCount: badges.filter((b) => b.unlocked).length,
    totalBadges: badges.length,
    badges,
    monthlyChallenge: {
      monthKey,
      monthLabel,
      title: `Tantangan ${monthLabel}`,
      description: challengeTemplate.description,
      targetCategories: challengeTemplate.target,
      unitLabel: challengeTemplate.unit,
      completedCategories: monthlyCategoryList,
      progressCount,
      rewardPoints: challengeTemplate.rewardPoints,
      canClaim,
      claimed,
      claimedAt: claimedEntry?.createdAt ?? null,
    },
  };
}

export async function claimMonthlyChallenge(userId: string) {
  const { monthLabel, referenceId, challengeTemplate } = getCurrentMonthInfo();
  const achievements = await getWalletAchievements(userId);
  const challenge = achievements.monthlyChallenge;

  if (challenge.claimed) {
    throw new AppError(409, 'CHALLENGE_ALREADY_CLAIMED', 'Bonus tantangan bulan ini sudah pernah diklaim');
  }
  if (!challenge.canClaim) {
    throw new AppError(
      400,
      'CHALLENGE_INCOMPLETE',
      `Target tantangan bulan ini belum tercapai (${challenge.progressCount}/${challenge.targetCategories} ${challengeTemplate.unit})`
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
    const balanceAfter = currentBalance + challengeTemplate.rewardPoints;

    const entry = await tx.pointLedger.create({
      data: {
        userId,
        type: LedgerType.CREDIT,
        amount: challengeTemplate.rewardPoints,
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
