import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  ClipboardList,
  MapPin,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  Truck,
  X,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { OrderStatusBadge } from '@/components/shared/OrderStatusBadge';
import { Button } from '@/components/ui/button';
import { SelectDropdown } from '@/components/ui/select-dropdown';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { formatKg, formatPoints } from '@/lib/utils';
import { useRealtimeStore } from '@/stores/realtime.store';
import { ApiSuccessResponse } from '@/types/auth';
import { OrderDto, OrderMode, OrderStatus, TIME_SLOT_LABELS } from '@/types/order';

function isOrderActive(status: OrderStatus) {
  return status === 'PENDING' || status === 'ASSIGNED' || status === 'ON_THE_WAY';
}

export function UserOrdersPage() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | OrderStatus>('');
  const [modeFilter, setModeFilter] = useState<'' | OrderMode>('');
  const lastOrderEventAt = useRealtimeStore((s) => s.lastOrderEventAt);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (statusFilter) params.status = statusFilter;
      if (modeFilter) params.mode = modeFilter;
      const res = await api.get<ApiSuccessResponse<OrderDto[]>>('/orders/my', { params });
      setOrders(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat riwayat pesanan'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, modeFilter]);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders, lastOrderEventAt]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter((o) => {
      const loc = (o.mode === 'PICKUP' ? o.pickupAddress : o.dropPoint?.name) ?? '';
      const cats = o.items.map((i) => i.wasteCategory.name).join(' ');
      return (
        o.bookingCode.toLowerCase().includes(q) ||
        loc.toLowerCase().includes(q) ||
        cats.toLowerCase().includes(q)
      );
    });
  }, [orders, search]);

  const activeOrders = useMemo(
    () => filteredOrders.filter((o) => isOrderActive(o.status)),
    [filteredOrders]
  );
  const historyOrders = useMemo(
    () => filteredOrders.filter((o) => !isOrderActive(o.status)),
    [filteredOrders]
  );

  const metrics = useMemo(() => {
    const active = orders.filter((o) => isOrderActive(o.status)).length;
    const completed = orders.filter((o) => o.status === 'COMPLETED').length;
    const totalKg = orders
      .filter((o) => o.status === 'COMPLETED')
      .reduce((sum, o) => sum + (o.totalActualWeightKg ?? o.totalEstimatedWeightKg), 0);
    return { active, completed, totalKg };
  }, [orders]);

  const hasActiveFilters = Boolean(search.trim() || statusFilter || modeFilter);

  function handleResetFilters() {
    setSearch('');
    setStatusFilter('');
    setModeFilter('');
  }

  function renderOrderCard(order: OrderDto, highlightActive = false) {
    const isPickup = order.mode === 'PICKUP';
    const locationText = isPickup ? order.pickupAddress : order.dropPoint?.name;

    return (
      <div
        key={order.id}
        role="button"
        tabIndex={0}
        onClick={() => navigate(`/orders/${order.id}`)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            navigate(`/orders/${order.id}`);
          }
        }}
        className={`ios-card group flex h-full flex-col justify-between gap-5 border bg-card p-5 transition-colors duration-150 focus-visible:border-primary focus-visible:outline-none sm:p-6 ${
          highlightActive
            ? 'border-foreground/20 hover:border-primary'
            : 'border-border hover:border-foreground/25'
        }`}
      >
        {/* Top Row: Code + Mode + Status */}
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="code-mono rounded-full bg-muted px-3 py-1 text-xs font-semibold text-foreground">
                {order.bookingCode}
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                {isPickup ? (
                  <>
                    <Truck className="h-3.5 w-3.5 shrink-0 text-[#67676F]" aria-hidden="true" />
                    <span>Jemput Rumah</span>
                  </>
                ) : (
                  <>
                    <QrCode className="h-3.5 w-3.5 shrink-0 text-[#67676F]" aria-hidden="true" />
                    <span>Setor Mandiri</span>
                  </>
                )}
              </span>
            </div>
            <OrderStatusBadge status={order.status} />
          </div>

          {/* Primary Location & Schedule */}
          <div>
            <h3 className="line-clamp-1 font-display text-base font-bold text-foreground">
              {locationText || 'Lokasi belum tersedia'}
            </h3>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-[#67676F]" aria-hidden="true" />
                <span className="tabular-data">
                  {new Date(order.scheduledDate).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}{' '}
                  · {TIME_SLOT_LABELS[order.timeSlot]}
                </span>
              </span>
              {order.dropPoint && isPickup && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#67676F]" aria-hidden="true" />
                  <span className="truncate">{order.dropPoint.name}</span>
                </span>
              )}
            </div>
          </div>

          {/* Waste Category Items */}
          <div className="flex flex-wrap gap-1.5">
            {order.items.map((item) => (
              <span
                key={item.id}
                className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-foreground/85"
              >
                {item.wasteCategory.name}{' '}
                <span className="tabular-data text-muted-foreground">
                  {formatKg(item.actualWeightKg ?? item.estimatedWeightKg, 1)}
                </span>
              </span>
            ))}
          </div>
        </div>

        {/* Bottom Metric + Tactile Action */}
        <div className="flex items-center justify-between border-t border-border/80 pt-4">
          <div>
            {order.status === 'COMPLETED' && order.totalPointsEarned !== null ? (
              <div>
                <p className="text-[11px] text-muted-foreground">Poin diterima</p>
                <p className="tabular-data font-display text-base font-bold text-[#155E63]">
                  +{formatPoints(order.totalPointsEarned)}
                </p>
              </div>
            ) : (
              <div>
                <p className="text-[11px] text-muted-foreground">Estimasi berat</p>
                <p className="tabular-data font-display text-base font-bold text-foreground">
                  {formatKg(order.totalEstimatedWeightKg, 1)}
                </p>
              </div>
            )}
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground transition-colors duration-150 group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground">
            <span>{highlightActive && !isPickup ? 'Buka QR & Detail' : 'Detail & Timeline'}</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Editorial Header + Inline Metrics + Primary Action */}
      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-sm font-medium text-muted-foreground">Aktivitas Setoran · Kota Bandung</p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground sm:text-[32px]">
            Pesanan Saya
          </h1>
        </div>

        <div className="flex flex-col gap-4 border-t border-border/80 pt-4 sm:flex-row sm:items-center sm:justify-between lg:gap-8 lg:border-t-0 lg:pt-0">
          <div className="grid w-full grid-cols-3 gap-4 sm:flex sm:w-auto sm:items-center sm:gap-8">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Berjalan</p>
              <p className="tabular-data mt-0.5 font-display text-xl font-bold text-foreground sm:text-2xl">
                {metrics.active}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Selesai</p>
              <p className="tabular-data mt-0.5 font-display text-xl font-bold text-[#155E63] sm:text-2xl">
                {metrics.completed}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Terverifikasi</p>
              <p className="tabular-data mt-0.5 font-display text-xl font-bold text-foreground sm:text-2xl">
                {formatKg(metrics.totalKg, 1)}
              </p>
            </div>
          </div>

          <Button asChild size="default" className="w-full sm:w-auto">
            <Link to="/orders/new">
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Buat Booking</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* Concentric Pill Filter Toolbar (matches Peta 100%) */}
      <div className="relative z-20 rounded-[26px] border border-border bg-card p-2.5 lg:rounded-full">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#67676F]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode ECO-XXXX, alamat, atau jenis limbah..."
              aria-label="Cari pesanan"
              className="flex h-10 w-full rounded-full border border-border bg-background/70 pl-10 pr-10 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus-visible:border-[1.5px] focus-visible:border-primary focus-visible:bg-card focus-visible:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Hapus kata pencarian"
                className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-muted text-muted-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:flex lg:items-center">
            <SelectDropdown
              value={statusFilter}
              onChange={(v) => setStatusFilter(v as '' | OrderStatus)}
              ariaLabel="Filter status pesanan"
              shape="pill"
              className="w-full lg:w-48"
              options={[
                { value: '', label: 'Semua Status' },
                { value: 'PENDING', label: 'Menunggu' },
                { value: 'ASSIGNED', label: 'Kurir Ditugaskan' },
                { value: 'ON_THE_WAY', label: 'Menuju Lokasi' },
                { value: 'COMPLETED', label: 'Selesai' },
                { value: 'CANCELLED', label: 'Dibatalkan' },
              ]}
            />

            <SelectDropdown
              value={modeFilter}
              onChange={(v) => setModeFilter(v as '' | OrderMode)}
              ariaLabel="Filter mode pesanan"
              shape="pill"
              className="w-full lg:w-52"
              options={[
                { value: '', label: 'Semua Mode' },
                { value: 'PICKUP', label: 'Jemput Rumah' },
                { value: 'SELF_DROPOFF', label: 'Setor Mandiri' },
              ]}
            />

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-border bg-card px-4 text-xs font-semibold text-muted-foreground transition-colors hover:border-destructive/35 hover:bg-destructive-soft hover:text-destructive-ink active:scale-[0.97] sm:col-span-2 lg:col-span-1"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2" aria-busy="true">
          <span className="sr-only">Memuat daftar pesanan...</span>
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="ios-card flex flex-col justify-between gap-5 border border-border bg-card p-5 sm:p-6">
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Skeleton className="h-6 w-24 rounded-full" />
                    <Skeleton className="h-4 w-24 rounded-full" />
                  </div>
                  <Skeleton className="h-6 w-24 rounded-full" />
                </div>
                <div className="space-y-2">
                  <Skeleton className="h-5 w-48 rounded-full" />
                  <Skeleton className="h-3.5 w-56 rounded-full" />
                </div>
                <div className="flex gap-1.5">
                  <Skeleton className="h-6 w-28 rounded-full" />
                  <Skeleton className="h-6 w-24 rounded-full" />
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-border/80 pt-4">
                <div className="space-y-1">
                  <Skeleton className="h-3 w-20 rounded-full" />
                  <Skeleton className="h-5 w-24 rounded-full" />
                </div>
                <Skeleton className="h-9 w-32 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="ios-card flex flex-col items-center border border-border bg-card px-6 py-14 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-[#67676F]">
            <ClipboardList className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="mt-4 font-display text-lg font-bold text-foreground">
            {hasActiveFilters ? 'Tidak ada pesanan yang cocok' : 'Belum ada pesanan setor limbah'}
          </h2>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            {hasActiveFilters
              ? 'Ubah kata kunci pencarian atau reset filter status dan mode untuk melihat semua pesanan.'
              : 'Buat pesanan jemput rumah atau setor mandiri ke drop-point Bandung untuk mulai mengumpulkan Eco-Points.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            {hasActiveFilters ? (
              <Button variant="outline" onClick={handleResetFilters}>
                Reset Filter
              </Button>
            ) : (
              <Button asChild>
                <Link to="/orders/new">Buat Booking Pertama</Link>
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-7">
          {activeOrders.length > 0 && (
            <section className="space-y-3.5">
              <div className="flex flex-col gap-0.5 px-1 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="font-display text-base font-bold text-foreground">
                  Pesanan Berjalan{' '}
                  <span className="tabular-data ml-1 text-sm font-medium text-muted-foreground">
                    ({activeOrders.length})
                  </span>
                </h2>
                <span className="text-xs text-muted-foreground">
                  Tunjukkan kode QR ke kurir saat setor mandiri
                </span>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {activeOrders.map((order) => renderOrderCard(order, true))}
              </div>
            </section>
          )}

          {historyOrders.length > 0 && (
            <section className="space-y-3.5">
              <div className="flex items-center justify-between px-1">
                <h2 className="font-display text-base font-bold text-foreground">
                  Riwayat Selesai &amp; Lainnya{' '}
                  <span className="tabular-data ml-1 text-sm font-medium text-muted-foreground">
                    ({historyOrders.length})
                  </span>
                </h2>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {historyOrders.map((order) => renderOrderCard(order, false))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
