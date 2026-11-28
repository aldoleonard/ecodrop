import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  ChevronRight,
  Lock,
  MapPin,
  Medal,
  MessageSquare,
  Settings2,
  Sparkles,
  Star,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  CollectorRankEmblem,
  CourierBadgeIllustration,
  CourierRadarChart,
  RadarMetric,
  TierEmblem,
} from '@/components/gamification/GamificationArtwork';
import { PublicProfileModal } from '@/components/gamification/PublicProfileModal';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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

type PerformanceTab = 'profile' | 'badges' | 'leaderboard';
type RatingFilter = 'all' | '5' | 'lte4';
type LeaderboardView = 'collectors' | 'citizens';
type LeaderboardPeriod = 'all' | 'month';

function formatRating(rating: number): string {
  return Number.isInteger(rating) ? String(rating) : rating.toFixed(1);
}

export function CollectorPerformancePage() {
  const { user } = useAuthStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as PerformanceTab) || 'profile';
  const [activeTab, setActiveTab] = useState<PerformanceTab>(
    ['profile', 'badges', 'leaderboard'].includes(initialTab) ? initialTab : 'profile'
  );
  const [ratingFilter, setRatingFilter] = useState<RatingFilter>('all');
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
      toast.error(getApiErrorMessage(err, 'Gagal memuat data performa kurir'));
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

  function handleTabChange(next: PerformanceTab) {
    setActiveTab(next);
    setSearchParams({ tab: next }, { replace: true });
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

  const rankLevel = useMemo(
    () => Math.max(1, COLLECTOR_RANKS.findIndex((r) => r.name === shiftStats.rankName) + 1),
    [shiftStats.rankName]
  );

  const courierBadges = selfProfile?.allBadges ?? [];
  const featuredPublicBadges = selfProfile?.badges ?? [];
  const unlockedBadgesCount = selfProfile?.unlockedBadgesCount ?? courierBadges.filter((b) => b.unlocked).length;
  const totalBadgesCount = selfProfile?.totalBadges ?? (courierBadges.length || 9);
  const badgeCompletionPct =
    totalBadgesCount > 0 ? Math.round((unlockedBadgesCount / totalBadgesCount) * 100) : 0;

  const reviews = reputation?.recentReviews ?? [];
  const filteredReviews = useMemo(() => {
    if (ratingFilter === '5') return reviews.filter((r) => r.rating === 5);
    if (ratingFilter === 'lte4') return reviews.filter((r) => r.rating <= 4);
    return reviews;
  }, [reviews, ratingFilter]);

  const topCollectors = leaderboard?.topCollectors ?? [];
  const myLeaderboardEntry = topCollectors.find((c) => c.collectorId === user?.id) ?? null;

  const radarMetrics: RadarMetric[] = selfProfile?.radarMetrics ?? [];

  return (
    <div className="space-y-5">
      {/* Editorial Header + Inline KPIs (matches AchievementsPage naming & rhythm) */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="text-sm font-medium text-muted-foreground">
            Komunitas &amp; Pencapaian · Kota Bandung
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground sm:text-[32px]">
            Pencapaian &amp; Performa
          </h1>
        </div>

        <div className="grid w-full grid-cols-3 gap-4 border-t border-border/80 pt-3 sm:flex sm:w-auto sm:items-center sm:gap-8 lg:border-t-0 lg:pt-0">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Rating Warga</p>
            <p className="tabular-data mt-0.5 font-display text-xl font-bold text-foreground sm:text-2xl">
              {averageRating !== null ? `${formatRating(averageRating)} / 5` : 'Baru'}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Lencana</p>
            <p className="tabular-data mt-0.5 font-display text-xl font-bold text-[#155E63] sm:text-2xl">
              {unlockedBadgesCount}/{totalBadgesCount}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Peringkat</p>
            <p className="tabular-data mt-0.5 font-display text-xl font-bold text-foreground sm:text-2xl">
              {myLeaderboardEntry ? `#${myLeaderboardEntry.rank}` : '-'}
            </p>
          </div>
        </div>
      </div>

      {/* Focused 3-Tab Switcher Bar (matches AchievementsPage 100%) */}
      <div className="flex flex-col justify-between gap-2.5 rounded-[26px] border border-border bg-card p-2 sm:flex-row sm:items-center sm:rounded-full">
        <div className="grid grid-cols-3 gap-1 sm:inline-flex sm:gap-1.5">
          {[
            { key: 'profile' as const, label: 'Profil & Radar', icon: Sparkles },
            { key: 'badges' as const, label: 'Lencana & Ulasan', icon: Award },
            { key: 'leaderboard' as const, label: 'Peringkat', icon: Medal },
          ].map((t) => {
            const Icon = t.icon;
            const isActive = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => handleTabChange(t.key)}
                className={cn(
                  'inline-flex h-10 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors sm:px-4 sm:text-sm',
                  isActive
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                )}
              >
                <Icon className="hidden h-3.5 w-3.5 sm:block" aria-hidden="true" />
                <span className="truncate">{t.label}</span>
              </button>
            );
          })}
        </div>

        <Button asChild variant="outline" size="sm" className="w-full shrink-0 sm:w-auto">
          <Link to="/collector/profile">
            <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Atur Profil &amp; Pajangan</span>
          </Link>
        </Button>
      </div>

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12" aria-busy="true">
          <span className="sr-only">Memuat performa kurir...</span>
          <div className="ios-card flex flex-col justify-between gap-4 border border-border bg-card p-5 lg:col-span-5">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-2">
                <Skeleton className="h-3.5 w-36 rounded-full" />
                <Skeleton className="h-7 w-44 rounded-full" />
                <Skeleton className="h-3.5 w-32 rounded-full" />
              </div>
              <Skeleton className="h-12 w-12 shrink-0 rounded-2xl" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Skeleton className="ios-subcard h-16" />
              <Skeleton className="ios-subcard h-16" />
              <Skeleton className="ios-subcard h-16" />
            </div>
            <Skeleton className="ios-subcard h-28 w-full" />
          </div>
          <div className="ios-card space-y-4 border border-border bg-card p-5 lg:col-span-7">
            <div className="space-y-1.5">
              <Skeleton className="h-5 w-48 rounded-full" />
              <Skeleton className="h-3.5 w-72 max-w-full rounded-full" />
            </div>
            <Skeleton className="ios-subcard h-64 w-full" />
          </div>
        </div>
      ) : activeTab === 'profile' ? (
        /* TAB 1: Profile & Interactive 6-Axis Radar + Courier Ranks */
        <div className="space-y-4">
          <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
            {/* Left (5 cols): Matte Deep Charcoal Courier Card */}
            <div className="ios-card flex flex-col justify-between gap-4 border border-[#27272A] bg-primary p-5 text-white selection:bg-white selection:text-foreground sm:p-6 lg:col-span-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#94D2D6]">
                    Profil Publik Kurir · Level {rankLevel}/{COLLECTOR_RANKS.length}
                  </p>
                  <h2 className="mt-1 truncate font-display text-2xl font-bold tracking-tight text-white">
                    {user?.fullName}
                  </h2>
                  <p className="mt-0.5 truncate text-xs text-[#A1A1AA]">
                    {shiftStats.rankName}
                    {selfProfile?.baseDropPointName ? ` · ${selfProfile.baseDropPointName}` : ''}
                  </p>
                </div>
                <CollectorRankEmblem totalKg={totalKg} size={50} />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="ios-subcard border border-[#27272A] bg-[#202024] p-3 text-center">
                  <p className="text-[11px] text-[#A1A1AA]">Selesai</p>
                  <p className="tabular-data mt-0.5 font-display text-base font-bold text-white">
                    {completedOrders}x
                  </p>
                </div>
                <div className="ios-subcard border border-[#27272A] bg-[#202024] p-3 text-center">
                  <p className="text-[11px] text-[#A1A1AA]">Terangkut</p>
                  <p className="tabular-data mt-0.5 font-display text-base font-bold text-[#94D2D6]">
                    {formatKg(totalKg, 1)}
                  </p>
                </div>
                <div className="ios-subcard border border-[#27272A] bg-[#202024] p-3 text-center">
                  <p className="text-[11px] text-[#A1A1AA]">Tepat Waktu</p>
                  <p className="tabular-data mt-0.5 font-display text-base font-bold text-white">
                    {onTimeRate}%
                  </p>
                </div>
              </div>

              {/* Featured Public Badges Preview (respects showPublicBadges & 3 featuredBadgeIds) */}
              <div className="ios-subcard space-y-2.5 border border-[#27272A] bg-[#202024] p-4">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-white">Lencana yang dipajang</span>
                  <span className="text-[11px] text-[#A1A1AA]">
                    {selfProfile?.showPublicBadges ? 'Terlihat publik' : 'Disembunyikan'}
                  </span>
                </div>
                {featuredPublicBadges.length === 0 ? (
                  <p className="py-2 text-center text-[11px] text-[#A1A1AA]">
                    {selfProfile?.showPublicBadges
                      ? 'Selesaikan misi untuk memajang lencana unggulan.'
                      : 'Aktifkan tampilan publik di Pengaturan Akun.'}
                  </p>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {featuredPublicBadges.map((b) => (
                      <div
                        key={b.id}
                        className="flex flex-col items-center rounded-[14px] border border-[#2E2E33] bg-[#18181B] px-2 py-2.5 text-center"
                      >
                        <CourierBadgeIllustration badgeId={b.id} unlocked size={34} />
                        <span className="mt-1.5 line-clamp-1 text-[11px] font-semibold text-white">
                          {b.title}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="ios-subcard flex items-center justify-between gap-2 border border-[#27272A] bg-[#202024] px-4 py-3 text-xs">
                <span className="text-[#D4D4D8]">Tingkat penyelesaian tugas</span>
                <span className="tabular-data font-bold text-[#94D2D6]">{completionRate}%</span>
              </div>
            </div>

            {/* Right (7 cols): Interactive 6-Axis Performance Radar */}
            <Card className="flex flex-col lg:col-span-7">
              <CardHeader className="pb-2">
                <CardTitle>Radar Performa 6 Sumbu</CardTitle>
                <CardDescription>
                  Arahkan kursor atau sentuh titik sumbu untuk melihat rincian apresiasi warga dan metrik operasional.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col justify-center">
                {radarMetrics.length > 0 ? (
                  <CourierRadarChart metrics={radarMetrics} />
                ) : (
                  <div className="ios-subcard border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                    Data radar akan tampil setelah Anda menyelesaikan penjemputan pertama.
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Tingkatan Jenjang Kurir */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Tingkatan Jenjang Kurir Bandung</CardTitle>
              <CardDescription>
                Jenjang meningkat otomatis seiring total berat limbah terverifikasi yang Anda jemput.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {COLLECTOR_RANKS.map((rank, idx) => {
                const isCurrent = shiftStats.rankName === rank.name;
                const unlocked = totalKg >= rank.minKg;
                return (
                  <div
                    key={rank.name}
                    className={cn(
                      'ios-subcard flex flex-col justify-between gap-3 border p-4',
                      isCurrent
                        ? 'border-[#155E63]/35 bg-[#E9F4F4]'
                        : 'border-border bg-background'
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <CollectorRankEmblem totalKg={rank.minKg} size={40} />
                        <div>
                          <p className="text-[11px] font-semibold text-muted-foreground">
                            Level {idx + 1}
                          </p>
                          <p className="font-display text-sm font-bold text-foreground">{rank.name}</p>
                        </div>
                      </div>
                      {isCurrent ? (
                        <span className="rounded-full bg-[#155E63] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                          Jenjang Anda
                        </span>
                      ) : unlocked ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-card px-2.5 py-0.5 text-[11px] font-semibold text-[#155E63]">
                          <Check className="h-3 w-3" aria-hidden="true" />
                          <span>Terlewati</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-card px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          <span>{rank.minKg} kg</span>
                        </span>
                      )}
                    </div>
                    <p className="text-xs leading-relaxed text-muted-foreground">{rank.description}</p>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      ) : activeTab === 'badges' ? (
        /* TAB 2: Monthly Courier Mission + 9 Illustrated Courier Badges + Citizen Review History */
        <div className="space-y-4">
          {/* Monthly Rotating Courier Mission Banner (matches Citizen Monthly Challenge in AchievementsPage) */}
          {(() => {
            const monthIdx = new Date().getMonth();
            const monthLabel = new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
            const cycle = monthIdx % 3;
            const mission =
              cycle === 0
                ? {
                    title: 'Tuntaskan 10 Penjemputan & Verifikasi',
                    description: 'Selesaikan minimal 10 tugas penjemputan atau setor mandiri selama bulan ini untuk menjaga performa armada Bandung.',
                    progressText: `${Math.min(completedOrders, 10)} / 10 tugas`,
                    pct: Math.min(100, Math.round((completedOrders / 10) * 100)),
                    done: completedOrders >= 10,
                  }
                : cycle === 1
                  ? {
                      title: 'Angkut 50 kg Limbah Terpilah',
                      description: 'Capai akumulasi minimal 50 kg berat aktual terverifikasi untuk membantu mengurangi beban TPA Kota Bandung.',
                      progressText: `${formatKg(Math.min(totalKg, 50), 1)} / 50 kg`,
                      pct: Math.min(100, Math.round((totalKg / 50) * 100)),
                      done: totalKg >= 50,
                    }
                  : {
                      title: 'Jaga Ketepatan Jadwal 90%+',
                      description: 'Pertahankan tingkat ketepatan jadwal minimal 90% dari minimal 3 tugas selesai bulan ini.',
                      progressText: `${onTimeRate}% / 90%`,
                      pct: Math.min(100, Math.round((onTimeRate / 90) * 100)),
                      done: onTimeRate >= 90 && completedOrders >= 3,
                    };

            return (
              <div className="ios-card flex flex-col justify-between gap-4 border border-[#27272A] bg-primary p-5 text-white sm:p-6 lg:flex-row lg:items-center">
                <div className="min-w-0 flex-1 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#155E63] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                      Misi Bulanan Kurir · {monthLabel}
                    </span>
                    {mission.done && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#94D2D6]">
                        <Check className="h-3 w-3" aria-hidden="true" />
                        <span>Target Tercapai</span>
                      </span>
                    )}
                  </div>
                  <div>
                    <h2 className="font-display text-lg font-bold text-white">{mission.title}</h2>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#A1A1AA]">{mission.description}</p>
                  </div>
                  <div className="max-w-md space-y-1.5 pt-0.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="tabular-data font-medium text-[#D4D4D8]">{mission.progressText}</span>
                      <span className="tabular-data font-bold text-[#94D2D6]">{mission.pct}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
                      <div
                        className="h-full rounded-full bg-[#94D2D6] transition-[width] duration-300"
                        style={{ width: `${mission.pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          <Card>
            <CardHeader className="space-y-3 pb-4">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                <div>
                  <CardTitle>
                    Koleksi Lencana ({unlockedBadgesCount}/{totalBadgesCount})
                  </CardTitle>
                  <CardDescription className="mt-1">
                    Selesaikan misi lapangan untuk membuka lencana berilustrasi dan memajangnya di profil publik Anda.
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
              {courierBadges.map((badge) => (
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
                    <CourierBadgeIllustration badgeId={badge.id} unlocked={badge.unlocked} size={48} />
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
                          {badge.unlocked ? 'Tercapai' : badge.progressText}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        {badge.description}
                      </p>
                    </div>
                  </div>

                  {!badge.unlocked && (
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-[#155E63] transition-[width] duration-300"
                        style={{ width: `${badge.progressPct}%` }}
                      />
                    </div>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Citizen Rating & Review History */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <CardTitle>Riwayat Rating &amp; Ulasan Warga ({reviews.length})</CardTitle>
                  <CardDescription>
                    Klik nama warga untuk melihat profil publik dan Eco-Tier mereka.
                  </CardDescription>
                </div>

                <div className="grid grid-cols-3 gap-1 rounded-full border border-border bg-background p-1 sm:inline-flex">
                  {[
                    { key: 'all' as const, label: `Semua (${reviews.length})` },
                    { key: '5' as const, label: `5 ★ (${reviews.filter((r) => r.rating === 5).length})` },
                    { key: 'lte4' as const, label: `≤4 ★ (${reviews.filter((r) => r.rating <= 4).length})` },
                  ].map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setRatingFilter(opt.key)}
                      className={cn(
                        'tabular-data rounded-full px-3 py-1.5 text-xs font-semibold transition-colors',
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
                <div className="ios-subcard flex flex-col items-center border border-dashed border-border p-10 text-center">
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
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {filteredReviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="ios-subcard flex flex-col justify-between gap-2.5 bg-background p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          {rev.reviewerId ? (
                            <button
                              type="button"
                              onClick={() => void openPublicProfile(rev.reviewerId!)}
                              className="group inline-flex max-w-full items-center gap-1 text-left font-display text-sm font-bold text-foreground transition-colors hover:text-[#155E63]"
                            >
                              <span className="truncate">{rev.reviewerName}</span>
                              <ChevronRight
                                className="h-3.5 w-3.5 shrink-0 text-muted-foreground group-hover:text-[#155E63]"
                                aria-hidden="true"
                              />
                            </button>
                          ) : (
                            <p className="truncate font-display text-sm font-bold text-foreground">
                              {rev.reviewerName}
                            </p>
                          )}
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            <span className="code-mono font-medium text-foreground/80">{rev.bookingCode}</span>
                            {' · '}
                            <span className="tabular-data">{formatDateTime(rev.createdAt)}</span>
                          </p>
                        </div>

                        <div className="inline-flex shrink-0 items-center gap-1 rounded-full bg-card px-2.5 py-1 text-xs font-bold text-foreground">
                          <Star className="h-3.5 w-3.5 fill-[#8A5A12] text-[#8A5A12]" aria-hidden="true" />
                          <span className="tabular-data">{rev.rating} / 5</span>
                        </div>
                      </div>

                      {rev.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {rev.tags.map((tag) => (
                            <span
                              key={tag}
                              className="rounded-full bg-[#E9F4F4] px-2.5 py-0.5 text-[11px] font-semibold text-[#155E63]"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}

                      {rev.comment && (
                        <p className="text-xs italic leading-relaxed text-muted-foreground">
                          "{rev.comment}"
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        /* TAB 3: Community Leaderboard (Top 10 Kurir Teladan & Top 10 Warga Bandung) */
        <Card>
          <CardHeader className="pb-4">
            <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
              <div>
                <CardTitle>
                  {leaderboardView === 'collectors'
                    ? 'Papan Peringkat Kurir Teladan Bandung (Top 10)'
                    : 'Papan Peringkat Warga Bandung (Top 10)'}
                </CardTitle>
                <CardDescription className="mt-1">
                  Klik warga atau kurir untuk melihat profil publik, Eco-Tier, lencana, dan grafik performa kurir.
                </CardDescription>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="grid w-full grid-cols-2 rounded-full border border-border bg-background p-1 sm:inline-flex sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setLeaderboardView('collectors')}
                    className={cn(
                      'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors',
                      leaderboardView === 'collectors'
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    Kurir Teladan
                  </button>
                  <button
                    type="button"
                    onClick={() => setLeaderboardView('citizens')}
                    className={cn(
                      'rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors',
                      leaderboardView === 'citizens'
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    Warga Bandung
                  </button>
                </div>

                <div className="grid w-full grid-cols-2 rounded-full border border-border bg-background p-1 sm:inline-flex sm:w-auto">
                  <button
                    type="button"
                    onClick={() => void handlePeriodChange('all')}
                    className={cn(
                      'rounded-full px-3 py-1.5 text-xs font-semibold transition-colors',
                      leaderboardPeriod === 'all'
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    Semua Waktu
                  </button>
                  <button
                    type="button"
                    onClick={() => void handlePeriodChange('month')}
                    className={cn(
                      'rounded-full px-3 py-1.5 text-xs font-semibold transition-colors',
                      leaderboardPeriod === 'month'
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    Bulan Ini
                  </button>
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {loadingLeaderboard ? (
              <div className="space-y-2.5" aria-busy="true">
                {[1, 2, 3, 4].map((n) => (
                  <Skeleton key={n} className="ios-subcard h-16 w-full" />
                ))}
              </div>
            ) : leaderboardView === 'collectors' ? (
              topCollectors.length === 0 ? (
                <div className="ios-subcard border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                  Belum ada data peringkat kurir pada periode ini.
                </div>
              ) : (
                topCollectors.map((col) => {
                  const isSelf = col.collectorId === user?.id;
                  return (
                    <button
                      key={col.collectorId}
                      type="button"
                      onClick={() => void openPublicProfile(col.collectorId)}
                      className={cn(
                        'ios-subcard group flex w-full items-center justify-between gap-3 p-4 text-left transition-colors',
                        isSelf
                          ? 'border border-[#155E63]/35 bg-[#E9F4F4]/70 hover:bg-[#E9F4F4]'
                          : 'bg-background hover:bg-muted/80'
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={cn(
                            'tabular-data flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                            col.rank === 1
                              ? 'bg-primary text-primary-foreground'
                              : col.rank <= 3
                                ? 'bg-[#E9F4F4] text-[#155E63]'
                                : 'bg-card text-muted-foreground'
                          )}
                        >
                          #{col.rank}
                        </span>
                        <CollectorRankEmblem totalKg={col.totalKg} size={36} />
                        <div className="min-w-0">
                          <p className="truncate font-display text-sm font-bold text-foreground">
                            {col.fullName}
                            {isSelf && (
                              <span className="ml-1.5 text-xs font-semibold text-[#155E63]">(Anda)</span>
                            )}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-muted-foreground">
                            <MapPin className="mr-1 inline-block h-3 w-3 -translate-y-[1px]" aria-hidden="true" />
                            {col.baseDropPointName} · {col.completedOrders} jemputan · {formatKg(col.totalKg, 1)}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2.5">
                        <div className="text-right">
                          <p className="inline-flex items-center gap-1 font-display text-sm font-bold text-foreground">
                            <Star className="h-3.5 w-3.5 fill-[#8A5A12] text-[#8A5A12]" aria-hidden="true" />
                            <span className="tabular-data">
                              {col.averageRating !== null ? formatRating(col.averageRating) : 'Baru'}
                            </span>
                          </p>
                          <p className="tabular-data text-[11px] text-muted-foreground">
                            {col.totalReviews} ulasan
                          </p>
                        </div>
                        <ChevronRight
                          className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                          aria-hidden="true"
                        />
                      </div>
                    </button>
                  );
                })
              )
            ) : (leaderboard?.topCitizens ?? []).length === 0 ? (
              <div className="ios-subcard border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                Belum ada data peringkat warga pada periode ini.
              </div>
            ) : (
              (leaderboard?.topCitizens ?? []).map((row) => {
                const citizenTier = getCitizenEcoTier(row.totalKg);
                return (
                  <button
                    key={row.userId}
                    type="button"
                    onClick={() => void openPublicProfile(row.userId)}
                    className="ios-subcard group flex w-full items-center justify-between gap-3 bg-background p-4 text-left transition-colors hover:bg-muted/80"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={cn(
                          'tabular-data flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                          row.rank === 1
                            ? 'bg-primary text-primary-foreground'
                            : row.rank <= 3
                              ? 'bg-[#E9F4F4] text-[#155E63]'
                              : 'bg-card text-muted-foreground'
                        )}
                      >
                        #{row.rank}
                      </span>
                      <TierEmblem level={citizenTier.level} size={36} />
                      <div className="min-w-0">
                        <p className="truncate font-display text-sm font-bold text-foreground">
                          {row.fullName}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {citizenTier.name} · {row.completedOrders} setoran · {row.totalCo2Kg.toFixed(1)} kg CO₂e
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2.5">
                      <span className="tabular-data font-display text-sm font-bold text-[#155E63]">
                        {formatKg(row.totalKg, 1)}
                      </span>
                      <ChevronRight
                        className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                        aria-hidden="true"
                      />
                    </div>
                  </button>
                );
              })
            )}
          </CardContent>
        </Card>
      )}

      {/* Public Profile Modal (fellow couriers & citizen reviewers) */}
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
