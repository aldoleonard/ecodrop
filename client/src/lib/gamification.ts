export interface CitizenEcoTier {
  name: string;
  level: number;
  totalLevels: number;
  minKg: number;
  bonusPercent: number;
  perkLabel: string;
  description: string;
  nextTierName: string | null;
  nextThresholdKg: number | null;
  remainingKg: number;
  progressPercent: number;
}

export const CITIZEN_TIERS = [
  {
    name: 'Perintis',
    minKg: 0,
    bonusPercent: 0,
    perkLabel: 'Akses penuh setor & reward',
    description: 'Langkah awal mulai memilah dan menyetor limbah rumah tangga secara rutin.',
  },
  {
    name: 'Kontributor',
    minKg: 10,
    bonusPercent: 5,
    perkLabel: 'Bonus +5% Eco-Points tiap setoran',
    description: 'Konsisten mendaur ulang minimal 10 kg limbah terverifikasi di Bandung.',
  },
  {
    name: 'Penggerak',
    minKg: 30,
    bonusPercent: 10,
    perkLabel: 'Bonus +10% Eco-Points tiap setoran',
    description: 'Kontributor aktif yang membantu menekan puluhan kilogram emisi CO₂e.',
  },
  {
    name: 'Pelopor Bandung',
    minKg: 75,
    bonusPercent: 15,
    perkLabel: 'Bonus +15% Eco-Points · Tanda Pelopor',
    description: 'Tingkat tertinggi warga EcoDrop dengan dampak sirkular nyata bagi kota.',
  },
] as const;

export function getCitizenEcoTier(totalWeightKg: number): CitizenEcoTier {
  const safeKg = Math.max(0, Number.isFinite(totalWeightKg) ? totalWeightKg : 0);

  let idx = 0;
  for (let i = CITIZEN_TIERS.length - 1; i >= 0; i -= 1) {
    if (safeKg >= CITIZEN_TIERS[i].minKg) {
      idx = i;
      break;
    }
  }

  const current = CITIZEN_TIERS[idx];
  const next = CITIZEN_TIERS[idx + 1] ?? null;

  if (!next) {
    return {
      name: current.name,
      level: idx + 1,
      totalLevels: CITIZEN_TIERS.length,
      minKg: current.minKg,
      bonusPercent: current.bonusPercent,
      perkLabel: current.perkLabel,
      description: current.description,
      nextTierName: null,
      nextThresholdKg: null,
      remainingKg: 0,
      progressPercent: 100,
    };
  }

  const span = next.minKg - current.minKg;
  const gained = safeKg - current.minKg;
  const progressPercent = Math.min(100, Math.max(0, Math.round((gained / span) * 100)));
  const remainingKg = Math.max(0, Math.round((next.minKg - safeKg) * 10) / 10);

  return {
    name: current.name,
    level: idx + 1,
    totalLevels: CITIZEN_TIERS.length,
    minKg: current.minKg,
    bonusPercent: current.bonusPercent,
    perkLabel: current.perkLabel,
    description: current.description,
    nextTierName: next.name,
    nextThresholdKg: next.minKg,
    remainingKg,
    progressPercent,
  };
}

export interface CollectorShiftProgress {
  rankName: string;
  shiftTarget: number;
  completedCount: number;
  shiftPercent: number;
  targetReached: boolean;
  nextRankName: string | null;
  remainingKgToNextRank: number;
}

export const COLLECTOR_RANKS = [
  {
    name: 'Kurir Lapangan',
    minKg: 0,
    description: 'Kurir aktif penjemputan dan verifikasi Drop-Point di Kota Bandung.',
  },
  {
    name: 'Kurir Andalan',
    minKg: 25,
    description: 'Telah mengumpulkan dan menimbang minimal 25 kg limbah terverifikasi.',
  },
  {
    name: 'Kapten Rute Bandung',
    minKg: 100,
    description: 'Peringkat tertinggi kurir dengan kontribusi 100 kg+ limbah terdaur ulang.',
  },
] as const;

export const COLLECTOR_SHIFT_TARGET = 5;

export function getCollectorShiftProgress(
  completedCount: number,
  totalWeighedKg: number
): CollectorShiftProgress {
  const safeKg = Math.max(0, Number.isFinite(totalWeighedKg) ? totalWeighedKg : 0);
  const safeCompleted = Math.max(0, completedCount);

  let idx = 0;
  for (let i = COLLECTOR_RANKS.length - 1; i >= 0; i -= 1) {
    if (safeKg >= COLLECTOR_RANKS[i].minKg) {
      idx = i;
      break;
    }
  }

  const current = COLLECTOR_RANKS[idx];
  const next = COLLECTOR_RANKS[idx + 1] ?? null;

  return {
    rankName: current.name,
    shiftTarget: COLLECTOR_SHIFT_TARGET,
    completedCount: safeCompleted,
    shiftPercent: Math.min(100, Math.round((safeCompleted / COLLECTOR_SHIFT_TARGET) * 100)),
    targetReached: safeCompleted >= COLLECTOR_SHIFT_TARGET,
    nextRankName: next ? next.name : null,
    remainingKgToNextRank: next ? Math.max(0, Math.round((next.minKg - safeKg) * 10) / 10) : 0,
  };
}
