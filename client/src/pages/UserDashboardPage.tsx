import { useCallback, useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Banknote,
  Compass,
  Gift,
  Lock,
  Plus,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { OrderStatusBadge } from '@/components/shared/OrderStatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { formatKg, formatPoints } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { useRealtimeStore } from '@/stores/realtime.store';
import { ApiSuccessResponse } from '@/types/auth';
import { OrderDto, TIME_SLOT_LABELS } from '@/types/order';
import { WalletSummary } from '@/types/wallet';

export function UserDashboardPage() {
  const user = useAuthStore((s) => s.user);
  const lastOrderEventAt = useRealtimeStore((s) => s.lastOrderEventAt);
  const lastWalletEventAt = useRealtimeStore((s) => s.lastWalletEventAt);

  const [summary, setSummary] = useState<WalletSummary | null>(null);
  const [recentOrders, setRecentOrders] = useState<OrderDto[]>([]);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    try {
      const [sumRes, ordRes] = await Promise.all([
        api.get<ApiSuccessResponse<WalletSummary>>('/wallet/summary'),
        api.get<ApiSuccessResponse<OrderDto[]>>('/orders/my', { params: { limit: 5 } }),
      ]);
      setSummary(sumRes.data.data);
      setRecentOrders(ordRes.data.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard, lastOrderEventAt, lastWalletEventAt]);

  const activeOrder = recentOrders.find(
    (o) => o.status === 'PENDING' || o.status === 'ASSIGNED' || o.status === 'ON_THE_WAY'
  );

  return (
    <div className="space-y-6">
      {/* Editorial Greeting + Inline Metrics (Sentence case, unified Manrope typography) */}
      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-sm font-medium text-muted-foreground">Ruang Warga · Kota Bandung</p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground sm:text-[32px]">
            Selamat datang, {user?.fullName}
          </h1>
        </div>

        <div className="grid grid-cols-3 gap-4 border-t border-border/80 pt-4 lg:border-t-0 lg:pt-0 sm:flex sm:items-center sm:gap-9">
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
          <Skeleton className="h-64 rounded-[26px] lg:col-span-5" />
          <Skeleton className="h-64 rounded-[26px] lg:col-span-7" />
          <Skeleton className="h-64 rounded-[26px] lg:col-span-12" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left Anchor Bento (Deep Charcoal #18181B): Full Eco-Wallet Overview — zero empty void */}
          <div className="flex flex-col justify-between gap-6 rounded-[26px] bg-primary p-6 text-white lg:col-span-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-white/60">Saldo Eco-Points aktif</p>
                <p className="tabular-data mt-1.5 font-display text-[38px] font-bold leading-none tracking-tight text-white">
                  {formatPoints(user?.pointsBalance ?? summary?.pointsBalance ?? 0)}
                </p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white/85">
                <Wallet className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
            </div>

            {/* Meaningful Ledger Breakdown inside card (eliminates empty middle void) */}
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-[18px] bg-white/[0.07] px-4 py-3">
                  <p className="text-[11px] text-white/55">Total poin masuk</p>
                  <p className="tabular-data mt-1 font-display text-base font-bold text-white">
                    {formatPoints(summary?.totalEarned ?? 0)}
                  </p>
                </div>
                <div className="rounded-[18px] bg-white/[0.07] px-4 py-3">
                  <p className="text-[11px] text-white/55">Total poin terpakai</p>
                  <p className="tabular-data mt-1 font-display text-base font-bold text-white">
                    {formatPoints(summary?.totalSpent ?? 0)}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-[18px] bg-white/[0.07] px-4 py-3 text-xs">
                <span className="inline-flex items-center gap-2 text-white/70">
                  <Lock className="h-3.5 w-3.5 text-white/60" aria-hidden="true" />
                  Poin tertahan (Payout hold)
                </span>
                <span className="tabular-data font-semibold text-white">
                  {formatPoints(summary?.pendingHoldPoints ?? 0)}
                </span>
              </div>
            </div>

            {/* Consistent Monochrome + White Pill Actions (Zero AI-slop bright blue) */}
            <div className="flex flex-wrap gap-2.5">
              <Button
                asChild
                className="bg-white text-foreground hover:bg-white/90"
              >
                <Link to="/rewards">
                  <Gift className="h-4 w-4" aria-hidden="true" />
                  <span>Tukar Reward</span>
                </Link>
              </Button>
              <Button
                asChild
                variant="ghost"
                className="border border-white/15 bg-white/[0.06] text-white hover:bg-white/15 hover:text-white"
              >
                <Link to="/wallet">Buka Eco-Wallet</Link>
              </Button>
            </div>
          </div>

          {/* Right Bento Column: Active Order + 2 Compact Action Tiles */}
          <div className="flex flex-col justify-between gap-4 lg:col-span-7">
            <Card className="flex-1">
              <CardHeader className="flex flex-row items-start justify-between gap-3">
                <div>
                  <CardTitle>Pesanan Aktif Saat Ini</CardTitle>
                  <CardDescription>
                    Status diperbarui otomatis secara real-time saat kurir atau admin memproses.
                  </CardDescription>
                </div>
                <Button asChild size="sm" variant="default" className="shrink-0">
                  <Link to="/orders/new">
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Setor Limbah</span>
                  </Link>
                </Button>
              </CardHeader>
              <CardContent>
                {activeOrder ? (
                  <div className="flex flex-col justify-between gap-4 rounded-[18px] bg-muted/65 p-4 sm:flex-row sm:items-center">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="code-mono rounded-[8px] bg-card px-2.5 py-1 text-xs font-semibold text-foreground">
                          {activeOrder.bookingCode}
                        </span>
                        <OrderStatusBadge status={activeOrder.status} />
                      </div>
                      <p className="text-[15px] font-semibold text-foreground">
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
                    <Button asChild size="sm" variant="outline" className="shrink-0 self-start sm:self-center">
                      <Link to={`/orders/${activeOrder.id}`}>
                        <span>Lihat detail</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                ) : (
                  <div className="flex flex-col items-start justify-between gap-3 rounded-[18px] border border-dashed border-border p-4 sm:flex-row sm:items-center">
                    <p className="text-sm text-muted-foreground">
                      Belum ada pesanan aktif. Jadwalkan penjemputan atau setor mandiri ke drop-point terdekat.
                    </p>
                    <Button asChild size="sm" variant="outline" className="shrink-0">
                      <Link to="/explore">Lihat Peta</Link>
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Two Balanced Bento Shortcut Tiles (Unified calm neutral styling) */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Link
                to="/explore"
                className="group flex items-center justify-between rounded-[26px] border border-border bg-card p-5 transition-colors hover:border-foreground/25"
              >
                <div className="flex items-center gap-3.5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted text-foreground">
                    <Compass className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-display text-sm font-bold text-foreground">Peta Drop-Point</p>
                    <p className="text-xs text-muted-foreground">Cari titik terdekat di Bandung</p>
                  </div>
                </div>
                <ArrowUpRight
                  className="h-4 w-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>

              <Link
                to="/wallet/payout"
                className="group flex items-center justify-between rounded-[26px] border border-border bg-card p-5 transition-colors hover:border-foreground/25"
              >
                <div className="flex items-center gap-3.5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted text-foreground">
                    <Banknote className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-display text-sm font-bold text-foreground">Tarik Poin Simulasi</p>
                    <p className="text-xs text-muted-foreground">Cairkan ke Bank atau E-Wallet</p>
                  </div>
                </div>
                <ArrowUpRight
                  className="h-4 w-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </div>

          {/* Bottom Row: Clean Recent Orders Table with Generous Column Breathing Room */}
          <Card className="lg:col-span-12">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Pesanan Terbaru</CardTitle>
                <CardDescription>Ringkasan 5 transaksi setor limbah terakhir Anda.</CardDescription>
              </div>
              <Link
                to="/orders"
                className="text-xs font-semibold text-accent-ink transition-colors hover:text-foreground hover:underline"
              >
                Lihat semua
              </Link>
            </CardHeader>
            <CardContent>
              {recentOrders.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">Belum ada riwayat pesanan.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-sm">
                    <thead className="border-b border-border text-xs text-muted-foreground">
                      <tr>
                        <th className="pb-3 pr-4 font-medium">Kode</th>
                        <th className="pb-3 pr-4 font-medium">Mode</th>
                        <th className="pb-3 pr-6 font-medium">Lokasi / Drop-Point</th>
                        <th className="pb-3 pr-8 text-right font-medium">Berat</th>
                        <th className="pb-3 pr-4 font-medium">Status</th>
                        <th className="pb-3 text-right font-medium">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/70">
                      {recentOrders.map((ord) => (
                        <tr key={ord.id} className="transition-colors hover:bg-muted/45">
                          <td className="code-mono py-3.5 pr-4 text-xs font-semibold text-foreground">
                            {ord.bookingCode}
                          </td>
                          <td className="py-3.5 pr-4 text-xs text-muted-foreground">
                            {ord.mode === 'PICKUP' ? 'Jemput Rumah' : 'Setor Mandiri'}
                          </td>
                          <td className="max-w-[300px] truncate py-3.5 pr-6 text-foreground">
                            {ord.mode === 'PICKUP' ? ord.pickupAddress : ord.dropPoint?.name}
                          </td>
                          <td className="tabular-data py-3.5 pr-8 text-right font-semibold text-foreground">
                            {formatKg(ord.totalActualWeightKg ?? ord.totalEstimatedWeightKg, 1)}
                          </td>
                          <td className="py-3.5 pr-4">
                            <OrderStatusBadge status={ord.status} />
                          </td>
                          <td className="py-3.5 text-right">
                            <Link
                              to={`/orders/${ord.id}`}
                              className="text-xs font-semibold text-accent-ink transition-colors hover:text-foreground hover:underline"
                            >
                              Detail
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
