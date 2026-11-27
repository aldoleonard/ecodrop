import bcrypt from 'bcryptjs';
import { OrderStatus, Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/appError';
import { getUserWithBalance } from './auth.service';
import { getCollectorReputation } from './order.service';
import { getWalletAchievements } from './wallet.service';
import { UpdatePasswordInput, UpdateProfileInput } from '../validators/user.validator';

export async function updateUserProfile(userId: string, input: UpdateProfileInput) {
  await prisma.user.update({
    where: { id: userId },
    data: {
      ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
      ...(input.phone !== undefined ? { phone: input.phone } : {}),
      ...(input.defaultAddress !== undefined ? { defaultAddress: input.defaultAddress } : {}),
      ...(input.defaultLat !== undefined ? { defaultLat: input.defaultLat } : {}),
      ...(input.defaultLng !== undefined ? { defaultLng: input.defaultLng } : {}),
      ...(input.showPublicBadges !== undefined ? { showPublicBadges: input.showPublicBadges } : {}),
      ...(input.featuredBadgeIds !== undefined ? { featuredBadgeIds: input.featuredBadgeIds } : {}),
    },
  });

  return getUserWithBalance(userId);
}

export async function updateUserPassword(userId: string, input: UpdatePasswordInput): Promise<void> {
  const account = await prisma.user.findUnique({ where: { id: userId } });
  if (!account) {
    throw new AppError(404, 'USER_NOT_FOUND', 'Akun pengguna tidak ditemukan');
  }

  const isMatch = await bcrypt.compare(input.currentPassword, account.passwordHash);
  if (!isMatch) {
    throw new AppError(400, 'INVALID_CURRENT_PASSWORD', 'Password saat ini tidak sesuai');
  }

  const newHash = await bcrypt.hash(input.newPassword, 10);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { passwordHash: newHash },
    }),
    prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);
}

function computeCollectorRadar(params: {
  averageRating: number | null;
  totalReviews: number;
  onTimeRate: number;
  completionRate: number;
  completedCount: number;
  declinedCount: number;
  totalWeightKg: number;
  topTags: Array<{ tag: string; count: number }>;
}) {
  const hasReviews = params.totalReviews > 0 && params.averageRating !== null;
  const ratingPct = hasReviews ? Math.round((params.averageRating! / 5) * 100) : 0;
  const tagMap = new Map(params.topTags.map((t) => [t.tag.toLowerCase(), t.count]));

  const countTagHits = (keywords: string[]) => {
    let hits = 0;
    for (const [tag, count] of tagMap.entries()) {
      if (keywords.some((k) => tag.includes(k))) hits += count;
    }
    return hits;
  };

  const tagRatioPct = (hits: number) =>
    hasReviews ? Math.min(100, Math.round((hits / params.totalReviews) * 100)) : 0;
  const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));

  const speedHits = countTagHits(['cepat', 'tepat']);
  const accuracyHits = countTagHits(['akurat', 'timbang', 'transparan', 'jujur']);
  const friendlyHits = countTagHits(['ramah', 'sopan', 'komunikatif']);
  const neatHits = countTagHits(['rapi', 'bersih']);
  const ratingText = hasReviews ? `Rating ${params.averageRating}/5` : 'Belum ada ulasan';

  return [
    {
      key: 'speed',
      label: 'Kecepatan',
      value:
        params.completedCount === 0
          ? 0
          : hasReviews
            ? clamp(params.onTimeRate * 0.65 + tagRatioPct(speedHits) * 0.35)
            : clamp(params.onTimeRate * 0.7),
      detail: `${params.onTimeRate}% tepat waktu · ${speedHits} apresiasi cepat/tepat waktu`,
    },
    {
      key: 'accuracy',
      label: 'Ketepatan',
      value:
        params.completedCount === 0
          ? 0
          : hasReviews
            ? clamp(params.completionRate * 0.6 + tagRatioPct(accuracyHits) * 0.4)
            : clamp(params.completionRate * 0.7),
      detail: `${params.completionRate}% selesai · ${accuracyHits} apresiasi timbangan akurat`,
    },
    {
      key: 'friendliness',
      label: 'Keramahan',
      value: hasReviews ? clamp(ratingPct * 0.65 + tagRatioPct(friendlyHits) * 0.35) : 0,
      detail: `${ratingText} · ${friendlyHits} apresiasi ramah/komunikatif`,
    },
    {
      key: 'neatness',
      label: 'Kerapian',
      value: hasReviews ? clamp(ratingPct * 0.65 + tagRatioPct(neatHits) * 0.35) : 0,
      detail: `${ratingText} · ${neatHits} apresiasi rapi & bersih`,
    },
    {
      key: 'consistency',
      label: 'Konsistensi',
      value:
        params.completedCount === 0
          ? 0
          : clamp(params.completionRate * 0.65 + Math.min(35, params.completedCount * 5)),
      detail: `${params.completedCount} jemputan selesai · ${params.declinedCount} dikembalikan`,
    },
    {
      key: 'impact',
      label: 'Dampak Berat',
      value: params.totalWeightKg <= 0 ? 0 : clamp((params.totalWeightKg / 120) * 100),
      detail: `Total ${params.totalWeightKg.toFixed(1)} kg limbah berhasil diangkut`,
    },
  ];
}

