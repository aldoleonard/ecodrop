import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  Gift,
  Loader2,
  Lock,
  Target,
  Trophy,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { CITIZEN_TIERS, getCitizenEcoTier } from '@/lib/gamification';
import { cn, formatKg, formatPoints } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { useRealtimeStore } from '@/stores/realtime.store';
import { ApiSuccessResponse } from '@/types/auth';
import { CommunityLeaderboardDto } from '@/types/order';
import { WalletAchievementsDto, WalletSummary } from '@/types/wallet';

export function AchievementsPage() {
  const setUser = useAuthStore((s) => s.setUser);
  const lastWalletEventAt = useRealtimeStore((s) => s.lastWalletEventAt);
  const lastOrderEventAt = useRealtimeStore((s) => s.lastOrderEventAt);

  const [summary, setSummary] = useState<WalletSummary | null>(null);
  const [achievements, setAchievements] = useState<WalletAchievementsDto | null>(null);
  const [leaderboard, setLeaderboard] = useState<CommunityLeaderboardDto | null>(null);
  const [claimingChallenge, setClaimingChallenge] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const [sumRes, achRes, lbRes] = await Promise.all([
        api.get<ApiSuccessResponse<WalletSummary>>('/wallet/summary'),
        api.get<ApiSuccessResponse<WalletAchievementsDto>>('/wallet/achievements'),
        api.get<ApiSuccessResponse<CommunityLeaderboardDto>>('/orders/leaderboard'),
      ]);
      setSummary(sumRes.data.data);
      setAchievements(achRes.data.data);
      setLeaderboard(lbRes.data.data);
      const currentUser = useAuthStore.getState().user;
      if (currentUser && currentUser.pointsBalance !== sumRes.data.data.pointsBalance) {
        setUser({ ...currentUser, pointsBalance: sumRes.data.data.pointsBalance });
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat data pencapaian'));
    } finally {
      setLoading(false);
    }
  }, [setUser]);

  useEffect(() => {
    void loadData();
  }, [loadData, lastWalletEventAt, lastOrderEventAt]);

  async function handleClaimChallenge() {
    if (claimingChallenge) return;
    setClaimingChallenge(true);
    try {
      await api.post('/wallet/challenge/claim');
      toast.success('Bonus +150 PTS Tantangan Bulanan masuk ke Eco-Wallet!');
      await loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal mengklaim bonus tantangan bulanan'));
    } finally {
      setClaimingChallenge(false);
    }
  }

  const ecoTier = useMemo(
    () => getCitizenEcoTier(summary?.totalWeightKg ?? 0),
    [summary?.totalWeightKg]
  );

  return (
    <div className="space-y-6">
      {/* Editorial Header + Inline Gamification Summary */}
      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-sm font-medium text-muted-foreground">
            Pencapaian &amp; Tier · Kota Bandung
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground sm:text-[32px]">
            Progres Kontribusi Anda
          </h1>
        </div>

        <div className="grid grid-cols-3 gap-4 border-t border-border/80 pt-4 sm:flex sm:items-center sm:gap-9 lg:border-t-0 lg:pt-0">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Eco-Tier aktif</p>
            <p className="mt-1 font-display text-xl font-bold tracking-tight text-[#155E63] sm:text-2xl">
              {ecoTier.name}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Lencana terbuka</p>
            <p className="tabular-data mt-1 font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {achievements ? `${achievements.unlockedCount}/${achievements.totalBadges}` : '-'}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Peringkat Bandung</p>
            <p className="tabular-data mt-1 font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {leaderboard?.myRank ? `#${leaderboard.myRank.rank}` : '-'}
            </p>
          </div>
        </div>
      </div>

      {loading && !summary ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12" aria-busy="true">
          <Skeleton className="ios-card h-80 lg:col-span-5" />
          <Skeleton className="ios-card h-80 lg:col-span-7" />
          <Skeleton className="ios-card h-72 lg:col-span-5" />
          <Skeleton className="ios-card h-72 lg:col-span-7" />
        </div>
      ) : (
        <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
          {/* Row 1 Left (5 cols): Deep Charcoal Current Eco-Tier Anchor Card */}
          <div className="ios-card dark-surface flex flex-col justify-between gap-5 bg-[#18181B] p-6 text-white lg:col-span-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#94D2D6]">
                  Level {ecoTier.level} dari {ecoTier.totalLevels}
                </p>
                <h2 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-white">
                  {ecoTier.name}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
                  {ecoTier.nextTierName
                    ? `Setor ${formatKg(ecoTier.remainingKg, 1)} lagi untuk naik ke tingkat ${ecoTier.nextTierName}.`
                    : 'Anda telah mencapai tingkat tertinggi kontributor daur ulang Kota Bandung.'}
                </p>
              </div>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-white/10 text-[#94D2D6]">
                <Award className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>

            <div className="ios-subcard space-y-2.5 bg-white/[0.07] p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-300">
                  {ecoTier.nextTierName ? `Menuju ${ecoTier.nextTierName}` : 'Progres maksimal'}
                </span>
                <span className="tabular-data font-bold text-[#94D2D6]">
                  {ecoTier.progressPercent}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-[#94D2D6] transition-[width] duration-300"
                  style={{ width: `${ecoTier.progressPercent}%` }}
                />
              </div>
              <div className="flex items-center justify-between pt-1 text-[11px] text-zinc-400">
                <span>Total terverifikasi: {formatKg(summary?.totalWeightKg ?? 0, 1)}</span>
                <span>{(summary?.totalCo2Kg ?? 0).toFixed(1)} kg CO₂e</span>
              </div>
            </div>

            {leaderboard?.myRank && (
              <div className="ios-subcard flex items-center justify-between bg-white/[0.07] px-4 py-3 text-xs">
                <span className="inline-flex items-center gap-2 text-zinc-300">
                  <Trophy className="h-3.5 w-3.5 text-[#94D2D6]" aria-hidden="true" />
                  <span>Posisi Papan Peringkat Bandung</span>
                </span>
                <span className="tabular-data font-display text-sm font-bold text-white">
                  #{leaderboard.myRank.rank}
                </span>
              </div>
            )}
          </div>

          {/* Row 1 Right (7 cols): All 4 Eco-Tier Levels (3-state visual hierarchy) */}
          <Card className="flex flex-col lg:col-span-7">
            <CardHeader className="pb-4">
              <CardTitle>Tingkatan Eco-Tier Warga</CardTitle>
              <CardDescription>
                Naik otomatis berdasarkan akumulasi berat limbah daur ulang terverifikasi Anda.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
              {CITIZEN_TIERS.map((tier, idx) => {
                const isCurrent = ecoTier.level === idx + 1;
                const isUnlocked = (summary?.totalWeightKg ?? 0) >= tier.minKg;
                const isCompleted = isUnlocked && !isCurrent;

                return (
                  <div
                    key={tier.name}
                    className={cn(
                      'ios-subcard flex flex-col justify-between gap-3 p-4',
                      isCurrent
                        ? 'bg-[#E9F4F4] ring-1 ring-inset ring-[#155E63]/30'
                        : isCompleted
                          ? 'border border-border bg-card'
                          : 'border border-dashed border-border bg-background/60 opacity-75'
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-display text-sm font-bold text-foreground">
                          Level {idx + 1} · {tier.name}
                        </span>
                        {isCurrent && (
                          <span className="whitespace-nowrap rounded-full bg-[#155E63] px-2 py-0.5 text-[10px] font-semibold text-white">
                            Tier Anda
                          </span>
                        )}
                        {isCompleted && (
                          <span className="whitespace-nowrap rounded-full bg-background px-2 py-0.5 text-[10px] font-semibold text-[#155E63]">
                            Terlewati
                          </span>
                        )}
                      </div>
                      {isUnlocked ? (
                        <span
                          className={cn(
                            'flex h-5 w-5 shrink-0 items-center justify-center rounded-full',
                            isCurrent
                              ? 'bg-[#155E63] text-white'
                              : 'bg-[#E9F4F4] text-[#155E63]'
                          )}
                        >
                          <Check className="h-3 w-3" aria-hidden="true" />
                        </span>
                      ) : (
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-card text-muted-foreground">
                          <Lock className="h-3 w-3" aria-hidden="true" />
                        </span>
                      )}
                    </div>

                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {tier.description}
                    </p>

                    <p className="tabular-data text-xs font-bold text-[#155E63]">
                      Syarat: {tier.minKg === 0 ? '0 kg (awal)' : `Minimal ${tier.minKg} kg`}
                    </p>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          {/* Row 2 Left (5 cols): Monthly Challenge (+150 PTS) */}
          {achievements && (
            <>
              <Card className="flex flex-col lg:col-span-5">
                <CardHeader className="pb-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <CardTitle>{achievements.monthlyChallenge.title}</CardTitle>
                      <CardDescription>{achievements.monthlyChallenge.description}</CardDescription>
                    </div>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-[#E9F4F4] text-[#155E63]">
                      <Target className="h-5 w-5" aria-hidden="true" />
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col gap-3">
                  <div className="ios-subcard flex flex-1 flex-col justify-between gap-3 bg-background p-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-muted-foreground">
                          Progres kategori bulan ini
                        </span>
                        <span className="tabular-data font-bold text-foreground">
                          {Math.min(
                            achievements.monthlyChallenge.progressCount,
                            achievements.monthlyChallenge.targetCategories
                          )}
                          /{achievements.monthlyChallenge.targetCategories} kategori
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-border/80">
                        <div
                          className="h-full rounded-full bg-[#155E63] transition-[width] duration-300"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.round(
                                (achievements.monthlyChallenge.progressCount /
                                  achievements.monthlyChallenge.targetCategories) *
                                  100
                              )
                            )}%`,
                          }}
                        />
                      </div>
                    </div>

                    {achievements.monthlyChallenge.completedCategories.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {achievements.monthlyChallenge.completedCategories.map((cat) => (
                          <span
                            key={cat}
                            className="rounded-full bg-card px-2.5 py-0.5 text-[11px] font-medium text-foreground"
                          >
                            {cat}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        Belum ada setoran terverifikasi di bulan ini.
                      </p>
                    )}
                  </div>

                  <div className="ios-subcard flex items-center justify-between bg-background px-4 py-3 text-xs">
                    <span className="font-medium text-muted-foreground">Hadiah tantangan</span>
                    <span className="tabular-data font-display text-sm font-bold text-[#155E63]">
                      +{formatPoints(achievements.monthlyChallenge.rewardPoints)}
                    </span>
                  </div>

                  {achievements.monthlyChallenge.claimed ? (
                    <div className="ios-subcard flex min-h-[44px] items-center justify-center gap-2 bg-[#E9F4F4] px-4 text-xs font-semibold text-[#155E63]">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      <span>Bonus Bulan Ini Sudah Diklaim</span>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      size="lg"
                      onClick={() => void handleClaimChallenge()}
                      disabled={!achievements.monthlyChallenge.canClaim || claimingChallenge}
                      className="w-full"
                    >
                      {claimingChallenge ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Gift className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>
                        {achievements.monthlyChallenge.canClaim
                          ? `Klaim Bonus +${formatPoints(achievements.monthlyChallenge.rewardPoints)}`
                          : `Setor ${achievements.monthlyChallenge.targetCategories - achievements.monthlyChallenge.progressCount} Kategori Lagi`}
                      </span>
                    </Button>
                  )}
                </CardContent>
              </Card>

              {/* Row 2 Right (7 cols): 6 Milestone Badges */}
              <Card className="flex flex-col lg:col-span-7">
                <CardHeader className="pb-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <CardTitle>
                        Lencana Pencapaian{' '}
                        <span className="tabular-data ml-1 text-sm font-medium text-muted-foreground">
                          ({achievements.unlockedCount}/{achievements.totalBadges})
                        </span>
                      </CardTitle>
                      <CardDescription>
                        Terbuka otomatis dari riwayat setoran dan dampak lingkungan terverifikasi Anda.
                      </CardDescription>
                    </div>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-background text-foreground">
                      <Award className="h-5 w-5" aria-hidden="true" />
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
                  {achievements.badges.map((badge) => (
                    <div
                      key={badge.id}
                      className={cn(
                        'ios-subcard flex items-start gap-3 p-4 transition-colors',
                        badge.unlocked
                          ? 'bg-[#E9F4F4] ring-1 ring-inset ring-[#155E63]/25'
                          : 'border border-dashed border-border bg-background/60 opacity-80'
                      )}
                    >
                      <span
                        className={cn(
                          'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full',
                          badge.unlocked
                            ? 'bg-[#155E63] text-white'
                            : 'bg-card text-muted-foreground'
                        )}
                      >
                        {badge.unlocked ? (
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-sm font-bold text-foreground">{badge.title}</p>
                          <span
                            className={cn(
                              'tabular-data shrink-0 whitespace-nowrap text-[11px] font-semibold',
                              badge.unlocked ? 'text-[#155E63]' : 'text-muted-foreground'
                            )}
                          >
                            {badge.progressText}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                          {badge.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </>
          )}
        </div>
      )}
    </div>
  );
}
