import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowUpRight,
  Award,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Loader2,
  MapPin,
  Package,
  Phone,
  QrCode,
  RotateCcw,
  Truck,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { PublicProfileModal } from '@/components/gamification/PublicProfileModal';
import { EmptyState } from '@/components/shared/EmptyState';
import { OrderStatusBadge } from '@/components/shared/OrderStatusBadge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Modal, ModalCloseButton } from '@/components/ui/modal';
import { Pill } from '@/components/ui/pill';
import { SearchInput } from '@/components/ui/search-input';
import { SelectDropdown } from '@/components/ui/select-dropdown';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { cn, formatDateTime, formatKg, formatKm, formatPoints } from '@/lib/utils';
import { ApiSuccessResponse } from '@/types/auth';
import {
  OrderDto,
  OrderMode,
  OrderStatus,
  PublicUserProfileDto,
  RecommendedCollectorDto,
  TIME_SLOT_LABELS,
} from '@/types/order';
import { DropPoint } from '@/types/spatial';

const PAGE_SIZE = 6;

type DispatchStatusTab = '' | 'PENDING' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';

const STATUS_TABS: Array<{ key: DispatchStatusTab; label: string }> = [
  { key: 'PENDING', label: 'Menunggu' },
  { key: 'ACTIVE', label: 'Berjalan' },
  { key: 'COMPLETED', label: 'Selesai' },
  { key: 'CANCELLED', label: 'Dibatalkan' },
  { key: '', label: 'Semua' },
];

const MODE_FILTER_OPTIONS = [
  { value: 'ALL', label: 'Semua Mode' },
  { value: 'PICKUP', label: 'Jemput Rumah' },
  { value: 'SELF_DROPOFF', label: 'Setor Mandiri' },
];