export async function getPublicUserProfile(targetUserId: string, viewerId: string) {
  const target = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: {
      id: true,
      fullName: true,
      role: true,
      createdAt: true,
      showPublicBadges: true,
      featuredBadgeIds: true,
      baseDropPoint: { select: { name: true } },
    },
  });

  if (!target || target.role === Role.ADMIN) {
    throw new AppError(404, 'USER_NOT_FOUND', 'Profil publik tidak ditemukan');
  }

  const isSelf = target.id === viewerId;

  if (target.role === Role.COLLECTOR) {
    const [reputation, weightAgg] = await Promise.all([
      getCollectorReputation(target.id),
      prisma.order.aggregate({
        where: { collectorId: target.id, status: OrderStatus.COMPLETED },
        _sum: { totalActualWeightKg: true },
      }),
    ]);

    const totalWeightKg = Math.round(Number(weightAgg._sum.totalActualWeightKg ?? 0) * 10) / 10;
    const radarMetrics = computeCollectorRadar({
      averageRating: reputation.averageRating,
      totalReviews: reputation.totalReviews,
      onTimeRate: reputation.onTimeRate,
      completionRate: reputation.completionRate,
      completedCount: reputation.completedCount,
      declinedCount: reputation.declinedCount,
      totalWeightKg,
      topTags: reputation.topTags,
    });

    return {
      id: target.id,
      fullName: target.fullName,
      role: target.role,
      memberSince: target.createdAt,
      isSelf,
      baseDropPointName: target.baseDropPoint?.name ?? 'Hub Kota Bandung',
      completedOrders: reputation.completedCount,
      totalWeightKg,
      averageRating: reputation.averageRating,
      totalReviews: reputation.totalReviews,
      onTimeRate: reputation.onTimeRate,
      completionRate: reputation.completionRate,
      topTags: reputation.topTags,
      radarMetrics,
    };
  }

  // Citizen public profile
  const [impactAgg, achievements] = await Promise.all([
    prisma.order.aggregate({
      where: { userId: target.id, status: OrderStatus.COMPLETED },
      _sum: { totalActualWeightKg: true, totalCo2SavedKg: true },
      _count: { _all: true },
    }),
    getWalletAchievements(target.id),
  ]);

  const totalWeightKg = Math.round(Number(impactAgg._sum.totalActualWeightKg ?? 0) * 10) / 10;
  const totalCo2Kg = Math.round(Number(impactAgg._sum.totalCo2SavedKg ?? 0) * 10) / 10;

  const unlockedBadges = achievements.badges.filter((b) => b.unlocked);
  const featuredSet = new Set(target.featuredBadgeIds);
  const selectedFeatured = unlockedBadges.filter((b) => featuredSet.has(b.id));
  // Strictly show up to 3 featured badges on public profile (or top 3 unlocked if user hasn't picked)
  const publicBadges =
    target.showPublicBadges
      ? (selectedFeatured.length > 0 ? selectedFeatured : unlockedBadges).slice(0, 3)
      : [];

  return {
    id: target.id,
    fullName: target.fullName,
    role: target.role,
    memberSince: target.createdAt,
    isSelf,
    totalWeightKg,
    totalCo2Kg,
    completedOrders: impactAgg._count._all,
    showPublicBadges: target.showPublicBadges,
    featuredBadgeIds: target.featuredBadgeIds,
    unlockedBadgesCount: achievements.unlockedCount,
    totalBadges: achievements.totalBadges,
    badges: publicBadges,
  };
}
