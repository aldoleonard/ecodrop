import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Compass,
  Gift,
  Leaf,
  Plus,
  Scale,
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
        api.get<ApiSuccessResponse<OrderDto[]>>('/orders/my', { params: { limit: 4 } }),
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
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Halo, {user?.fullName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Pantau saldo Eco-Points, dampak lingkungan, dan progres penyetoran limbah Anda secara live.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link to="/explore">
              <Compass className="h-4 w-4" aria-hidden="true" />
              <span>Cari Drop-Point</span>
            </Link>
          </Button>
          <Button asChild>
            <Link to="/orders/new">
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Buat Pesanan Baru</span>
            </Link>
          </Button>
        </div>
      </div>

      {loading && !summary ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12" aria-busy="true">
          <Skeleton className="h-40 rounded-2xl lg:col-span-5" />
          <Skeleton className="h-40 rounded-2xl lg:col-span-4" />
          <Skeleton className="h-40 rounded-2xl lg:col-span-3" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Wallet Hero Bento */}
          <Card className="border-accent-border bg-accent-soft/40 lg:col-span-5">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-accent-ink">Saldo Eco-Points Aktif</CardTitle>
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-soft text-accent">
                  <Wallet className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <CardDescription>Sinkron otomatis melalui Server-Sent Events</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="tabular-data text-3xl font-bold text-accent-ink">
                {formatPoints(user?.pointsBalance ?? summary?.pointsBalance ?? 0)}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button asChild size="sm" variant="accent">
                  <Link to="/rewards">
                    <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Tukar Reward</span>
                  </Link>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <Link to="/wallet">Buka Eco-Wallet</Link>
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Environmental Impact Bento */}
          <Card className="lg:col-span-4">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Dampak Lingkungan Anda</CardTitle>
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-50 text-[#0E7490]">
                  <Leaf className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <CardDescription>Dihitung dari seluruh pesanan yang telah selesai ditimbang</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-border bg-muted/50 p-3">
                <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Scale className="h-3 w-3" aria-hidden="true" />
                  Total Limbah
                </p>
                <p className="tabular-data mt-1 text-lg font-bold text-foreground">
                  {formatKg(summary?.totalWeightKg ?? 0, 1)}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-cyan-50/60 p-3">
                <p className="text-[11px] text-[#0E7490]">CO₂e Dicegah</p>
                <p className="tabular-data mt-1 text-lg font-bold text-[#0E7490]">
                  {(summary?.totalCo2Kg ?? 0).toFixed(1)} kg
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Completed Summary Bento */}
          <Card className="lg:col-span-3">
            <CardHeader>
              <CardTitle>Aktivitas Setor</CardTitle>
              <CardDescription>Ringkasan transaksi akun</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Order Selesai</span>
                <span className="tabular-data font-bold text-foreground">
                  {summary?.completedOrdersCount ?? 0}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Poin Tertahan</span>
                <span className="tabular-data font-semibold text-[#854D0E]">
                  {formatPoints(summary?.pendingHoldPoints ?? 0)}
                </span>
              </div>
              <Button asChild variant="outline" size="sm" className="mt-2 w-full">
                <Link to="/orders">Semua Pesanan</Link>
              </Button>
            </CardContent>
          </Card>

          {/* Active Order Highlight */}
          <Card className="lg:col-span-12">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Pesanan Aktif Terkini</CardTitle>
                <CardDescription>Status diperbarui real-time saat kurir bergerak atau menimbang.</CardDescription>
              </div>
              <Button asChild variant="ghost" size="sm">
                <Link to="/orders">
                  <span>Lihat Riwayat</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {activeOrder ? (
                <div className="flex flex-col gap-3 rounded-xl border border-border bg-muted/40 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="tabular-data rounded-md border border-border bg-card px-2 py-0.5 text-xs font-bold text-primary">
                        {activeOrder.bookingCode}
                      </span>
                      <OrderStatusBadge status={activeOrder.status} />
                    </div>
                    <p className="text-sm font-medium text-foreground">
                      {activeOrder.mode === 'PICKUP'
                        ? activeOrder.pickupAddress
                        : activeOrder.dropPoint?.name}
                    </p>
                    <p className="tabular-data text-xs text-muted-foreground">
                      {new Date(activeOrder.scheduledDate).toLocaleDateString('id-ID')} •{' '}
                      {TIME_SLOT_LABELS[activeOrder.timeSlot]} • Estimasi{' '}
                      {formatKg(activeOrder.totalEstimatedWeightKg, 1)}
                    </p>
                  </div>
                  <Button asChild size="sm">
                    <Link to={`/orders/${activeOrder.id}`}>
                      <span>Pantau Timeline</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-dashed border-border p-5 sm:flex-row">
                  <p className="text-sm text-muted-foreground">
                    Belum ada pesanan yang sedang berjalan. Mulai jadwalkan penjemputan atau setor mandiri.
                  </p>
                  <Button asChild size="sm">
                    <Link to="/orders/new">Buat Pesanan</Link>
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
