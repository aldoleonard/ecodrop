import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Banknote,
  Check,
  Compass,
  Crown,
  Gift,
  Info,
  Lock,
  MapPin,
  Plus,
  Target,
  Users,
  Wallet,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { TierEmblem } from '@/components/gamification/GamificationArtwork';
import { PublicProfileModal } from '@/components/gamification/PublicProfileModal';
import { OrderStatusBadge } from '@/components/shared/OrderStatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Modal, ModalCloseButton } from '@/components/ui/modal';
import { Pill } from '@/components/ui/pill';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { CITIZEN_TIERS, getCitizenEcoTier } from '@/lib/gamification';
import { cn, formatKg, formatKm, formatPoints } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { useRealtimeStore } from '@/stores/realtime.store';
import { ApiSuccessResponse } from '@/types/auth';
import { CommunityLeaderboardDto, OrderDto, PublicUserProfileDto, TIME_SLOT_LABELS } from '@/types/order';
import { DropPoint } from '@/types/spatial';
import { WalletAchievementsDto, WalletSummary } from '@/types/wallet';

export function UserDashboardPage() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const lastOrderEventAt = useRealtimeStore((s) => s.lastOrderEventAt);
  const lastWalletEventAt = useRealtimeStore((s) => s.lastWalletEventAt);

  const [summary, setSummary] = useState<WalletSummary | null>(null);
  const [achievements, setAchievements] = useState<WalletAchievementsDto | null>(null);
  const [recentOrders, setRecentOrders] = useState<OrderDto[]>([]);
  const [nearbyPoints, setNearbyPoints] = useState<DropPoint[]>([]);
  const [leaderboard, setLeaderboard] = useState<CommunityLeaderboardDto | null>(null);
  const [tierModalOpen, setTierModalOpen] = useState(false);
  const [activeProfile, setActiveProfile] = useState<PublicUserProfileDto | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  async function openPublicProfile(userId: string) {
    setProfileLoading(true);
    setActiveProfile(null);
    try {
      const res = await api.get<ApiSuccessResponse<PublicUserProfileDto>>(
        `/users/${userId}/public-profile`
      );
      setActiveProfile(res.data.data);
    } catch {
      setProfileLoading(false);
    } finally {
      setProfileLoading(false);
    }
  }
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    try {
      const dpParams: Record<string, string> = { openOnly: 'true' };
      if (user?.defaultLat != null && user?.defaultLng != null) {
        dpParams.lat = String(user.defaultLat);
        dpParams.lng = String(user.defaultLng);
      }

      const [sumRes, ordRes, dpRes, lbRes, achRes] = await Promise.all([
        api.get<ApiSuccessResponse<WalletSummary>>('/wallet/summary'),
        api.get<ApiSuccessResponse<OrderDto[]>>('/orders/my', { params: { limit: 5 } }),
        api.get<ApiSuccessResponse<DropPoint[]>>('/drop-points', { params: dpParams }),
        api.get<ApiSuccessResponse<CommunityLeaderboardDto>>('/orders/leaderboard'),
        api.get<ApiSuccessResponse<WalletAchievementsDto>>('/wallet/achievements'),
      ]);
      setSummary(sumRes.data.data);
      setRecentOrders(ordRes.data.data);
      setNearbyPoints(dpRes.data.data.slice(0, 3));
      setLeaderboard(lbRes.data.data);
      setAchievements(achRes.data.data);
    } finally {
      setLoading(false);
    }
  }, [user?.defaultLat, user?.defaultLng]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard, lastOrderEventAt, lastWalletEventAt]);

  const activeOrder = recentOrders.find(
    (o) => o.status === 'PENDING' || o.status === 'ASSIGNED' || o.status === 'ON_THE_WAY'
  );

  const ecoTier = useMemo(
    () => getCitizenEcoTier(summary?.totalWeightKg ?? 0),
    [summary?.totalWeightKg]
  );

  const monthlyMission = useMemo(() => {
    const ch = achievements?.monthlyChallenge;
    const monthName = ch?.monthLabel ?? new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
    const targetOrders = ch?.targetCategories ?? 3;
    const currentOrders = Math.min(ch?.progressCount ?? 0, targetOrders);
    const unitLabel = ch?.unitLabel ?? 'setoran';
    const pct = targetOrders > 0 ? Math.min(100, Math.round((currentOrders / targetOrders) * 100)) : 0;
    return {
      monthName,
      title: ch?.title ?? `Tantangan ${monthName}`,
      targetOrders,
      currentOrders,
      unitLabel,
      rewardPoints: ch?.rewardPoints ?? 175,
      claimed: ch?.claimed ?? false,
      canClaim: ch?.canClaim ?? false,
      pct,
      done: currentOrders >= targetOrders,
    };
  }, [achievements?.monthlyChallenge]);

  return (
    <div className="space-y-6">
      {/* Editorial Greeting + Inline Metrics */}
      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-bold text-primary">Ruang Warga · Kota Bandung</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-[32px]">
            Selamat datang, {user?.fullName}
          </h1>
        </div>

        <div className="grid grid-cols-3 gap-4 border-t border-border/70 pt-4 sm:flex sm:items-center sm:gap-9 lg:border-t-0 lg:pt-0">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Total limbah</p>
            <p className="tabular-data mt-1 font-display text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">
              {formatKg(summary?.totalWeightKg ?? 0, 1)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">CO₂e dicegah</p>
            <p className="tabular-data mt-1 font-display text-xl font-extrabold tracking-tight text-primary sm:text-2xl">
              {(summary?.totalCo2Kg ?? 0).toFixed(1)} kg
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Order selesai</p>
            <p className="tabular-data mt-1 font-display text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">
              {summary?.completedOrdersCount ?? 0}
            </p>
          </div>
        </div>
      </div>

      {loading && !summary ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12" aria-busy="true">
          <span className="sr-only">Memuat beranda warga...</span>
          <div className="ios-card flex flex-col justify-between gap-6 bg-surface-low p-6 lg:col-span-5">
            <div className="flex items-start justify-between">
              <div className="space-y-2">
                <Skeleton className="h-3.5 w-32 rounded-full" />
                <Skeleton className="h-10 w-44 rounded-full" />
              </div>
              <Skeleton className="h-10 w-10 rounded-full" />
            </div>
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                <Skeleton className="ios-subcard h-16" />
                <Skeleton className="ios-subcard h-16" />
              </div>
              <Skeleton className="h-11 w-full rounded-full" />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Skeleton className="h-10 w-full rounded-full" />
              <Skeleton className="h-10 w-full rounded-full" />
            </div>
          </div>

          <div className="flex flex-col justify-between gap-5 lg:col-span-7">
            <div className="ios-card space-y-4 bg-surface-low p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-2">
                  <Skeleton className="h-5 w-44 rounded-full" />
                  <Skeleton className="h-3.5 w-64 rounded-full" />
                </div>
                <Skeleton className="h-9 w-28 rounded-full" />
              </div>
              <Skeleton className="ios-subcard h-24 w-full" />
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div className="ios-card flex items-center gap-3.5 bg-surface-low p-5">
                <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-28 rounded-full" />
                  <Skeleton className="h-3 w-36 rounded-full" />
                </div>
              </div>
              <div className="ios-card flex items-center gap-3.5 bg-surface-low p-5">
                <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-32 rounded-full" />
                  <Skeleton className="h-3 w-36 rounded-full" />
                </div>
              </div>
            </div>
          </div>

          <div className="ios-card space-y-4 bg-surface-low p-6 lg:col-span-8">
            <div className="flex items-center justify-between">
              <div className="space-y-1.5">
                <Skeleton className="h-5 w-36 rounded-full" />
                <Skeleton className="h-3.5 w-56 rounded-full" />
              </div>
              <Skeleton className="h-9 w-24 rounded-full" />
            </div>
            <div className="space-y-2">
              {[1, 2, 3, 4].map((n) => (
                <Skeleton key={n} className="ios-subcard h-14 w-full" />
              ))}
            </div>
          </div>
          <div className="ios-card space-y-3 bg-surface-low p-6 lg:col-span-4">
            <div className="flex items-start justify-between">
              <div className="space-y-1.5">
                <Skeleton className="h-5 w-36 rounded-full" />
                <Skeleton className="h-3.5 w-44 rounded-full" />
              </div>
              <Skeleton className="h-9 w-9 rounded-full" />
            </div>
            {[1, 2, 3].map((n) => (
              <Skeleton key={n} className="ios-subcard h-24 w-full" />
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
          {/* Top Row Left (5 cols): Botanical Emerald Eco-Wallet Anchor Card (Material You v6.2) */}
          <div className="ios-card relative flex flex-col justify-between gap-5 overflow-hidden bg-primary p-6 text-white lg:col-span-5">
            <svg
              aria-hidden="true"
              viewBox="0 0 240 240"
              fill="none"
              className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 select-none"
            >
              <circle cx="170" cy="70" r="135" fill="#13694A" />
              <circle cx="170" cy="70" r="90" stroke="#1E8A63" strokeWidth="12" />
            </svg>

            <div className="relative z-10 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-white">Saldo Eco-Points aktif</p>
                <p className="tabular-data mt-1.5 font-display text-[36px] font-extrabold leading-none tracking-tight text-white">
                  {formatPoints(user?.pointsBalance ?? summary?.pointsBalance ?? 0)}
                </p>
              </div>
              <span className="ios-chip flex h-10 w-10 shrink-0 items-center justify-center bg-secondary text-tertiary">
                <Wallet className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>

            {/* Solid High-Contrast Ledger Breakdown (Zero dark translucent glass) */}
            <div className="relative z-10 space-y-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="ios-subcard bg-card p-3.5 text-foreground sm:p-4">
                  <p className="text-xs font-medium text-muted-foreground">Poin masuk</p>
                  <p className="tabular-data mt-1 font-display text-lg font-extrabold text-primary">
                    {formatPoints(summary?.totalEarned ?? 0)}
                  </p>
                </div>
                <div className="ios-subcard bg-card p-3.5 text-foreground sm:p-4">
                  <p className="text-xs font-medium text-muted-foreground">Poin terpakai</p>
                  <p className="tabular-data mt-1 font-display text-lg font-extrabold text-foreground">
                    {formatPoints(summary?.totalSpent ?? 0)}
                  </p>
                </div>
              </div>

              <div className="ios-chip flex items-center justify-between bg-secondary px-4 py-3 text-xs text-secondary-foreground">
                <span className="inline-flex items-center gap-2 font-semibold text-tertiary">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-tertiary" aria-hidden="true" />
                  <span>Poin tertahan (Payout hold)</span>
                </span>
                <span className="tabular-data font-extrabold text-foreground">
                  {formatPoints(summary?.pendingHoldPoints ?? 0)}
                </span>
              </div>
            </div>

            {/* 50/50 Full-Width Solid Pill Actions */}
            <div className="relative z-10 grid grid-cols-2 gap-2.5">
              <Button asChild variant="inverse" className="w-full">
                <Link to="/rewards">
                  <Gift className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>Tukar Reward</span>
                </Link>
              </Button>
              <Button asChild variant="secondary" className="w-full">
                <Link to="/wallet">Buka Eco-Wallet</Link>
              </Button>
            </div>
          </div>

          {/* Top Row Right (7 cols): Soft Mint-Jade Eco-Tier Hero + 2 Tactile Action Shortcuts */}
          <div className="flex flex-col gap-5 lg:col-span-7">
            {/* Eco-Tier Gamification Hero Card (#CBEEDD Soft Mint-Jade — bottom-left arc for visual variety) */}
            <div className="ios-card relative flex flex-1 flex-col justify-between gap-4 overflow-hidden bg-secondary p-6 text-secondary-foreground">
              <svg
                aria-hidden="true"
                viewBox="0 0 220 220"
                fill="none"
                className="pointer-events-none absolute -bottom-12 -left-12 h-44 w-44 select-none"
              >
                <circle cx="65" cy="155" r="120" fill="#BBE5D0" />
                <circle cx="65" cy="155" r="78" stroke="#DDF6EA" strokeWidth="12" />
              </svg>

              <div className="relative z-10 flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <TierEmblem level={ecoTier.level} size={46} />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-tertiary">
                      Eco-Tier · Level {ecoTier.level}/{ecoTier.totalLevels}
                    </p>
                    <h2 className="mt-0.5 truncate font-display text-lg font-extrabold text-foreground sm:text-2xl">
                      {ecoTier.name}
                    </h2>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="inverse"
                  size="sm"
                  onClick={() => setTierModalOpen(true)}
                  aria-label="Lihat 4 level Eco-Tier"
                  className="shrink-0 px-3 sm:px-4"
                >
                  <Info className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span className="hidden sm:inline">Lihat 4 Level</span>
                  <span className="sm:hidden">Detail</span>
                </Button>
              </div>

              <div className="ios-subcard relative z-10 space-y-3 bg-card p-4 text-foreground">
                <div className="flex items-center justify-between gap-2">
                  <span className="tabular-data font-display text-base font-extrabold text-primary sm:text-xl">
                    {ecoTier.bonusPercent > 0
                      ? `+${ecoTier.bonusPercent}% Bonus Eco-Points`
                      : 'Tarif Dasar Warga'}
                  </span>
                  <span className="tabular-data shrink-0 text-xs font-bold text-foreground">
                    {ecoTier.progressPercent}%
                  </span>
                </div>
                <div className="space-y-1.5">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-surface-low">
                    <div
                      className="h-full rounded-full bg-primary transition-[width] duration-300"
                      style={{ width: `${ecoTier.progressPercent}%` }}
                    />
                  </div>
                  <p className="text-xs font-medium text-muted-foreground">
                    {ecoTier.nextTierName
                      ? `${formatKg(ecoTier.remainingKg, 1)} lagi menuju level ${ecoTier.nextTierName}`
                      : 'Level tertinggi warga Bandung tercapai - bonus maksimal aktif!'}
                  </p>
                </div>
              </div>
            </div>

            {/* 2 Tactile Primary Action Bento Tiles (distinct hover states) */}
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <Link
                to="/orders/new"
                className="ios-card group flex select-none touch-manipulation items-center justify-between bg-primary-soft p-5 transition-[background-color,transform] duration-150 hover:bg-secondary active:scale-[0.98]"
              >
                <div className="flex items-center gap-3.5">
                  <span className="ios-chip flex h-11 w-11 shrink-0 items-center justify-center bg-primary text-white">
                    <Plus className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-display text-sm font-bold text-foreground">Setor Limbah</p>
                    <p className="text-xs font-medium text-tertiary/85">Jemput rumah atau QR</p>
                  </div>
                </div>
                <ArrowUpRight
                  className="h-4 w-4 text-tertiary transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>

              <Link
                to="/wallet/payout"
                className="ios-card group flex select-none touch-manipulation items-center justify-between bg-surface-low p-5 transition-[background-color,transform] duration-150 hover:bg-secondary active:scale-[0.98]"
              >
                <div className="flex items-center gap-3.5">
                  <span className="ios-chip flex h-11 w-11 shrink-0 items-center justify-center bg-card text-primary transition-colors group-hover:bg-primary group-hover:text-white">
                    <Banknote className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-display text-sm font-bold text-foreground">Cairkan Poin</p>
                    <p className="text-xs font-medium text-muted-foreground group-hover:text-tertiary/85">
                      Transfer Bank / E-Wallet
                    </p>
                  </div>
                </div>
                <ArrowUpRight
                  className="h-4 w-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-tertiary"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </div>

          {/* Slim Full-Width Misi Bulanan Warga Bento Strip (bridges Hero & Orders cleanly) */}
          <div className="ios-card flex flex-col justify-between gap-4 bg-primary-soft p-5 text-tertiary sm:p-6 lg:col-span-12 lg:flex-row lg:items-center">
            <div className="flex items-center gap-3.5">
              <span className="ios-chip flex h-11 w-11 shrink-0 items-center justify-center bg-primary text-white">
                <Target className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-primary">
                  {monthlyMission.title} · +{monthlyMission.rewardPoints} PTS
                </p>
                <p className="mt-0.5 font-display text-base font-extrabold text-foreground">
                  {monthlyMission.claimed
                    ? `Bonus misi ${monthlyMission.monthName} sudah diklaim!`
                    : monthlyMission.done
                      ? `Target ${monthlyMission.targetOrders} ${monthlyMission.unitLabel} tercapai, siap klaim bonus!`
                      : `Selesaikan ${monthlyMission.targetOrders} ${monthlyMission.unitLabel} terverifikasi bulan ini`}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center lg:gap-5">
              <div className="min-w-[180px] space-y-1.5 sm:w-52">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-tertiary/80">Progres bulan ini</span>
                  <span className="tabular-data font-extrabold text-foreground">
                    {monthlyMission.currentOrders}/{monthlyMission.targetOrders} {monthlyMission.unitLabel}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-card">
                  <div
                    className="h-full rounded-full bg-primary transition-[width] duration-300"
                    style={{ width: `${monthlyMission.pct}%` }}
                  />
                </div>
              </div>

              <Button asChild variant="inverse" size="sm" className="w-full shrink-0 sm:w-auto">
                <Link to="/achievements?tab=badges">
                  <span>{monthlyMission.canClaim ? 'Klaim Bonus' : 'Lihat Pencapaian'}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>

          {/* Middle Row Left (8 cols): Unified Active Order Spotlight + Recent Orders (consistent gap-3) */}
          <Card className="flex flex-col lg:col-span-8">
            <CardHeader className="flex flex-row items-center justify-between gap-3 pb-4">
              <div>
                <CardTitle>Aktivitas &amp; Pesanan Terbaru</CardTitle>
                <CardDescription>Klik baris untuk membuka detail dan pelacakan status.</CardDescription>
              </div>
              <Button asChild variant="inverse" size="sm" className="shrink-0">
                <Link to="/orders">Lihat semua</Link>
              </Button>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col gap-3">
              {/* Spotlight Banner if Active Order Exists (zero duplicate card!) */}
              {activeOrder && (
                <Link
                  to={`/orders/${activeOrder.id}`}
                  className="ios-subcard group flex flex-col justify-between gap-3 bg-secondary p-4 text-secondary-foreground transition-colors hover:bg-[#B8E4CF] sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Pill variant="primary">Sedang Berjalan</Pill>
                      <Pill variant="neutral" className="code-mono font-bold">
                        {activeOrder.bookingCode}
                      </Pill>
                      <OrderStatusBadge status={activeOrder.status} />
                    </div>
                    <p className="truncate font-display text-sm font-bold text-foreground">
                      {activeOrder.mode === 'PICKUP'
                        ? activeOrder.pickupAddress
                        : activeOrder.dropPoint?.name}
                    </p>
                    <p className="tabular-data text-xs font-medium text-tertiary/85">
                      {new Date(activeOrder.scheduledDate).toLocaleDateString('id-ID')},{' '}
                      {TIME_SLOT_LABELS[activeOrder.timeSlot]} · Est.{' '}
                      {formatKg(activeOrder.totalEstimatedWeightKg, 1)}
                    </p>
                  </div>
                  <span className="inline-flex w-full shrink-0 items-center justify-center gap-1.5 rounded-full bg-card px-4 py-2.5 text-xs font-bold text-foreground transition-colors group-hover:bg-primary group-hover:text-white sm:w-auto sm:py-2">
                    <span>Pantau</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </Link>
              )}

              {recentOrders.length === 0 ? (
                <div className="ios-subcard flex flex-1 flex-col items-center justify-center gap-3 bg-card p-8 text-center">
                  <p className="text-sm text-muted-foreground">
                    Belum ada riwayat pesanan. Mulai setor limbah terpilah pertama Anda.
                  </p>
                  <Button asChild size="sm">
                    <Link to="/orders/new">Buat Setoran</Link>
                  </Button>
                </div>
              ) : (
                <div className="flex flex-1 flex-col gap-3">
                  {recentOrders.slice(0, 4).map((ord) => (
                    <div
                      key={ord.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => navigate(`/orders/${ord.id}`)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          navigate(`/orders/${ord.id}`);
                        }
                      }}
                      className="ios-subcard group grid cursor-pointer grid-cols-1 items-center gap-2 bg-card p-4 transition-colors duration-150 hover:bg-secondary/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-12 sm:gap-3"
                    >
                      <div className="flex items-center justify-between sm:col-span-3 sm:block">
                        <p className="code-mono text-xs font-bold text-foreground">{ord.bookingCode}</p>
                        <p className="text-xs text-muted-foreground">
                          {ord.mode === 'PICKUP' ? 'Jemput Rumah' : 'Setor Mandiri'}
                        </p>
                      </div>

                      <div className="min-w-0 sm:col-span-4">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {ord.mode === 'PICKUP' ? ord.pickupAddress : ord.dropPoint?.name}
                        </p>
                        <p className="tabular-data text-[11px] text-muted-foreground">
                          {new Date(ord.scheduledDate).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </p>
                      </div>

                      <div className="flex items-center justify-between sm:col-span-2 sm:justify-end">
                        <span className="text-xs text-muted-foreground sm:hidden">Berat</span>
                        <span className="tabular-data text-sm font-bold text-foreground">
                          {formatKg(ord.totalActualWeightKg ?? ord.totalEstimatedWeightKg, 1)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between sm:col-span-3 sm:justify-end sm:gap-2">
                        <OrderStatusBadge status={ord.status} />
                        <span
                          aria-hidden="true"
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-low text-muted-foreground transition-colors duration-150 group-hover:bg-primary group-hover:text-white"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Middle Row Right (4 cols): Distinct Light Mint Wash Drop-Point Terdekat (matches gap-3 & p-4!) */}
          <div className="ios-card flex flex-col bg-primary-soft text-tertiary lg:col-span-4">
            <div className="flex flex-row items-start justify-between gap-2 p-5 pb-4 sm:p-6 sm:pb-4">
              <div>
                <h3 className="font-display text-base font-bold tracking-tight text-foreground sm:text-lg">
                  Drop-Point Terdekat
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-tertiary/80 sm:text-sm">
                  Titik setor aktif beserta kapasitasnya.
                </p>
              </div>
              <Link
                to="/explore"
                aria-label="Buka peta drop-point lengkap"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-card text-primary transition-colors hover:bg-primary hover:text-white"
              >
                <Compass className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="flex flex-1 flex-col gap-3 p-5 pt-0 sm:p-6 sm:pt-0">
              {nearbyPoints.length === 0 ? (
                <div className="ios-subcard flex flex-1 items-center justify-center bg-card p-6 text-center text-xs text-muted-foreground">
                  Belum ada Drop-Point aktif yang tersedia.
                </div>
              ) : (
                nearbyPoints.map((dp) => {
                  const barColor =
                    dp.capacityStatus === 'FULL'
                      ? 'bg-destructive'
                      : dp.capacityStatus === 'NEAR_FULL'
                        ? 'bg-warning'
                        : 'bg-primary';

                  return (
                    <Link
                      key={dp.id}
                      to={`/orders/new?mode=SELF_DROPOFF&dropPointId=${dp.id}`}
                      className="ios-subcard flex flex-1 flex-col justify-between bg-card p-4 transition-colors hover:bg-secondary/75"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-bold leading-snug text-foreground">{dp.name}</p>
                          <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                            <MapPin className="h-3 w-3 shrink-0 text-primary" aria-hidden="true" />
                            <span>{dp.operatingHours}</span>
                          </p>
                        </div>
                        {dp.distanceKm !== null && (
                          <span className="tabular-data shrink-0 whitespace-nowrap rounded-full bg-surface-low px-2.5 py-0.5 text-[11px] font-bold text-foreground">
                            {formatKm(dp.distanceKm)}
                          </span>
                        )}
                      </div>

                      <div className="mt-3 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-muted-foreground">Okupansi</span>
                          <span className="tabular-data font-bold text-foreground">
                            {dp.occupancyPercent.toFixed(0)}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-low">
                          <div
                            className={cn('h-full rounded-full transition-[width] duration-300', barColor)}
                            style={{ width: `${Math.min(dp.occupancyPercent, 100)}%` }}
                          />
                        </div>
                      </div>
                    </Link>
                  );
                })
              )}
            </div>
          </div>

          {/* Bottom Row: Left 7 cols (Game-Style Podium Leaderboard) | Right 5 cols (Target Kolektif Bandung) */}
          {leaderboard && (
            <>
              <Card className="flex flex-col lg:col-span-7">
                <CardHeader className="pb-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle>Papan Peringkat Warga Bandung</CardTitle>
                      <CardDescription>
                        Podium kontributor teratas berdasarkan berat limbah terverifikasi.
                      </CardDescription>
                    </div>
                    <Button asChild variant="inverse" size="sm" className="shrink-0">
                      <Link to="/achievements?tab=leaderboard">
                        <span>Top 10</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col justify-end">
                  {/* Game-Style Top-3 Visual Podium Only (#2 Left | #1 Elevated Emerald Center | #3 Right) */}
                  <div className="grid grid-cols-3 items-end gap-2.5 pt-2 sm:gap-3.5">
                    {[1, 0, 2].map((podiumIdx) => {
                      const entry = leaderboard.topCitizens[podiumIdx];
                      const rank = podiumIdx + 1;
                      const isFirst = rank === 1;
                      const isSecond = rank === 2;
                      const initials = entry
                        ? entry.fullName
                            .split(' ')
                            .slice(0, 2)
                            .map((w) => w[0]?.toUpperCase() ?? '')
                            .join('')
                        : `#${rank}`;

                      if (!entry) {
                        return (
                          <div
                            key={`podium-empty-${rank}`}
                            className={cn(
                              'ios-subcard flex flex-col items-center justify-center border border-dashed border-border bg-card/60 p-3 text-center sm:p-4',
                              isFirst
                                ? 'min-h-[216px]'
                                : isSecond
                                  ? 'min-h-[184px]'
                                  : 'min-h-[164px]'
                            )}
                          >
                            <span className="tabular-data flex h-10 w-10 items-center justify-center rounded-full bg-surface-low text-xs font-bold text-muted-foreground">
                              #{rank}
                            </span>
                            <p className="mt-2 text-xs font-medium text-muted-foreground">
                              Posisi terbuka
                            </p>
                          </div>
                        );
                      }

                      const entryTier = getCitizenEcoTier(entry.totalKg);
                      return (
                        <button
                          key={entry.userId}
                          type="button"
                          onClick={() => void openPublicProfile(entry.userId)}
                          className={cn(
                            'ios-subcard group relative flex flex-col items-center justify-between gap-2 text-center transition-colors duration-150',
                            isFirst
                              ? 'min-h-[212px] bg-primary p-3.5 pt-5 text-white hover:bg-primary-hover sm:p-5'
                              : entry.isCurrentUser
                                ? isSecond
                                  ? 'min-h-[186px] bg-secondary p-3.5 text-tertiary hover:bg-secondary/80 sm:p-4'
                                  : 'min-h-[172px] bg-secondary p-3.5 text-tertiary hover:bg-secondary/80 sm:p-4'
                                : isSecond
                                  ? 'min-h-[186px] bg-card p-3.5 text-foreground hover:bg-primary-soft/70 sm:p-4'
                                  : 'min-h-[172px] bg-card p-3.5 text-foreground hover:bg-primary-soft/70 sm:p-4'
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

                          {/* Single-line rank + Anda pill so #1 is always tallest on mobile portrait */}
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-extrabold sm:text-xs',
                              isFirst
                                ? 'bg-secondary text-tertiary'
                                : entry.isCurrentUser
                                  ? 'bg-primary text-white'
                                  : isSecond
                                    ? 'bg-primary-soft text-primary'
                                    : 'bg-warning-soft text-warning'
                            )}
                          >
                            {isFirst && <Crown className="h-3 w-3 shrink-0" aria-hidden="true" />}
                            <span>#{rank}{entry.isCurrentUser ? ' · Anda' : ''}</span>
                          </span>

                          <div className="flex flex-col items-center gap-1">
                            <span
                              className={cn(
                                'flex items-center justify-center rounded-full font-display font-extrabold',
                                isFirst
                                  ? 'h-11 w-11 bg-secondary text-xs text-tertiary sm:h-12 sm:w-12 sm:text-sm'
                                  : 'h-10 w-10 bg-primary-soft text-xs text-primary sm:h-11 sm:w-11 sm:text-sm'
                              )}
                            >
                              {initials}
                            </span>
                            <p
                              className={cn(
                                'line-clamp-1 font-display text-xs font-extrabold sm:text-sm',
                                isFirst ? 'text-white' : 'text-foreground'
                              )}
                            >
                              {entry.fullName.split(' ')[0]}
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

                          <p
                            className={cn(
                              'tabular-data font-display text-sm font-extrabold sm:text-base',
                              isFirst ? 'text-white' : 'text-primary'
                            )}
                          >
                            {formatKg(entry.totalKg, 1)}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>

              {/* Right 5 cols: Soft Mint-Jade Target Kolektif Bandung Mission Card (Consistent gap-3 rhythm) */}
              <div className="ios-card relative flex flex-col justify-between gap-3 overflow-hidden bg-secondary p-6 text-secondary-foreground lg:col-span-5">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 220 220"
                  fill="none"
                  className="pointer-events-none absolute -bottom-12 -right-12 h-44 w-44 select-none"
                >
                  <circle cx="155" cy="155" r="120" fill="#BBE5D0" />
                  <circle cx="155" cy="155" r="76" stroke="#DDF6EA" strokeWidth="12" />
                </svg>

                <div className="relative z-10 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-tertiary">Misi Bersama</p>
                    <h3 className="mt-1 font-display text-xl font-extrabold text-foreground">
                      Target Kolektif Bandung
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-tertiary/85 sm:text-sm">
                      Kontribusi gabungan seluruh warga aktif EcoDrop.
                    </p>
                  </div>
                  <span className="ios-chip flex h-10 w-10 shrink-0 items-center justify-center bg-card text-primary">
                    <Users className="h-5 w-5" aria-hidden="true" />
                  </span>
                </div>

                <div className="ios-subcard relative z-10 flex flex-1 flex-col justify-between gap-4 bg-card p-5 text-foreground">
                  <div className="flex items-end justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">Terkumpul bersama</p>
                      <p className="tabular-data mt-1 font-display text-3xl font-extrabold text-foreground">
                        {formatKg(leaderboard.communityTotalKg, 1)}
                      </p>
                    </div>
                    <p className="tabular-data text-xs font-bold text-primary">
                      Target {formatKg(leaderboard.communityGoalKg, 0)} ({leaderboard.goalProgressPercent}%)
                    </p>
                  </div>
                  <div className="space-y-2">
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-low">
                      <div
                        className="h-full rounded-full bg-primary transition-[width] duration-300"
                        style={{ width: `${leaderboard.goalProgressPercent}%` }}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Emisi dicegah bersama:{' '}
                      <strong className="tabular-data text-foreground">
                        {leaderboard.communityTotalCo2Kg.toFixed(1)} kg CO₂e
                      </strong>
                    </p>
                  </div>
                </div>

                {leaderboard.myRank && (
                  <div className="ios-chip relative z-10 flex items-center justify-between bg-primary px-4 py-3.5 text-xs text-white">
                    <span className="font-semibold text-white/90">Posisi Anda saat ini</span>
                    <span className="tabular-data font-display text-sm font-extrabold text-white">
                      Peringkat #{leaderboard.myRank.rank} · {formatKg(leaderboard.myRank.totalKg, 1)}
                    </span>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* Animated Eco-Tier Explanation Modal */}
      <Modal
        open={tierModalOpen}
        onClose={() => setTierModalOpen(false)}
        ariaLabel="Detail Eco-Tier Warga"
        className="sm:max-w-xl"
        header={
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <TierEmblem level={ecoTier.level} size={42} />
              <div>
                <h2 className="font-display text-lg font-extrabold text-foreground">
                  Sistem Eco-Tier Warga
                </h2>
                <p className="text-xs text-muted-foreground">
                  Bonus Eco-Points otomatis di setiap setoran selesai.
                </p>
              </div>
            </div>
            <ModalCloseButton onClick={() => setTierModalOpen(false)} />
          </div>
        }
        footer={
          <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <Button asChild variant="tonal" size="default" className="w-full sm:w-auto">
              <Link to="/achievements" onClick={() => setTierModalOpen(false)}>
                <span>Lihat Semua Pencapaian</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button
              type="button"
              size="default"
              onClick={() => setTierModalOpen(false)}
              className="w-full px-6 sm:w-auto"
            >
              Mengerti
            </Button>
          </div>
        }
      >
        <div className="space-y-2">
          {CITIZEN_TIERS.map((tier, idx) => {
            const isCurrent = ecoTier.level === idx + 1;
            const isUnlocked = (summary?.totalWeightKg ?? 0) >= tier.minKg;
            const isCompleted = isUnlocked && !isCurrent;

            return (
              <div
                key={tier.name}
                className={cn(
                  'ios-subcard flex items-start justify-between gap-3 p-3.5 transition-colors',
                  isCurrent
                    ? 'bg-secondary text-secondary-foreground'
                    : isCompleted
                      ? 'bg-surface-low text-foreground'
                      : 'bg-surface-low/60 opacity-75'
                )}
              >
                <div className="flex min-w-0 items-start gap-3">
                  <TierEmblem level={idx + 1} size={40} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p
                        className={cn(
                          'font-display text-sm font-bold',
                          isUnlocked ? 'text-foreground' : 'text-muted-foreground'
                        )}
                      >
                        Level {idx + 1} · {tier.name}
                      </p>
                      {isCurrent && (
                        <span className="whitespace-nowrap rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-bold text-white">
                          Tier Anda
                        </span>
                      )}
                      {isCompleted && (
                        <span className="whitespace-nowrap rounded-full bg-card px-2.5 py-0.5 text-[10px] font-bold text-primary">
                          Terlewati
                        </span>
                      )}
                      {!isUnlocked && (
                        <span className="whitespace-nowrap rounded-full bg-card px-2.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                          Terkunci
                        </span>
                      )}
                    </div>
                    <p
                      className={cn(
                        'mt-0.5 text-xs font-bold',
                        isCurrent ? 'text-tertiary' : 'text-primary'
                      )}
                    >
                      {tier.bonusPercent > 0
                        ? `Bonus +${tier.bonusPercent}% Eco-Points tiap setoran`
                        : 'Tarif dasar warga'}
                    </p>
                    <p
                      className={cn(
                        'mt-1 text-xs leading-relaxed',
                        isCurrent ? 'text-tertiary/85' : 'text-muted-foreground'
                      )}
                    >
                      {tier.description}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <span
                    className={cn(
                      'tabular-data text-xs font-bold',
                      isCurrent
                        ? 'text-tertiary'
                        : isCompleted
                          ? 'text-foreground'
                          : 'text-muted-foreground'
                    )}
                  >
                    {tier.minKg === 0 ? '0 kg' : `${tier.minKg}+ kg`}
                  </span>
                  {isUnlocked ? (
                    <span
                      className={cn(
                        'flex h-5 w-5 items-center justify-center rounded-full',
                        isCurrent
                          ? 'bg-primary text-white'
                          : 'bg-primary-soft text-primary'
                      )}
                    >
                      <Check className="h-3 w-3" aria-hidden="true" />
                    </span>
                  ) : (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-card text-muted-foreground">
                      <Lock className="h-3 w-3" aria-hidden="true" />
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Modal>

      {/* Public Profile Modal for clickable Top-3 Leaderboard Podium */}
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
