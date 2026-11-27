import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronRight,
  EyeOff,
  Gift,
  Loader2,
  Lock,
  Settings2,
  Sparkles,
  Star,
  Target,
  Truck,
  Users,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  BadgeIllustration,
  TierEmblem,
} from '@/components/gamification/GamificationArtwork';
import { PublicProfileModal } from '@/components/gamification/PublicProfileModal';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SelectDropdown } from '@/components/ui/select-dropdown';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { CITIZEN_TIERS, getCitizenEcoTier } from '@/lib/gamification';
import { cn, formatKg, formatPoints } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { useRealtimeStore } from '@/stores/realtime.store';
import { ApiSuccessResponse } from '@/types/auth';
import { CommunityLeaderboardDto, PublicUserProfileDto } from '@/types/order';
import { WalletAchievementsDto, WalletSummary } from '@/types/wallet';

type MainTab = 'profile' | 'badges' | 'leaderboard';

export function AchievementsPage() {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const lastWalletEventAt = useRealtimeStore((s) => s.lastWalletEventAt);
  const lastOrderEventAt = useRealtimeStore((s) => s.lastOrderEventAt);
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = ((): MainTab => {
    const t = searchParams.get('tab');
    if (t === 'badges' || t === 'leaderboard') return t;
    return 'profile';
  })();

  const [activeTab, setActiveTab] = useState<MainTab>(initialTab);
  const [summary, setSummary] = useState<WalletSummary | null>(null);
  const [achievements, setAchievements] = useState<WalletAchievementsDto | null>(null);
  const [leaderboard, setLeaderboard] = useState<CommunityLeaderboardDto | null>(null);
  const [lbTab, setLbTab] = useState<'citizens' | 'collectors'>('citizens');
  const [lbCategory, setLbCategory] = useState('');
  const [lbPeriod, setLbPeriod] = useState<'all' | 'month'>('all');
  const [lbLoading, setLbLoading] = useState(false);

  const [claimingChallenge, setClaimingChallenge] = useState(false);
  const [loading, setLoading] = useState(true);

  const [activeProfile, setActiveProfile] = useState<PublicUserProfileDto | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  function switchTab(next: MainTab) {
    setActiveTab(next);
    setSearchParams(next === 'profile' ? {} : { tab: next }, { replace: true });
  }

  const loadCoreData = useCallback(async () => {
    try {
      const [sumRes, achRes] = await Promise.all([
        api.get<ApiSuccessResponse<WalletSummary>>('/wallet/summary'),
        api.get<ApiSuccessResponse<WalletAchievementsDto>>('/wallet/achievements'),
      ]);
      setSummary(sumRes.data.data);
      setAchievements(achRes.data.data);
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

  const loadLeaderboard = useCallback(async () => {
    setLbLoading(true);
    try {
      const res = await api.get<ApiSuccessResponse<CommunityLeaderboardDto>>('/orders/leaderboard', {
        params: {
          period: lbPeriod,
          ...(lbCategory ? { categoryId: lbCategory } : {}),
        },
      });
      setLeaderboard(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat papan peringkat'));
    } finally {
      setLbLoading(false);
    }
  }, [lbCategory, lbPeriod]);

  useEffect(() => {
    void loadCoreData();
  }, [loadCoreData, lastWalletEventAt, lastOrderEventAt]);

  useEffect(() => {
    void loadLeaderboard();
  }, [loadLeaderboard, lastOrderEventAt]);

  async function openPublicProfile(userId: string) {
    setProfileLoading(true);
    setActiveProfile(null);
    try {
      const res = await api.get<ApiSuccessResponse<PublicUserProfileDto>>(
        `/users/${userId}/public-profile`
      );
      setActiveProfile(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat profil publik'));
      setProfileLoading(false);
    } finally {
      setProfileLoading(false);
    }
  }

  async function handleClaimChallenge() {
    if (claimingChallenge) return;
    setClaimingChallenge(true);
    try {
      await api.post('/wallet/challenge/claim');
      toast.success(
        `Bonus +${achievements?.monthlyChallenge.rewardPoints ?? 150} PTS Tantangan Bulanan masuk ke Eco-Wallet!`
      );
      await loadCoreData();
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

  // Ordered showcase badges for own Public Profile Preview
  const showcasedBadges = useMemo(() => {
    const unlocked = (achievements?.badges ?? []).filter((b) => b.unlocked);
    const featured = new Set(user?.featuredBadgeIds ?? []);
    return [
      ...unlocked.filter((b) => featured.has(b.id)),
      ...unlocked.filter((b) => !featured.has(b.id)),
    ].slice(0, 3);
  }, [achievements?.badges, user?.featuredBadgeIds]);

  const topCitizens = leaderboard?.topCitizens ?? [];
  const topCollectors = leaderboard?.topCollectors ?? [];
  const categories = leaderboard?.categories ?? [];
  const challengeUnit = achievements?.monthlyChallenge.unitLabel ?? 'kategori';
  const badgeCompletionPct = achievements
    ? Math.round((achievements.unlockedCount / Math.max(1, achievements.totalBadges)) * 100)
    : 0;

  function parseBadgeProgressPct(progressText: string, unlocked: boolean): number {
    if (unlocked) return 100;
    const match = progressText.match(/([\d.]+)\s*\/\s*([\d.]+)/);
    if (!match) return 0;
    const current = Number(match[1]);
    const target = Number(match[2]);
    if (!target || Number.isNaN(current) || Number.isNaN(target)) return 0;
    return Math.min(100, Math.max(0, Math.round((current / target) * 100)));
  }

  return (
    <div className="space-y-4">
      {/* Editorial Header + Inline Gamification Summary */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-medium text-muted-foreground sm:text-sm">
            Komunitas &amp; Pencapaian · Kota Bandung
          </p>
          <h1 className="mt-0.5 font-display text-2xl font-bold tracking-tight text-foreground sm:text-[28px]">
            Profil, Misi &amp; Peringkat
          </h1>
        </div>

        <div className="grid w-full grid-cols-3 gap-4 border-t border-border/80 pt-3 sm:flex sm:w-auto sm:items-center sm:gap-8 lg:border-t-0 lg:pt-0">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Eco-Tier aktif</p>
            <p className="mt-0.5 font-display text-lg font-bold tracking-tight text-[#155E63] sm:text-xl">
              {ecoTier.name}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Lencana terbuka</p>
            <p className="tabular-data mt-0.5 font-display text-lg font-bold tracking-tight text-foreground sm:text-xl">
              {achievements ? `${achievements.unlockedCount}/${achievements.totalBadges}` : '-'}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Peringkat Bandung</p>
            <p className="tabular-data mt-0.5 font-display text-lg font-bold tracking-tight text-foreground sm:text-xl">
              {leaderboard?.myRank ? `#${leaderboard.myRank.rank}` : '-'}
            </p>
          </div>
        </div>
      </div>

      {/* Concentric Pill Navigation Bar — 1 focused view per tab (single-line guaranteed on mobile) */}
      <div className="ios-card flex flex-col gap-2.5 border border-border bg-card p-2 sm:flex-row sm:items-center sm:justify-between lg:rounded-full">
        <div className="grid grid-cols-3 gap-1 sm:inline-flex sm:gap-1.5">
          <button
            type="button"
            onClick={() => switchTab('profile')}
            className={cn(
              'whitespace-nowrap rounded-full px-2.5 py-2 text-xs font-semibold transition-colors sm:px-5 sm:py-2.5 sm:text-sm',
              activeTab === 'profile'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            Profil &amp; Tier
          </button>
          <button
            type="button"
            onClick={() => switchTab('badges')}
            className={cn(
              'whitespace-nowrap rounded-full px-2.5 py-2 text-xs font-semibold transition-colors sm:px-5 sm:py-2.5 sm:text-sm',
              activeTab === 'badges'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            Lencana
          </button>
          <button
            type="button"
            onClick={() => switchTab('leaderboard')}
            className={cn(
              'whitespace-nowrap rounded-full px-2.5 py-2 text-xs font-semibold transition-colors sm:px-5 sm:py-2.5 sm:text-sm',
              activeTab === 'leaderboard'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            Peringkat
          </button>
        </div>

        <Button asChild variant="outline" size="sm" className="w-full shrink-0 sm:w-auto">
          <Link to="/profile">
            <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Atur Profil &amp; Pajangan</span>
          </Link>
        </Button>
      </div>

      {loading && !summary ? (
        <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12" aria-busy="true">
          <span className="sr-only">Memuat profil dan pencapaian...</span>
          <div className="ios-card flex flex-col justify-between gap-4 border border-border bg-card p-5 lg:col-span-5">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-2">
                <Skeleton className="h-3.5 w-40 rounded-full" />
                <Skeleton className="h-7 w-44 rounded-full" />
                <Skeleton className="h-3.5 w-36 rounded-full" />
              </div>
              <Skeleton className="h-12 w-12 shrink-0 rounded-2xl" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Skeleton className="ios-subcard h-14" />
              <Skeleton className="ios-subcard h-14" />
              <Skeleton className="ios-subcard h-14" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Skeleton className="ios-subcard h-20" />
              <Skeleton className="ios-subcard h-20" />
              <Skeleton className="ios-subcard h-20" />
            </div>
            <Skeleton className="ios-subcard h-16 w-full" />
          </div>
          <div className="ios-card flex flex-col justify-between gap-4 border border-border bg-card p-5 lg:col-span-7">
            <div className="space-y-1.5">
              <Skeleton className="h-5 w-52 rounded-full" />
              <Skeleton className="h-3.5 w-72 max-w-full rounded-full" />
            </div>
            <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
              {[1, 2, 3, 4].map((n) => (
                <Skeleton key={n} className="ios-subcard h-36 w-full" />
              ))}
            </div>
          </div>
        </div>
      ) : activeTab === 'profile' ? (
        /* TAB 1: Self Public Profile Showcase + 4 Illustrated Eco-Tier Levels (compact single-screen desktop fit) */
        <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
          {/* Left (5 cols): Your Public Profile Preview Card (Dark Anchor) */}
          <div className="ios-card flex flex-col justify-between gap-3.5 border border-[#27272A] bg-[#18181B] p-5 text-white lg:col-span-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#94D2D6]">
                  Tampilan Profil Publik Anda · Level {ecoTier.level}/{ecoTier.totalLevels}
                </p>
                <h2 className="mt-0.5 truncate font-display text-2xl font-extrabold tracking-tight text-white">
                  {user?.fullName ?? 'Warga Bandung'}
                </h2>
                <p className="mt-0.5 text-xs font-medium text-zinc-300 sm:text-sm">
                  {ecoTier.name}
                  {leaderboard?.myRank ? ` · Peringkat #${leaderboard.myRank.rank} Bandung` : ''}
                </p>
              </div>
              <TierEmblem level={ecoTier.level} size={54} darkSurface />
            </div>

            {/* Active Tier Perk */}
            <div className="ios-subcard flex items-center gap-2.5 border border-[#27272A] bg-[#202024] px-3.5 py-2.5 text-xs">
              <Sparkles className="h-4 w-4 shrink-0 text-[#94D2D6]" aria-hidden="true" />
              <span className="font-medium text-zinc-200">{ecoTier.perkLabel}</span>
            </div>

            {/* Compact 3-Column Citizen Stats Strip (eliminates dead space inside dark card) */}
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-[14px] border border-[#27272A] bg-[#202024] px-3 py-2.5 text-center">
                <p className="text-[11px] text-zinc-400">Limbah</p>
                <p className="tabular-data mt-0.5 font-display text-sm font-bold text-white">
                  {formatKg(summary?.totalWeightKg ?? 0, 1)}
                </p>
              </div>
              <div className="rounded-[14px] border border-[#27272A] bg-[#202024] px-3 py-2.5 text-center">
                <p className="text-[11px] text-zinc-400">CO₂e</p>
                <p className="tabular-data mt-0.5 font-display text-sm font-bold text-[#94D2D6]">
                  {(summary?.totalCo2Kg ?? 0).toFixed(1)} kg
                </p>
              </div>
              <div className="rounded-[14px] border border-[#27272A] bg-[#202024] px-3 py-2.5 text-center">
                <p className="text-[11px] text-zinc-400">Setoran</p>
                <p className="tabular-data mt-0.5 font-display text-sm font-bold text-white">
                  {summary?.completedOrdersCount ?? 0}x
                </p>
              </div>
            </div>

            {/* Featured Badges Showcase on Your Profile (Symmetric 3-column grid) */}
            <div className="ios-subcard space-y-2.5 border border-[#27272A] bg-[#202024] p-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-zinc-300">Lencana yang dipajang</span>
                <span className="text-[11px] text-zinc-400">
                  {user?.showPublicBadges === false ? 'Disembunyikan' : `${showcasedBadges.length}/3 slot`}
                </span>
              </div>
              {user?.showPublicBadges === false ? (
                <p className="flex items-center gap-2 text-xs text-zinc-400">
                  <EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Pajangan lencana sedang disembunyikan dari warga lain.</span>
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {[0, 1, 2].map((slot) => {
                    const b = showcasedBadges[slot];
                    if (!b) {
                      return (
                        <div
                          key={`dark-slot-${slot}`}
                          className="flex min-h-[76px] flex-col items-center justify-center rounded-[14px] border border-dashed border-[#323238] bg-[#1C1C20] px-2 py-2 text-center"
                        >
                          <span className="text-[11px] text-zinc-500">Slot kosong</span>
                        </div>
                      );
                    }
                    return (
                      <div
                        key={b.id}
                        className="flex flex-col items-center justify-center gap-1.5 rounded-[14px] border border-[#323238] bg-[#26262B] px-2 py-2 text-center"
                      >
                        <BadgeIllustration badgeId={b.id} unlocked size={30} />
                        <span className="line-clamp-2 text-[11px] font-semibold leading-tight text-white">
                          {b.title}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Progress to Next Tier */}
            <div className="ios-subcard space-y-2 border border-[#27272A] bg-[#202024] p-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-300">
                  {ecoTier.nextTierName
                    ? `${formatKg(ecoTier.remainingKg, 1)} lagi menuju ${ecoTier.nextTierName}`
                    : 'Tingkat tertinggi tercapai'}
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
            </div>
          </div>

          {/* Right (7 cols): All 4 Eco-Tier Levels & Real Point Bonus */}
          <Card className="flex flex-col lg:col-span-7">
            <CardHeader className="p-5 pb-3">
              <CardTitle>Tingkatan Eco-Tier &amp; Bonus Poin</CardTitle>
              <CardDescription>
                Semakin tinggi tier Anda, semakin besar bonus Eco-Points otomatis di setiap setoran selesai.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid flex-1 grid-cols-1 gap-3 p-5 pt-0 sm:grid-cols-2">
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
                          : 'border border-dashed border-border bg-background/60 opacity-80'
                    )}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start gap-3">
                        <TierEmblem level={idx + 1} size={42} />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <span className="font-display text-sm font-bold text-foreground">
                              {tier.name}
                            </span>
                            {isCurrent ? (
                              <span className="whitespace-nowrap rounded-full bg-[#155E63] px-2.5 py-0.5 text-[10px] font-semibold text-white">
                                Tier Anda
                              </span>
                            ) : isCompleted ? (
                              <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[#E9F4F4] px-2.5 py-0.5 text-[10px] font-semibold text-[#155E63]">
                                <Check className="h-2.5 w-2.5" aria-hidden="true" />
                                Terlewati
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-card px-2.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                                <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                                Terkunci
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] font-medium text-muted-foreground">
                            Level {idx + 1} dari {CITIZEN_TIERS.length}
                          </p>
                        </div>
                      </div>

                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {tier.description}
                      </p>
                    </div>

                    <div
                      className={cn(
                        'flex items-center justify-between gap-2 rounded-[14px] px-3 py-2 text-xs',
                        isCurrent ? 'bg-card/85' : 'bg-background'
                      )}
                    >
                      <span className="font-semibold text-[#155E63]">
                        {tier.bonusPercent > 0 ? `Bonus +${tier.bonusPercent}% poin` : 'Akses standar'}
                      </span>
                      <span className="tabular-data font-bold text-foreground">
                        {tier.minKg === 0 ? '0 kg' : `${tier.minKg}+ kg`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      ) : activeTab === 'badges' ? (
        /* TAB 2: Rotating Monthly Challenge + 9 Illustrated Achievement Badges */
        <div className="space-y-6">
          {achievements && (
            <>
              {/* Monthly Rotating Challenge Card (explicit p-6 on all sides) */}
              <div className="ios-card flex flex-col justify-between gap-5 border border-border bg-card p-6 lg:flex-row lg:items-center">
                <div className="flex min-w-0 flex-1 items-start gap-4">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[16px] bg-[#E9F4F4] text-[#155E63]">
                    <Target className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-lg font-bold text-foreground">
                        {achievements.monthlyChallenge.title}
                      </h2>
                      <span className="tabular-data rounded-full bg-[#E9F4F4] px-2.5 py-0.5 text-xs font-bold text-[#155E63]">
                        +{formatPoints(achievements.monthlyChallenge.rewardPoints)}
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {achievements.monthlyChallenge.description}
                    </p>

                    <div className="max-w-md space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Progres bulan ini</span>
                        <span className="tabular-data font-bold text-[#155E63]">
                          {Math.min(
                            achievements.monthlyChallenge.progressCount,
                            achievements.monthlyChallenge.targetCategories
                          )}
                          /{achievements.monthlyChallenge.targetCategories} {challengeUnit}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-border">
                        <div
                          className="h-full rounded-full bg-[#155E63] transition-[width] duration-300"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.round(
                                (achievements.monthlyChallenge.progressCount /
                                  Math.max(1, achievements.monthlyChallenge.targetCategories)) *
                                  100
                              )
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="shrink-0">
                  {achievements.monthlyChallenge.claimed ? (
                    <Button type="button" variant="outline" size="default" disabled className="w-full lg:w-auto">
                      <CheckCircle2 className="h-4 w-4 text-[#155E63]" aria-hidden="true" />
                      <span>Bonus Sudah Diklaim</span>
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant={achievements.monthlyChallenge.canClaim ? 'accent' : 'outline'}
                      size="default"
                      disabled={!achievements.monthlyChallenge.canClaim || claimingChallenge}
                      onClick={() => void handleClaimChallenge()}
                      className="w-full lg:w-auto"
                    >
                      {claimingChallenge ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Gift className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>
                        {achievements.monthlyChallenge.canClaim
                          ? `Klaim +${achievements.monthlyChallenge.rewardPoints} PTS`
                          : 'Target Belum Tercapai'}
                      </span>
                    </Button>
                  )}
                </div>
              </div>

              {/* 9 Illustrated Achievement Badges Grid with Overall & Per-Badge Progress Bars */}
              <Card>
                <CardHeader className="space-y-3 pb-4">
                  <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                    <div>
                      <CardTitle>
                        Koleksi Lencana ({achievements.unlockedCount}/{achievements.totalBadges})
                      </CardTitle>
                      <CardDescription className="mt-1">
                        Selesaikan misi daur ulang untuk membuka lencana berilustrasi dan memajangnya di profil publik Anda.
                      </CardDescription>
                    </div>
                    <span className="tabular-data text-xs font-bold text-[#155E63]">
                      {badgeCompletionPct}% selesai
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-[#155E63] transition-[width] duration-300"
                      style={{ width: `${badgeCompletionPct}%` }}
                    />
                  </div>
                </CardHeader>
                <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {achievements.badges.map((badge) => {
                    const pct = parseBadgeProgressPct(badge.progressText, badge.unlocked);
                    return (
                      <div
                        key={badge.id}
                        className={cn(
                          'ios-subcard flex flex-col justify-between gap-3 p-4',
                          badge.unlocked
                            ? 'border border-[#155E63]/20 bg-[#E9F4F4]/60'
                            : 'border border-dashed border-border bg-background/70'
                        )}
                      >
                        <div className="flex items-start gap-3">
                          <BadgeIllustration badgeId={badge.id} unlocked={badge.unlocked} size={48} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <p className="font-display text-sm font-bold leading-snug text-foreground">
                                {badge.title}
                              </p>
                              <span
                                className={cn(
                                  'tabular-data shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold',
                                  badge.unlocked
                                    ? 'bg-[#155E63] text-white'
                                    : 'bg-card text-muted-foreground'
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

                        {!badge.unlocked && (
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-border/80">
                            <div
                              className="h-full rounded-full bg-[#155E63] transition-[width] duration-300"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            </>
          )}
        </div>
      ) : (
        /* TAB 3: Top 10 Community Leaderboard (Citizens per Category + Top Couriers) */
        <Card>
          <CardHeader className="pb-4">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
              <div>
                <CardTitle>Papan Peringkat Komunitas Bandung (Top 10)</CardTitle>
                <CardDescription className="mt-1">
                  Klik warga atau kurir untuk melihat profil publik, lencana, dan grafik performa kurir.
                </CardDescription>
              </div>

              <div className="grid w-full grid-cols-2 rounded-full border border-border bg-background p-1 sm:inline-flex sm:w-auto">
                <button
                  type="button"
                  onClick={() => setLbTab('citizens')}
                  className={cn(
                    'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold transition-colors',
                    lbTab === 'citizens'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Warga Bandung</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLbTab('collectors')}
                  className={cn(
                    'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold transition-colors',
                    lbTab === 'collectors'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Truck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Kurir Teladan</span>
                </button>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {lbTab === 'citizens' && (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="grid w-full grid-cols-2 rounded-full border border-border bg-background p-1 sm:inline-flex sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setLbPeriod('all')}
                    className={cn(
                      'whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-semibold transition-colors sm:py-1.5',
                      lbPeriod === 'all'
                        ? 'bg-card text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    Semua Waktu
                  </button>
                  <button
                    type="button"
                    onClick={() => setLbPeriod('month')}
                    className={cn(
                      'whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-semibold transition-colors sm:py-1.5',
                      lbPeriod === 'month'
                        ? 'bg-card text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    Bulan Ini
                  </button>
                </div>

                {categories.length > 0 && (
                  <SelectDropdown
                    value={lbCategory}
                    onChange={setLbCategory}
                    ariaLabel="Filter peringkat berdasarkan kategori limbah"
                    shape="pill"
                    menuAlign="right"
                    className="w-full sm:w-56"
                    options={[
                      { value: '', label: 'Semua Kategori Limbah' },
                      ...categories.map((cat) => ({
                        value: cat.id,
                        label: cat.name,
                      })),
                    ]}
                  />
                )}
              </div>
            )}
            {lbLoading ? (
              <div className="space-y-2.5">
                {[1, 2, 3, 4].map((n) => (
                  <Skeleton key={n} className="ios-subcard h-16 w-full" />
                ))}
              </div>
            ) : lbTab === 'citizens' ? (
              topCitizens.length === 0 ? (
                <div className="ios-subcard border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                  Belum ada setoran terverifikasi untuk filter kategori atau periode ini.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {topCitizens.map((row) => {
                    const rowTier = getCitizenEcoTier(row.totalKg);
                    return (
                      <button
                        key={row.userId}
                        type="button"
                        onClick={() => void openPublicProfile(row.userId)}
                        className={cn(
                          'ios-subcard flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors',
                          row.isCurrentUser
                            ? 'bg-[#E9F4F4] ring-1 ring-inset ring-[#155E63]/25 hover:bg-[#DFEFEF]'
                            : 'bg-background hover:bg-muted/80'
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={cn(
                              'tabular-data flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-xs font-bold',
                              row.rank === 1
                                ? 'bg-[#18181B] text-white'
                                : row.rank === 2
                                  ? 'bg-[#155E63] text-white'
                                  : row.rank === 3
                                    ? 'bg-[#8A5A12] text-white'
                                    : 'bg-card text-foreground'
                            )}
                          >
                            {row.rank}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {row.fullName}
                              {row.isCurrentUser && (
                                <span className="ml-1.5 text-xs font-semibold text-[#155E63]">
                                  (Anda)
                                </span>
                              )}
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              <span className="font-semibold text-[#155E63]">{rowTier.name}</span>
                              {' · '}
                              {row.completedOrders} setoran · {row.totalCo2Kg.toFixed(1)} kg CO₂e
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2.5">
                          <span className="tabular-data font-display text-sm font-bold text-foreground">
                            {formatKg(row.totalKg, 1)}
                          </span>
                          <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )
            ) : topCollectors.length === 0 ? (
              <div className="ios-subcard border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                Belum ada data peringkat kurir yang tersedia saat ini.
              </div>
            ) : (
              <div className="space-y-2.5">
                {topCollectors.map((col) => (
                  <button
                    key={col.collectorId}
                    type="button"
                    onClick={() => void openPublicProfile(col.collectorId)}
                    className="ios-subcard flex w-full items-center justify-between gap-3 bg-background px-4 py-3.5 text-left transition-colors hover:bg-muted/80"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={cn(
                          'tabular-data flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-xs font-bold',
                          col.rank === 1
                            ? 'bg-[#18181B] text-white'
                            : col.rank === 2
                              ? 'bg-[#155E63] text-white'
                              : 'bg-card text-foreground'
                        )}
                      >
                        {col.rank}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-semibold text-foreground">
                            {col.fullName}
                          </p>
                          <span className="tabular-data inline-flex items-center gap-1 rounded-full bg-[#FBF3E4] px-2 py-0.5 text-[11px] font-bold text-[#8A5A12]">
                            <Star className="h-3 w-3 fill-[#8A5A12] text-[#8A5A12]" aria-hidden="true" />
                            {col.averageRating !== null ? col.averageRating.toFixed(1) : 'Baru'}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {col.baseDropPointName} · {col.completedOrders} jemputan · {formatKg(col.totalKg, 1)}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2 text-xs font-semibold text-[#155E63]">
                      <span className="hidden sm:inline">Lihat Grafik</span>
                      <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Shared Public Profile & Courier Radar Modal */}
      <PublicProfileModal
        profile={activeProfile}
        loading={profileLoading}
        onClose={() => {
          setActiveProfile(null);
          setProfileLoading(false);
        }}
      />
    </div>
  );
}
