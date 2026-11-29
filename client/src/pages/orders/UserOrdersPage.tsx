import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Copy,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  Truck,
  UserRound,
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

const ORDERS_PAGE_SIZE = 6;

export function UserOrdersPage() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<OrderTab>('all');
  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState<'' | OrderMode>('');
  const [page, setPage] = useState(1);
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

  useEffect(() => {
    setPage(1);
  }, [tab, search, modeFilter]);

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
    const list = orders.filter((o) => {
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
    // Sort active orders first when viewing 'all'
    if (tab === 'all') {
      return [...list].sort((a, b) => Number(isOrderActive(b.status)) - Number(isOrderActive(a.status)));
    }
    return list;
  }, [orders, search, tab]);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / ORDERS_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedOrders = useMemo(() => {
    const start = (safePage - 1) * ORDERS_PAGE_SIZE;
    return filteredOrders.slice(start, start + ORDERS_PAGE_SIZE);
  }, [filteredOrders, safePage]);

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

  function renderOrderCard(order: OrderDto) {
    const isPickup = order.mode === 'PICKUP';
    const isActive = isOrderActive(order.status);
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
          'ios-card group relative flex h-full flex-col justify-between gap-4 overflow-hidden p-5 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
          isActive
            ? 'bg-secondary/55 hover:bg-secondary/80 hover:ring-1 hover:ring-inset hover:ring-primary/30'
            : 'bg-surface-low hover:bg-primary-soft/85 hover:ring-1 hover:ring-inset hover:ring-primary/25'
        )}
      >
        {isActive && (
          <svg
            aria-hidden="true"
            viewBox="0 0 160 120"
            fill="none"
            className="pointer-events-none absolute -right-8 -top-8 h-28 w-36 select-none"
          >
            <circle cx="115" cy="35" r="72" fill="#BBE5D0" fillOpacity="0.45" />
          </svg>
        )}

        <div className="relative z-10 space-y-3.5">
          {/* Top Row: Locked h-7 height so copy button NEVER shifts card height */}
          <div className="flex h-7 items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="code-mono inline-flex h-7 items-center truncate rounded-full bg-card px-3 text-xs font-bold text-foreground">
                {order.bookingCode}
              </span>
              {isActive && !isPickup && (
                <button
                  type="button"
                  onClick={(e) => handleCopyCode(e, order.bookingCode)}
                  aria-label={`Salin kode ${order.bookingCode}`}
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-card text-muted-foreground transition-colors hover:bg-primary hover:text-white"
                >
                  {copiedCode === order.bookingCode ? (
                    <Check className="h-3.5 w-3.5 text-primary group-hover:text-white" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              )}
            </div>
            <OrderStatusBadge status={order.status} className="shrink-0" />
          </div>

          {/* Primary Location, Strictly 2 Uniform Meta Rows (Mode - Kurir on row 1, Date on row 2) */}
          <div>
            <h3 className="line-clamp-1 font-display text-base font-extrabold text-foreground">
              {locationText || 'Lokasi belum tersedia'}
            </h3>
            <div className="mt-1.5 space-y-1 text-xs text-muted-foreground">
              <div className="flex items-center gap-1.5 overflow-hidden">
                <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-foreground/85">
                  {isPickup ? (
                    <>
                      <Truck className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                      <span>Jemput Rumah</span>
                    </>
                  ) : (
                    <>
                      <QrCode className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                      <span>Setor Mandiri</span>
                    </>
                  )}
                </span>
                {order.collector && (
                  <>
                    <span aria-hidden="true" className="leading-none text-muted-foreground/60">·</span>
                    <span className="inline-flex min-w-0 items-center gap-1 font-medium text-foreground/80">
                      <UserRound className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                      <span className="truncate">{order.collector.fullName}</span>
                    </span>
                  </>
                )}
              </div>
              <p className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="tabular-data truncate">
                  {new Date(order.scheduledDate).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}{' '}
                  · {TIME_SLOT_LABELS[order.timeSlot]}
                </span>
              </p>
            </div>
          </div>

          {/* Waste Category Items (strictly 1 row for uniform card height) */}
          <div className="flex items-center gap-1.5 overflow-hidden">
            {order.items[0] && (
              <span className="min-w-0 truncate rounded-full bg-card px-3 py-1 text-xs font-semibold text-foreground/90">
                {order.items[0].wasteCategory.name}{' '}
                <span className="tabular-data font-medium text-muted-foreground">
                  {formatKg(order.items[0].actualWeightKg ?? order.items[0].estimatedWeightKg, 1)}
                </span>
              </span>
            )}
            {order.items.length > 1 && (
              <span className="tabular-data shrink-0 whitespace-nowrap rounded-full bg-secondary px-2.5 py-1 text-xs font-bold text-tertiary">
                +{order.items.length - 1} lainnya
              </span>
            )}
          </div>
        </div>

        {/* Bottom Pure White Metric & CTA Strip */}
        <div className="ios-chip flex items-center justify-between gap-3 bg-card px-4 py-3">
          <div className="min-w-0">
            {order.status === 'COMPLETED' && order.totalPointsEarned !== null ? (
              <>
                <p className="text-xs font-medium text-muted-foreground">Poin diterima</p>
                <p className="tabular-data font-display text-base font-extrabold text-primary">
                  +{formatPoints(order.totalPointsEarned)}
                </p>
              </>
            ) : (
              <>
                <p className="text-xs font-medium text-muted-foreground">Estimasi berat</p>
                <p className="tabular-data font-display text-base font-extrabold text-foreground">
                  {formatKg(order.totalEstimatedWeightKg, 1)}
                </p>
              </>
            )}
          </div>

          <span
            className={cn(
              'inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-xs font-bold transition-colors duration-150 sm:text-sm',
              isActive && !isPickup
                ? 'bg-primary text-white group-hover:bg-primary-hover'
                : 'bg-surface-low text-foreground group-hover:bg-primary group-hover:text-white'
            )}
          >
            <span>{isActive && !isPickup ? 'Buka QR' : 'Detail'}</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Editorial Header + Inline Metrics + Primary Action (Pixel-matched with Beranda, Wallet & Reward) */}
      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-bold text-primary">Aktivitas Setoran · Kota Bandung</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-[32px]">
            Pesanan Saya
          </h1>
        </div>

        <div className="flex flex-col gap-4 border-t border-border/70 pt-4 sm:flex-row sm:items-center sm:justify-between lg:gap-8 lg:border-t-0 lg:pt-0">
          <div className="grid w-full grid-cols-3 gap-4 sm:flex sm:w-auto sm:items-center sm:gap-8">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Berjalan</p>
              <p className="tabular-data mt-1 font-display text-xl font-extrabold text-foreground sm:text-2xl">
                {metrics.active}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Selesai</p>
              <p className="tabular-data mt-1 font-display text-xl font-extrabold text-primary sm:text-2xl">
                {metrics.completed}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Terverifikasi</p>
              <p className="tabular-data mt-1 font-display text-xl font-extrabold text-foreground sm:text-2xl">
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

      {/* Borderless Material You Toolbar (Exact h-10 alignment across tabs, search, filter & reset) */}
      <div className="relative z-20 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label="Filter status pesanan"
          className="grid h-10 shrink-0 grid-cols-3 gap-1 rounded-full bg-surface-low p-1 sm:inline-flex"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'all'}
            onClick={() => setTab('all')}
            className={cn(
              'inline-flex h-8 select-none touch-manipulation items-center justify-center whitespace-nowrap rounded-full px-3 text-xs font-bold transition-colors sm:px-4 sm:text-sm',
              tab === 'all'
                ? 'bg-primary text-primary-foreground'
                : 'text-foreground hover:bg-muted'
            )}
          >
            Semua ({orders.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'active'}
            onClick={() => setTab('active')}
            className={cn(
              'inline-flex h-8 select-none touch-manipulation items-center justify-center whitespace-nowrap rounded-full px-3 text-xs font-bold transition-colors sm:px-4 sm:text-sm',
              tab === 'active'
                ? 'bg-primary text-primary-foreground'
                : 'text-foreground hover:bg-muted'
            )}
          >
            Berjalan ({metrics.active})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'history'}
            onClick={() => setTab('history')}
            className={cn(
              'inline-flex h-8 select-none touch-manipulation items-center justify-center whitespace-nowrap rounded-full px-3 text-xs font-bold transition-colors sm:px-4 sm:text-sm',
              tab === 'history'
                ? 'bg-primary text-primary-foreground'
                : 'text-foreground hover:bg-muted'
            )}
          >
            Riwayat ({metrics.history})
          </button>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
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
              className="flex h-10 w-full rounded-full border border-border bg-card pl-10 pr-8 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus-visible:border-[1.5px] focus-visible:border-primary focus-visible:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Hapus pencarian"
                className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-surface-low text-muted-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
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
                variant="tonal"
                size="default"
                onClick={handleResetFilters}
                className="shrink-0 text-muted-foreground hover:bg-destructive-soft hover:text-destructive-ink"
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
            <div key={n} className="ios-card flex flex-col justify-between gap-4 bg-surface-low p-5">
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-6 w-28 rounded-full" />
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
              <Skeleton className="ios-chip h-14 w-full" />
            </div>
          ))}
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="ios-card flex flex-col items-center bg-surface-low px-6 py-14 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-card text-primary">
            <ClipboardList className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="mt-4 font-display text-lg font-extrabold text-foreground">
            {hasActiveFilters ? 'Tidak ada pesanan yang cocok' : 'Belum ada pesanan setor limbah'}
          </h2>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            {hasActiveFilters
              ? 'Ubah kata kunci pencarian atau reset filter untuk melihat semua pesanan.'
              : 'Buat pesanan jemput rumah atau setor mandiri ke Drop-Point Bandung untuk mulai mengumpulkan Eco-Points.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            {hasActiveFilters ? (
              <Button variant="inverse" size="default" onClick={handleResetFilters}>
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
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {paginatedOrders.map((order) => renderOrderCard(order))}
          </div>

          {totalPages > 1 && (
            <div className="flex flex-col items-center justify-between gap-3 border-t border-border/70 pt-4 sm:flex-row">
              <p className="tabular-data text-xs text-muted-foreground">
                Menampilkan {(safePage - 1) * ORDERS_PAGE_SIZE + 1}-
                {Math.min(safePage * ORDERS_PAGE_SIZE, filteredOrders.length)} dari {filteredOrders.length} pesanan
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="tonal"
                  size="sm"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sebelumnya</span>
                </Button>
                <span className="tabular-data px-2 text-xs font-bold text-foreground">
                  {safePage} / {totalPages}
                </span>
                <Button
                  type="button"
                  variant="tonal"
                  size="sm"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  <span>Berikutnya</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
