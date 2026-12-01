import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Crown,
  EyeOff,
  Lock,
  MessageSquare,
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
  CollectorRankEmblem,
  CourierBadgeIllustration,
  CourierRadarChart,
  RadarMetric,
} from '@/components/gamification/GamificationArtwork';
import { PublicProfileModal } from '@/components/gamification/PublicProfileModal';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SelectDropdown } from '@/components/ui/select-dropdown';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { COLLECTOR_RANKS, getCitizenEcoTier, getCollectorShiftProgress } from '@/lib/gamification';
import { cn, formatDateTime, formatKg } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { ApiSuccessResponse } from '@/types/auth';
import {
  CollectorReputationDto,
  CommunityLeaderboardDto,
  PublicCollectorProfileDto,
  PublicUserProfileDto,
} from '@/types/order';

type PerformanceTab = 'profile' | 'badges' | 'reviews' | 'leaderboard';
type RatingFilter = 'all' | '5' | 'lte4';
type LeaderboardView = 'collectors' | 'citizens';
type LeaderboardPeriod = 'all' | 'month';

const REVIEWS_PAGE_SIZE = 6;

function formatRating(rating: number): string {
  return Number.isInteger(rating) ? String(rating) : rating.toFixed(1);
}

export function CollectorPerformancePage() {
  const { user } = useAuthStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as PerformanceTab) || 'profile';
  const [activeTab, setActiveTab] = useState<PerformanceTab>(
    ['profile', 'badges', 'reviews', 'leaderboard'].includes(initialTab) ? initialTab : 'profile'
  );
  const [ratingFilter, setRatingFilter] = useState<RatingFilter>('all');
  const [reviewsPage, setReviewsPage] = useState(1);
  const [leaderboardView, setLeaderboardView] = useState<LeaderboardView>('collectors');
  const [leaderboardPeriod, setLeaderboardPeriod] = useState<LeaderboardPeriod>('all');
  const [loadingLeaderboard, setLoadingLeaderboard] = useState(false);

  const [selfProfile, setSelfProfile] = useState<PublicCollectorProfileDto | null>(null);
  const [reputation, setReputation] = useState<CollectorReputationDto | null>(null);
  const [leaderboard, setLeaderboard] = useState<CommunityLeaderboardDto | null>(null);
  const [loading, setLoading] = useState(true);

  const [selectedProfile, setSelectedProfile] = useState<PublicUserProfileDto | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [profileRes, repRes, lbRes] = await Promise.all([
        api.get<ApiSuccessResponse<PublicUserProfileDto>>(`/users/${user.id}/public-profile`),
        api.get<ApiSuccessResponse<CollectorReputationDto>>('/collector/reputation'),
        api.get<ApiSuccessResponse<CommunityLeaderboardDto>>('/orders/leaderboard', {
          params: { period: 'all' },
        }),
      ]);
      if (profileRes.data.data.role === 'COLLECTOR') {
        setSelfProfile(profileRes.data.data);
      }
      setReputation(repRes.data.data);
      setLeaderboard(lbRes.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat data pencapaian kurir'));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handlePeriodChange(nextPeriod: LeaderboardPeriod) {
    if (nextPeriod === leaderboardPeriod) return;
    setLeaderboardPeriod(nextPeriod);
    setLoadingLeaderboard(true);
    try {
      const res = await api.get<ApiSuccessResponse<CommunityLeaderboardDto>>('/orders/leaderboard', {
        params: { period: nextPeriod },
      });
      setLeaderboard(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat papan peringkat'));
    } finally {
      setLoadingLeaderboard(false);
    }
  }

  function switchTab(next: PerformanceTab) {
    setActiveTab(next);
    setSearchParams(next === 'profile' ? {} : { tab: next }, { replace: true });
  }

  async function openPublicProfile(userId: string) {
    setProfileLoading(true);
    setSelectedProfile(null);
    try {
      const res = await api.get<ApiSuccessResponse<PublicUserProfileDto>>(
        `/users/${userId}/public-profile`
      );
      setSelectedProfile(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat profil publik'));
    } finally {
      setProfileLoading(false);
    }
  }

  const totalKg = selfProfile?.totalWeightKg ?? 0;
  const completedOrders = selfProfile?.completedOrders ?? reputation?.completedCount ?? 0;
  const onTimeRate = reputation?.onTimeRate ?? selfProfile?.onTimeRate ?? 100;
  const completionRate = reputation?.completionRate ?? selfProfile?.completionRate ?? 100;
  const averageRating = reputation?.averageRating ?? selfProfile?.averageRating ?? null;

  const shiftStats = useMemo(
    () => getCollectorShiftProgress(completedOrders, totalKg),
    [completedOrders, totalKg]
  );

  const rankProgress = useMemo(() => {
    const levelIdx = Math.max(
      0,
      COLLECTOR_RANKS.findIndex((r) => r.name === shiftStats.rankName)
    );
    const currentRank = COLLECTOR_RANKS[levelIdx];
    const nextRank = COLLECTOR_RANKS[levelIdx + 1] ?? null;
    const progressPercent = nextRank
      ? Math.min(
          100,
          Math.max(
            0,
            Math.round(((totalKg - currentRank.minKg) / (nextRank.minKg - currentRank.minKg)) * 100)
          )
        )
      : 100;

    return {
      level: levelIdx + 1,
      totalLevels: COLLECTOR_RANKS.length,
      name: shiftStats.rankName,
      nextRankName: shiftStats.nextRankName,
      remainingKg: shiftStats.remainingKgToNextRank,
      progressPercent,
    };
  }, [shiftStats, totalKg]);

  const courierBadges = selfProfile?.allBadges ?? [];
  const featuredPublicBadges = useMemo(() => {
    const unlocked = courierBadges.filter((b) => b.unlocked);
    const featuredIds = new Set(user?.featuredBadgeIds ?? []);
    if (featuredIds.size > 0) {
      return [
        ...unlocked.filter((b) => featuredIds.has(b.id)),
        ...unlocked.filter((b) => !featuredIds.has(b.id)),
      ].slice(0, 3);
    }
    return (selfProfile?.badges ?? unlocked).slice(0, 3);
  }, [courierBadges, selfProfile?.badges, user?.featuredBadgeIds]);

  const unlockedBadgesCount =
    selfProfile?.unlockedBadgesCount ?? courierBadges.filter((b) => b.unlocked).length;
  const totalBadgesCount = selfProfile?.totalBadges ?? (courierBadges.length || 9);
  const badgeCompletionPct =
    totalBadgesCount > 0 ? Math.round((unlockedBadgesCount / totalBadgesCount) * 100) : 0;

  const reviews = reputation?.recentReviews ?? [];
  const filteredReviews = useMemo(() => {
    if (ratingFilter === '5') return reviews.filter((r) => r.rating === 5);
    if (ratingFilter === 'lte4') return reviews.filter((r) => r.rating <= 4);
    return reviews;
  }, [reviews, ratingFilter]);

  const totalReviewPages = Math.max(1, Math.ceil(filteredReviews.length / REVIEWS_PAGE_SIZE));
  const safeReviewsPage = Math.min(reviewsPage, totalReviewPages);
  const paginatedReviews = useMemo(() => {
    const start = (safeReviewsPage - 1) * REVIEWS_PAGE_SIZE;
    return filteredReviews.slice(start, start + REVIEWS_PAGE_SIZE);
  }, [filteredReviews, safeReviewsPage]);

  const topCollectors = leaderboard?.topCollectors ?? [];
  const topCitizens = leaderboard?.topCitizens ?? [];
  const myLeaderboardEntry = topCollectors.find((c) => c.collectorId === user?.id) ?? null;

  const radarMetrics: RadarMetric[] = selfProfile?.radarMetrics ?? [];

  const monthlyMission = useMemo(() => {
    const monthIdx = new Date().getMonth();
    const monthLabel = new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
    const cycle = monthIdx % 3;
    if (cycle === 0) {
      return {
        monthLabel,
        title: 'Tuntaskan 10 Penjemputan & Verifikasi',
        description:
          'Selesaikan minimal 10 tugas penjemputan atau setor mandiri selama bulan ini untuk menjaga performa armada Bandung.',
        progressText: `${Math.min(completedOrders, 10)}/10 tugas`,
        pct: Math.min(100, Math.round((completedOrders / 10) * 100)),
        done: completedOrders >= 10,
      };
    }
    if (cycle === 1) {
      return {
        monthLabel,
        title: 'Angkut 50 kg Limbah Terpilah',
        description:
          'Capai akumulasi minimal 50 kg berat aktual terverifikasi untuk membantu mengurangi beban TPA Kota Bandung.',
        progressText: `${formatKg(Math.min(totalKg, 50), 1)}/50 kg`,
        pct: Math.min(100, Math.round((totalKg / 50) * 100)),
        done: totalKg >= 50,
      };
    }
    return {
      monthLabel,
      title: 'Jaga Ketepatan Jadwal 90%+',
      description:
        'Pertahankan tingkat ketepatan jadwal minimal 90% dari minimal 3 tugas selesai bulan ini.',
      progressText: `${onTimeRate}%/90%`,
      pct: Math.min(100, Math.round((onTimeRate / 90) * 100)),
      done: onTimeRate >= 90 && completedOrders >= 3,
    };
  }, [completedOrders, totalKg, onTimeRate]);

  return (
    <div className="space-y-6">
      {/* Editorial Header + Inline Gamification Summary (100% consistent with AchievementsPage) */}
      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-bold text-primary">
            Komunitas &amp; Pencapaian · Kota Bandung
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-[32px]">
            Profil, Misi &amp; Peringkat
          </h1>
        </div>

        <div className="grid w-full grid-cols-3 gap-4 border-t border-border/70 pt-4 sm:flex sm:w-auto sm:items-center sm:gap-9 lg:border-t-0 lg:pt-0">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Eco-Tier aktif</p>
            <p className="mt-1 font-display text-lg font-extrabold tracking-tight text-primary sm:text-2xl">
              {rankProgress.name}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Lencana terbuka</p>
            <p className="tabular-data mt-1 font-display text-lg font-extrabold tracking-tight text-foreground sm:text-2xl">
              {unlockedBadgesCount}/{totalBadgesCount}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Peringkat Bandung</p>
            <p className="tabular-data mt-1 font-display text-lg font-extrabold tracking-tight text-foreground sm:text-2xl">
              {myLeaderboardEntry ? `#${myLeaderboardEntry.rank}` : '-'}
            </p>
          </div>
        </div>
      </div>

      {/* Borderless Material You Toolbar (4 clean tabs: Profil & Tier, Lencana, Ulasan, Peringkat) */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label="Menu Pencapaian & Tier"
          className="grid h-10 grid-cols-4 gap-1 rounded-full bg-surface-low p-1 sm:inline-flex"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'profile'}
            onClick={() => switchTab('profile')}
            className={cn(
              'inline-flex h-8 select-none touch-manipulation items-center justify-center whitespace-nowrap rounded-full px-2.5 text-xs font-bold transition-colors sm:px-5 sm:text-sm',
              activeTab === 'profile'
                ? 'bg-primary text-primary-foreground'
                : 'text-foreground hover:bg-muted'
            )}
          >
            <span className="sm:hidden">Profil</span>
            <span className="hidden sm:inline">Profil &amp; Tier</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'badges'}
            onClick={() => switchTab('badges')}
            className={cn(
              'inline-flex h-8 select-none touch-manipulation items-center justify-center whitespace-nowrap rounded-full px-2.5 text-xs font-bold transition-colors sm:px-5 sm:text-sm',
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
            aria-selected={activeTab === 'reviews'}
            onClick={() => switchTab('reviews')}
            className={cn(
              'tabular-data inline-flex h-8 select-none touch-manipulation items-center justify-center whitespace-nowrap rounded-full px-2.5 text-xs font-bold transition-colors sm:px-5 sm:text-sm',
              activeTab === 'reviews'
                ? 'bg-primary text-primary-foreground'
                : 'text-foreground hover:bg-muted'
            )}
          >
            <span>Ulasan</span>
            {reviews.length > 0 && <span className="ml-1 hidden sm:inline">({reviews.length})</span>}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'leaderboard'}
            onClick={() => switchTab('leaderboard')}
            className={cn(
              'inline-flex h-8 select-none touch-manipulation items-center justify-center whitespace-nowrap rounded-full px-2.5 text-xs font-bold transition-colors sm:px-5 sm:text-sm',
              activeTab === 'leaderboard'
                ? 'bg-primary text-primary-foreground'
                : 'text-foreground hover:bg-muted'
            )}
          >
            Peringkat
          </button>
        </div>

        <Button asChild variant="tonal" size="default" className="w-full shrink-0 sm:w-auto">
          <Link to="/collector/profile">
            <Settings2 className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Atur Profil &amp; Pajangan</span>
          </Link>
        </Button>
      </div>

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12" aria-busy="true">
          <span className="sr-only">Memuat profil dan pencapaian kurir...</span>
          <div className="ios-card flex flex-col justify-between gap-4 bg-surface-low p-6 lg:col-span-5">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-2">
                <Skeleton className="h-3.5 w-40 rounded-full" />
                <Skeleton className="h-7 w-44 rounded-full" />
                <Skeleton className="h-3.5 w-36 rounded-full" />
              </div>
              <Skeleton className="h-12 w-12 shrink-0 rounded-2xl" />
            </div>
            <div className="grid grid-cols-3 gap-3">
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
            <Skeleton className="ios-subcard h-72 w-full" />
          </div>
        </div>
      ) : activeTab === 'profile' ? (
        /* TAB 1: Botanical Emerald Courier Card + 6-Axis Radar + Eco-Tier Milestone Ladder */
        <div className="space-y-5">
          <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
            {/* Left (5 cols): Botanical Emerald Gamified Courier Card (100% consistent with AchievementsPage) */}
            <div className="ios-card relative flex flex-col gap-3 overflow-hidden bg-primary p-5 text-white sm:p-6 lg:col-span-5">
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
                    Kartu Kurir · Level {rankProgress.level}/{rankProgress.totalLevels}
                  </p>
                  <h2 className="mt-1 truncate font-display text-2xl font-extrabold tracking-tight text-white">
                    {user?.fullName ?? 'Kurir Bandung'}
                  </h2>
                  <p className="mt-0.5 truncate text-sm font-medium text-white/85">
                    {rankProgress.name}
                    {myLeaderboardEntry ? ` · Peringkat #${myLeaderboardEntry.rank} Bandung` : ''}
                  </p>
                </div>
                <CollectorRankEmblem totalKg={totalKg} size={54} />
              </div>

              {/* Active Performance Perk Strip (ios-chip 12px) */}
              <div className="ios-chip relative z-10 flex items-center gap-2.5 bg-secondary px-4 py-3 text-sm text-secondary-foreground">
                <Sparkles className="h-4 w-4 shrink-0 text-tertiary" aria-hidden="true" />
                <span className="tabular-data font-bold text-tertiary">
                  Ketepatan {onTimeRate}% · Penyelesaian {completionRate}%
                </span>
              </div>

              {/* Compact 3-Column Courier Stats Strip (Uniform gap-3) */}
              <div className="relative z-10 grid grid-cols-3 gap-3">
                <div className="ios-chip bg-card p-3 text-center text-foreground">
                  <p className="text-xs font-medium text-muted-foreground">Terangkut</p>
                  <p className="tabular-data mt-0.5 font-display text-sm font-extrabold text-foreground sm:text-base">
                    {formatKg(totalKg, 1)}
                  </p>
                </div>
                <div className="ios-chip bg-card p-3 text-center text-foreground">
                  <p className="text-xs font-medium text-muted-foreground">Rating</p>
                  <p className="tabular-data mt-0.5 font-display text-sm font-extrabold text-primary sm:text-base">
                    {averageRating !== null ? `${formatRating(averageRating)}/5` : 'Baru'}
                  </p>
                </div>
                <div className="ios-chip bg-card p-3 text-center text-foreground">
                  <p className="text-xs font-medium text-muted-foreground">Jemputan</p>
                  <p className="tabular-data mt-0.5 font-display text-sm font-extrabold text-foreground sm:text-base">
                    {completedOrders}x
                  </p>
                </div>
              </div>

              {/* Featured Badges Showcase (3 uniform tiles, fills height cleanly) */}
              <div className="ios-subcard relative z-10 flex flex-1 flex-col gap-3 bg-card p-4 text-foreground">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-foreground">Lencana yang dipajang</span>
                  <button
                    type="button"
                    onClick={() => switchTab('badges')}
                    className="inline-flex items-center gap-1 font-bold text-primary hover:underline"
                  >
                    <span>
                      {selfProfile?.showPublicBadges === false
                        ? 'Disembunyikan'
                        : `${unlockedBadgesCount}/${totalBadgesCount} terbuka`}
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                {selfProfile?.showPublicBadges === false ? (
                  <p className="flex flex-1 items-center gap-2 text-xs text-muted-foreground">
                    <EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Pajangan lencana sedang disembunyikan dari warga.</span>
                  </p>
                ) : (
                  <div className="grid flex-1 grid-cols-3 gap-2.5">
                    {[0, 1, 2].map((slot) => {
                      const b = featuredPublicBadges[slot];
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
                          <CourierBadgeIllustration badgeId={b.id} unlocked size={42} />
                          <span className="line-clamp-2 text-xs font-bold leading-tight text-foreground">
                            {b.title}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Progress to Next Eco-Tier (Pure White Material You chip) */}
              <div className="ios-chip relative z-10 space-y-2 bg-card p-4 text-foreground">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-muted-foreground">
                    {rankProgress.nextRankName
                      ? `${formatKg(rankProgress.remainingKg, 1)} lagi menuju ${rankProgress.nextRankName}`
                      : 'Level tertinggi kurir Bandung tercapai'}
                  </span>
                  <span className="tabular-data font-extrabold text-primary">
                    {rankProgress.progressPercent}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-surface-low">
                  <div
                    className="h-full rounded-full bg-primary transition-[width] duration-300"
                    style={{ width: `${rankProgress.progressPercent}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Right (7 cols): Interactive 6-Axis Performance Radar */}
            <Card className="flex flex-col lg:col-span-7">
              <CardHeader className="pb-3.5">
                <CardTitle>Radar Performa 6 Sumbu</CardTitle>
                <CardDescription className="mt-0.5">
                  Arahkan kursor atau sentuh titik sumbu untuk melihat rincian apresiasi warga dan metrik operasional.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col justify-center">
                {radarMetrics.length > 0 ? (
                  <div className="ios-subcard flex flex-1 items-center justify-center bg-card p-4">
                    <CourierRadarChart metrics={radarMetrics} className="max-w-lg" />
                  </div>
                ) : (
                  <div className="ios-subcard flex flex-1 items-center justify-center border border-dashed border-border bg-card/70 p-10 text-center text-sm text-muted-foreground">
                    Data radar akan tampil setelah Anda menyelesaikan penjemputan pertama.
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Tingkatan Eco-Tier Kurir (Horizontal Stepper + 3 Uniform Tier Cards, 100% consistent with AchievementsPage) */}
          <Card>
            <CardHeader className="pb-3.5">
              <CardTitle>Tingkatan Eco-Tier Kurir Bandung</CardTitle>
              <CardDescription className="mt-0.5">
                Eco-Tier meningkat otomatis seiring total berat limbah terverifikasi yang Anda jemput dan timbang.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3.5">
              {/* Gamified Horizontal 3-Level Milestone Stepper */}
              <div className="ios-chip bg-card px-4 py-3.5">
                <div className="relative flex items-center justify-between">
                  <div className="absolute inset-x-4 top-3.5 h-1 rounded-full bg-surface-low" aria-hidden="true">
                    <div
                      className="h-full rounded-full bg-primary transition-[width] duration-300"
                      style={{
                        width: `${Math.min(100, Math.round(((rankProgress.level - 1) / Math.max(1, COLLECTOR_RANKS.length - 1)) * 100))}%`,
                      }}
                    />
                  </div>
                  {COLLECTOR_RANKS.map((rank, idx) => {
                    const reached = rankProgress.level >= idx + 1;
                    const isCurrent = rankProgress.level === idx + 1;
                    return (
                      <div key={rank.name} className="relative z-10 flex flex-col items-center gap-1.5">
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
                          {rank.minKg === 0 ? '0 kg' : `${rank.minKg} kg`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
                {COLLECTOR_RANKS.map((rank, idx) => {
                  const isCurrent = rankProgress.level === idx + 1;
                  const isUnlocked = totalKg >= rank.minKg;
                  const isCompleted = isUnlocked && !isCurrent;

                  return (
                    <div
                      key={rank.name}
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
                          <CollectorRankEmblem totalKg={rank.minKg} size={44} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="truncate font-display text-sm font-extrabold text-foreground">
                                {rank.name}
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
                            <p
                              className={cn(
                                'mt-0.5 text-xs font-medium',
                                isCurrent ? 'text-tertiary/80' : 'text-muted-foreground'
                              )}
                            >
                              Level {idx + 1} dari {COLLECTOR_RANKS.length}
                            </p>
                          </div>
                        </div>

                        <p
                          className={cn(
                            'text-sm leading-relaxed',
                            isCurrent ? 'text-tertiary/90' : 'text-muted-foreground'
                          )}
                        >
                          {rank.description}
                        </p>
                      </div>

                      <div
                        className={cn(
                          'ios-chip flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs',
                          isCurrent ? 'bg-card text-foreground' : 'bg-surface-low text-foreground'
                        )}
                      >
                        <span className="font-bold text-primary">
                          {idx === 0
                            ? 'Akses standar'
                            : idx === 1
                              ? 'Prioritas rute'
                              : 'Lencana Kapten'}
                        </span>
                        <span className="tabular-data font-extrabold text-foreground">
                          {rank.minKg === 0 ? '0 kg' : `${rank.minKg}+ kg`}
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
        /* TAB 2: Soft Mint-Jade Monthly Mission + 9 Illustrated Badges + Citizen Review History */
        <div className="space-y-6">
          {/* Monthly Rotating Mission Banner (Soft Mint-Jade Material You Hero, zero dark charcoal) */}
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
                    {monthlyMission.title}
                  </h2>
                  <span className="rounded-full bg-primary px-3 py-0.5 text-xs font-bold text-white">
                    Misi {monthlyMission.monthLabel}
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-tertiary/90">
                  {monthlyMission.description}
                </p>

                <div className="max-w-md space-y-1.5 pt-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-tertiary/80">Progres bulan ini</span>
                    <span className="tabular-data font-extrabold text-primary">
                      {monthlyMission.progressText} · {monthlyMission.pct}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-card">
                    <div
                      className="h-full rounded-full bg-primary transition-[width] duration-300"
                      style={{ width: `${monthlyMission.pct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {monthlyMission.done && (
              <div className="relative z-10 shrink-0">
                <span className="inline-flex h-10 items-center gap-1.5 rounded-full bg-card px-4 text-sm font-semibold text-primary">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Target Tercapai</span>
                </span>
              </div>
            )}
          </div>

          {/* 9 Illustrated Courier Badges Grid (pixel-matched with AchievementsPage) */}
          <Card>
            <CardHeader className="space-y-3 pb-4">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                <div>
                  <CardTitle>
                    Koleksi Lencana ({unlockedBadgesCount}/{totalBadgesCount})
                  </CardTitle>
                  <CardDescription className="mt-1">
                    Selesaikan misi lapangan untuk membuka lencana dan memajangnya di profil publik Anda.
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
              {courierBadges.map((badge) => (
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
                    <CourierBadgeIllustration badgeId={badge.id} unlocked={badge.unlocked} size={48} />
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
                          {badge.unlocked ? 'Tercapai' : badge.progressText}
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
                        style={{ width: `${badge.progressPct}%` }}
                      />
                    </div>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      ) : activeTab === 'reviews' ? (
        /* TAB 3: Dedicated Citizen Rating & Review History Tab */
        <Card>
            <CardHeader className="pb-3.5">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <CardTitle>Riwayat Rating &amp; Ulasan Warga ({reviews.length})</CardTitle>
                  <CardDescription className="mt-0.5">
                    Klik nama warga untuk melihat profil publik dan Eco-Tier mereka.
                  </CardDescription>
                </div>

                <div className="grid h-10 grid-cols-3 gap-1 rounded-full bg-card p-1 sm:inline-flex">
                  {[
                    { key: 'all' as const, label: `Semua (${reviews.length})` },
                    { key: '5' as const, label: `5 ★ (${reviews.filter((r) => r.rating === 5).length})` },
                    { key: 'lte4' as const, label: `≤4 ★ (${reviews.filter((r) => r.rating <= 4).length})` },
                  ].map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => {
                        setRatingFilter(opt.key);
                        setReviewsPage(1);
                      }}
                      className={cn(
                        'tabular-data inline-flex h-8 items-center justify-center whitespace-nowrap rounded-full px-3 text-xs font-bold transition-colors',
                        ratingFilter === opt.key
                          ? 'bg-primary text-primary-foreground'
                          : 'text-muted-foreground hover:text-foreground'
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {filteredReviews.length === 0 ? (
                <div className="ios-subcard flex flex-col items-center border border-dashed border-border bg-card/70 p-10 text-center">
                  <MessageSquare className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                  <p className="mt-2.5 text-sm font-semibold text-foreground">
                    {reviews.length === 0 ? 'Belum ada ulasan warga' : 'Tidak ada ulasan pada filter ini'}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {reviews.length === 0
                      ? 'Ulasan bintang dan apresiasi dari warga akan tampil otomatis setelah penjemputan selesai.'
                      : 'Pilih filter "Semua" untuk melihat seluruh ulasan yang masuk.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                    {paginatedReviews.map((rev) => (
                      <div
                        key={rev.id}
                        className="ios-subcard flex flex-col justify-between gap-3 bg-card p-4"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            {rev.reviewerId ? (
                              <button
                                type="button"
                                onClick={() => void openPublicProfile(rev.reviewerId!)}
                                className="group inline-flex max-w-full items-center gap-1 text-left font-display text-sm font-bold text-foreground transition-colors hover:text-primary"
                              >
                                <span className="truncate">{rev.reviewerName}</span>
                                <ChevronRight
                                  className="h-3.5 w-3.5 shrink-0 text-muted-foreground group-hover:text-primary"
                                  aria-hidden="true"
                                />
                              </button>
                            ) : (
                              <p className="truncate font-display text-sm font-bold text-foreground">
                                {rev.reviewerName}
                              </p>
                            )}
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              <span className="code-mono font-semibold text-foreground/80">{rev.bookingCode}</span>
                              {' · '}
                              <span className="tabular-data">{formatDateTime(rev.createdAt)}</span>
                            </p>
                          </div>

                          <div className="inline-flex shrink-0 items-center gap-1 rounded-full bg-warning-soft px-2.5 py-1 text-xs font-bold text-warning">
                            <Star className="h-3.5 w-3.5 fill-warning text-warning" aria-hidden="true" />
                            <span className="tabular-data">{rev.rating} / 5</span>
                          </div>
                        </div>

                        {rev.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {rev.tags.map((tag) => (
                              <span
                                key={tag}
                                className="rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-semibold text-primary"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}

                        {rev.comment && (
                          <p className="text-xs italic leading-relaxed text-muted-foreground">
                            &ldquo;{rev.comment}&rdquo;
                          </p>
                        )}
                      </div>
                    ))}
                  </div>

                  {totalReviewPages > 1 && (
                    <div className="flex flex-col items-center justify-between gap-3 pt-1 sm:flex-row">
                      <p className="tabular-data text-xs font-medium text-muted-foreground">
                        Menampilkan {(safeReviewsPage - 1) * REVIEWS_PAGE_SIZE + 1}-
                        {Math.min(safeReviewsPage * REVIEWS_PAGE_SIZE, filteredReviews.length)} dari{' '}
                        {filteredReviews.length} ulasan
                      </p>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="inverse"
                          size="sm"
                          disabled={safeReviewsPage <= 1}
                          onClick={() => setReviewsPage((p) => Math.max(1, p - 1))}
                        >
                          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Sebelumnya</span>
                        </Button>
                        <span className="tabular-data px-2 text-xs font-bold text-foreground">
                          {safeReviewsPage} / {totalReviewPages}
                        </span>
                        <Button
                          type="button"
                          variant="inverse"
                          size="sm"
                          disabled={safeReviewsPage >= totalReviewPages}
                          onClick={() => setReviewsPage((p) => Math.min(totalReviewPages, p + 1))}
                        >
                          <span>Berikutnya</span>
                          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
      ) : (
        /* TAB 4: Gamified Top-3 Podium + Ranked Community Leaderboard (100% twin of AchievementsPage) */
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
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="grid h-10 w-full grid-cols-2 gap-1 rounded-full bg-card p-1 sm:inline-flex sm:w-auto">
                <button
                  type="button"
                  onClick={() => setLeaderboardView('collectors')}
                  className={cn(
                    'inline-flex h-8 select-none touch-manipulation items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-xs font-bold transition-colors sm:text-sm',
                    leaderboardView === 'collectors'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Truck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Kurir Teladan</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLeaderboardView('citizens')}
                  className={cn(
                    'inline-flex h-8 select-none touch-manipulation items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-xs font-bold transition-colors sm:text-sm',
                    leaderboardView === 'citizens'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Warga Bandung</span>
                </button>
              </div>

              <SelectDropdown
                value={leaderboardPeriod}
                onChange={(v) => void handlePeriodChange(v as LeaderboardPeriod)}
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

            {loadingLeaderboard && !leaderboard ? (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-3">
                  <Skeleton className="ios-subcard h-40 w-full" />
                  <Skeleton className="ios-subcard h-48 w-full" />
                  <Skeleton className="ios-subcard h-36 w-full" />
                </div>
                <Skeleton className="ios-chip h-14 w-full" />
                <Skeleton className="ios-chip h-14 w-full" />
              </div>
            ) : leaderboardView === 'collectors' ? (
              <div className={cn('space-y-4 transition-opacity duration-150', loadingLeaderboard && 'opacity-60')}>
                {/* Top-3 Courier Podium */}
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

                    const isSelf = col.collectorId === user?.id;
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
                            : isSelf
                              ? rank === 2
                                ? 'min-h-[168px] bg-secondary text-tertiary hover:bg-secondary/80 sm:min-h-[186px]'
                                : 'min-h-[156px] bg-secondary text-tertiary hover:bg-secondary/80 sm:min-h-[172px]'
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
                              : isSelf
                                ? 'bg-card text-primary'
                                : 'bg-surface-low text-muted-foreground group-hover:bg-card group-hover:text-primary'
                          )}
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </span>

                        <span
                          className={cn(
                            'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-extrabold sm:text-xs',
                            isFirst
                              ? 'bg-secondary text-tertiary'
                              : isSelf
                                ? 'bg-primary text-white'
                                : rank === 2
                                  ? 'bg-primary-soft text-primary'
                                  : 'bg-warning-soft text-warning'
                          )}
                        >
                          {isFirst && <Crown className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />}
                          <span>#{rank}{isSelf ? ' · Anda' : ''}</span>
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
                              'tabular-data whitespace-nowrap text-[11px] font-medium',
                              isFirst ? 'text-white/80' : isSelf ? 'text-tertiary/80' : 'text-muted-foreground'
                            )}
                          >
                            {col.completedOrders} jemputan<span className="hidden sm:inline"> · Profil</span>
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Ranked Couriers #4 - #10 */}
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

                    const isSelf = col.collectorId === user?.id;
                    return (
                      <button
                        key={col.collectorId}
                        type="button"
                        onClick={() => void openPublicProfile(col.collectorId)}
                        className={cn(
                          'ios-chip group flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors duration-150',
                          isSelf
                            ? 'bg-secondary text-tertiary hover:bg-secondary/80'
                            : 'bg-card hover:bg-primary-soft/70'
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="tabular-data flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-low font-display text-xs font-extrabold text-foreground">
                            #{col.rank}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="truncate text-sm font-bold text-foreground">
                                {col.fullName}
                                {isSelf && <span className="ml-1.5 text-xs font-bold text-primary">(Anda)</span>}
                              </p>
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
              <div className={cn('space-y-4 transition-opacity duration-150', loadingLeaderboard && 'opacity-60')}>
                {/* Top-3 Citizens Podium */}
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
                              : 'bg-surface-low text-muted-foreground group-hover:bg-card group-hover:text-primary'
                          )}
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </span>

                        <span
                          className={cn(
                            'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-extrabold sm:text-xs',
                            isFirst
                              ? 'bg-secondary text-tertiary'
                              : rank === 2
                                ? 'bg-primary-soft text-primary'
                                : 'bg-warning-soft text-warning'
                          )}
                        >
                          {isFirst && <Crown className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" aria-hidden="true" />}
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
                              isFirst ? 'text-white/80' : 'text-muted-foreground'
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
                              isFirst ? 'text-white/80' : 'text-muted-foreground'
                            )}
                          >
                            {entry.completedOrders}x setor<span className="hidden sm:inline"> · Profil</span>
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Ranked Citizens #4 - #10 */}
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
                        className="ios-chip group flex w-full items-center justify-between gap-3 bg-card px-4 py-3 text-left transition-colors duration-150 hover:bg-primary-soft/70"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="tabular-data flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-low font-display text-xs font-extrabold text-foreground">
                            #{row.rank}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-foreground">{row.fullName}</p>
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
            )}
          </CardContent>
        </Card>
      )}

      {/* Shared Public Profile & Courier Radar Modal */}
      <PublicProfileModal
        profile={selectedProfile}
        loading={profileLoading}
        onClose={() => {
          setSelectedProfile(null);
          setProfileLoading(false);
        }}
      />
    </div>
  );
}