export function AdminDispatchPage({ defaultStatus = 'PENDING' }: { defaultStatus?: '' | OrderStatus }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [dropPoints, setDropPoints] = useState<DropPoint[]>([]);
  const [loading, setLoading] = useState(true);

  const normalizedDefault: DispatchStatusTab =
    defaultStatus === 'ASSIGNED' || defaultStatus === 'ON_THE_WAY' ? 'ACTIVE' : defaultStatus;

  const statusParam = searchParams.get('status');
  const statusTab: DispatchStatusTab =
    statusParam === 'ALL'
      ? ''
      : statusParam === 'PENDING' ||
          statusParam === 'ACTIVE' ||
          statusParam === 'COMPLETED' ||
          statusParam === 'CANCELLED'
        ? statusParam
        : statusParam === 'ASSIGNED' || statusParam === 'ON_THE_WAY'
          ? 'ACTIVE'
          : normalizedDefault;

  const modeParam = searchParams.get('mode');
  const modeFilter: 'ALL' | OrderMode =
    modeParam === 'PICKUP' || modeParam === 'SELF_DROPOFF' ? modeParam : 'ALL';
  const search = searchParams.get('q') ?? '';

  const updateDispatchParams = useCallback(
    (updates: { status?: DispatchStatusTab; mode?: 'ALL' | OrderMode; q?: string }) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (updates.status !== undefined) {
            if (updates.status === normalizedDefault) next.delete('status');
            else next.set('status', updates.status === '' ? 'ALL' : updates.status);
          }
          if (updates.mode !== undefined) {
            if (updates.mode === 'ALL') next.delete('mode');
            else next.set('mode', updates.mode);
          }
          if (updates.q !== undefined) {
            if (!updates.q) next.delete('q');
            else next.set('q', updates.q);
          }
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams, normalizedDefault]
  );

  const setStatusTab = (next: DispatchStatusTab) => updateDispatchParams({ status: next });
  const setModeFilter = (next: 'ALL' | OrderMode) => updateDispatchParams({ mode: next });
  const setSearch = (next: string) => updateDispatchParams({ q: next });

  const [page, setPage] = useState(1);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [detailTarget, setDetailTarget] = useState<OrderDto | null>(null);

  // Assign modal
  const [assignTarget, setAssignTarget] = useState<OrderDto | null>(null);
  const [recommendations, setRecommendations] = useState<RecommendedCollectorDto[]>([]);
  const [loadingRecs, setLoadingRecs] = useState(false);
  const [selectedCollectorId, setSelectedCollectorId] = useState('');
  const [selectedDropPointId, setSelectedDropPointId] = useState('');
  const [assigning, setAssigning] = useState(false);

  // Cancel modal
  const [cancelTarget, setCancelTarget] = useState<OrderDto | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  // Public profile preview (citizen Eco-Tier or courier 6-axis radar)
  const [selectedProfile, setSelectedProfile] = useState<PublicUserProfileDto | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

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

  useEffect(() => {
    api
      .get<ApiSuccessResponse<DropPoint[]>>('/drop-points', { params: { openOnly: 'true' } })
      .then((res) => setDropPoints(res.data.data))
      .catch(() => {});
  }, []);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { limit: '100' };
      if (search.trim()) params.search = search.trim();
      const res = await api.get<ApiSuccessResponse<OrderDto[]>>('/admin/orders', { params });
      setOrders(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat daftar pesanan'));
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const t = window.setTimeout(() => void fetchOrders(), 160);
    return () => window.clearTimeout(t);
  }, [fetchOrders]);

  useEffect(() => {
    setPage(1);
  }, [statusTab, modeFilter, search]);

  const modeScopedOrders = useMemo(
    () => (modeFilter === 'ALL' ? orders : orders.filter((o) => o.mode === modeFilter)),
    [orders, modeFilter]
  );

  const statusCounts = useMemo(() => {
    const counts: Record<DispatchStatusTab, number> = {
      '': modeScopedOrders.length,
      PENDING: 0,
      ACTIVE: 0,
      COMPLETED: 0,
      CANCELLED: 0,
    };
    for (const o of modeScopedOrders) {
      if (o.status === 'ASSIGNED' || o.status === 'ON_THE_WAY') {
        counts.ACTIVE += 1;
      } else if (o.status === 'PENDING' || o.status === 'COMPLETED' || o.status === 'CANCELLED') {
        counts[o.status] += 1;
      }
    }
    return counts;
  }, [modeScopedOrders]);

  const filteredOrders = useMemo(() => {
    const list =
      statusTab === ''
        ? modeScopedOrders
        : statusTab === 'ACTIVE'
          ? modeScopedOrders.filter((o) => o.status === 'ASSIGNED' || o.status === 'ON_THE_WAY')
          : modeScopedOrders.filter((o) => o.status === statusTab);
    // Prioritize PICKUP orders awaiting courier dispatch at the top on Menunggu tab
    if (statusTab === 'PENDING') {
      return [...list].sort((a, b) => (a.mode === 'PICKUP' ? -1 : 1) - (b.mode === 'PICKUP' ? -1 : 1));
    }
    return list;
  }, [modeScopedOrders, statusTab]);

  const pickupPendingCount = useMemo(
    () => orders.filter((o) => o.mode === 'PICKUP' && o.status === 'PENDING').length,
    [orders]
  );

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedOrders = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredOrders.slice(start, start + PAGE_SIZE);
  }, [filteredOrders, safePage]);

  function handleCopyCode(code: string) {
    void navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    toast.success(`Kode ${code} disalin`);
    window.setTimeout(() => setCopiedCode((prev) => (prev === code ? null : prev)), 1800);
  }

  async function openAssignModal(order: OrderDto) {
    setAssignTarget(order);
    setRecommendations([]);
    setSelectedCollectorId('');
    setSelectedDropPointId(order.dropPoint?.id ?? '');
    setLoadingRecs(true);

    try {
      const res = await api.get<ApiSuccessResponse<RecommendedCollectorDto[]>>(
        `/admin/orders/${order.id}/recommended-collectors`
      );
      setRecommendations(res.data.data);
      if (res.data.data.length > 0) {
        const top = res.data.data[0];
        setSelectedCollectorId(top.collectorId);
        if (!order.dropPoint && top.baseDropPoint) {
          setSelectedDropPointId(top.baseDropPoint.id);
        }
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menghitung rekomendasi kurir'));
    } finally {
      setLoadingRecs(false);
    }
  }

  async function handleAssignSubmit(e: FormEvent) {
    e.preventDefault();
    if (!assignTarget || !selectedCollectorId) return;
    setAssigning(true);
    try {
      await api.patch(`/admin/orders/${assignTarget.id}/assign`, {
        collectorId: selectedCollectorId,
        ...(selectedDropPointId ? { dropPointId: selectedDropPointId } : {}),
      });
      toast.success(`Kurir berhasil ditugaskan untuk order ${assignTarget.bookingCode}`);
      setAssignTarget(null);
      await fetchOrders();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menugaskan kurir'));
    } finally {
      setAssigning(false);
    }
  }

  async function handleCancelSubmit(e: FormEvent) {
    e.preventDefault();
    if (!cancelTarget || cancelReason.trim().length < 5) {
      toast.error('Alasan pembatalan wajib minimal 5 karakter');
      return;
    }
    setCancelling(true);
    try {
      await api.patch(`/admin/orders/${cancelTarget.id}/cancel`, {
        reason: cancelReason.trim(),
      });
      toast.success(`Order ${cancelTarget.bookingCode} dibatalkan`);
      setCancelTarget(null);
      setCancelReason('');
      await fetchOrders();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal membatalkan order'));
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Clean Editorial Header + Inline Operational Counters */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-bold text-primary">Operasional · Kota Bandung</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-[32px]">
            Smart Dispatch Board
          </h1>
        </div>

        <div className="flex items-center gap-6 border-t border-border/70 pt-3.5 sm:gap-8 lg:border-t-0 lg:pt-0">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Perlu kurir</p>
            <p className="tabular-data mt-0.5 font-display text-xl font-extrabold text-primary sm:text-2xl">
              {pickupPendingCount}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Ditampilkan</p>
            <p className="tabular-data mt-0.5 font-display text-xl font-extrabold text-foreground sm:text-2xl">
              {filteredOrders.length}
            </p>
          </div>
        </div>
      </div>

      {/* Unified 1-Row Borderless Toolbar on xl+: 5 crisp tabs at full sm:text-sm + full Mode + SearchInput + Reset */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden xl:w-auto">
          <div className="inline-flex h-10 min-w-full items-center gap-1 rounded-full bg-surface-low p-1 xl:min-w-0">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.label}
                type="button"
                onClick={() => setStatusTab(tab.key)}
                className={cn(
                  'inline-flex h-8 shrink-0 select-none touch-manipulation items-center justify-center whitespace-nowrap rounded-full px-3 text-xs font-bold transition-colors sm:px-3.5 sm:text-sm',
                  statusTab === tab.key
                    ? 'bg-primary text-primary-foreground'
                    : 'text-foreground hover:bg-muted'
                )}
              >
                {tab.label} ({statusCounts[tab.key] ?? 0})
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center xl:shrink-0">
          <SelectDropdown
            value={modeFilter}
            onChange={(v) => setModeFilter(v as 'ALL' | OrderMode)}
            options={MODE_FILTER_OPTIONS}
            ariaLabel="Filter mode pesanan"
            shape="pill"
            className="w-full sm:w-44"
          />

          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Cari kode atau warga..."
            ariaLabel="Cari pesanan dispatch"
            className="w-full sm:w-56"
          />

          {(statusTab !== normalizedDefault || modeFilter !== 'ALL' || search.trim().length > 0) && (
            <Button
              type="button"
              variant="tonal"
              size="sm"
              onClick={() => updateDispatchParams({ status: normalizedDefault, mode: 'ALL', q: '' })}
              className="shrink-0 text-destructive-ink hover:bg-destructive-soft hover:text-destructive-ink"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </Button>
          )}
        </div>
      </div>

      {/* Orders Grid (3-col uniform Material You cards matching CollectorTasksPage & UserOrdersPage) */}
      {loading && orders.length === 0 ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" aria-busy="true">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <Skeleton key={n} className="ios-card h-60" />
          ))}
        </div>
      ) : filteredOrders.length === 0 ? (
        <EmptyState
          icon={<Package className="h-5 w-5" aria-hidden="true" />}
          title="Tidak ada pesanan pada filter ini"
          description="Ubah tab status, filter mode layanan, atau kata kunci pencarian."
          onReset={
            statusTab !== normalizedDefault || modeFilter !== 'ALL' || search.trim().length > 0
              ? () => updateDispatchParams({ status: normalizedDefault, mode: 'ALL', q: '' })
              : undefined
          }
        />
      ) : (
        <div className={cn('space-y-5 transition-opacity duration-200', loading && 'opacity-60')}>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {paginatedOrders.map((order) => {
              const needsDispatch = order.mode === 'PICKUP' && order.status === 'PENDING';
              const canCancel = order.status !== 'COMPLETED' && order.status !== 'CANCELLED';

              return (
                <article
                  key={order.id}
                  className={cn(
                    'ios-card group relative flex h-full flex-col justify-between gap-4 overflow-hidden p-5 transition-all duration-150',
                    needsDispatch
                      ? 'bg-secondary/55 hover:bg-secondary/80 hover:ring-1 hover:ring-inset hover:ring-primary/30'
                      : 'bg-surface-low hover:bg-primary-soft/85 hover:ring-1 hover:ring-inset hover:ring-primary/25'
                  )}
                >
                  {needsDispatch && (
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
                    {/* Row 1: Single-line Booking Code on Left + Concise Mode & Status Pills on Right (all unified h-6) */}
                    <div className="flex h-6 items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <Pill variant="neutral" className="code-mono font-bold">
                          {order.bookingCode}
                        </Pill>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(order.bookingCode)}
                          aria-label={`Salin kode ${order.bookingCode}`}
                          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-card text-muted-foreground transition-colors hover:bg-primary hover:text-white"
                        >
                          {copiedCode === order.bookingCode ? (
                            <Check className="h-3.5 w-3.5 text-primary group-hover:text-white" aria-hidden="true" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <Pill variant={order.mode === 'PICKUP' ? 'mint' : 'neutral'}>
                          {order.mode === 'PICKUP' ? (
                            <Truck className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                          ) : (
                            <QrCode className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                          )}
                          <span>{order.mode === 'PICKUP' ? 'Jemput' : 'Drop-Off'}</span>
                        </Pill>
                        <OrderStatusBadge status={order.status} className="shrink-0" />
                      </div>
                    </div>

                    {/* Row 2: Citizen Name + Strictly 2 Meta Rows (Courier inline with Date) */}
                    <div>
                      <button
                        type="button"
                        onClick={() => void openPublicProfile(order.user.id)}
                        className="group/name inline-flex max-w-full items-center gap-0.5 text-left font-display text-base font-extrabold text-foreground transition-colors hover:text-primary"
                        title="Lihat profil & Eco-Tier warga"
                      >
                        <span className="truncate">{order.user.fullName}</span>
                        <ChevronRight
                          className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover/name:translate-x-0.5 group-hover/name:text-primary"
                          aria-hidden="true"
                        />
                      </button>

                      <div className="mt-1.5 space-y-1 text-xs text-muted-foreground">
                        <p className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                          <span className="truncate text-foreground/85">
                            {order.mode === 'PICKUP' ? order.pickupAddress : order.dropPoint?.name}
                          </span>
                        </p>
                        <div className="flex items-center gap-3 overflow-hidden">
                          <span className="inline-flex min-w-0 items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span className="tabular-data truncate">
                              {new Date(order.scheduledDate).toLocaleDateString('id-ID', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })}
                              {', '}
                              {TIME_SLOT_LABELS[order.timeSlot]}
                            </span>
                          </span>
                          {order.collector && (
                            <button
                              type="button"
                              onClick={() => void openPublicProfile(order.collector!.id)}
                              className="inline-flex shrink-0 items-center gap-1 font-bold text-primary hover:underline"
                              title="Lihat radar performa kurir"
                            >
                              <Truck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span className="max-w-[110px] truncate">{order.collector.fullName}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Row 3: Strictly 1-Row Waste Category Pills */}
                    <div className="flex h-7 items-center gap-1.5 overflow-hidden">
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

                  {/* Row 4: Bottom Pure White Metric & Action Strip */}
                  <div className="ios-chip relative z-10 flex items-center justify-between gap-2 bg-card px-4 py-3">
                    <div className="min-w-0">
                      {order.status === 'COMPLETED' ? (
                        <>
                          <p className="text-xs font-medium text-muted-foreground">
                            {formatKg(order.totalActualWeightKg ?? order.totalEstimatedWeightKg, 1)}
                          </p>
                          <p className="tabular-data font-display text-base font-extrabold text-primary">
                            +{formatPoints(order.totalPointsEarned ?? 0)}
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

                    <div className="flex shrink-0 items-center gap-1.5">
                      <Button
                        type="button"
                        variant="tonal"
                        size="sm"
                        onClick={() => setDetailTarget(order)}
                      >
                        <span>Detail</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>

                      {canCancel && (
                        <>
                          {needsDispatch ? (
                            <Button type="button" size="sm" onClick={() => void openAssignModal(order)}>
                              <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Tugaskan</span>
                            </Button>
                          ) : order.mode === 'PICKUP' && order.status === 'ASSIGNED' ? (
                            <Button
                              type="button"
                              size="sm"
                              variant={order.isSlaDelayed ? 'default' : 'tonal'}
                              onClick={() => void openAssignModal(order)}
                            >
                              <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{order.isSlaDelayed ? 'Alihkan (SLA)' : 'Alihkan'}</span>
                            </Button>
                          ) : null}
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Clean Borderless Pagination (matches Manifest Jemput & Pesanan Saya) */}
          {totalPages > 1 && (
            <div className="flex flex-col items-center justify-between gap-3 pt-1 sm:flex-row">
              <p className="tabular-data text-xs font-medium text-muted-foreground">
                Menampilkan {(safePage - 1) * PAGE_SIZE + 1}-
                {Math.min(safePage * PAGE_SIZE, filteredOrders.length)} dari {filteredOrders.length} pesanan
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

      {/* Unified Smart Dispatch Modal */}
      <Modal
        open={Boolean(assignTarget)}
        onClose={() => !assigning && setAssignTarget(null)}
        canClose={!assigning}
        ariaLabel="Smart Collector Dispatch"
        className="max-w-xl"
        header={
          assignTarget && (
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-display text-lg font-extrabold text-foreground">
                  Tugaskan Kurir · <span className="code-mono">{assignTarget.bookingCode}</span>
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">{assignTarget.pickupAddress}</p>
              </div>
              <ModalCloseButton
                disabled={assigning}
                onClick={() => setAssignTarget(null)}
                ariaLabel="Tutup penugasan kurir"
              />
            </div>
          )
        }
        footer={
          assignTarget && (
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="tonal"
                onClick={() => setAssignTarget(null)}
                disabled={assigning}
                className="w-full sm:w-auto"
              >
                Batal
              </Button>
              <Button
                type="submit"
                form="admin-assign-form"
                disabled={!selectedCollectorId || assigning}
                className="w-full sm:w-auto"
              >
                {assigning && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>Konfirmasi Penugasan</span>
              </Button>
            </div>
          )
        }
      >
        {assignTarget && (
          <form id="admin-assign-form" onSubmit={handleAssignSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>Pilih Kurir (Diurutkan Skor Jarak 55% &amp; Beban 45%)</Label>
                {loadingRecs ? (
                  <div className="space-y-2">
                    <Skeleton className="ios-subcard h-16" />
                    <Skeleton className="ios-subcard h-16" />
                  </div>
                ) : (
                  <div className="space-y-2">
                    {recommendations.map((rec) => {
                      const active = selectedCollectorId === rec.collectorId;
                      return (
                        <button
                          key={rec.collectorId}
                          type="button"
                          onClick={() => {
                            setSelectedCollectorId(rec.collectorId);
                            if (rec.baseDropPoint) setSelectedDropPointId(rec.baseDropPoint.id);
                          }}
                          className={cn(
                            'ios-subcard flex w-full items-center justify-between gap-3 p-4 text-left transition-colors',
                            active
                              ? 'bg-secondary text-tertiary ring-1 ring-inset ring-primary/35'
                              : 'bg-surface-low text-foreground hover:bg-primary-soft'
                          )}
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-foreground">{rec.fullName}</span>
                              {rec.isRecommended && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-0.5 text-[11px] font-semibold text-white">
                                  <Award className="h-3 w-3" aria-hidden="true" />
                                  <span>Rekomendasi Terbaik</span>
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                              Basis: {rec.baseDropPoint?.name ?? 'Belum diset'} · Tugas aktif:{' '}
                              <strong className="tabular-data text-foreground">{rec.activeTasksToday}</strong>
                              {rec.distanceKm !== null && (
                                <>
                                  {' · '}Jarak:{' '}
                                  <strong className="tabular-data text-foreground">
                                    {formatKm(rec.distanceKm)}
                                  </strong>
                                </>
                              )}
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="tabular-data font-display text-lg font-extrabold text-primary">
                              {rec.score}
                            </p>
                            <p className="text-[11px] font-medium text-muted-foreground">Skor</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="assign-dp">Drop-Point Tujuan Penampungan</Label>
                <SelectDropdown
                  id="assign-dp"
                  value={selectedDropPointId}
                  onChange={setSelectedDropPointId}
                  shape="field"
                  className="w-full"
                  options={[
                    { value: '', label: 'Otomatis (Drop-point basis kurir)' },
                    ...dropPoints.map((dp) => ({
                      value: dp.id,
                      label: `${dp.name} (${dp.occupancyPercent.toFixed(0)}% terisi)`,
                    })),
                  ]}
                />
              </div>
          </form>
        )}
      </Modal>

      {/* Unified Admin Cancel Modal */}
      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => !cancelling && setCancelTarget(null)}
        canClose={!cancelling}
        ariaLabel="Batalkan Pesanan"
        className="max-w-md"
        header={
          cancelTarget && (
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold text-foreground">
                Batalkan Order <span className="code-mono">{cancelTarget.bookingCode}</span>
              </h2>
              <ModalCloseButton
                disabled={cancelling}
                onClick={() => setCancelTarget(null)}
                ariaLabel="Tutup pembatalan"
              />
            </div>
          )
        }
        footer={
          cancelTarget && (
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="tonal"
                onClick={() => setCancelTarget(null)}
                disabled={cancelling}
                className="w-full sm:w-auto"
              >
                Tutup
              </Button>
              <Button
                type="submit"
                form="admin-cancel-form"
                variant="destructive"
                disabled={cancelling || cancelReason.trim().length < 5}
                className="w-full sm:w-auto"
              >
                {cancelling && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>Konfirmasi Batal</span>
              </Button>
            </div>
          )
        }
      >
        {cancelTarget && (
          <>
            <p className="text-xs text-muted-foreground">
              Masukkan alasan pembatalan yang jelas untuk dicatat pada riwayat dan dikirim ke warga.
            </p>
            <form id="admin-cancel-form" onSubmit={handleCancelSubmit} className="mt-4 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="admin-cancel-reason">Alasan Pembatalan (min. 5 karakter)</Label>
                <textarea
                  id="admin-cancel-reason"
                  rows={3}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Contoh: Alamat di luar jangkauan layanan atau warga tidak dapat dihubungi"
                  className="w-full resize-none rounded-[18px] border border-input bg-white px-4 py-3 text-base text-foreground placeholder:text-muted-foreground transition-colors focus:border-[1.5px] focus:border-primary focus:outline-none sm:text-sm"
                />
              </div>
            </form>
          </>
        )}
      </Modal>

      {/* Admin Order Detail Modal */}
      <Modal
        open={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        ariaLabel={`Detail Pesanan ${detailTarget?.bookingCode ?? ''}`}
        className="max-w-lg"
        header={
          detailTarget && (
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Pill variant="soft" className="code-mono font-bold">
                    {detailTarget.bookingCode}
                  </Pill>
                  <Pill variant={detailTarget.mode === 'PICKUP' ? 'mint' : 'soft'}>
                    {detailTarget.mode === 'PICKUP' ? (
                      <Truck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    ) : (
                      <QrCode className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    )}
                    <span>{detailTarget.mode === 'PICKUP' ? 'Jemput Rumah' : 'Setor Mandiri'}</span>
                  </Pill>
                  <OrderStatusBadge status={detailTarget.status} />
                </div>
                <button
                  type="button"
                  onClick={() => void openPublicProfile(detailTarget.user.id)}
                  className="group inline-flex items-center gap-1 text-left font-display text-lg font-extrabold text-foreground hover:text-primary"
                >
                  <span>{detailTarget.user.fullName}</span>
                  <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary" aria-hidden="true" />
                </button>
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="tabular-data">{detailTarget.user.phone}</span>
                </p>
              </div>
              <ModalCloseButton onClick={() => setDetailTarget(null)} />
            </div>
          )
        }
        footer={
          detailTarget && detailTarget.status !== 'COMPLETED' && detailTarget.status !== 'CANCELLED' ? (
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="tonal"
                className="w-full text-destructive-ink hover:bg-destructive-soft hover:text-destructive-ink sm:w-auto"
                onClick={() => {
                  const target = detailTarget;
                  setDetailTarget(null);
                  setCancelTarget(target);
                  setCancelReason('');
                }}
              >
                <XCircle className="h-4 w-4" aria-hidden="true" />
                <span>Batalkan Order</span>
              </Button>
              {detailTarget.mode === 'PICKUP' &&
                (detailTarget.status === 'PENDING' || detailTarget.status === 'ASSIGNED') && (
                  <Button
                    type="button"
                    className="w-full sm:w-auto"
                    onClick={() => {
                      const target = detailTarget;
                      setDetailTarget(null);
                      void openAssignModal(target);
                    }}
                  >
                    <UserCheck className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {detailTarget.status === 'ASSIGNED' ? 'Alihkan Kurir' : 'Tugaskan Kurir'}
                    </span>
                  </Button>
                )}
            </div>
          ) : detailTarget ? (
            <div className="flex justify-end">
              <Button type="button" variant="tonal" onClick={() => setDetailTarget(null)} className="w-full sm:w-auto">
                Tutup
              </Button>
            </div>
          ) : undefined
        }
      >
        {detailTarget && (
          <div className="space-y-4">
            <div className="ios-subcard space-y-2 bg-surface-low p-4 text-xs">
              <p className="flex items-start gap-2 text-foreground">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span>
                  {detailTarget.mode === 'PICKUP'
                    ? detailTarget.pickupAddress ?? 'Alamat tidak tersedia'
                    : detailTarget.dropPoint?.name ?? 'Drop-Point tidak tersedia'}
                </span>
              </p>
              <p className="flex items-center gap-2 text-muted-foreground">
                <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="tabular-data">
                  {new Date(detailTarget.scheduledDate).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                  {', '}
                  {TIME_SLOT_LABELS[detailTarget.timeSlot]}
                </span>
              </p>
              {detailTarget.collector && (
                <p className="flex items-center gap-2 text-muted-foreground">
                  <Truck className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                  <span>
                    Kurir:{' '}
                    <button
                      type="button"
                      onClick={() => void openPublicProfile(detailTarget.collector!.id)}
                      className="font-bold text-primary hover:underline"
                    >
                      {detailTarget.collector.fullName}
                    </button>
                  </span>
                </p>
              )}
            </div>

            {detailTarget.userNotes && (
              <div className="ios-subcard bg-warning-soft p-3.5 text-xs text-warning">
                <p className="font-bold">Catatan warga</p>
                <p className="mt-0.5">{detailTarget.userNotes}</p>
              </div>
            )}

            {detailTarget.cancellationReason && (
              <div className="ios-subcard bg-destructive-soft p-3.5 text-xs text-destructive-ink">
                <p className="font-bold">Alasan pembatalan</p>
                <p className="mt-0.5">{detailTarget.cancellationReason}</p>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-muted-foreground">
                  Rincian limbah ({detailTarget.items.length})
                </span>
                <span className="tabular-data font-extrabold text-foreground">
                  {detailTarget.totalActualWeightKg !== null
                    ? `Aktual ${formatKg(detailTarget.totalActualWeightKg, 1)}`
                    : `Estimasi ${formatKg(detailTarget.totalEstimatedWeightKg, 1)}`}
                </span>
              </div>
              <div className="ios-subcard divide-y divide-border/70 bg-surface-low">
                {detailTarget.items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
                    <div>
                      <p className="font-bold text-foreground">{item.wasteCategory.name}</p>
                      <p className="tabular-data text-[11px] text-muted-foreground">
                        {item.pointsPerKgSnapshot} PTS/kg
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="tabular-data font-bold text-foreground">
                        {formatKg(item.actualWeightKg ?? item.estimatedWeightKg, 1)}
                      </p>
                      {item.pointsAwarded !== null && (
                        <p className="tabular-data text-[11px] font-bold text-primary">
                          +{formatPoints(item.pointsAwarded)}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {detailTarget.statusHistories.length > 0 && (
              <div className="space-y-1.5 border-t border-border/70 pt-3">
                <p className="text-xs font-bold text-muted-foreground">Riwayat terakhir</p>
                <div className="space-y-1 text-xs text-muted-foreground">
                  {detailTarget.statusHistories.slice(-3).map((h) => (
                    <div key={h.id} className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-foreground/85">{h.note ?? h.toStatus}</span>
                      <span className="tabular-data shrink-0 text-[11px]">
                        {formatDateTime(h.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Public Profile & Courier Radar Modal */}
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
