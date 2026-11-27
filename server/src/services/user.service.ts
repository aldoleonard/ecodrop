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
  const ratingScore = params.averageRating ? Math.round((params.averageRating / 5) * 100) : 78;
  const tagMap = new Map(params.topTags.map((t) => [t.tag.toLowerCase(), t.count]));
  const totalRev = Math.max(1, params.totalReviews);

  const countTagHits = (keywords: string[]) => {
    let hits = 0;
    for (const [tag, count] of tagMap.entries()) {
      if (keywords.some((k) => tag.includes(k))) hits += count;
    }
    return hits;
  };

  const hasTagBoost = (hits: number) => Math.min(18, Math.round((hits / totalRev) * 18));
  const clamp = (v: number) => Math.max(15, Math.min(100, Math.round(v)));

  const speedHits = countTagHits(['cepat', 'tepat']);
  const accuracyHits = countTagHits(['akurat', 'timbang', 'transparan', 'jujur']);
  const friendlyHits = countTagHits(['ramah', 'sopan', 'komunikatif']);
  const neatHits = countTagHits(['rapi', 'bersih']);
  const ratingText = params.averageRating !== null ? `Rating ${params.averageRating}/5` : 'Belum ada ulasan';

  return [
    {
      key: 'speed',
      label: 'Kecepatan',
      value: clamp(params.onTimeRate * 0.72 + ratingScore * 0.28 + hasTagBoost(speedHits)),
      detail: `${params.onTimeRate}% tepat waktu · ${speedHits} apresiasi cepat/tepat waktu`,
    },
    {
      key: 'accuracy',
      label: 'Ketepatan',
      value: clamp(ratingScore * 0.78 + params.completionRate * 0.22 + hasTagBoost(accuracyHits)),
      detail: `${params.completionRate}% selesai · ${accuracyHits} apresiasi timbangan akurat`,
    },
    {
      key: 'friendliness',
      label: 'Keramahan',
      value: clamp(ratingScore * 0.85 + 10 + hasTagBoost(friendlyHits)),
      detail: `${ratingText} · ${friendlyHits} apresiasi ramah/komunikatif`,
    },
    {
      key: 'neatness',
      label: 'Kerapian',
      value: clamp(ratingScore * 0.8 + params.completionRate * 0.15 + hasTagBoost(neatHits)),
      detail: `${ratingText} · ${neatHits} apresiasi rapi & bersih`,
    },
    {
      key: 'consistency',
      label: 'Konsistensi',
      value: clamp(params.completionRate * 0.65 + Math.min(35, params.completedCount * 5)),
      detail: `${params.completedCount} jemputan selesai · ${params.declinedCount} dikembalikan`,
    },
    {
      key: 'impact',
      label: 'Dampak Berat',
      value: clamp(20 + Math.min(80, Math.round((params.totalWeightKg / 120) * 80))),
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
