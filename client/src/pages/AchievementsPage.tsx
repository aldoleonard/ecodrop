import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronRight,
  Crown,
  EyeOff,
  Gift,
  Loader2,
  Lock,
  Settings2,
  Sparkles,
  Star,
  Target,
  Trophy,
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
        params: { period: lbPeriod },
      });
      setLeaderboard(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat papan peringkat'));
    } finally {
      setLbLoading(false);
    }
  }, [lbPeriod]);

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
    <div className="space-y-6">
      {/* Editorial Header + Inline Gamification Summary (Pixel-matched with Beranda, Wallet & Reward) */}
      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-bold text-primary">Komunitas &amp; Pencapaian · Kota Bandung</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-[32px]">
            Profil, Misi &amp; Peringkat
          </h1>
        </div>

        <div className="grid w-full grid-cols-3 gap-4 border-t border-border/70 pt-4 sm:flex sm:w-auto sm:items-center sm:gap-9 lg:border-t-0 lg:pt-0">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Eco-Tier aktif</p>
            <p className="mt-1 font-display text-lg font-extrabold tracking-tight text-primary sm:text-2xl">
              {ecoTier.name}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Lencana terbuka</p>
            <p className="tabular-data mt-1 font-display text-lg font-extrabold tracking-tight text-foreground sm:text-2xl">
              {achievements ? `${achievements.unlockedCount}/${achievements.totalBadges}` : '-'}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Peringkat Bandung</p>
            <p className="tabular-data mt-1 font-display text-lg font-extrabold tracking-tight text-foreground sm:text-2xl">
              {leaderboard?.myRank ? `#${leaderboard.myRank.rank}` : '-'}
            </p>
          </div>
        </div>
      </div>

      {/* Borderless Material You Toolbar (Standard h-10 sizing; Peringkat filters live on the right!) */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label="Menu Pencapaian & Tier"
          className="grid h-10 grid-cols-3 gap-1 rounded-full bg-surface-low p-1 sm:inline-flex sm:w-fit sm:self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'profile'}
            onClick={() => switchTab('profile')}
            className={cn(
              'inline-flex h-8 select-none touch-manipulation items-center justify-center whitespace-nowrap rounded-full px-3 text-xs font-bold transition-colors sm:px-5 sm:text-sm',
              activeTab === 'profile'
                ? 'bg-primary text-primary-foreground'
                : 'text-foreground hover:bg-muted'
            )}
          >
            Profil &amp; Tier
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'badges'}
            onClick={() => switchTab('badges')}
            className={cn(
              'inline-flex h-8 select-none touch-manipulation items-center justify-center whitespace-nowrap rounded-full px-3 text-xs font-bold transition-colors sm:px-5 sm:text-sm',
              activeTab === 'badges'
                ? 'bg-primary text-primary-foreground'
                : 'text-foreground hover:bg-muted'
            )}
          >
            Lencana
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'leaderboard'}
            onClick={() => switchTab('leaderboard')}
            className={cn(
              'inline-flex h-8 select-none touch-manipulation items-center justify-center whitespace-nowrap rounded-full px-3 text-xs font-bold transition-colors sm:px-5 sm:text-sm',
              activeTab === 'leaderboard'
                ? 'bg-primary text-primary-foreground'
                : 'text-foreground hover:bg-muted'
            )}
          >
            Peringkat
          </button>
        </div>

        <Button asChild variant="tonal" size="default" className="w-full shrink-0 sm:w-auto">
          <Link to="/profile">
            <Settings2 className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Atur Profil &amp; Pajangan</span>
          </Link>
        </Button>
      </div>

      {loading && !summary ? (
        <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12" aria-busy="true">
          <span className="sr-only">Memuat profil dan pencapaian...</span>
          <div className="ios-card flex flex-col justify-between gap-4 bg-surface-low p-6 lg:col-span-5">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-2">
                <Skeleton className="h-3.5 w-40 rounded-full" />
                <Skeleton className="h-7 w-44 rounded-full" />
                <Skeleton className="h-3.5 w-36 rounded-full" />
              </div>
              <Skeleton className="h-12 w-12 shrink-0 rounded-2xl" />
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <Skeleton className="ios-chip h-14" />
              <Skeleton className="ios-chip h-14" />
              <Skeleton className="ios-chip h-14" />
            </div>
            <Skeleton className="ios-subcard h-28 w-full" />
            <Skeleton className="ios-chip h-16 w-full" />
          </div>
          <div className="ios-card flex flex-col justify-between gap-4 bg-surface-low p-6 lg:col-span-7">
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
        /* TAB 1: Gamified Player Card + Eco-Tier Milestone Roadmap (Uniform spacing, zero charcoal remnants) */
        <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
          {/* Left (5 cols): Botanical Emerald Gamified Player Card (Uniform gap-3 across all inner blocks) */}
          <div className="ios-card relative flex flex-col gap-3 overflow-hidden bg-primary p-5 text-white sm:p-6 lg:col-span-5">
            {/* Dual-corner botanical geometry */}
            <svg
              aria-hidden="true"
              viewBox="0 0 240 240"
              fill="none"
              className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 select-none"
            >
              <circle cx="170" cy="70" r="135" fill="#13694A" />
              <circle cx="170" cy="70" r="90" stroke="#1E8A63" strokeWidth="12" />
            </svg>
            <svg
              aria-hidden="true"
              viewBox="0 0 180 180"
              fill="none"
              className="pointer-events-none absolute -bottom-12 -left-10 h-40 w-40 select-none"
            >
              <circle cx="50" cy="130" r="95" fill="#0F5E43" fillOpacity="0.65" />
            </svg>

            <div className="relative z-10 flex items-start justify-between gap-3 pb-1">
              <div className="min-w-0">
                <p className="text-xs font-bold text-secondary">
                  Kartu Warga · Level {ecoTier.level}/{ecoTier.totalLevels}
                </p>
                <h2 className="mt-1 truncate font-display text-2xl font-extrabold tracking-tight text-white">
                  {user?.fullName ?? 'Warga Bandung'}
                </h2>
                <p className="mt-0.5 text-sm font-medium text-white/85">
                  {ecoTier.name}
                  {leaderboard?.myRank ? ` · Peringkat #${leaderboard.myRank.rank} Bandung` : ''}
                </p>
              </div>
              <TierEmblem level={ecoTier.level} size={54} darkSurface />
            </div>

            {/* Active Tier Perk Strip (ios-chip 12px) */}
            <div className="ios-chip relative z-10 flex items-center gap-2.5 bg-secondary px-4 py-3 text-sm text-secondary-foreground">
              <Sparkles className="h-4 w-4 shrink-0 text-tertiary" aria-hidden="true" />
              <span className="font-bold text-tertiary">{ecoTier.perkLabel}</span>
            </div>

            {/* Compact 3-Column Citizen Stats Strip (Uniform gap-3) */}
            <div className="relative z-10 grid grid-cols-3 gap-3">
              <div className="ios-chip bg-card p-3 text-center text-foreground">
                <p className="text-xs font-medium text-muted-foreground">Limbah</p>
                <p className="tabular-data mt-0.5 font-display text-sm font-extrabold text-foreground sm:text-base">
                  {formatKg(summary?.totalWeightKg ?? 0, 1)}
                </p>
              </div>
              <div className="ios-chip bg-card p-3 text-center text-foreground">
                <p className="text-xs font-medium text-muted-foreground">CO₂e</p>
                <p className="tabular-data mt-0.5 font-display text-sm font-extrabold text-primary sm:text-base">
                  {(summary?.totalCo2Kg ?? 0).toFixed(1)} kg
                </p>
              </div>
              <div className="ios-chip bg-card p-3 text-center text-foreground">
                <p className="text-xs font-medium text-muted-foreground">Setoran</p>
                <p className="tabular-data mt-0.5 font-display text-sm font-extrabold text-foreground sm:text-base">
                  {summary?.completedOrdersCount ?? 0}x
                </p>
              </div>
            </div>

            {/* Featured Badges Showcase on Your Profile (3 tall badge tiles fill height cleanly — zero empty margin!) */}
            <div className="ios-subcard relative z-10 flex flex-1 flex-col gap-3 bg-card p-4 text-foreground">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-foreground">Lencana yang dipajang</span>
                <button
                  type="button"
                  onClick={() => switchTab('badges')}
                  className="inline-flex items-center gap-1 font-bold text-primary hover:underline"
                >
                  <span>
                    {user?.showPublicBadges === false
                      ? 'Disembunyikan'
                      : `${achievements?.unlockedCount ?? showcasedBadges.length}/${achievements?.totalBadges ?? 9} terbuka`}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
              {user?.showPublicBadges === false ? (
                <p className="flex flex-1 items-center gap-2 text-xs text-muted-foreground">
                  <EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Pajangan lencana sedang disembunyikan dari warga lain.</span>
                </p>
              ) : (
                <div className="grid flex-1 grid-cols-3 gap-2.5">
                  {[0, 1, 2].map((slot) => {
                    const b = showcasedBadges[slot];
                    if (!b) {
                      return (
                        <div
                          key={`slot-${slot}`}
                          className="ios-chip flex min-h-[104px] flex-col items-center justify-center border border-dashed border-border bg-surface-low p-3 text-center"
                        >
                          <span className="text-xs text-muted-foreground">Kosong</span>
                        </div>
                      );
                    }
                    return (
                      <div
                        key={b.id}
                        className="ios-chip flex min-h-[104px] flex-col items-center justify-center gap-2 bg-primary-soft p-3 text-center"
                      >
                        <BadgeIllustration badgeId={b.id} unlocked size={42} />
                        <span className="line-clamp-2 text-xs font-bold leading-tight text-foreground">
                          {b.title}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Progress to Next Tier (Pure White Material You chip) */}
            <div className="ios-chip relative z-10 space-y-2 bg-card p-4 text-foreground">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-muted-foreground">
                  {ecoTier.nextTierName
                    ? `${formatKg(ecoTier.remainingKg, 1)} lagi menuju ${ecoTier.nextTierName}`
                    : 'Level tertinggi warga Bandung tercapai'}
                </span>
                <span className="tabular-data font-extrabold text-primary">
                  {ecoTier.progressPercent}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-surface-low">
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-300"
                  style={{ width: `${ecoTier.progressPercent}%` }}
                />
              </div>
            </div>
          </div>

          {/* Right (7 cols): Gamified Eco-Tier Progression Ladder & Milestone Track (Uniform gap-3.5 everywhere) */}
          <Card className="flex flex-col lg:col-span-7">
            <CardHeader className="pb-3.5">
              <CardTitle>Tingkatan Eco-Tier &amp; Bonus Poin</CardTitle>
              <CardDescription className="mt-0.5">
                Setiap kenaikan level otomatis menambah persentase bonus Eco-Points di semua setoran selesai.
              </CardDescription>
            </CardHeader>

            <CardContent className="flex flex-1 flex-col gap-3.5">
              {/* Gamified Horizontal 4-Level Milestone Stepper */}
              <div className="ios-chip bg-card px-4 py-3.5">
                <div className="relative flex items-center justify-between">
                  <div className="absolute inset-x-4 top-3.5 h-1 rounded-full bg-surface-low" aria-hidden="true">
                    <div
                      className="h-full rounded-full bg-primary transition-[width] duration-300"
                      style={{
                        width: `${Math.min(100, Math.round(((ecoTier.level - 1) / Math.max(1, CITIZEN_TIERS.length - 1)) * 100))}%`,
                      }}
                    />
                  </div>
                  {CITIZEN_TIERS.map((tier, idx) => {
                    const reached = ecoTier.level >= idx + 1;
                    const isCurrent = ecoTier.level === idx + 1;
                    return (
                      <div key={tier.name} className="relative z-10 flex flex-col items-center gap-1.5">
                        <span
                          className={cn(
                            'tabular-data flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold transition-colors',
                            isCurrent
                              ? 'bg-primary text-white ring-4 ring-secondary'
                              : reached
                                ? 'bg-primary text-white'
                                : 'bg-surface-low text-muted-foreground'
                          )}
                        >
                          {reached && !isCurrent ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : idx + 1}
                        </span>
                        <span
                          className={cn(
                            'text-[11px] font-bold',
                            isCurrent ? 'text-primary' : reached ? 'text-foreground' : 'text-muted-foreground'
                          )}
                        >
                          {tier.minKg === 0 ? '0 kg' : `${tier.minKg} kg`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid flex-1 grid-cols-1 gap-3.5 sm:grid-cols-2">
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
                        ? 'bg-secondary text-tertiary'
                        : isCompleted
                          ? 'bg-card text-foreground'
                          : 'border border-dashed border-border bg-card/70 text-foreground opacity-85'
                    )}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start gap-3">
                        <TierEmblem level={idx + 1} size={44} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="truncate font-display text-sm font-extrabold text-foreground">
                              {tier.name}
                            </span>
                            {isCurrent ? (
                              <span className="shrink-0 whitespace-nowrap rounded-full bg-primary px-2.5 py-0.5 text-[11px] font-bold text-white">
                                Tier Anda
                              </span>
                            ) : isCompleted ? (
                              <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-bold text-primary">
                                <Check className="h-3 w-3" aria-hidden="true" />
                                Terlewati
                              </span>
                            ) : (
                              <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-surface-low px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                                <Lock className="h-3 w-3" aria-hidden="true" />
                                Terkunci
                              </span>
                            )}
                          </div>
                          <p className={cn('mt-0.5 text-xs font-medium', isCurrent ? 'text-tertiary/80' : 'text-muted-foreground')}>
                            Level {idx + 1} dari {CITIZEN_TIERS.length}
                          </p>
                        </div>
                      </div>

                      <p className={cn('text-sm leading-relaxed', isCurrent ? 'text-tertiary/90' : 'text-muted-foreground')}>
                        {tier.description}
                      </p>
                    </div>

                    <div
                      className={cn(
                        'ios-chip flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs',
                        isCurrent ? 'bg-card text-foreground' : 'bg-surface-low text-foreground'
                      )}
                    >
                      <span className="font-bold text-primary">
                        {tier.bonusPercent > 0 ? `Bonus +${tier.bonusPercent}% poin` : 'Akses standar'}
                      </span>
                      <span className="tabular-data font-extrabold text-foreground">
                        {tier.minKg === 0 ? '0 kg' : `${tier.minKg}+ kg`}
                      </span>
                    </div>
                  </div>
                );
              })}
              </div>
            </CardContent>
          </Card>
        </div>
      ) : activeTab === 'badges' ? (
        /* TAB 2: Gamified Monthly Quest Banner + 9 Illustrated Trophy Badges */
        <div className="space-y-6">
          {achievements && (
            <>
              {/* Monthly Rotating Quest Banner (Soft Mint-Jade Material You Hero) */}
              <div className="ios-card relative flex flex-col justify-between gap-5 overflow-hidden bg-secondary p-6 text-tertiary lg:flex-row lg:items-center">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 220 180"
                  fill="none"
                  className="pointer-events-none absolute -right-10 -top-10 h-44 w-52 select-none"
                >
                  <circle cx="165" cy="45" r="95" fill="#BBE5D0" />
                  <circle cx="165" cy="45" r="62" stroke="#DDF6EA" strokeWidth="10" />
                </svg>

                <div className="relative z-10 flex min-w-0 flex-1 items-start gap-4">
                  <span className="ios-chip flex h-12 w-12 shrink-0 items-center justify-center bg-primary text-white">
                    <Target className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-lg font-extrabold text-foreground">
                        {achievements.monthlyChallenge.title}
                      </h2>
                      <span className="tabular-data rounded-full bg-primary px-3 py-0.5 text-xs font-bold text-white">
                        +{formatPoints(achievements.monthlyChallenge.rewardPoints)}
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed text-tertiary/90">
                      {achievements.monthlyChallenge.description}
                    </p>

                    <div className="max-w-md space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-tertiary/80">Progres bulan ini</span>
                        <span className="tabular-data font-extrabold text-primary">
                          {Math.min(
                            achievements.monthlyChallenge.progressCount,
                            achievements.monthlyChallenge.targetCategories
                          )}
                          /{achievements.monthlyChallenge.targetCategories} {challengeUnit}
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-card">
                        <div
                          className="h-full rounded-full bg-primary transition-[width] duration-300"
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

                <div className="relative z-10 shrink-0">
                  {achievements.monthlyChallenge.claimed ? (
                    <Button type="button" variant="inverse" size="default" disabled className="w-full lg:w-auto">
                      <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />
                      <span>Bonus Sudah Diklaim</span>
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant={achievements.monthlyChallenge.canClaim ? 'default' : 'inverse'}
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

              {/* 9 Illustrated Achievement Badges Grid */}
              <Card>
                <CardHeader className="space-y-3 pb-4">
                  <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                    <div>
                      <CardTitle>
                        Koleksi Lencana ({achievements.unlockedCount}/{achievements.totalBadges})
                      </CardTitle>
                      <CardDescription className="mt-1">
                        Selesaikan misi daur ulang untuk membuka lencana dan memajangnya di profil publik Anda.
                      </CardDescription>
                    </div>
                    <span className="tabular-data text-sm font-extrabold text-primary">
                      {badgeCompletionPct}% selesai
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-card">
                    <div
                      className="h-full rounded-full bg-primary transition-[width] duration-300"
                      style={{ width: `${badgeCompletionPct}%` }}
                    />
                  </div>
                </CardHeader>
                <CardContent className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
                  {achievements.badges.map((badge) => {
                    const pct = parseBadgeProgressPct(badge.progressText, badge.unlocked);
                    return (
                      <div
                        key={badge.id}
                        className={cn(
                          'ios-subcard flex flex-col justify-between gap-3 p-4',
                          badge.unlocked
                            ? 'bg-card'
                            : 'border border-dashed border-border bg-card/65'
                        )}
                      >
                        <div className="flex items-start gap-3">
                          <BadgeIllustration badgeId={badge.id} unlocked={badge.unlocked} size={48} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <p className="font-display text-sm font-extrabold leading-snug text-foreground">
                                {badge.title}
                              </p>
                              <span
                                className={cn(
                                  'tabular-data shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold',
                                  badge.unlocked
                                    ? 'bg-primary text-white'
                                    : 'bg-surface-low text-muted-foreground'
                                )}
                              >
                                {badge.progressText}
                              </span>
                            </div>
                            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                              {badge.description}
                            </p>
                          </div>
                        </div>

                        {!badge.unlocked && (
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-low">
                            <div
                              className="h-full rounded-full bg-primary transition-[width] duration-300"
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
        /* TAB 3: Gamified Top-3 Podium + Ranked Community Leaderboard */
        <Card>
          <CardHeader className="pb-3.5">
            <div className="flex items-start gap-3">
              <span className="ios-chip flex h-10 w-10 shrink-0 items-center justify-center bg-primary-soft text-primary">
                <Trophy className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <CardTitle>Papan Peringkat Komunitas Bandung</CardTitle>
                <CardDescription className="mt-0.5">
                  Klik warga atau kurir untuk melihat profil publik, lencana, dan grafik performa.
                </CardDescription>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {/* Airy Split Control Row: Scope Switcher on left, Period Filter on right (never crowded!) */}
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="grid h-10 w-full grid-cols-2 gap-1 rounded-full bg-card p-1 sm:inline-flex sm:w-auto">
                <button
                  type="button"
                  onClick={() => setLbTab('citizens')}
                  className={cn(
                    'inline-flex h-8 select-none touch-manipulation items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-xs font-bold transition-colors sm:text-sm',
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
                    'inline-flex h-8 select-none touch-manipulation items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-xs font-bold transition-colors sm:text-sm',
                    lbTab === 'collectors'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Truck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Kurir Teladan</span>
                </button>
              </div>

              <SelectDropdown
                value={lbPeriod}
                onChange={(v) => setLbPeriod(v as 'all' | 'month')}
                ariaLabel="Filter periode peringkat"
                shape="pill"
                menuAlign="right"
                className="w-full sm:w-44"
                options={[
                  { value: 'all', label: 'Semua Waktu' },
                  { value: 'month', label: 'Bulan Ini' },
                ]}
              />
            </div>

            {lbLoading && !leaderboard ? (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-3">
                  <Skeleton className="ios-subcard h-40 w-full" />
                  <Skeleton className="ios-subcard h-48 w-full" />
                  <Skeleton className="ios-subcard h-36 w-full" />
                </div>
                <Skeleton className="ios-chip h-14 w-full" />
                <Skeleton className="ios-chip h-14 w-full" />
              </div>
            ) : lbTab === 'citizens' ? (
              <div className={cn('space-y-4 transition-opacity duration-150', lbLoading && 'opacity-60')}>
                {/* Top-3 Game Podium (Always 3 slots: #2 left, #1 center, #3 right — clean placeholder if vacant) */}
                <div className="grid grid-cols-3 items-end gap-2.5 sm:gap-4">
                  {[
                    { rank: 2, entry: topCitizens[1] ?? null },
                    { rank: 1, entry: topCitizens[0] ?? null },
                    { rank: 3, entry: topCitizens[2] ?? null },
                  ].map(({ rank, entry }) => {
                    const isFirst = rank === 1;
                    if (!entry) {
                      return (
                        <div
                          key={`citizen-podium-empty-${rank}`}
                          className={cn(
                            'ios-subcard flex flex-col items-center justify-center gap-2 border border-dashed border-border bg-card/60 p-3.5 text-center sm:p-5',
                            isFirst
                              ? 'min-h-[192px] sm:min-h-[212px]'
                              : rank === 2
                                ? 'min-h-[168px] sm:min-h-[186px]'
                                : 'min-h-[156px] sm:min-h-[172px]'
                          )}
                        >
                          <span className="inline-flex items-center rounded-full bg-surface-low px-2.5 py-0.5 text-xs font-extrabold text-muted-foreground">
                            #{rank}
                          </span>
                          <p className="text-xs font-semibold text-muted-foreground">Posisi terbuka</p>
                          <p className="hidden text-[11px] text-muted-foreground/80 sm:block">
                            Setor limbah untuk naik ke podium
                          </p>
                        </div>
                      );
                    }

                    const entryTier = getCitizenEcoTier(entry.totalKg);
                    const entryInitials = entry.fullName
                      .split(' ')
                      .slice(0, 2)
                      .map((w) => w[0]?.toUpperCase() ?? '')
                      .join('');

                    return (
                      <button
                        key={entry.userId}
                        type="button"
                        onClick={() => void openPublicProfile(entry.userId)}
                        className={cn(
                          'ios-subcard group relative flex flex-col items-center justify-between gap-2 p-3 text-center transition-colors duration-150 sm:gap-2.5 sm:p-5',
                          isFirst
                            ? 'min-h-[212px] bg-primary text-white hover:bg-primary-hover sm:min-h-[220px]'
                            : entry.isCurrentUser
                              ? rank === 2
                                ? 'min-h-[184px] bg-secondary text-tertiary hover:bg-secondary/80 sm:min-h-[192px]'
                                : 'min-h-[168px] bg-secondary text-tertiary hover:bg-secondary/80 sm:min-h-[176px]'
                              : rank === 2
                                ? 'min-h-[184px] bg-card text-foreground hover:bg-primary-soft/70 sm:min-h-[192px]'
                                : 'min-h-[168px] bg-card text-foreground hover:bg-primary-soft/70 sm:min-h-[176px]'
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            'absolute right-2.5 top-2.5 hidden h-7 w-7 items-center justify-center rounded-full transition-colors sm:flex',
                            isFirst
                              ? 'bg-white/15 text-white group-hover:bg-white/25'
                              : entry.isCurrentUser
                                ? 'bg-card text-primary'
                                : 'bg-surface-low text-muted-foreground group-hover:bg-card group-hover:text-primary'
                          )}
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </span>

                        {/* Single-line rank + Anda pill so mobile height never breaks podium hierarchy */}
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-extrabold sm:text-xs',
                            isFirst
                              ? 'bg-secondary text-tertiary'
                              : entry.isCurrentUser
                                ? 'bg-primary text-white'
                                : rank === 2
                                  ? 'bg-primary-soft text-primary'
                                  : 'bg-warning-soft text-warning'
                          )}
                        >
                          {isFirst && <Crown className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />}
                          <span>#{rank}{entry.isCurrentUser ? ' · Anda' : ''}</span>
                        </span>

                        <div className="flex flex-col items-center gap-1.5">
                          <span
                            className={cn(
                              'flex items-center justify-center rounded-full font-display font-extrabold',
                              isFirst
                                ? 'h-12 w-12 bg-secondary text-sm text-tertiary sm:h-14 sm:w-14 sm:text-base'
                                : 'h-10 w-10 bg-primary-soft text-xs text-primary sm:h-12 sm:w-12 sm:text-sm'
                            )}
                          >
                            {entryInitials}
                          </span>
                          <p
                            className={cn(
                              'line-clamp-1 font-display text-xs font-extrabold sm:text-sm',
                              isFirst ? 'text-white' : 'text-foreground'
                            )}
                          >
                            {entry.fullName}
                          </p>
                          <p
                            className={cn(
                              'hidden text-xs font-medium sm:block',
                              isFirst ? 'text-white/80' : entry.isCurrentUser ? 'text-tertiary/80' : 'text-muted-foreground'
                            )}
                          >
                            {entryTier.name}
                          </p>
                        </div>

                        <div className="space-y-0.5">
                          <p
                            className={cn(
                              'tabular-data font-display text-sm font-extrabold sm:text-base',
                              isFirst ? 'text-white' : 'text-primary'
                            )}
                          >
                            {formatKg(entry.totalKg, 1)}
                          </p>
                          <p
                            className={cn(
                              'tabular-data whitespace-nowrap text-[11px] font-medium',
                              isFirst ? 'text-white/80' : entry.isCurrentUser ? 'text-tertiary/80' : 'text-muted-foreground'
                            )}
                          >
                            {entry.completedOrders}x setor<span className="hidden sm:inline"> · Profil</span>
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Ranked Standings #4 - #10 (Always 10 total slots with clean placeholders) */}
                <div className="space-y-2.5">
                  {[4, 5, 6, 7, 8, 9, 10].map((rankNum) => {
                    const row = topCitizens[rankNum - 1];
                    if (!row) {
                      return (
                        <div
                          key={`citizen-slot-empty-${rankNum}`}
                          className="ios-chip flex items-center justify-between gap-3 border border-dashed border-border bg-card/55 px-4 py-3 text-muted-foreground"
                        >
                          <div className="flex items-center gap-3">
                            <span className="tabular-data flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-low font-display text-xs font-bold text-muted-foreground">
                              #{rankNum}
                            </span>
                            <span className="text-sm font-medium">Posisi #{rankNum} masih tersedia</span>
                          </div>
                          <span className="hidden text-xs sm:inline">Belum terisi</span>
                        </div>
                      );
                    }

                    const rowTier = getCitizenEcoTier(row.totalKg);
                    return (
                      <button
                        key={row.userId}
                        type="button"
                        onClick={() => void openPublicProfile(row.userId)}
                        className={cn(
                          'ios-chip group flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors duration-150',
                          row.isCurrentUser
                            ? 'bg-secondary text-tertiary hover:bg-secondary/80'
                            : 'bg-card hover:bg-primary-soft/70'
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="tabular-data flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-low font-display text-xs font-extrabold text-foreground">
                            #{row.rank}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-foreground">
                              {row.fullName}
                              {row.isCurrentUser && (
                                <span className="ml-1.5 text-xs font-bold text-primary">(Anda)</span>
                              )}
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              <span className="font-semibold text-primary">{rowTier.name}</span>
                              {' · '}
                              {row.completedOrders} setoran · {row.totalCo2Kg.toFixed(1)} kg CO₂e
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2.5">
                          <span className="tabular-data font-display text-sm font-extrabold text-foreground">
                            {formatKg(row.totalKg, 1)}
                          </span>
                          <span className="hidden rounded-full bg-surface-low px-2.5 py-1 text-[11px] font-bold text-primary transition-colors group-hover:bg-primary group-hover:text-white sm:inline-flex">
                            Lihat profil
                          </span>
                          <ChevronRight className="h-4 w-4 text-muted-foreground sm:hidden" aria-hidden="true" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className={cn('space-y-4 transition-opacity duration-150', lbLoading && 'opacity-60')}>
                {/* Top-3 Courier Podium (Always 3 slots with clean placeholder if vacant) */}
                <div className="grid grid-cols-3 items-end gap-2.5 sm:gap-4">
                  {[
                    { rank: 2, col: topCollectors[1] ?? null },
                    { rank: 1, col: topCollectors[0] ?? null },
                    { rank: 3, col: topCollectors[2] ?? null },
                  ].map(({ rank, col }) => {
                    const isFirst = rank === 1;
                    if (!col) {
                      return (
                        <div
                          key={`collector-podium-empty-${rank}`}
                          className={cn(
                            'ios-subcard flex flex-col items-center justify-center gap-2 border border-dashed border-border bg-card/60 p-3.5 text-center sm:p-5',
                            isFirst
                              ? 'min-h-[192px] sm:min-h-[212px]'
                              : rank === 2
                                ? 'min-h-[168px] sm:min-h-[186px]'
                                : 'min-h-[156px] sm:min-h-[172px]'
                          )}
                        >
                          <span className="inline-flex items-center rounded-full bg-surface-low px-2.5 py-0.5 text-xs font-extrabold text-muted-foreground">
                            #{rank}
                          </span>
                          <p className="text-xs font-semibold text-muted-foreground">Posisi terbuka</p>
                        </div>
                      );
                    }

                    const colInitials = col.fullName
                      .split(' ')
                      .slice(0, 2)
                      .map((w) => w[0]?.toUpperCase() ?? '')
                      .join('');

                    return (
                      <button
                        key={col.collectorId}
                        type="button"
                        onClick={() => void openPublicProfile(col.collectorId)}
                        className={cn(
                          'ios-subcard group relative flex flex-col items-center justify-between gap-2.5 p-3.5 text-center transition-colors duration-150 sm:p-5',
                          isFirst
                            ? 'min-h-[192px] bg-primary text-white hover:bg-primary-hover sm:min-h-[212px]'
                            : rank === 2
                              ? 'min-h-[168px] bg-card text-foreground hover:bg-primary-soft/70 sm:min-h-[186px]'
                              : 'min-h-[156px] bg-card text-foreground hover:bg-primary-soft/70 sm:min-h-[172px]'
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            'absolute right-2.5 top-2.5 hidden h-7 w-7 items-center justify-center rounded-full transition-colors sm:flex',
                            isFirst
                              ? 'bg-white/15 text-white group-hover:bg-white/25'
                              : 'bg-surface-low text-muted-foreground group-hover:bg-card group-hover:text-primary'
                          )}
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </span>

                        <span
                          className={cn(
                            'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-extrabold',
                            isFirst
                              ? 'bg-secondary text-tertiary'
                              : rank === 2
                                ? 'bg-primary-soft text-primary'
                                : 'bg-warning-soft text-warning'
                          )}
                        >
                          {isFirst && <Crown className="h-3.5 w-3.5" aria-hidden="true" />}
                          <span>#{rank}</span>
                        </span>

                        <div className="flex flex-col items-center gap-1.5">
                          <span
                            className={cn(
                              'flex items-center justify-center rounded-full font-display font-extrabold',
                              isFirst
                                ? 'h-12 w-12 bg-secondary text-sm text-tertiary sm:h-14 sm:w-14 sm:text-base'
                                : 'h-10 w-10 bg-primary-soft text-xs text-primary sm:h-12 sm:w-12 sm:text-sm'
                            )}
                          >
                            {colInitials}
                          </span>
                          <p
                            className={cn(
                              'line-clamp-1 font-display text-xs font-extrabold sm:text-sm',
                              isFirst ? 'text-white' : 'text-foreground'
                            )}
                          >
                            {col.fullName}
                          </p>
                          <span
                            className={cn(
                              'tabular-data inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold',
                              isFirst ? 'bg-white/15 text-white' : 'bg-warning-soft text-warning'
                            )}
                          >
                            <Star
                              className={cn('h-3 w-3', isFirst ? 'fill-secondary text-secondary' : 'fill-warning text-warning')}
                              aria-hidden="true"
                            />
                            {col.averageRating !== null ? col.averageRating.toFixed(1) : 'Baru'}
                          </span>
                        </div>

                        <div className="space-y-0.5">
                          <p
                            className={cn(
                              'tabular-data font-display text-sm font-extrabold sm:text-base',
                              isFirst ? 'text-white' : 'text-primary'
                            )}
                          >
                            {formatKg(col.totalKg, 1)}
                          </p>
                          <p
                            className={cn(
                              'tabular-data text-[11px] font-medium',
                              isFirst ? 'text-white/80' : 'text-muted-foreground'
                            )}
                          >
                            {col.completedOrders} jemputan · Profil
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Ranked Couriers #4 - #10 (with clean placeholders) */}
                <div className="space-y-2.5">
                  {[4, 5, 6, 7, 8, 9, 10].map((rankNum) => {
                    const col = topCollectors[rankNum - 1];
                    if (!col) {
                      return (
                        <div
                          key={`collector-slot-empty-${rankNum}`}
                          className="ios-chip flex items-center justify-between gap-3 border border-dashed border-border bg-card/55 px-4 py-3 text-muted-foreground"
                        >
                          <div className="flex items-center gap-3">
                            <span className="tabular-data flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-low font-display text-xs font-bold text-muted-foreground">
                              #{rankNum}
                            </span>
                            <span className="text-sm font-medium">Posisi kurir #{rankNum} masih tersedia</span>
                          </div>
                          <span className="hidden text-xs sm:inline">Belum terisi</span>
                        </div>
                      );
                    }

                    return (
                      <button
                        key={col.collectorId}
                        type="button"
                        onClick={() => void openPublicProfile(col.collectorId)}
                        className="ios-chip group flex w-full items-center justify-between gap-3 bg-card px-4 py-3 text-left transition-colors duration-150 hover:bg-primary-soft/70"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="tabular-data flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-low font-display text-xs font-extrabold text-foreground">
                            #{col.rank}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="truncate text-sm font-bold text-foreground">{col.fullName}</p>
                              <span className="tabular-data inline-flex items-center gap-1 rounded-full bg-warning-soft px-2 py-0.5 text-[11px] font-bold text-warning">
                                <Star className="h-3 w-3 fill-warning text-warning" aria-hidden="true" />
                                {col.averageRating !== null ? col.averageRating.toFixed(1) : 'Baru'}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {col.baseDropPointName} · {col.completedOrders} jemputan · {formatKg(col.totalKg, 1)}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2 text-xs font-bold text-primary">
                          <span className="hidden rounded-full bg-surface-low px-2.5 py-1 text-[11px] font-bold text-primary transition-colors group-hover:bg-primary group-hover:text-white sm:inline-flex">
                            Lihat grafik
                          </span>
                          <ChevronRight className="h-4 w-4 text-muted-foreground sm:hidden" aria-hidden="true" />
                        </div>
                      </button>
                    );
                  })}
                </div>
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
