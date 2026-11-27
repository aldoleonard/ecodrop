import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUpRight,
  Banknote,
  Check,
  Compass,
  Gift,
  Info,
  Lock,
  MapPin,
  Plus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { OrderStatusBadge } from '@/components/shared/OrderStatusBadge';
import { TierEmblem } from '@/components/gamification/GamificationArtwork';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { CITIZEN_TIERS, getCitizenEcoTier } from '@/lib/gamification';
import { cn, formatKg, formatKm, formatPoints } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { useRealtimeStore } from '@/stores/realtime.store';
import { ApiSuccessResponse } from '@/types/auth';
import { CommunityLeaderboardDto, OrderDto, TIME_SLOT_LABELS } from '@/types/order';
import { DropPoint } from '@/types/spatial';
import { WalletSummary } from '@/types/wallet';

export function UserDashboardPage() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const lastOrderEventAt = useRealtimeStore((s) => s.lastOrderEventAt);
  const lastWalletEventAt = useRealtimeStore((s) => s.lastWalletEventAt);

  const [summary, setSummary] = useState<WalletSummary | null>(null);
  const [recentOrders, setRecentOrders] = useState<OrderDto[]>([]);
  const [nearbyPoints, setNearbyPoints] = useState<DropPoint[]>([]);
  const [leaderboard, setLeaderboard] = useState<CommunityLeaderboardDto | null>(null);
  const [tierModalOpen, setTierModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    try {
      const dpParams: Record<string, string> = { openOnly: 'true' };
      if (user?.defaultLat != null && user?.defaultLng != null) {
        dpParams.lat = String(user.defaultLat);
        dpParams.lng = String(user.defaultLng);
      }

      const [sumRes, ordRes, dpRes, lbRes] = await Promise.all([
        api.get<ApiSuccessResponse<WalletSummary>>('/wallet/summary'),
        api.get<ApiSuccessResponse<OrderDto[]>>('/orders/my', { params: { limit: 5 } }),
        api.get<ApiSuccessResponse<DropPoint[]>>('/drop-points', { params: dpParams }),
        api.get<ApiSuccessResponse<CommunityLeaderboardDto>>('/orders/leaderboard'),
      ]);
      setSummary(sumRes.data.data);
      setRecentOrders(ordRes.data.data);
      setNearbyPoints(dpRes.data.data.slice(0, 3));
      setLeaderboard(lbRes.data.data);
    } finally {
      setLoading(false);
    }
  }, [user?.defaultLat, user?.defaultLng]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard, lastOrderEventAt, lastWalletEventAt]);

  useEffect(() => {
    if (!tierModalOpen) return;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyPaddingRight = document.body.style.paddingRight;

    document.documentElement.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
      document.documentElement.style.setProperty('--modal-scrollbar-comp', `${scrollbarWidth}px`);
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTierModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.paddingRight = prevBodyPaddingRight;
      document.documentElement.style.removeProperty('--modal-scrollbar-comp');
      window.removeEventListener('keydown', onKey);
    };
  }, [tierModalOpen]);

  const activeOrder = recentOrders.find(
    (o) => o.status === 'PENDING' || o.status === 'ASSIGNED' || o.status === 'ON_THE_WAY'
  );

  const ecoTier = useMemo(
    () => getCitizenEcoTier(summary?.totalWeightKg ?? 0),
    [summary?.totalWeightKg]
  );

  return (
    <div className="space-y-6">
      {/* Editorial Greeting + Inline Metrics */}
      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-sm font-medium text-muted-foreground">Ruang Warga · Kota Bandung</p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground sm:text-[32px]">
            Selamat datang, {user?.fullName}
          </h1>
        </div>

        <div className="grid grid-cols-3 gap-4 border-t border-border/80 pt-4 sm:flex sm:items-center sm:gap-9 lg:border-t-0 lg:pt-0">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Total limbah</p>
            <p className="tabular-data mt-1 font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {formatKg(summary?.totalWeightKg ?? 0, 1)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">CO₂e dicegah</p>
            <p className="tabular-data mt-1 font-display text-xl font-bold tracking-tight text-[#155E63] sm:text-2xl">
              {(summary?.totalCo2Kg ?? 0).toFixed(1)} kg
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Order selesai</p>
            <p className="tabular-data mt-1 font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {summary?.completedOrdersCount ?? 0}
            </p>
          </div>
        </div>
      </div>

      {loading && !summary ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12" aria-busy="true">
          <span className="sr-only">Memuat beranda warga...</span>
          {/* Left 5-col Saldo Card Skeleton */}
          <div className="ios-card flex flex-col justify-between gap-6 border border-border bg-card p-6 lg:col-span-5">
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

          {/* Right 7-col Active Order + 2 Shortcuts Skeleton */}
          <div className="flex flex-col justify-between gap-4 lg:col-span-7">
            <div className="ios-card space-y-4 border border-border bg-card p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-2">
                  <Skeleton className="h-5 w-44 rounded-full" />
                  <Skeleton className="h-3.5 w-64 rounded-full" />
                </div>
                <Skeleton className="h-9 w-28 rounded-full" />
              </div>
              <Skeleton className="ios-subcard h-24 w-full" />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="ios-card flex items-center gap-3.5 border border-border bg-card p-5">
                <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-28 rounded-full" />
                  <Skeleton className="h-3 w-36 rounded-full" />
                </div>
              </div>
              <div className="ios-card flex items-center gap-3.5 border border-border bg-card p-5">
                <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-32 rounded-full" />
                  <Skeleton className="h-3 w-36 rounded-full" />
                </div>
              </div>
            </div>
          </div>

          {/* Bottom 8-col Recent Orders + 4-col Nearby Drop-Points Skeleton */}
          <div className="ios-card space-y-4 border border-border bg-card p-6 lg:col-span-8">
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
          <div className="ios-card space-y-3 border border-border bg-card p-6 lg:col-span-4">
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
        <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
          {/* Top Row Left (5 cols): Matte Deep Charcoal Eco-Wallet Anchor Card (DESIGN.md v2.2) */}
          <div className="ios-card dark-surface flex flex-col justify-between gap-5 bg-[#18181B] p-6 text-white lg:col-span-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-zinc-400">Saldo Eco-Points aktif</p>
                <p className="tabular-data mt-1.5 font-display text-[36px] font-extrabold leading-none tracking-tight text-white">
                  {formatPoints(user?.pointsBalance ?? summary?.pointsBalance ?? 0)}
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-white/10 text-[#94D2D6]">
                <Wallet className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>

            {/* Ledger Breakdown */}
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="ios-subcard bg-white/[0.07] p-4">
                  <p className="text-xs text-zinc-400">Poin masuk</p>
                  <p className="tabular-data mt-1 font-display text-lg font-bold text-white">
                    {formatPoints(summary?.totalEarned ?? 0)}
                  </p>
                </div>
                <div className="ios-subcard bg-white/[0.07] p-4">
                  <p className="text-xs text-zinc-400">Poin terpakai</p>
                  <p className="tabular-data mt-1 font-display text-lg font-bold text-white">
                    {formatPoints(summary?.totalSpent ?? 0)}
                  </p>
                </div>
              </div>

              <div className="ios-subcard flex items-center justify-between bg-white/[0.07] px-4 py-3 text-xs">
                <span className="inline-flex items-center gap-2 text-zinc-300">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-zinc-400" aria-hidden="true" />
                  <span>Poin tertahan (Payout hold)</span>
                </span>
                <span className="tabular-data font-semibold text-white">
                  {formatPoints(summary?.pendingHoldPoints ?? 0)}
                </span>
              </div>
            </div>

            {/* 50/50 Full-Width Actions */}
            <div className="grid grid-cols-2 gap-2.5">
              <Button asChild variant="inverse" className="w-full">
                <Link to="/rewards">
                  <Gift className="h-4 w-4" aria-hidden="true" />
                  <span>Tukar Reward</span>
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="w-full border-white/20 bg-transparent text-white hover:border-white/35 hover:bg-white/10 hover:text-white"
              >
                <Link to="/wallet">Buka Eco-Wallet</Link>
              </Button>
            </div>
          </div>

          {/* Top Row Right (7 cols): Active Order + 2 Compact Action Tiles */}
          <div className="flex flex-col gap-4 lg:col-span-7">
            <Card className="flex flex-1 flex-col">
              <CardHeader className="flex flex-row items-start justify-between gap-3">
                <div>
                  <CardTitle>Pesanan Aktif Saat Ini</CardTitle>
                  <CardDescription>
                    Status diperbarui otomatis saat kurir atau admin memproses.
                  </CardDescription>
                </div>
                <Button asChild size="sm" variant="default" className="shrink-0">
                  <Link to="/orders/new">
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Setor Limbah</span>
                  </Link>
                </Button>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col justify-center">
                {activeOrder ? (
                  <div className="ios-subcard flex flex-col justify-between gap-4 bg-background p-4 sm:flex-row sm:items-center">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="code-mono rounded-full bg-card px-3 py-1 text-xs font-semibold text-foreground">
                          {activeOrder.bookingCode}
                        </span>
                        <OrderStatusBadge status={activeOrder.status} />
                      </div>
                      <p className="truncate text-[15px] font-semibold text-foreground">
                        {activeOrder.mode === 'PICKUP'
                          ? activeOrder.pickupAddress
                          : activeOrder.dropPoint?.name}
                      </p>
                      <p className="tabular-data text-xs text-muted-foreground">
                        {new Date(activeOrder.scheduledDate).toLocaleDateString('id-ID')} ·{' '}
                        {TIME_SLOT_LABELS[activeOrder.timeSlot]} · Est.{' '}
                        {formatKg(activeOrder.totalEstimatedWeightKg, 1)}
                      </p>
                    </div>
                    <Button
                      asChild
                      size="sm"
                      variant="outline"
                      className="w-full shrink-0 sm:w-auto sm:self-center"
                    >
                      <Link to={`/orders/${activeOrder.id}`}>
                        <span>Lihat detail</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                ) : (
                  <div className="ios-subcard flex flex-col items-start justify-between gap-3 bg-background p-4 sm:flex-row sm:items-center">
                    <p className="text-sm text-muted-foreground">
                      Belum ada pesanan aktif. Jadwalkan penjemputan atau setor mandiri ke Drop-Point terdekat.
                    </p>
                    <Button asChild size="sm" variant="outline" className="shrink-0">
                      <Link to="/explore">Lihat Peta</Link>
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Link
                to="/explore"
                className="ios-card group flex items-center justify-between border border-border bg-card p-5 transition-colors hover:border-foreground/20 hover:bg-background"
              >
                <div className="flex items-center gap-3.5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-[#E9F4F4] text-[#155E63] transition-colors group-hover:bg-[#155E63] group-hover:text-white">
                    <Compass className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-display text-sm font-bold text-foreground">Peta Drop-Point</p>
                    <p className="text-xs text-muted-foreground">Cari titik terdekat di Bandung</p>
                  </div>
                </div>
                <ArrowUpRight
                  className="h-4 w-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground"
                  aria-hidden="true"
                />
              </Link>

              <Link
                to="/wallet/payout"
                className="ios-card group flex items-center justify-between border border-border bg-card p-5 transition-colors hover:border-foreground/20 hover:bg-background"
              >
                <div className="flex items-center gap-3.5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-background text-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                    <Banknote className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-display text-sm font-bold text-foreground">Cairkan Poin</p>
                    <p className="text-xs text-muted-foreground">Transfer ke Bank atau E-Wallet</p>
                  </div>
                </div>
                <ArrowUpRight
                  className="h-4 w-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </div>

          {/* Middle Row Left (8 cols): Interactive Recent Orders Feed/Table */}
          <Card className="flex flex-col lg:col-span-8">
            <CardHeader className="flex flex-row items-center justify-between gap-3">
              <div>
                <CardTitle>Pesanan Terbaru</CardTitle>
                <CardDescription>Klik baris untuk membuka detail dan riwayat status.</CardDescription>
              </div>
              <Button asChild variant="outline" size="sm" className="shrink-0">
                <Link to="/orders">Lihat semua</Link>
              </Button>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col">
              {recentOrders.length === 0 ? (
                <div className="ios-subcard flex flex-1 items-center justify-center bg-background p-8 text-center text-sm text-muted-foreground">
                  Belum ada riwayat pesanan.
                </div>
              ) : (
                <div className="flex flex-1 flex-col gap-2">
                  {/* Column Headers (Desktop/Tablet) */}
                  <div className="hidden grid-cols-12 items-center px-3.5 pb-1 text-xs font-medium text-muted-foreground sm:grid">
                    <span className="col-span-2">Pesanan</span>
                    <span className="col-span-4">Lokasi / Drop-Point</span>
                    <span className="col-span-2 text-right">Berat</span>
                    <span className="col-span-3 pl-4">Status</span>
                    <span className="col-span-1 text-right" aria-hidden="true" />
                  </div>

                  {recentOrders.map((ord) => (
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
                      className="ios-subcard group grid grid-cols-1 items-center gap-2 bg-background/70 px-3.5 py-3 transition-colors duration-150 hover:bg-muted/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-12 sm:gap-3"
                    >
                      <div className="flex items-center justify-between sm:col-span-2 sm:block">
                        <p className="code-mono text-xs font-semibold text-foreground">{ord.bookingCode}</p>
                        <p className="text-xs text-muted-foreground">
                          {ord.mode === 'PICKUP' ? 'Jemput Rumah' : 'Setor Mandiri'}
                        </p>
                      </div>

                      <div className="min-w-0 sm:col-span-4">
                        <p className="truncate text-sm font-medium text-foreground">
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
                        <span className="tabular-data text-sm font-semibold text-foreground">
                          {formatKg(ord.totalActualWeightKg ?? ord.totalEstimatedWeightKg, 1)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between sm:col-span-3 sm:pl-4">
                        <OrderStatusBadge status={ord.status} />
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground sm:hidden">
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                      </div>

                      <div className="hidden justify-end sm:col-span-1 sm:flex">
                        <span
                          aria-hidden="true"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-[background-color,border-color,color] duration-150 group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground"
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

          {/* Middle Row Right (4 cols): Nearby Bandung Drop-Points Bento (even flex-1 rows, zero bottom void) */}
          <Card className="flex flex-col lg:col-span-4">
            <CardHeader className="flex flex-row items-start justify-between gap-2 pb-4">
              <div>
                <CardTitle>Drop-Point Terdekat</CardTitle>
                <CardDescription>Titik setor aktif beserta kapasitasnya.</CardDescription>
              </div>
              <Link
                to="/explore"
                aria-label="Buka peta drop-point lengkap"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground"
              >
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col gap-3">
              {nearbyPoints.length === 0 ? (
                <div className="ios-subcard flex flex-1 items-center justify-center bg-background p-6 text-center text-xs text-muted-foreground">
                  Belum ada Drop-Point aktif yang tersedia.
                </div>
              ) : (
                nearbyPoints.map((dp) => {
                  const barColor =
                    dp.capacityStatus === 'FULL'
                      ? 'bg-[#9B2242]'
                      : dp.capacityStatus === 'NEAR_FULL'
                        ? 'bg-[#8A5A12]'
                        : 'bg-[#155E63]';

                  return (
                    <Link
                      key={dp.id}
                      to={`/orders/new?mode=SELF_DROPOFF&dropPointId=${dp.id}`}
                      className="ios-subcard flex flex-1 flex-col justify-between bg-background p-4 transition-colors hover:bg-muted/80"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-foreground">{dp.name}</p>
                          <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
                            <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">{dp.operatingHours}</span>
                          </p>
                        </div>
                        {dp.distanceKm !== null && (
                          <span className="tabular-data shrink-0 whitespace-nowrap rounded-full bg-card px-2.5 py-0.5 text-[11px] font-semibold text-foreground">
                            {formatKm(dp.distanceKm)}
                          </span>
                        )}
                      </div>

                      <div className="mt-3 space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-muted-foreground">Okupansi</span>
                          <span className="tabular-data font-semibold text-foreground">
                            {dp.occupancyPercent.toFixed(0)}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-border/80">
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
            </CardContent>
          </Card>

          {/* Bottom Row: Left 5 cols (Eco-Tier + Target Kolektif stacked) | Right 7 cols (Leaderboard) — zero 200px void! */}
          {leaderboard && (
            <>
              <div className="flex flex-col gap-4 lg:col-span-5">
                {/* Eco-Tier Progress Card */}
                <Card>
                  <CardHeader className="flex flex-row items-start justify-between gap-3 pb-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <TierEmblem level={ecoTier.level} size={44} />
                      <div className="min-w-0">
                        <CardTitle className="truncate text-base">
                          Eco-Tier: {ecoTier.name}
                        </CardTitle>
                        <CardDescription className="mt-0.5 text-xs">
                          Level {ecoTier.level}/{ecoTier.totalLevels} ·{' '}
                          {ecoTier.bonusPercent > 0
                            ? `Bonus +${ecoTier.bonusPercent}% poin`
                            : 'Akses standar warga'}
                        </CardDescription>
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setTierModalOpen(true)}
                      className="shrink-0"
                    >
                      <Info className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Detail</span>
                    </Button>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">
                          {ecoTier.nextTierName
                            ? `${formatKg(ecoTier.remainingKg, 1)} lagi menuju ${ecoTier.nextTierName}`
                            : 'Tier tertinggi tercapai'}
                        </span>
                        <span className="tabular-data font-bold text-[#155E63]">
                          {ecoTier.progressPercent}%
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-[#155E63] transition-[width] duration-300"
                          style={{ width: `${ecoTier.progressPercent}%` }}
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Target Kolektif Bandung Card */}
                <Card className="flex flex-1 flex-col">
                  <CardHeader className="pb-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <CardTitle>Target Kolektif Bandung</CardTitle>
                        <CardDescription>
                          Kontribusi gabungan seluruh warga EcoDrop.
                        </CardDescription>
                      </div>
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-[#E9F4F4] text-[#155E63]">
                        <Users className="h-5 w-5" aria-hidden="true" />
                      </span>
                    </div>
                  </CardHeader>
                  <CardContent className="flex flex-1 flex-col gap-3">
                    <div className="ios-subcard flex flex-1 flex-col justify-between gap-3 bg-background p-4">
                      <div className="flex items-end justify-between gap-2">
                        <div>
                          <p className="text-xs text-muted-foreground">Terkumpul bersama</p>
                          <p className="tabular-data mt-0.5 font-display text-2xl font-bold text-foreground">
                            {formatKg(leaderboard.communityTotalKg, 1)}
                          </p>
                        </div>
                        <p className="tabular-data text-xs font-semibold text-[#155E63]">
                          Target {formatKg(leaderboard.communityGoalKg, 0)} ({leaderboard.goalProgressPercent}%)
                        </p>
                      </div>
                      <div className="space-y-2.5">
                        <div className="h-2 w-full overflow-hidden rounded-full bg-border/80">
                          <div
                            className="h-full rounded-full bg-[#155E63] transition-[width] duration-300"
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
                      <div className="ios-subcard flex items-center justify-between bg-background px-4 py-3 text-xs">
                        <span className="font-medium text-muted-foreground">Posisi Anda saat ini</span>
                        <span className="tabular-data font-display text-sm font-bold text-[#155E63]">
                          Peringkat #{leaderboard.myRank.rank} · {formatKg(leaderboard.myRank.totalKg, 1)}
                        </span>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              <Card className="flex flex-col lg:col-span-7">
                <CardHeader className="pb-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle>Papan Peringkat Warga Bandung</CardTitle>
                      <CardDescription>
                        Kontributor teratas berdasarkan total limbah terverifikasi.
                      </CardDescription>
                    </div>
                    <Link
                      to="/achievements?tab=leaderboard"
                      aria-label="Buka papan peringkat Top 10"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground"
                    >
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col gap-2.5">
                  {[1, 2, 3, 4, 5].map((slotRank) => {
                    const entry = leaderboard.topCitizens[slotRank - 1];
                    if (!entry) {
                      return (
                        <div
                          key={`empty-rank-${slotRank}`}
                          className="ios-subcard flex min-h-[68px] items-center justify-between gap-3 border border-dashed border-border bg-background/50 px-4 py-3 text-sm"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="tabular-data flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-card text-xs font-bold text-muted-foreground">
                              {slotRank}
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-muted-foreground">
                                Posisi #{slotRank} masih terbuka
                              </p>
                              <p className="text-xs text-muted-foreground/80">
                                Setor limbah terpilah untuk masuk 5 besar Bandung
                              </p>
                            </div>
                          </div>
                          <span className="tabular-data shrink-0 text-xs font-medium text-muted-foreground">
                            0,0 kg
                          </span>
                        </div>
                      );
                    }

                    const entryTier = getCitizenEcoTier(entry.totalKg);
                    return (
                      <div
                        key={entry.userId}
                        className={cn(
                          'ios-subcard flex min-h-[68px] items-center justify-between gap-3 px-4 py-3 text-sm',
                          entry.isCurrentUser
                            ? 'bg-[#E9F4F4] ring-1 ring-inset ring-[#155E63]/25'
                            : 'bg-background'
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={cn(
                              'tabular-data flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                              entry.rank === 1
                                ? 'bg-[#18181B] text-white'
                                : entry.rank <= 3
                                  ? 'bg-[#155E63] text-white'
                                  : 'bg-card text-muted-foreground'
                            )}
                          >
                            {entry.rank}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-foreground">
                              {entry.fullName}
                              {entry.isCurrentUser && (
                                <span className="ml-1.5 text-xs font-medium text-[#155E63]">
                                  (Anda)
                                </span>
                              )}
                            </p>
                            <p className="mt-0.5 text-xs leading-snug text-muted-foreground">
                              <span className="font-semibold text-[#155E63]">{entryTier.name}</span>
                              {' · '}
                              {entry.completedOrders} setoran · {entry.totalCo2Kg.toFixed(1)} kg CO₂e
                            </p>
                          </div>
                        </div>
                        <span className="tabular-data shrink-0 font-display text-sm font-bold text-foreground">
                          {formatKg(entry.totalKg, 1)}
                        </span>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            </>
          )}
        </div>
      )}

      {/* Portaled Eco-Tier Explanation Modal (no backdrop-click dismissal) */}
      {tierModalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-label="Detail Eco-Tier Warga"
          >
            <div
              data-modal-content=""
              className="ios-card animate-popover-in max-h-[90vh] w-full max-w-lg overflow-x-hidden overflow-y-auto overscroll-contain border border-border bg-card p-5 shadow-[0_20px_50px_rgba(24,24,27,0.2)] sm:p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <TierEmblem level={ecoTier.level} size={44} />
                  <div>
                    <h2 className="font-display text-lg font-bold text-foreground">
                      Sistem Eco-Tier Warga
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Tingkatkan kontribusi untuk bonus Eco-Points otomatis di setiap setoran.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTierModalOpen(false)}
                  aria-label="Tutup"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-5 space-y-2.5">
                {CITIZEN_TIERS.map((tier, idx) => {
                  const isCurrent = ecoTier.level === idx + 1;
                  const isUnlocked = (summary?.totalWeightKg ?? 0) >= tier.minKg;
                  const isCompleted = isUnlocked && !isCurrent;

                  return (
                    <div
                      key={tier.name}
                      className={cn(
                        'ios-subcard flex items-start justify-between gap-3 p-4 transition-colors',
                        isCurrent
                          ? 'bg-[#E9F4F4] ring-1 ring-inset ring-[#155E63]/30'
                          : isCompleted
                            ? 'border border-border bg-card'
                            : 'border border-dashed border-border bg-background/60 opacity-75'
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
                              <span className="whitespace-nowrap rounded-full bg-[#155E63] px-2.5 py-0.5 text-[10px] font-semibold text-white">
                                Tier Anda
                              </span>
                            )}
                            {isCompleted && (
                              <span className="whitespace-nowrap rounded-full bg-background px-2.5 py-0.5 text-[10px] font-semibold text-[#155E63]">
                                Terlewati
                              </span>
                            )}
                            {!isUnlocked && (
                              <span className="whitespace-nowrap rounded-full bg-card px-2.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                                Terkunci
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs font-semibold text-[#155E63]">
                            {tier.bonusPercent > 0
                              ? `Bonus +${tier.bonusPercent}% Eco-Points tiap setoran`
                              : 'Akses standar warga'}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                            {tier.description}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1.5">
                        <span
                          className={cn(
                            'tabular-data text-xs font-bold',
                            isCurrent
                              ? 'text-[#155E63]'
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
                                ? 'bg-[#155E63] text-white'
                                : 'bg-[#E9F4F4] text-[#155E63]'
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

              <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <Button asChild variant="outline" className="min-h-[44px] w-full sm:w-auto">
                  <Link to="/achievements" onClick={() => setTierModalOpen(false)}>
                    <span>Lihat Semua Pencapaian</span>
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
                <Button
                  type="button"
                  onClick={() => setTierModalOpen(false)}
                  className="min-h-[44px] w-full px-6 sm:w-auto"
                >
                  Mengerti
                </Button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
