import { useCallback, useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Compass,
  Gift,
  Lock,
  Plus,
  Truck,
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
      {/* Editorial Hero Greeting + Borderless Inline KPI Strip (Threadly style) */}
      <div className="flex flex-col justify-between gap-6 pt-2 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Ruang Warga • Kota Bandung
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
            Selamat datang, {user?.fullName}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
          <div>
            <p className="text-xs text-muted-foreground">Total Limbah</p>
            <p className="tabular-data mt-0.5 text-2xl font-bold text-foreground">
              {formatKg(summary?.totalWeightKg ?? 0, 1)}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">CO₂e Dicegah</p>
            <p className="tabular-data mt-0.5 text-2xl font-bold text-[#0B7285]">
              {(summary?.totalCo2Kg ?? 0).toFixed(1)} kg
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Order Selesai</p>
            <p className="tabular-data mt-0.5 text-2xl font-bold text-foreground">
              {summary?.completedOrdersCount ?? 0}
            </p>
          </div>
        </div>
      </div>

      {loading && !summary ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12" aria-busy="true">
          <Skeleton className="h-56 rounded-[24px] lg:col-span-5" />
          <Skeleton className="h-56 rounded-[24px] lg:col-span-7" />
          <Skeleton className="h-64 rounded-[24px] lg:col-span-8" />
          <Skeleton className="h-64 rounded-[24px] lg:col-span-4" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Dark Obsidian Anchor Bento: Eco-Wallet Balance */}
          <div className="flex flex-col justify-between rounded-[28px] bg-[#14171F] p-6 text-white lg:col-span-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-slate-400">Saldo Eco-Points Aktif</p>
                <p className="tabular-data mt-2 text-4xl font-bold tracking-tight text-white">
                  {formatPoints(user?.pointsBalance ?? summary?.pointsBalance ?? 0)}
                </p>
              </div>
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 text-[#A78BFA]">
                <Wallet className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>

            <div className="mt-6 space-y-4">
              <div className="flex items-center justify-between rounded-2xl bg-white/5 px-4 py-3 text-xs">
                <span className="inline-flex items-center gap-1.5 text-slate-300">
                  <Lock className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                  Poin tertahan (Payout HOLD)
                </span>
                <span className="tabular-data font-semibold text-white">
                  {formatPoints(summary?.pendingHoldPoints ?? 0)}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  asChild
                  variant="accent"
                  className="rounded-full px-5"
                >
                  <Link to="/rewards">
                    <Gift className="h-4 w-4" aria-hidden="true" />
                    <span>Tukar Reward</span>
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="ghost"
                  className="rounded-full border border-white/15 bg-white/5 px-5 text-white hover:bg-white/15 hover:text-white"
                >
                  <Link to="/wallet">Buka Eco-Wallet</Link>
                </Button>
              </div>
            </div>
          </div>

          {/* Right Bento: Active Order + Quick Actions */}
          <div className="grid grid-cols-1 gap-4 lg:col-span-7">
            <Card className="rounded-[28px]">
              <CardHeader className="flex flex-row items-start justify-between gap-2">
                <div>
                  <CardTitle>Pesanan Aktif Saat Ini</CardTitle>
                  <CardDescription>
                    Timeline diperbarui otomatis lewat Server-Sent Events tanpa reload.
                  </CardDescription>
                </div>
                <Button asChild size="sm" variant="primary" className="rounded-full">
                  <Link to="/orders/new">
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Setor Limbah</span>
                  </Link>
                </Button>
              </CardHeader>
              <CardContent>
                {activeOrder ? (
                  <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-muted/60 p-4 sm:flex-row sm:items-center">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="tabular-data rounded-lg bg-card px-2.5 py-1 text-xs font-bold text-foreground">
                          {activeOrder.bookingCode}
                        </span>
                        <OrderStatusBadge status={activeOrder.status} />
                      </div>
                      <p className="text-sm font-semibold text-foreground">
                        {activeOrder.mode === 'PICKUP'
                          ? activeOrder.pickupAddress
                          : activeOrder.dropPoint?.name}
                      </p>
                      <p className="tabular-data text-xs text-muted-foreground">
                        {new Date(activeOrder.scheduledDate).toLocaleDateString('id-ID')} •{' '}
                        {TIME_SLOT_LABELS[activeOrder.timeSlot]} • Est.{' '}
                        {formatKg(activeOrder.totalEstimatedWeightKg, 1)}
                      </p>
                    </div>
                    <Button asChild size="sm" variant="outline" className="shrink-0 rounded-full">
                      <Link to={`/orders/${activeOrder.id}`}>
                        <span>Detail</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                ) : (
                  <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-dashed border-border p-4 sm:flex-row sm:items-center">
                    <p className="text-sm text-muted-foreground">
                      Belum ada pesanan aktif. Jadwalkan penjemputan atau setor mandiri ke drop-point terdekat.
                    </p>
                    <Button asChild size="sm" variant="outline" className="shrink-0 rounded-full">
                      <Link to="/explore">Lihat Peta</Link>
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Two compact Bento shortcut tiles */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Link
                to="/explore"
                className="group flex items-center justify-between rounded-[24px] border border-border bg-card p-5 transition-colors hover:border-foreground/30"
              >
                <div className="flex items-center gap-3.5">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary-soft text-primary">
                    <Compass className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-display text-sm font-bold text-foreground">Peta Drop-Point</p>
                    <p className="text-xs text-muted-foreground">Urutkan terdekat di Bandung</p>
                  </div>
                </div>
                <ArrowUpRight
                  className="h-4 w-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>

              <Link
                to="/wallet/payout"
                className="group flex items-center justify-between rounded-[24px] border border-border bg-card p-5 transition-colors hover:border-foreground/30"
              >
                <div className="flex items-center gap-3.5">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                    <Truck className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-display text-sm font-bold text-foreground">Tarik Poin Simulasi</p>
                    <p className="text-xs text-muted-foreground">Cairkan ke Bank / E-Wallet</p>
                  </div>
                </div>
                <ArrowUpRight
                  className="h-4 w-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </div>

          {/* Bottom Row: Clean Recent Orders Table Bento (Threadly / Moveon style) */}
          <Card className="rounded-[28px] lg:col-span-12">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Pesanan Terbaru</CardTitle>
                <CardDescription>Ringkasan 5 transaksi terakhir Anda.</CardDescription>
              </div>
              <Link to="/orders" className="text-xs font-semibold text-primary hover:underline">
                Lihat semua
              </Link>
            </CardHeader>
            <CardContent>
              {recentOrders.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">Belum ada riwayat pesanan.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border text-xs text-muted-foreground">
                      <tr>
                        <th className="pb-3 font-medium">Kode</th>
                        <th className="pb-3 font-medium">Mode</th>
                        <th className="pb-3 font-medium">Lokasi / Drop-Point</th>
                        <th className="pb-3 text-right font-medium">Berat</th>
                        <th className="pb-3 font-medium">Status</th>
                        <th className="pb-3 text-right font-medium">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/70">
                      {recentOrders.map((ord) => (
                        <tr key={ord.id} className="transition-colors hover:bg-muted/50">
                          <td className="tabular-data py-3.5 font-semibold text-foreground">
                            {ord.bookingCode}
                          </td>
                          <td className="py-3.5 text-xs text-muted-foreground">
                            {ord.mode === 'PICKUP' ? 'Jemput Rumah' : 'Setor Mandiri'}
                          </td>
                          <td className="max-w-[260px] truncate py-3.5 text-foreground">
                            {ord.mode === 'PICKUP' ? ord.pickupAddress : ord.dropPoint?.name}
                          </td>
                          <td className="tabular-data py-3.5 text-right font-medium text-foreground">
                            {formatKg(ord.totalActualWeightKg ?? ord.totalEstimatedWeightKg, 1)}
                          </td>
                          <td className="py-3.5">
                            <OrderStatusBadge status={ord.status} />
                          </td>
                          <td className="py-3.5 text-right">
                            <Link
                              to={`/orders/${ord.id}`}
                              className="text-xs font-semibold text-primary hover:underline"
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
