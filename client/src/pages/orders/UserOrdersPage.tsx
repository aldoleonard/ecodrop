import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  Check,
  ClipboardList,
  Copy,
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
import { cn, formatKg, formatPoints } from '@/lib/utils';
import { useRealtimeStore } from '@/stores/realtime.store';
import { ApiSuccessResponse } from '@/types/auth';
import { OrderDto, OrderMode, OrderStatus, TIME_SLOT_LABELS } from '@/types/order';

function isOrderActive(status: OrderStatus) {
  return status === 'PENDING' || status === 'ASSIGNED' || status === 'ON_THE_WAY';
}

type OrderTab = 'all' | 'active' | 'history';

export function UserOrdersPage() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<OrderTab>('all');
  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState<'' | OrderMode>('');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const lastOrderEventAt = useRealtimeStore((s) => s.lastOrderEventAt);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (modeFilter) params.mode = modeFilter;
      const res = await api.get<ApiSuccessResponse<OrderDto[]>>('/orders/my', { params });
      setOrders(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat riwayat pesanan'));
    } finally {
      setLoading(false);
    }
  }, [modeFilter]);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders, lastOrderEventAt]);

  const metrics = useMemo(() => {
    const active = orders.filter((o) => isOrderActive(o.status)).length;
    const completed = orders.filter((o) => o.status === 'COMPLETED').length;
    const totalKg = orders
      .filter((o) => o.status === 'COMPLETED')
      .reduce((sum, o) => sum + (o.totalActualWeightKg ?? o.totalEstimatedWeightKg), 0);
    return { active, completed, history: orders.length - active, totalKg };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (tab === 'active' && !isOrderActive(o.status)) return false;
      if (tab === 'history' && isOrderActive(o.status)) return false;
      if (!q) return true;
      const loc = (o.mode === 'PICKUP' ? o.pickupAddress : o.dropPoint?.name) ?? '';
      const cats = o.items.map((i) => i.wasteCategory.name).join(' ');
      const courier = o.collector?.fullName ?? '';
      return (
        o.bookingCode.toLowerCase().includes(q) ||
        loc.toLowerCase().includes(q) ||
        cats.toLowerCase().includes(q) ||
        courier.toLowerCase().includes(q)
      );
    });
  }, [orders, search, tab]);

  const activeOrders = useMemo(
    () => filteredOrders.filter((o) => isOrderActive(o.status)),
    [filteredOrders]
  );
  const historyOrders = useMemo(
    () => filteredOrders.filter((o) => !isOrderActive(o.status)),
    [filteredOrders]
  );

  const hasActiveFilters = Boolean(search.trim() || modeFilter || tab !== 'all');

  function handleResetFilters() {
    setSearch('');
    setModeFilter('');
    setTab('all');
  }

  function handleCopyCode(e: React.MouseEvent, code: string) {
    e.stopPropagation();
    void navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    toast.success(`Kode ${code} disalin`);
    window.setTimeout(() => setCopiedCode((curr) => (curr === code ? null : curr)), 1800);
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
        className={cn(
          'ios-card group flex h-full flex-col justify-between gap-4 border bg-card p-5 transition-colors duration-150 focus-visible:border-primary focus-visible:outline-none sm:p-6',
          highlightActive
            ? 'border-[#155E63]/30 hover:border-[#155E63]/60'
            : 'border-border hover:border-foreground/25'
        )}
      >
        <div className="space-y-3.5">
          {/* Top Row: Booking Code + Copy + Mode + Status */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="code-mono rounded-full bg-background px-3 py-1 text-xs font-semibold text-foreground">
                {order.bookingCode}
              </span>
              {highlightActive && !isPickup && (
                <button
                  type="button"
                  onClick={(e) => handleCopyCode(e, order.bookingCode)}
                  aria-label={`Salin kode ${order.bookingCode}`}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:border-foreground/25 hover:text-foreground"
                >
                  {copiedCode === order.bookingCode ? (
                    <Check className="h-3 w-3 text-[#155E63]" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3 w-3" aria-hidden="true" />
                  )}
                </button>
              )}
              <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                {isPickup ? (
                  <>
                    <Truck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Jemput Rumah</span>
                  </>
                ) : (
                  <>
                    <QrCode className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Setor Mandiri</span>
                  </>
                )}
              </span>
            </div>
            <OrderStatusBadge status={order.status} />
          </div>

          {/* Primary Location, Schedule, & Collector */}
          <div>
            <h3 className="line-clamp-1 font-display text-base font-bold text-foreground">
              {locationText || 'Lokasi belum tersedia'}
            </h3>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="tabular-data">
                  {new Date(order.scheduledDate).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}{' '}
                  · {TIME_SLOT_LABELS[order.timeSlot]}
                </span>
              </span>
              {order.collector && (
                <span className="inline-flex items-center gap-1 font-medium text-foreground/80">
                  <Truck className="h-3.5 w-3.5 shrink-0 text-[#155E63]" aria-hidden="true" />
                  <span className="truncate">{order.collector.fullName}</span>
                </span>
              )}
              {order.dropPoint && isPickup && !order.collector && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{order.dropPoint.name}</span>
                </span>
              )}
            </div>
          </div>

          {/* Waste Category Items (strictly 1 row: first item + "+N lainnya" for uniform card height) */}
          <div className="flex items-center gap-1.5 overflow-hidden">
            {order.items[0] && (
              <span className="min-w-0 truncate rounded-full bg-background px-3 py-1 text-xs font-medium text-foreground/85">
                {order.items[0].wasteCategory.name}{' '}
                <span className="tabular-data text-muted-foreground">
                  {formatKg(order.items[0].actualWeightKg ?? order.items[0].estimatedWeightKg, 1)}
                </span>
              </span>
            )}
            {order.items.length > 1 && (
              <span className="tabular-data shrink-0 whitespace-nowrap rounded-full bg-[#E9F4F4] px-2.5 py-1 text-xs font-semibold text-[#155E63]">
                +{order.items.length - 1} lainnya
              </span>
            )}
          </div>
        </div>

        {/* Bottom Metric + Tactile Action */}
        <div className="flex items-center justify-between gap-3 border-t border-border/80 pt-4">
          <div className="min-w-0">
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

          <span className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-card px-4 text-xs font-semibold text-foreground transition-colors duration-150 group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground sm:text-sm">
            <span>{highlightActive && !isPickup ? 'Buka QR & Detail' : 'Detail Pesanan'}</span>
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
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

          <Button asChild size="default" className="w-full shrink-0 sm:w-auto">
            <Link to="/orders/new">
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Setor Limbah</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* Concentric Pill Tab + Search & Mode Filter Toolbar */}
      <div className="ios-card relative z-20 flex flex-col gap-3 border border-border bg-card p-2.5 lg:flex-row lg:items-center lg:justify-between lg:rounded-full">
        <div className="grid shrink-0 grid-cols-3 gap-1 sm:inline-flex sm:gap-1.5">
          <button
            type="button"
            onClick={() => setTab('all')}
            className={cn(
              'whitespace-nowrap rounded-full px-3 py-2 text-xs font-semibold transition-colors sm:px-4 sm:py-2.5 sm:text-sm',
              tab === 'all'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            Semua ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('active')}
            className={cn(
              'whitespace-nowrap rounded-full px-3 py-2 text-xs font-semibold transition-colors sm:px-4 sm:py-2.5 sm:text-sm',
              tab === 'active'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            Berjalan ({metrics.active})
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={cn(
              'whitespace-nowrap rounded-full px-3 py-2 text-xs font-semibold transition-colors sm:px-4 sm:py-2.5 sm:text-sm',
              tab === 'history'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            Riwayat ({metrics.history})
          </button>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:w-56 lg:w-64">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode, alamat, limbah..."
              aria-label="Cari pesanan"
              className="flex h-10 w-full rounded-full border border-border bg-background/70 pl-10 pr-8 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus-visible:border-[1.5px] focus-visible:border-primary focus-visible:bg-card focus-visible:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Hapus pencarian"
                className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-muted text-muted-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <SelectDropdown
              value={modeFilter}
              onChange={(v) => setModeFilter(v as '' | OrderMode)}
              ariaLabel="Filter mode pesanan"
              shape="pill"
              menuAlign="right"
              className="w-full sm:w-44"
              options={[
                { value: '', label: 'Semua Mode' },
                { value: 'PICKUP', label: 'Jemput Rumah' },
                { value: 'SELF_DROPOFF', label: 'Setor Mandiri' },
              ]}
            />

            {hasActiveFilters && (
              <Button
                type="button"
                variant="outline"
                size="default"
                onClick={handleResetFilters}
                className="shrink-0 text-muted-foreground hover:border-destructive/35 hover:bg-destructive-soft hover:text-destructive-ink"
                aria-label="Reset semua filter"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset</span>
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          <span className="sr-only">Memuat daftar pesanan...</span>
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="ios-card flex flex-col justify-between gap-4 border border-border bg-card p-5 sm:p-6">
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-6 w-36 rounded-full" />
                  <Skeleton className="h-6 w-24 rounded-full" />
                </div>
                <div className="space-y-2">
                  <Skeleton className="h-5 w-4/5 rounded-full" />
                  <Skeleton className="h-3.5 w-3/4 rounded-full" />
                </div>
                <div className="flex gap-1.5">
                  <Skeleton className="h-6 w-32 rounded-full" />
                  <Skeleton className="h-6 w-20 rounded-full" />
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-border/80 pt-3.5">
                <div className="space-y-1.5">
                  <Skeleton className="h-3 w-16 rounded-full" />
                  <Skeleton className="h-4 w-20 rounded-full" />
                </div>
                <Skeleton className="h-10 w-32 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="ios-card flex flex-col items-center border border-border bg-card px-6 py-14 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-background text-muted-foreground">
            <ClipboardList className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="mt-4 font-display text-lg font-bold text-foreground">
            {hasActiveFilters ? 'Tidak ada pesanan yang cocok' : 'Belum ada pesanan setor limbah'}
          </h2>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            {hasActiveFilters
              ? 'Ubah kata kunci pencarian atau reset filter untuk melihat semua pesanan Anda.'
              : 'Buat pesanan jemput rumah atau setor mandiri ke Drop-Point Bandung untuk mulai mengumpulkan Eco-Points.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            {hasActiveFilters ? (
              <Button variant="outline" size="default" onClick={handleResetFilters}>
                Reset Filter
              </Button>
            ) : (
              <Button asChild size="default">
                <Link to="/orders/new">Buat Pesanan Pertama</Link>
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {activeOrders.length > 0 && (
            <section className="space-y-3">
              <div className="flex flex-col gap-0.5 px-1 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="font-display text-base font-bold text-foreground">
                  Pesanan Berjalan{' '}
                  <span className="tabular-data ml-1 text-sm font-medium text-muted-foreground">
                    ({activeOrders.length})
                  </span>
                </h2>
                <span className="text-xs text-muted-foreground">
                  Tunjukkan kode QR ke petugas saat setor mandiri
                </span>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {activeOrders.map((order) => renderOrderCard(order, true))}
              </div>
            </section>
          )}

          {historyOrders.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="font-display text-base font-bold text-foreground">
                  Riwayat Selesai &amp; Lainnya{' '}
                  <span className="tabular-data ml-1 text-sm font-medium text-muted-foreground">
                    ({historyOrders.length})
                  </span>
                </h2>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {historyOrders.map((order) => renderOrderCard(order, false))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
