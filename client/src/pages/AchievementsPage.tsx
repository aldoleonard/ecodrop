import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  CheckCircle2,
  ChevronRight,
  EyeOff,
  Gift,
  Loader2,
  Lock,
  MapPin,
  Settings2,
  Sparkles,
  Star,
  Target,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  BadgeIllustration,
  CourierRadarChart,
  TierEmblem,
} from '@/components/gamification/GamificationArtwork';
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

  // 0px-shift scroll lock for public profile modal
  useEffect(() => {
    if (!activeProfile && !profileLoading) return;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyPaddingRight = document.body.style.paddingRight;

    document.documentElement.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
      document.documentElement.style.setProperty('--modal-scrollbar-comp', `${scrollbarWidth}px`);
    }

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setActiveProfile(null);
        setProfileLoading(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.paddingRight = prevBodyPaddingRight;
      document.documentElement.style.removeProperty('--modal-scrollbar-comp');
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeProfile, profileLoading]);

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

  return (
    <div className="space-y-6">
      {/* Editorial Header + Inline Gamification Summary */}
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div>
          <p className="text-sm font-medium text-muted-foreground">
            Komunitas &amp; Pencapaian · Kota Bandung
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground sm:text-[32px]">
            Profil, Misi &amp; Peringkat
          </h1>
        </div>

        <div className="grid w-full grid-cols-3 gap-4 border-t border-border/80 pt-4 sm:flex sm:w-auto sm:items-center sm:gap-8 lg:border-t-0 lg:pt-0">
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

      {/* Concentric Pill Navigation Bar — 1 focused view per tab */}
      <div className="ios-card flex flex-col gap-3 border border-border bg-card p-2 sm:flex-row sm:items-center sm:justify-between lg:rounded-full">
        <div className="grid grid-cols-3 gap-1.5 sm:inline-flex">
          <button
            type="button"
            onClick={() => switchTab('profile')}
            className={cn(
              'rounded-full px-4 py-2.5 text-xs font-semibold transition-colors sm:px-5 sm:text-sm',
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
              'rounded-full px-4 py-2.5 text-xs font-semibold transition-colors sm:px-5 sm:text-sm',
              activeTab === 'badges'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            Misi &amp; Lencana
          </button>
          <button
            type="button"
            onClick={() => switchTab('leaderboard')}
            className={cn(
              'rounded-full px-4 py-2.5 text-xs font-semibold transition-colors sm:px-5 sm:text-sm',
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
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12" aria-busy="true">
          <Skeleton className="ios-card h-80 lg:col-span-5" />
          <Skeleton className="ios-card h-80 lg:col-span-7" />
        </div>
      ) : activeTab === 'profile' ? (
        /* TAB 1: Self Public Profile Showcase + 4 Illustrated Eco-Tier Levels */
        <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
          {/* Left (5 cols): Your Public Profile Preview Card (Dark Anchor) */}
          <div className="ios-card flex flex-col justify-between gap-5 border border-[#27272A] bg-[#18181B] p-6 text-white lg:col-span-5">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#94D2D6]">
                    Tampilan Profil Publik Anda · Level {ecoTier.level}/{ecoTier.totalLevels}
                  </p>
                  <h2 className="mt-1 truncate font-display text-2xl font-extrabold tracking-tight text-white">
                    {user?.fullName ?? 'Warga Bandung'}
                  </h2>
                  <p className="mt-0.5 text-sm font-medium text-zinc-300">
                    {ecoTier.name}
                    {leaderboard?.myRank ? ` · Peringkat #${leaderboard.myRank.rank} Bandung` : ''}
                  </p>
                </div>
                <TierEmblem level={ecoTier.level} size={60} darkSurface />
              </div>

              {/* Active Tier Perk */}
              <div className="ios-subcard flex items-center gap-2.5 border border-[#27272A] bg-[#202024] px-4 py-3 text-xs">
                <Sparkles className="h-4 w-4 shrink-0 text-[#94D2D6]" aria-hidden="true" />
                <span className="font-medium text-zinc-200">{ecoTier.perkLabel}</span>
              </div>

              {/* Featured Badges Showcase on Your Profile */}
              <div className="ios-subcard space-y-2.5 border border-[#27272A] bg-[#202024] p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-300">Lencana yang dipajang</span>
                  <span className="text-[11px] text-zinc-400">
                    {user?.showPublicBadges === false ? 'Disembunyikan' : 'Terlihat publik'}
                  </span>
                </div>
                {user?.showPublicBadges === false ? (
                  <p className="flex items-center gap-2 text-xs text-zinc-400">
                    <EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Pajangan lencana sedang disembunyikan dari warga lain.</span>
                  </p>
                ) : showcasedBadges.length === 0 ? (
                  <p className="text-xs text-zinc-400">
                    Belum ada lencana terbuka. Selesaikan misi di tab Misi &amp; Lencana.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {showcasedBadges.map((b) => (
                      <div
                        key={b.id}
                        className="flex items-center gap-2 rounded-[14px] border border-[#323238] bg-[#26262B] px-2.5 py-1.5"
                      >
                        <BadgeIllustration badgeId={b.id} unlocked size={26} />
                        <span className="text-xs font-semibold text-white">{b.title}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Progress to Next Tier */}
            <div className="ios-subcard space-y-2.5 border border-[#27272A] bg-[#202024] p-4">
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
              <div className="flex items-center justify-between pt-1 text-xs text-zinc-400">
                <span>Terverifikasi: {formatKg(summary?.totalWeightKg ?? 0, 1)}</span>
                <span>{(summary?.totalCo2Kg ?? 0).toFixed(1)} kg CO₂e</span>
              </div>
            </div>
          </div>

          {/* Right (7 cols): All 4 Eco-Tier Levels & Real Point Bonus */}
          <Card className="flex flex-col lg:col-span-7">
            <CardHeader className="pb-4">
              <CardTitle>Tingkatan Eco-Tier &amp; Bonus Poin</CardTitle>
              <CardDescription>
                Semakin tinggi tier Anda, semakin besar bonus Eco-Points otomatis di setiap setoran selesai.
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
                          : 'border border-dashed border-border bg-background/60 opacity-80'
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <TierEmblem level={idx + 1} size={46} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="font-display text-sm font-bold text-foreground">
                            {tier.name}
                          </span>
                          {isCurrent ? (
                            <span className="whitespace-nowrap rounded-full bg-[#155E63] px-2 py-0.5 text-[10px] font-semibold text-white">
                              Tier Anda
                            </span>
                          ) : isCompleted ? (
                            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[#E9F4F4] px-2 py-0.5 text-[10px] font-semibold text-[#155E63]">
                              <Check className="h-2.5 w-2.5" aria-hidden="true" />
                              Terlewati
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-card px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                              <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                              {tier.minKg} kg
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs font-semibold text-[#155E63]">
                          {tier.bonusPercent > 0
                            ? `Bonus +${tier.bonusPercent}% Eco-Points`
                            : 'Akses standar warga'}
                        </p>
                      </div>
                    </div>

                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {tier.description}
                    </p>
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
              {/* Monthly Rotating Challenge Card */}
              <Card>
                <CardContent className="flex flex-col justify-between gap-5 p-6 lg:flex-row lg:items-center">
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
                      <p className="text-sm text-muted-foreground">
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
                </CardContent>
              </Card>

              {/* 9 Illustrated Achievement Badges Grid */}
              <Card>
                <CardHeader className="pb-4">
                  <CardTitle>Koleksi Lencana ({achievements.unlockedCount}/{achievements.totalBadges})</CardTitle>
                  <CardDescription>
                    Selesaikan misi daur ulang untuk membuka lencana berilustrasi dan memajangnya di profil publik Anda.
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {achievements.badges.map((badge) => (
                    <div
                      key={badge.id}
                      className={cn(
                        'ios-subcard flex items-start gap-3 p-4',
                        badge.unlocked
                          ? 'border border-[#155E63]/20 bg-[#E9F4F4]/60'
                          : 'border border-dashed border-border bg-background/70'
                      )}
                    >
                      <BadgeIllustration badgeId={badge.id} unlocked={badge.unlocked} size={50} />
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
                  ))}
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
                <CardDescription>
                  Klik warga atau kurir untuk melihat profil publik, lencana, dan grafik performa kurir.
                </CardDescription>
              </div>

              <div className="inline-flex self-start rounded-full border border-border bg-background p-1">
                <button
                  type="button"
                  onClick={() => setLbTab('citizens')}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors',
                    lbTab === 'citizens'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Warga Bandung</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLbTab('collectors')}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors',
                    lbTab === 'collectors'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Kurir Teladan</span>
                </button>
              </div>
            </div>

            {lbTab === 'citizens' && (
              <div className="mt-4 flex flex-col gap-3 border-t border-border/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="inline-flex self-start rounded-full border border-border bg-background p-1">
                  <button
                    type="button"
                    onClick={() => setLbPeriod('all')}
                    className={cn(
                      'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors',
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
                      'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors',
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
          </CardHeader>

          <CardContent>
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

      {/* Public Profile Modal (Citizen Badges or Courier Hexagonal Radar Chart) */}
      {(activeProfile || profileLoading) &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-label="Profil publik komunitas"
          >
            <div className="ios-card animate-popover-in max-h-[90vh] w-full max-w-lg overflow-x-hidden overflow-y-auto border border-border bg-card p-5 shadow-[0_20px_50px_rgba(24,24,27,0.2)] sm:p-6">
              {profileLoading || !activeProfile ? (
                <div className="space-y-4 py-6">
                  <div className="flex items-center justify-between">
                    <Skeleton className="h-6 w-48 rounded-full" />
                    <button
                      type="button"
                      onClick={() => {
                        setProfileLoading(false);
                        setActiveProfile(null);
                      }}
                      aria-label="Tutup"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <Skeleton className="ios-subcard h-44 w-full" />
                  <Skeleton className="ios-subcard h-24 w-full" />
                </div>
              ) : activeProfile.role === 'COLLECTOR' ? (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E9F4F4] px-2.5 py-0.5 text-[11px] font-semibold text-[#155E63]">
                        <Truck className="h-3 w-3" aria-hidden="true" />
                        Kurir Teladan Bandung
                      </span>
                      <h2 className="mt-1.5 truncate font-display text-xl font-bold text-foreground">
                        {activeProfile.fullName}
                      </h2>
                      <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{activeProfile.baseDropPointName}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveProfile(null)}
                      aria-label="Tutup"
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2.5">
                    <div className="ios-subcard bg-background p-3 text-center">
                      <p className="text-[11px] text-muted-foreground">Rating</p>
                      <p className="tabular-data mt-0.5 inline-flex items-center justify-center gap-1 font-display text-base font-bold text-[#8A5A12]">
                        <Star className="h-3.5 w-3.5 fill-[#8A5A12] text-[#8A5A12]" aria-hidden="true" />
                        {activeProfile.averageRating !== null
                          ? activeProfile.averageRating.toFixed(1)
                          : 'Baru'}
                      </p>
                    </div>
                    <div className="ios-subcard bg-background p-3 text-center">
                      <p className="text-[11px] text-muted-foreground">Jemputan</p>
                      <p className="tabular-data mt-0.5 font-display text-base font-bold text-foreground">
                        {activeProfile.completedOrders}
                      </p>
                    </div>
                    <div className="ios-subcard bg-background p-3 text-center">
                      <p className="text-[11px] text-muted-foreground">Total Angkut</p>
                      <p className="tabular-data mt-0.5 font-display text-base font-bold text-[#155E63]">
                        {formatKg(activeProfile.totalWeightKg, 1)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4">
                    <CourierRadarChart metrics={activeProfile.radarMetrics} />
                  </div>

                  {activeProfile.topTags.length > 0 && (
                    <div className="mt-4">
                      <p className="text-xs font-semibold text-foreground">Apresiasi terbanyak dari warga</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {activeProfile.topTags.map((t) => (
                          <span
                            key={t.tag}
                            className="inline-flex items-center gap-1 rounded-full bg-[#E9F4F4] px-3 py-1 text-xs font-medium text-[#155E63]"
                          >
                            <span>{t.tag}</span>
                            <span className="tabular-data opacity-75">({t.count})</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="mt-5 flex justify-end">
                    <Button type="button" variant="default" size="default" onClick={() => setActiveProfile(null)}>
                      Tutup
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  {(() => {
                    const citizenTier = getCitizenEcoTier(activeProfile.totalWeightKg);
                    return (
                      <>
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <TierEmblem level={citizenTier.level} size={52} />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#155E63]">
                                Level {citizenTier.level} · {citizenTier.name}
                              </p>
                              <h2 className="truncate font-display text-xl font-bold text-foreground">
                                {activeProfile.fullName}
                              </h2>
                              <p className="text-xs text-muted-foreground">
                                Bergabung{' '}
                                {new Date(activeProfile.memberSince).toLocaleDateString('id-ID', {
                                  month: 'short',
                                  year: 'numeric',
                                })}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setActiveProfile(null)}
                            aria-label="Tutup"
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                          >
                            <X className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>

                        <div className="mt-4 grid grid-cols-3 gap-2.5">
                          <div className="ios-subcard bg-background p-3 text-center">
                            <p className="text-[11px] text-muted-foreground">Total Limbah</p>
                            <p className="tabular-data mt-0.5 font-display text-base font-bold text-foreground">
                              {formatKg(activeProfile.totalWeightKg, 1)}
                            </p>
                          </div>
                          <div className="ios-subcard bg-background p-3 text-center">
                            <p className="text-[11px] text-muted-foreground">CO₂e Dicegah</p>
                            <p className="tabular-data mt-0.5 font-display text-base font-bold text-[#155E63]">
                              {activeProfile.totalCo2Kg.toFixed(1)} kg
                            </p>
                          </div>
                          <div className="ios-subcard bg-background p-3 text-center">
                            <p className="text-[11px] text-muted-foreground">Setoran</p>
                            <p className="tabular-data mt-0.5 font-display text-base font-bold text-foreground">
                              {activeProfile.completedOrders}x
                            </p>
                          </div>
                        </div>

                        <div className="mt-4 space-y-2.5">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-semibold text-foreground">
                              Lencana Pencapaian ({activeProfile.unlockedBadgesCount}/{activeProfile.totalBadges})
                            </p>
                            {activeProfile.isSelf && (
                              <Link
                                to="/profile"
                                onClick={() => setActiveProfile(null)}
                                className="text-xs font-semibold text-[#155E63] hover:underline"
                              >
                                Atur privasi
                              </Link>
                            )}
                          </div>

                          {!activeProfile.showPublicBadges && !activeProfile.isSelf ? (
                            <div className="ios-subcard flex items-center gap-3 border border-dashed border-border bg-background p-4 text-xs text-muted-foreground">
                              <EyeOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                              <span>Warga ini memilih menyembunyikan koleksi lencana di profil publik.</span>
                            </div>
                          ) : activeProfile.badges.length === 0 ? (
                            <div className="ios-subcard border border-dashed border-border bg-background p-4 text-center text-xs text-muted-foreground">
                              Belum ada lencana yang terbuka.
                            </div>
                          ) : (
                            <div className="grid grid-cols-2 gap-2.5">
                              {activeProfile.badges.map((b) => (
                                <div
                                  key={b.id}
                                  className="ios-subcard flex items-center gap-2.5 bg-background p-3"
                                >
                                  <BadgeIllustration badgeId={b.id} unlocked size={38} />
                                  <div className="min-w-0">
                                    <p className="truncate font-display text-xs font-bold text-foreground">
                                      {b.title}
                                    </p>
                                    <p className="truncate text-[11px] text-[#155E63]">Tercapai</p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="mt-5 flex justify-end">
                          <Button type="button" variant="default" size="default" onClick={() => setActiveProfile(null)}>
                            Tutup
                          </Button>
                        </div>
                      </>
                    );
                  })()}
                </>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
