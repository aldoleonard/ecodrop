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
  const tagMap = new Map(params.topTags.map((t) => [t.tag.toLowerCase(), t.count]));

  const countTagHits = (keywords: string[]) => {
    let hits = 0;
    for (const [tag, count] of tagMap.entries()) {
      if (keywords.some((k) => tag.includes(k))) hits += count;
    }
    return hits;
  };

  const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
  // Star rating supplies up to 80% baseline so couriers are not penalized with 0% when citizens omit optional tags; tags add up to +20% boost.
  const ratingBaseline = hasReviews ? (params.averageRating! / 5) * 80 : 0;
  const serviceAxisScore = (hits: number) =>
    hasReviews ? clamp(ratingBaseline + (hits / params.totalReviews) * 20) : 0;

  const speedHits = countTagHits(['cepat', 'tepat']);
  const accuracyHits = countTagHits(['akurat', 'timbang', 'transparan', 'jujur']);
  const friendlyHits = countTagHits(['ramah', 'sopan', 'komunikatif']);
  const neatHits = countTagHits(['rapi', 'bersih']);
  const ratingLabel = hasReviews ? `${params.averageRating!.toFixed(1)}/5` : '';

  return [
    {
      key: 'speed',
      label: 'Kecepatan',
      value: serviceAxisScore(speedHits),
      detail: hasReviews
        ? `Rating ${ratingLabel} · ${speedHits}/${params.totalReviews} apresiasi cepat/tepat waktu`
        : 'Belum ada ulasan · 0 apresiasi cepat/tepat waktu',
    },
    {
      key: 'accuracy',
      label: 'Ketepatan',
      value: serviceAxisScore(accuracyHits),
      detail: hasReviews
        ? `Rating ${ratingLabel} · ${accuracyHits}/${params.totalReviews} apresiasi timbangan akurat`
        : 'Belum ada ulasan · 0 apresiasi timbangan akurat',
    },
    {
      key: 'friendliness',
      label: 'Keramahan',
      value: serviceAxisScore(friendlyHits),
      detail: hasReviews
        ? `Rating ${ratingLabel} · ${friendlyHits}/${params.totalReviews} apresiasi ramah/komunikatif`
        : 'Belum ada ulasan · 0 apresiasi ramah/komunikatif',
    },
    {
      key: 'neatness',
      label: 'Kerapian',
      value: serviceAxisScore(neatHits),
      detail: hasReviews
        ? `Rating ${ratingLabel} · ${neatHits}/${params.totalReviews} apresiasi rapi & bersih`
        : 'Belum ada ulasan · 0 apresiasi rapi & bersih',
    },
    {
      key: 'consistency',
      label: 'Konsistensi',
      value: params.completedCount === 0 ? 0 : clamp(params.completionRate),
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

function computeCollectorBadges(params: {
  completedOrders: number;
  totalWeightKg: number;
  averageRating: number | null;
  totalReviews: number;
  onTimeRate: number;
  completionRate: number;
}) {
  const { completedOrders, totalWeightKg, averageRating, totalReviews, onTimeRate, completionRate } = params;
  const pct = (cur: number, target: number) => Math.max(0, Math.min(100, Math.round((cur / target) * 100)));

  const fastUnlocked = onTimeRate >= 85 && completedOrders >= 3;
  const starUnlocked = averageRating !== null && averageRating >= 4.5 && totalReviews >= 1;
  const reliableUnlocked = completionRate >= 95 && completedOrders >= 3;

  return [
    {
      id: 'courier-first',
      title: 'Jemputan Pertama',
      description: 'Menyelesaikan minimal 1 penjemputan atau verifikasi setor mandiri.',
      unlocked: completedOrders >= 1,
      progressText: `${Math.min(completedOrders, 1)}/1 tugas`,
      progressPct: pct(completedOrders, 1),
    },
    {
      id: 'courier-routine',
      title: 'Rutin 5x Tugas',
      description: 'Menuntaskan minimal 5 tugas penjemputan atau verifikasi secara konsisten.',
      unlocked: completedOrders >= 5,
      progressText: `${Math.min(completedOrders, 5)}/5 tugas`,
      progressPct: pct(completedOrders, 5),
    },
    {
      id: 'courier-veteran',
      title: 'Veteran 15x Tugas',
      description: 'Menjaga konsistensi operasional lapangan hingga 15 tugas selesai.',
      unlocked: completedOrders >= 15,
      progressText: `${Math.min(completedOrders, 15)}/15 tugas`,
      progressPct: pct(completedOrders, 15),
    },
    {
      id: 'courier-fast',
      title: 'Tepat Waktu',
      description: 'Menjaga ketepatan jadwal minimal 85% dari minimal 3 tugas selesai.',
      unlocked: fastUnlocked,
      progressText: fastUnlocked ? `${onTimeRate}% tepat waktu` : `${onTimeRate}% / 85% (${Math.min(completedOrders, 3)}/3)`,
      progressPct: fastUnlocked ? 100 : Math.min(99, Math.round((Math.min(completedOrders, 3) / 3) * 50 + (Math.min(onTimeRate, 85) / 85) * 50)),
    },
    {
      id: 'courier-star',
      title: 'Kurir Bintang 5',
      description: 'Meraih rating rata-rata minimal 4,5 dari ulasan warga Bandung.',
      unlocked: starUnlocked,
      progressText: averageRating !== null ? `Rating ${averageRating}/5` : '0/1 ulasan',
      progressPct: starUnlocked ? 100 : averageRating !== null ? Math.min(99, pct(averageRating, 4.5)) : 0,
    },
    {
      id: 'courier-loved',
      title: 'Favorit Warga',
      description: 'Mengumpulkan minimal 5 ulasan dan apresiasi dari warga Bandung.',
      unlocked: totalReviews >= 5,
      progressText: `${Math.min(totalReviews, 5)}/5 ulasan`,
      progressPct: pct(totalReviews, 5),
    },
    {
      id: 'courier-25kg',
      title: 'Angkut 25 kg',
      description: 'Mengangkut dan menimbang minimal 25 kg limbah terpilah warga.',
      unlocked: totalWeightKg >= 25,
      progressText: `${Math.min(totalWeightKg, 25).toFixed(1)}/25 kg`,
      progressPct: pct(totalWeightKg, 25),
    },
    {
      id: 'courier-heavy',
      title: 'Pejuang 100 kg',
      description: 'Berhasil mengangkut dan menimbang minimal 100 kg limbah terpilah Bandung.',
      unlocked: totalWeightKg >= 100,
      progressText: `${Math.min(totalWeightKg, 100).toFixed(1)}/100 kg`,
      progressPct: pct(totalWeightKg, 100),
    },
    {
      id: 'courier-reliable',
      title: 'Andalan Rute',
      description: 'Menjaga tingkat penyelesaian tugas minimal 95% dari minimal 3 tugas.',
      unlocked: reliableUnlocked,
      progressText: reliableUnlocked ? `${completionRate}% selesai` : `${completionRate}% / 95% (${Math.min(completedOrders, 3)}/3)`,
      progressPct: reliableUnlocked ? 100 : Math.min(99, Math.round((Math.min(completedOrders, 3) / 3) * 50 + (Math.min(completionRate, 95) / 95) * 50)),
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

    const allBadges = computeCollectorBadges({
      completedOrders: reputation.completedCount,
      totalWeightKg,
      averageRating: reputation.averageRating,
      totalReviews: reputation.totalReviews,
      onTimeRate: reputation.onTimeRate,
      completionRate: reputation.completionRate,
    });
    const unlockedBadges = allBadges.filter((b) => b.unlocked);
    const featuredSet = new Set(target.featuredBadgeIds);
    const selectedFeatured = unlockedBadges.filter((b) => featuredSet.has(b.id));
    const publicBadges = target.showPublicBadges
      ? (selectedFeatured.length > 0 ? selectedFeatured : unlockedBadges).slice(0, 3)
      : [];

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
      showPublicBadges: target.showPublicBadges,
      featuredBadgeIds: target.featuredBadgeIds,
      unlockedBadgesCount: unlockedBadges.length,
      totalBadges: allBadges.length,
      badges: publicBadges,
      allBadges: isSelf ? allBadges : undefined,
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
