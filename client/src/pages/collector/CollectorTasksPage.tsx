import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Award,
  Calendar,
  Check,
  CheckCircle2,
  Eye,
  ExternalLink,
  Hand,
  Info,
  Loader2,
  Map as MapIcon,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  QrCode,
  RotateCcw,
  Scale,
  Search,
  Star,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import L from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { OrderStatusBadge } from '@/components/shared/OrderStatusBadge';
import { WeighingVerificationModal } from '@/components/shared/WeighingVerificationModal';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { SelectDropdown } from '@/components/ui/select-dropdown';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { COLLECTOR_RANKS, getCollectorShiftProgress } from '@/lib/gamification';
import { cn, formatKg, formatPoints } from '@/lib/utils';
import { useRealtimeStore } from '@/stores/realtime.store';
import { ApiSuccessResponse } from '@/types/auth';
import { CollectorReputationDto, OrderDto, TIME_SLOT_LABELS, TimeSlot } from '@/types/order';
import { DropPoint } from '@/types/spatial';

const STATUS_FILTER_OPTIONS = [
  { value: 'ALL', label: 'Semua Status' },
  { value: 'ASSIGNED', label: 'Ditugaskan' },
  { value: 'ON_THE_WAY', label: 'Menuju Lokasi' },
  { value: 'COMPLETED', label: 'Selesai' },
];

const SLOT_FILTER_OPTIONS = [
  { value: 'ALL', label: 'Semua Slot' },
  { value: 'MORNING', label: 'Pagi (08:00-12:00)' },
  { value: 'AFTERNOON', label: 'Siang (13:00-17:00)' },
  { value: 'EVENING', label: 'Sore (17:00-20:00)' },
];

function buildWhatsAppUrl(phone: string, fullName: string, bookingCode: string): string {
  const digits = phone.replace(/\D/g, '');
  const intl = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
  const text = encodeURIComponent(
    `Halo Kak ${fullName}, saya kurir EcoDrop Bandung untuk penjemputan pesanan ${bookingCode}. Apakah lokasi sudah siap dijemput?`
  );
  return `https://wa.me/${intl}?text=${text}`;
}

const routePinIcon = L.divIcon({
  className: 'custom-dp-marker',
  html: `<div style="width:28px;height:28px;border-radius:9999px;background:#18181B;border:3px solid #FFFFFF;box-shadow:0 4px 12px rgba(24,24,27,0.28);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:9999px;background:#FFFFFF;"></div></div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

export function CollectorTasksPage() {
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [availableOrders, setAvailableOrders] = useState<OrderDto[]>([]);
  const [reputation, setReputation] = useState<CollectorReputationDto | null>(null);
  const [dropPoints, setDropPoints] = useState<DropPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [startingId, setStartingId] = useState<string | null>(null);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [weighTarget, setWeighTarget] = useState<OrderDto | null>(null);
  const [declineTarget, setDeclineTarget] = useState<OrderDto | null>(null);
  const [declineReason, setDeclineReason] = useState('');
  const [declining, setDeclining] = useState(false);
  const [repModalOpen, setRepModalOpen] = useState(false);
  const [detailTarget, setDetailTarget] = useState<OrderDto | null>(null);
  const [showRouteMap, setShowRouteMap] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [slotFilter, setSlotFilter] = useState<'ALL' | TimeSlot>('ALL');
  const lastOrderEventAt = useRealtimeStore((s) => s.lastOrderEventAt);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const [manifestRes, availableRes, repRes, dpRes] = await Promise.all([
        api.get<ApiSuccessResponse<OrderDto[]>>('/collector/orders'),
        api.get<ApiSuccessResponse<OrderDto[]>>('/collector/orders/available'),
        api.get<ApiSuccessResponse<CollectorReputationDto>>('/collector/reputation'),
        api.get<ApiSuccessResponse<DropPoint[]>>('/drop-points'),
      ]);
      setOrders(manifestRes.data.data);
      setAvailableOrders(availableRes.data.data);
      setReputation(repRes.data.data);
      setDropPoints(dpRes.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat manifest penjemputan'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks, lastOrderEventAt]);

  useEffect(() => {
    if (!detailTarget) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDetailTarget(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [detailTarget]);

  useEffect(() => {
    if (!declineTarget) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !declining) {
        setDeclineTarget(null);
        setDeclineReason('');
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [declineTarget, declining]);

  useEffect(() => {
    if (!repModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setRepModalOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [repModalOpen]);

  async function handleStartTrip(order: OrderDto) {
    setStartingId(order.id);
    try {
      await api.patch(`/collector/orders/${order.id}/on-the-way`);
      toast.success(`Status ${order.bookingCode} diperbarui ke Menuju Lokasi`);
      await loadTasks();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memperbarui status perjalanan'));
    } finally {
      setStartingId(null);
    }
  }

  async function handleClaimOrder(order: OrderDto) {
    setClaimingId(order.id);
    try {
      await api.patch(`/collector/orders/${order.id}/claim`);
      toast.success(`Tugas ${order.bookingCode} berhasil diambil ke manifest Anda`);
      await loadTasks();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal mengambil tugas penjemputan'));
      await loadTasks();
    } finally {
      setClaimingId(null);
    }
  }

  async function handleDeclineSubmit(e: FormEvent) {
    e.preventDefault();
    if (!declineTarget) return;
    if (declineReason.trim().length < 5) {
      toast.error('Alasan penolakan minimal 5 karakter');
      return;
    }

    setDeclining(true);
    try {
      await api.patch(`/collector/orders/${declineTarget.id}/decline`, {
        reason: declineReason.trim(),
      });
      toast.success(`Tugas ${declineTarget.bookingCode} dikembalikan ke antrean Admin`);
      setDeclineTarget(null);
      setDeclineReason('');
      await loadTasks();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal mengembalikan tugas'));
    } finally {
      setDeclining(false);
    }
  }

  const metrics = useMemo(() => {
    let activeCount = 0;
    let completedCount = 0;
    let totalWeighedKg = 0;

    for (const order of orders) {
      if (order.status === 'ASSIGNED' || order.status === 'ON_THE_WAY') {
        activeCount += 1;
      } else if (order.status === 'COMPLETED') {
        completedCount += 1;
        totalWeighedKg += order.totalActualWeightKg ?? order.totalEstimatedWeightKg;
      }
    }

    return { activeCount, completedCount, totalWeighedKg };
  }, [orders]);

  const shiftStats = useMemo(
    () => getCollectorShiftProgress(metrics.completedCount, metrics.totalWeighedKg),
    [metrics.completedCount, metrics.totalWeighedKg]
  );

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== 'ALL' && order.status !== statusFilter) return false;
      if (slotFilter !== 'ALL' && order.timeSlot !== slotFilter) return false;
      if (!q) return true;
      return (
        order.bookingCode.toLowerCase().includes(q) ||
        order.user.fullName.toLowerCase().includes(q) ||
        (order.pickupAddress ?? '').toLowerCase().includes(q)
      );
    });
  }, [orders, searchQuery, statusFilter, slotFilter]);

  const filteredAvailable = useMemo(() => {
    if (statusFilter !== 'ALL') return [];
    const q = searchQuery.trim().toLowerCase();
    return availableOrders.filter((order) => {
      if (slotFilter !== 'ALL' && order.timeSlot !== slotFilter) return false;
      if (!q) return true;
      return (
        order.bookingCode.toLowerCase().includes(q) ||
        order.user.fullName.toLowerCase().includes(q) ||
        (order.pickupAddress ?? '').toLowerCase().includes(q)
      );
    });
  }, [availableOrders, searchQuery, statusFilter, slotFilter]);

  const activeOrders = useMemo(
    () => filteredOrders.filter((o) => o.status === 'ASSIGNED' || o.status === 'ON_THE_WAY'),
    [filteredOrders]
  );

  const activePins = useMemo(
    () => activeOrders.filter((o) => o.pickupLat !== null && o.pickupLng !== null),
    [activeOrders]
  );

  const crowdedDropPoints = useMemo(
    () => dropPoints.filter((dp) => dp.capacityStatus === 'FULL' || dp.capacityStatus === 'NEAR_FULL'),
    [dropPoints]
  );

  const completedOrders = useMemo(
    () => filteredOrders.filter((o) => o.status === 'COMPLETED'),
    [filteredOrders]
  );

  const hasActiveFilter = searchQuery.trim().length > 0 || statusFilter !== 'ALL' || slotFilter !== 'ALL';

  function resetFilters() {
    setSearchQuery('');
    setStatusFilter('ALL');
    setSlotFilter('ALL');
  }

  return (
    <div className="space-y-6">
      {/* Editorial Shift Header + Inline KPIs + Drop-Off CTA */}
      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-sm font-medium text-muted-foreground">
            Manifest lapangan · Kota Bandung
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground sm:text-[32px]">
            Rute Penjemputan Hari Ini
          </h1>
        </div>

        <div className="flex flex-col gap-4 border-t border-border/80 pt-4 sm:flex-row sm:items-center sm:justify-between lg:gap-8 lg:border-t-0 lg:pt-0">
          <div className="grid w-full grid-cols-3 gap-4 sm:flex sm:w-auto sm:items-center sm:gap-8">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Tugas Aktif</p>
              <p className="tabular-data mt-0.5 font-display text-xl font-bold text-foreground sm:text-2xl">
                {metrics.activeCount}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Selesai</p>
              <p className="tabular-data mt-0.5 font-display text-xl font-bold text-[#155E63] sm:text-2xl">
                {metrics.completedCount}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Ditimbang</p>
              <p className="tabular-data mt-0.5 font-display text-xl font-bold text-foreground sm:text-2xl">
                {formatKg(metrics.totalWeighedKg, 1)}
              </p>
            </div>
          </div>

          <Button asChild size="default" className="w-full sm:w-auto">
            <Link to="/collector/dropoff">
              <QrCode className="h-4 w-4" aria-hidden="true" />
              <span>Verifikasi Drop-Off</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* Compact Reputation & Shift Target Strip */}
      {!loading && (
        <div className="ios-card flex flex-col gap-4 border border-border bg-card p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
            <div className="flex items-center gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E9F4F4] text-[#155E63]">
                <Award className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-display text-sm font-bold text-foreground">
                    {shiftStats.rankName}
                  </p>
                  <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-foreground">
                    <Star className="h-3 w-3 fill-[#8A5A12] text-[#8A5A12]" aria-hidden="true" />
                    <span>
                      {reputation?.averageRating !== null && reputation?.averageRating !== undefined
                        ? `${reputation.averageRating.toFixed(1)} (${reputation.totalReviews})`
                        : 'Baru'}
                    </span>
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Tepat waktu{' '}
                  <strong className="tabular-data text-foreground">{reputation?.onTimeRate ?? 100}%</strong> ·
                  Penyelesaian{' '}
                  <strong className="tabular-data text-foreground">{reputation?.completionRate ?? 100}%</strong>
                  {reputation && reputation.topTags.length > 0 && (
                    <> · {reputation.topTags.slice(0, 2).map((t) => t.tag).join(', ')}</>
                  )}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
            <div className="w-full space-y-1.5 sm:w-56">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-muted-foreground">Target shift</span>
                <span className="tabular-data font-bold text-foreground">
                  {shiftStats.completedCount}/{shiftStats.shiftTarget} selesai
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-[#155E63] transition-all duration-300"
                  style={{ width: `${shiftStats.shiftPercent}%` }}
                />
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setRepModalOpen(true)}
              className="shrink-0 rounded-full"
            >
              <Info className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Detail Reputasi</span>
            </Button>
          </div>
        </div>
      )}

      {/* Drop-Point Capacity Alert (warns courier when Bandung hubs are near full or full) */}
      {!loading && crowdedDropPoints.length > 0 && (
        <div className="ios-subcard flex flex-col gap-2 border border-[#8A5A12]/25 bg-[#FBF3E4] px-4 py-3 text-xs text-[#8A5A12] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 sm:items-center">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 sm:mt-0" aria-hidden="true" />
            <span>
              <strong>Perhatian kapasitas hub:</strong>{' '}
              {crowdedDropPoints
                .map((dp) => `${dp.name} (${Math.round(dp.occupancyPercent)}%)`)
                .join(', ')}{' '}
              sedang padat.
            </span>
          </div>
          <Link
            to="/collector/drop-points"
            className="shrink-0 font-semibold underline underline-offset-2 hover:text-[#18181B]"
          >
            Cek Peta Hub
          </Link>
        </div>
      )}

      {/* Concentric Pill Filter Toolbar (matches Pesanan & Peta 100%) */}
      <div className="relative z-20 rounded-[26px] border border-border bg-card p-2.5 lg:rounded-full">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#67676F]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kode ECO-XXXX, nama warga, atau alamat..."
              aria-label="Cari tugas penjemputan"
              className="flex h-10 w-full rounded-full border border-border bg-background/70 pl-10 pr-10 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus-visible:border-[1.5px] focus-visible:border-primary focus-visible:bg-card focus-visible:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Hapus pencarian"
                className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-muted text-muted-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:flex lg:items-center">
            <SelectDropdown
              value={statusFilter}
              onChange={setStatusFilter}
              options={STATUS_FILTER_OPTIONS}
              ariaLabel="Filter status tugas"
              placeholder="Semua Status"
              shape="pill"
              className="w-full lg:w-44"
            />

            <SelectDropdown
              value={slotFilter}
              onChange={(v) => setSlotFilter(v as 'ALL' | TimeSlot)}
              options={SLOT_FILTER_OPTIONS}
              ariaLabel="Filter slot waktu"
              placeholder="Semua Slot"
              shape="pill"
              className="w-full lg:w-48"
            />

            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full border border-border bg-card px-4 text-xs font-semibold text-muted-foreground transition-colors hover:border-destructive/35 hover:bg-destructive-soft hover:text-destructive-ink active:scale-[0.97] sm:col-span-2 lg:col-span-1"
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
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2" aria-busy="true">
          <Skeleton className="h-64 rounded-[30px]" />
          <Skeleton className="h-64 rounded-[30px]" />
          <Skeleton className="h-52 rounded-[30px]" />
          <Skeleton className="h-52 rounded-[30px]" />
        </div>
      ) : orders.length === 0 && availableOrders.length === 0 ? (
        <div className="ios-card border border-border bg-white p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F6F5F2]">
            <Truck className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-lg font-semibold text-foreground">
            Belum ada tugas penjemputan
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
            Pesanan Jemput Rumah baru dari warga atau tugas dari Admin akan muncul otomatis di sini.
          </p>
          <div className="mt-5 flex justify-center">
            <Button asChild variant="outline" className="min-h-[44px] rounded-full px-5">
              <Link to="/collector/dropoff">
                <QrCode className="h-4 w-4" aria-hidden="true" />
                <span>Buka Verifikasi Drop-Off</span>
              </Link>
            </Button>
          </div>
        </div>
      ) : filteredOrders.length === 0 && filteredAvailable.length === 0 ? (
        <div className="ios-card border border-border bg-white p-10 text-center">
          <h2 className="font-display text-base font-semibold text-foreground">
            Tidak ada tugas yang cocok dengan filter
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Ubah kata kunci pencarian atau reset filter status untuk melihat seluruh manifest.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={resetFilters}
            className="mt-4 min-h-[44px] rounded-full px-5"
          >
            Reset Filter
          </Button>
        </div>
      ) : (
        <div className="space-y-7">
          {/* Active Pickup Queue */}
          {(activeOrders.length > 0 || (statusFilter === 'ALL' && !searchQuery.trim())) && (
            <section className="space-y-3.5">
              <div className="flex flex-col gap-2 px-1 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="font-display text-base font-bold text-foreground">
                    Tugas Jemput Aktif{' '}
                    <span className="tabular-data ml-1 text-sm font-medium text-muted-foreground">
                      ({activeOrders.length})
                    </span>
                  </h2>
                  {activePins.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowRouteMap((prev) => !prev)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
                        showRouteMap
                          ? 'border-[#18181B] bg-[#18181B] text-white'
                          : 'border-border bg-card text-foreground hover:border-primary'
                      )}
                    >
                      <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{showRouteMap ? 'Sembunyikan Peta Rute' : `Lihat Peta Rute (${activePins.length})`}</span>
                    </button>
                  )}
                </div>
                <span className="text-xs text-muted-foreground">
                  {activeOrders.length > 0
                    ? 'Prioritaskan order berstatus Menuju Lokasi'
                    : 'Ambil tugas dari antrean tersedia di bawah atau tunggu penugasan Admin'}
                </span>
              </div>

              {showRouteMap && activePins.length > 0 && (
                <div className="ios-card overflow-hidden border border-border bg-card p-2">
                  <div className="h-72 w-full overflow-hidden rounded-[22px]">
                    <MapContainer
                      center={[activePins[0].pickupLat!, activePins[0].pickupLng!]}
                      zoom={13}
                      className="h-full w-full"
                    >
                      <TileLayer
                        attribution="&copy; OpenStreetMap contributors"
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                      />
                      {activePins.map((ord) => (
                        <Marker
                          key={ord.id}
                          position={[ord.pickupLat!, ord.pickupLng!]}
                          icon={routePinIcon}
                        >
                          <Popup>
                            <div className="space-y-1 text-xs">
                              <p className="code-mono font-bold text-foreground">{ord.bookingCode}</p>
                              <p className="font-semibold text-foreground">{ord.user.fullName}</p>
                              <p className="text-muted-foreground">{ord.pickupAddress}</p>
                              <a
                                href={`https://www.google.com/maps/search/?api=1&query=${ord.pickupLat},${ord.pickupLng}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-block pt-1 font-semibold text-[#155E63] underline"
                              >
                                Buka Google Maps
                              </a>
                            </div>
                          </Popup>
                        </Marker>
                      ))}
                    </MapContainer>
                  </div>
                </div>
              )}

              {activeOrders.length === 0 ? (
                <div className="ios-card flex flex-col items-start justify-between gap-4 border border-border bg-card p-5 sm:flex-row sm:items-center sm:p-6">
                  <div className="flex items-center gap-3.5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-[#67676F]">
                      <Truck className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="font-display text-sm font-bold text-foreground">
                        Belum ada penjemputan aktif di manifest Anda
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Anda dapat mengambil pesanan warga secara mandiri dari antrean tersedia atau menunggu penugasan Admin.
                      </p>
                    </div>
                  </div>
                  <Button asChild variant="outline" size="sm" className="shrink-0 rounded-full">
                    <Link to="/collector/dropoff">
                      <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Verifikasi Drop-Off</span>
                    </Link>
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {activeOrders.map((order) => {
                    const isOnTheWay = order.status === 'ON_THE_WAY';
                    const mapsUrl =
                      order.pickupLat !== null && order.pickupLng !== null
                        ? `https://www.google.com/maps/search/?api=1&query=${order.pickupLat},${order.pickupLng}`
                        : null;

                    return (
                      <article
                        key={order.id}
                        className={cn(
                          'ios-card flex flex-col justify-between border bg-card p-5 transition-colors sm:p-6',
                          isOnTheWay ? 'border-[1.5px] border-[#18181B]' : 'border-border'
                        )}
                      >
                        <div className="space-y-4">
                          <div className="flex items-center justify-between gap-2">
                            <span className="code-mono rounded-full bg-muted px-3 py-1 text-xs font-semibold text-foreground">
                              {order.bookingCode}
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setDetailTarget(order)}
                                className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-semibold text-foreground transition-colors hover:border-primary"
                              >
                                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Detail</span>
                              </button>
                              <OrderStatusBadge status={order.status} />
                            </div>
                          </div>

                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <h3 className="font-display text-base font-bold text-foreground">
                                {order.user.fullName}
                              </h3>
                              <div className="mt-1 flex flex-wrap items-center gap-3">
                                <a
                                  href={`tel:${order.user.phone}`}
                                  className="inline-flex items-center gap-1.5 text-xs font-medium tabular-nums text-muted-foreground transition-colors hover:text-foreground"
                                >
                                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{order.user.phone}</span>
                                </a>
                                <a
                                  href={buildWhatsAppUrl(order.user.phone, order.user.fullName, order.bookingCode)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#155E63] hover:underline"
                                >
                                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>WhatsApp</span>
                                </a>
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="text-[11px] text-muted-foreground">Estimasi</p>
                              <p className="font-display text-sm font-bold tabular-nums text-foreground">
                                {formatKg(order.totalEstimatedWeightKg, 1)}
                              </p>
                            </div>
                          </div>

                          <div className="space-y-2 text-sm text-foreground/85">
                            <p className="flex items-start gap-2.5">
                              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#155E63]" aria-hidden="true" />
                              <span className="leading-snug">{order.pickupAddress}</span>
                            </p>
                            <p className="flex items-center gap-2.5 text-xs text-muted-foreground">
                              <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span className="tabular-nums">
                                {new Date(order.scheduledDate).toLocaleDateString('id-ID', {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                })}{' '}
                                · {TIME_SLOT_LABELS[order.timeSlot]}
                              </span>
                            </p>
                            {order.userNotes && (
                              <p className="ios-subcard bg-[#F6F5F2] px-3.5 py-2.5 text-xs text-foreground">
                                <span className="font-semibold">Catatan warga:</span> {order.userNotes}
                              </p>
                            )}
                          </div>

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

                        {/* Field Action Buttons (min 48px touch target) */}
                        <div className="mt-5 flex flex-col gap-2 border-t border-border/80 pt-4">
                          <div className="flex flex-col gap-2 sm:flex-row">
                            {mapsUrl && (
                              <Button
                                asChild
                                variant="outline"
                                size="lg"
                                className="min-h-[48px] flex-1 rounded-full"
                              >
                                <a href={mapsUrl} target="_blank" rel="noopener noreferrer">
                                  <Navigation className="h-4 w-4 text-[#155E63]" aria-hidden="true" />
                                  <span>Google Maps</span>
                                  <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                                </a>
                              </Button>
                            )}

                            {order.status === 'ASSIGNED' && (
                              <Button
                                size="lg"
                                className="min-h-[48px] flex-1 rounded-full bg-[#18181B] text-white hover:bg-[#27272A]"
                                disabled={startingId === order.id}
                                onClick={() => void handleStartTrip(order)}
                              >
                                {startingId === order.id ? (
                                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                ) : (
                                  <Truck className="h-4 w-4" aria-hidden="true" />
                                )}
                                <span>Mulai Jalan</span>
                              </Button>
                            )}

                            {order.status === 'ON_THE_WAY' && (
                              <Button
                                size="lg"
                                className="min-h-[48px] flex-1 rounded-full bg-[#18181B] text-white hover:bg-[#27272A]"
                                onClick={() => setWeighTarget(order)}
                              >
                                <Scale className="h-4 w-4" aria-hidden="true" />
                                <span>Timbang &amp; Selesaikan</span>
                              </Button>
                            )}
                          </div>

                          {order.status === 'ASSIGNED' && (
                            <button
                              type="button"
                              onClick={() => {
                                setDeclineTarget(order);
                                setDeclineReason('');
                              }}
                              className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-full text-xs font-semibold text-muted-foreground transition-colors hover:bg-destructive-soft hover:text-destructive-ink"
                            >
                              <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Tolak &amp; Kembalikan ke Antrean</span>
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Available Open Pickup Pool (Hybrid Self-Claim) */}
          {filteredAvailable.length > 0 && (
            <section className="space-y-3.5">
              <div className="flex flex-col gap-0.5 px-1 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="font-display text-base font-bold text-foreground">
                  Antrean Jemput Tersedia{' '}
                  <span className="tabular-data ml-1 text-sm font-medium text-muted-foreground">
                    ({filteredAvailable.length})
                  </span>
                </h2>
                <span className="text-xs text-muted-foreground">
                  Pesanan Jemput Rumah warga yang belum diambil kurir
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {filteredAvailable.map((order) => (
                  <article
                    key={order.id}
                    className="ios-card flex flex-col justify-between border border-border bg-card p-5 sm:p-6"
                  >
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="code-mono rounded-full bg-muted px-3 py-1 text-xs font-semibold text-foreground">
                          {order.bookingCode}
                        </span>
                        <OrderStatusBadge status={order.status} />
                      </div>

                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="font-display text-base font-bold text-foreground">
                            {order.user.fullName}
                          </h3>
                          <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
                            {order.user.phone}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-[11px] text-muted-foreground">Estimasi</p>
                          <p className="font-display text-sm font-bold tabular-nums text-foreground">
                            {formatKg(order.totalEstimatedWeightKg, 1)}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-1.5 text-sm text-foreground/85">
                        <p className="flex items-start gap-2">
                          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#155E63]" aria-hidden="true" />
                          <span className="leading-snug">{order.pickupAddress}</span>
                        </p>
                        <p className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Calendar className="h-3.5 w-3.5 shrink-0 text-[#67676F]" aria-hidden="true" />
                          <span className="tabular-nums">
                            {new Date(order.scheduledDate).toLocaleDateString('id-ID', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}{' '}
                            · {TIME_SLOT_LABELS[order.timeSlot]}
                          </span>
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {order.items.map((item) => (
                          <span
                            key={item.id}
                            className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-foreground/85"
                          >
                            {item.wasteCategory.name}{' '}
                            <span className="tabular-data text-muted-foreground">
                              {formatKg(item.estimatedWeightKg, 1)}
                            </span>
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="mt-5 flex flex-col gap-2 border-t border-border/80 pt-4 sm:flex-row">
                      <Button
                        type="button"
                        variant="outline"
                        size="lg"
                        className="min-h-[48px] rounded-full px-5 sm:w-auto"
                        onClick={() => setDetailTarget(order)}
                      >
                        <Eye className="h-4 w-4" aria-hidden="true" />
                        <span>Lihat Detail</span>
                      </Button>
                      <Button
                        size="lg"
                        className="min-h-[48px] flex-1 rounded-full bg-[#18181B] text-white hover:bg-[#27272A]"
                        disabled={claimingId === order.id}
                        onClick={() => void handleClaimOrder(order)}
                      >
                        {claimingId === order.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Hand className="h-4 w-4" aria-hidden="true" />
                        )}
                        <span>Ambil Tugas Jemput Ini</span>
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* Completed Manifest History */}
          {completedOrders.length > 0 && (
            <section className="space-y-3.5">
              <div className="flex items-center justify-between px-1">
                <h2 className="font-display text-base font-bold text-foreground">
                  Riwayat Selesai Ditimbang{' '}
                  <span className="tabular-data ml-1 text-sm font-medium text-muted-foreground">
                    ({completedOrders.length})
                  </span>
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {completedOrders.map((order) => (
                  <article
                    key={order.id}
                    className="ios-card flex flex-col justify-between border border-border bg-card p-5 sm:p-6"
                  >
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="code-mono rounded-full bg-muted px-3 py-1 text-xs font-semibold text-foreground">
                          {order.bookingCode}
                        </span>
                        <OrderStatusBadge status={order.status} />
                      </div>

                      <div>
                        <h3 className="font-display text-base font-bold text-foreground">
                          {order.user.fullName}
                        </h3>
                        <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
                          {order.user.phone}
                        </p>
                      </div>

                      <div className="space-y-1.5 text-sm text-foreground/85">
                        <p className="flex items-start gap-2">
                          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#67676F]" aria-hidden="true" />
                          <span className="leading-snug">{order.pickupAddress}</span>
                        </p>
                        <p className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Calendar className="h-3.5 w-3.5 shrink-0 text-[#67676F]" aria-hidden="true" />
                          <span className="tabular-nums">
                            {new Date(order.scheduledDate).toLocaleDateString('id-ID', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}{' '}
                            · {TIME_SLOT_LABELS[order.timeSlot]}
                          </span>
                        </p>
                        {order.userNotes && (
                          <p className="ios-subcard bg-[#F6F5F2] px-3.5 py-2 text-xs text-muted-foreground">
                            Catatan warga: {order.userNotes}
                          </p>
                        )}
                      </div>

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

                    <div className="ios-subcard mt-4 flex items-center justify-between gap-3 bg-[#F6F5F2] px-4 py-3 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-medium text-muted-foreground">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#155E63]" aria-hidden="true" />
                        <span>Berat aktual {formatKg(order.totalActualWeightKg ?? order.totalEstimatedWeightKg, 1)}</span>
                      </span>
                      <span className="font-display font-bold tabular-nums text-[#155E63]">
                        +{formatPoints(order.totalPointsEarned ?? 0)}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {weighTarget && (
        <WeighingVerificationModal
          order={weighTarget}
          onClose={() => setWeighTarget(null)}
          onCompleted={() => {
            setWeighTarget(null);
            void loadTasks();
          }}
        />
      )}

      {/* Portaled Scroll-Locked Decline Task Modal (no backdrop-click dismissal) */}
      {declineTarget &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-label={`Tolak Tugas ${declineTarget.bookingCode}`}
          >
            <div className="ios-card animate-popover-in w-full max-w-md border border-border bg-card p-6 shadow-[0_20px_50px_rgba(24,24,27,0.2)]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-foreground">
                  Kembalikan Tugas?
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    if (!declining) {
                      setDeclineTarget(null);
                      setDeclineReason('');
                    }
                  }}
                  aria-label="Tutup"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Tugas <strong className="code-mono text-foreground">{declineTarget.bookingCode}</strong> akan
                dikembalikan ke antrean <strong className="text-foreground">Menunggu</strong> dan Admin akan menerima notifikasi.
              </p>

              <form onSubmit={handleDeclineSubmit} className="mt-4 space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="decline-reason">Alasan penolakan (min. 5 karakter)</Label>
                  <textarea
                    id="decline-reason"
                    rows={3}
                    value={declineReason}
                    onChange={(e) => setDeclineReason(e.target.value)}
                    placeholder="Contoh: Kapasitas bak kendaraan sudah penuh untuk rute ini..."
                    disabled={declining}
                    className="w-full resize-none rounded-[20px] border border-input bg-white px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus:border-[1.5px] focus:border-primary focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-[44px] rounded-full"
                    onClick={() => {
                      setDeclineTarget(null);
                      setDeclineReason('');
                    }}
                    disabled={declining}
                  >
                    Batal
                  </Button>
                  <Button
                    type="submit"
                    variant="destructive"
                    className="min-h-[44px] rounded-full"
                    disabled={declining || declineReason.trim().length < 5}
                  >
                    {declining && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                    <span>Kembalikan Tugas</span>
                  </Button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Portaled Collector Reputation & Rank Detail Modal (no backdrop-click dismissal) */}
      {repModalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-label="Detail Reputasi & Peringkat Kurir"
          >
            <div className="ios-card animate-popover-in max-h-[90vh] w-full max-w-lg overflow-y-auto border border-border bg-card p-6 shadow-[0_20px_50px_rgba(24,24,27,0.2)]">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E9F4F4] text-[#155E63]">
                    <Award className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="font-display text-lg font-bold text-foreground">
                      Reputasi &amp; Peringkat Kurir
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Rincian penilaian warga, ketepatan jadwal, dan jenjang kurir Bandung.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setRepModalOpen(false)}
                  aria-label="Tutup"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-5 grid grid-cols-3 gap-2.5 text-center">
                <div className="ios-subcard bg-muted/55 p-3">
                  <p className="text-[11px] text-muted-foreground">Rating Warga</p>
                  <p className="tabular-data mt-1 font-display text-base font-bold text-foreground">
                    {reputation?.averageRating !== null && reputation?.averageRating !== undefined
                      ? `${reputation.averageRating.toFixed(1)} / 5`
                      : 'Baru'}
                  </p>
                </div>
                <div className="ios-subcard bg-muted/55 p-3">
                  <p className="text-[11px] text-muted-foreground">Tepat Waktu</p>
                  <p className="tabular-data mt-1 font-display text-base font-bold text-[#155E63]">
                    {reputation?.onTimeRate ?? 100}%
                  </p>
                </div>
                <div className="ios-subcard bg-muted/55 p-3">
                  <p className="text-[11px] text-muted-foreground">Penyelesaian</p>
                  <p className="tabular-data mt-1 font-display text-base font-bold text-foreground">
                    {reputation?.completionRate ?? 100}%
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-2">
                <p className="text-xs font-semibold text-muted-foreground">Jenjang Kurir</p>
                {COLLECTOR_RANKS.map((rank) => {
                  const isCurrent = shiftStats.rankName === rank.name;
                  const unlocked = metrics.totalWeighedKg >= rank.minKg;
                  return (
                    <div
                      key={rank.name}
                      className={cn(
                        'ios-subcard flex items-start justify-between gap-3 border p-3.5',
                        isCurrent ? 'border-[#155E63]/35 bg-[#E9F4F4]' : 'border-border bg-muted/45'
                      )}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-display text-sm font-bold text-foreground">{rank.name}</p>
                          {isCurrent && (
                            <span className="rounded-full bg-[#155E63] px-2 py-0.5 text-[10px] font-semibold text-white">
                              Aktif
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">{rank.description}</p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span className="tabular-data text-xs font-bold text-foreground">
                          {rank.minKg === 0 ? '0 kg' : `${rank.minKg}+ kg`}
                        </span>
                        {unlocked && (
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#155E63] text-white">
                            <Check className="h-3 w-3" aria-hidden="true" />
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {reputation && reputation.recentReviews.length > 0 && (
                <div className="mt-4 space-y-2">
                  <p className="text-xs font-semibold text-muted-foreground">Ulasan Warga Terbaru</p>
                  {reputation.recentReviews.map((rev) => (
                    <div key={rev.id} className="ios-subcard space-y-1.5 bg-muted/45 p-3.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-foreground">
                          {rev.reviewerName} · <span className="code-mono">{rev.bookingCode}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 font-bold text-foreground">
                          <Star className="h-3 w-3 fill-[#8A5A12] text-[#8A5A12]" aria-hidden="true" />
                          <span>{rev.rating}.0</span>
                        </span>
                      </div>
                      {rev.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {rev.tags.map((tag) => (
                            <span
                              key={tag}
                              className="rounded-full bg-card px-2 py-0.5 text-[11px] font-medium text-[#155E63]"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                      {rev.comment && <p className="text-muted-foreground">"{rev.comment}"</p>}
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-5 flex justify-end">
                <Button
                  type="button"
                  onClick={() => setRepModalOpen(false)}
                  className="min-h-[44px] rounded-full px-6"
                >
                  Tutup
                </Button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Portaled Collector Order Detail Modal (inspect full details before claiming or starting trip) */}
      {detailTarget &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-label={`Detail Pesanan ${detailTarget.bookingCode}`}
          >
            <div className="ios-card animate-popover-in max-h-[90vh] w-full max-w-lg overflow-y-auto border border-border bg-card p-6 shadow-[0_20px_50px_rgba(24,24,27,0.2)]">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="code-mono rounded-full bg-muted px-3 py-1 text-xs font-semibold text-foreground">
                      {detailTarget.bookingCode}
                    </span>
                    <OrderStatusBadge status={detailTarget.status} />
                  </div>
                  <h2 className="font-display text-lg font-bold text-foreground">
                    {detailTarget.user.fullName}
                  </h2>
                  <div className="flex flex-wrap items-center gap-3">
                    <a
                      href={`tel:${detailTarget.user.phone}`}
                      className="inline-flex items-center gap-1.5 text-xs font-medium tabular-nums text-muted-foreground hover:text-foreground"
                    >
                      <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{detailTarget.user.phone}</span>
                    </a>
                    <a
                      href={buildWhatsAppUrl(
                        detailTarget.user.phone,
                        detailTarget.user.fullName,
                        detailTarget.bookingCode
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#155E63] hover:underline"
                    >
                      <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Hubungi via WhatsApp</span>
                    </a>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailTarget(null)}
                  aria-label="Tutup detail pesanan"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-4 space-y-3">
                <div className="ios-subcard space-y-2 bg-muted/55 p-4 text-xs">
                  <p className="flex items-start gap-2 text-sm font-medium text-foreground">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#155E63]" aria-hidden="true" />
                    <span>{detailTarget.pickupAddress ?? detailTarget.dropPoint?.name ?? '-'}</span>
                  </p>
                  <p className="flex items-center gap-2 text-muted-foreground">
                    <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="tabular-data">
                      {new Date(detailTarget.scheduledDate).toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })}{' '}
                      · {TIME_SLOT_LABELS[detailTarget.timeSlot]}
                    </span>
                  </p>
                  {detailTarget.pickupLat !== null && detailTarget.pickupLng !== null && (
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${detailTarget.pickupLat},${detailTarget.pickupLng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 pt-1 text-xs font-semibold text-[#155E63] hover:underline"
                    >
                      <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Lihat lokasi penjemputan di Google Maps</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                </div>

                {detailTarget.userNotes && (
                  <div className="ios-subcard border border-border bg-card p-3.5 text-xs">
                    <p className="font-semibold text-foreground">Catatan warga</p>
                    <p className="mt-1 text-muted-foreground">{detailTarget.userNotes}</p>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-muted-foreground">
                      Rincian kategori limbah ({detailTarget.items.length})
                    </span>
                    <span className="tabular-data font-bold text-foreground">
                      Total estimasi {formatKg(detailTarget.totalEstimatedWeightKg, 1)}
                    </span>
                  </div>
                  <div className="ios-subcard divide-y divide-border border border-border bg-muted/40">
                    {detailTarget.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between px-4 py-2.5 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-foreground">{item.wasteCategory.name}</p>
                          <p className="tabular-data text-[11px] text-muted-foreground">
                            Tarif {item.pointsPerKgSnapshot} PTS/kg
                          </p>
                        </div>
                        <span className="tabular-data font-semibold text-foreground">
                          {formatKg(item.actualWeightKg ?? item.estimatedWeightKg, 1)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-[44px] rounded-full px-5"
                  onClick={() => setDetailTarget(null)}
                >
                  Tutup
                </Button>
                {detailTarget.status === 'PENDING' && (
                  <Button
                    type="button"
                    className="min-h-[44px] rounded-full bg-[#18181B] px-6 text-white hover:bg-[#27272A]"
                    disabled={claimingId === detailTarget.id}
                    onClick={() => {
                      const target = detailTarget;
                      setDetailTarget(null);
                      void handleClaimOrder(target);
                    }}
                  >
                    <Hand className="h-4 w-4" aria-hidden="true" />
                    <span>Ambil Tugas Jemput Ini</span>
                  </Button>
                )}
                {detailTarget.status === 'ASSIGNED' && (
                  <Button
                    type="button"
                    className="min-h-[44px] rounded-full bg-[#18181B] px-6 text-white hover:bg-[#27272A]"
                    disabled={startingId === detailTarget.id}
                    onClick={() => {
                      const target = detailTarget;
                      setDetailTarget(null);
                      void handleStartTrip(target);
                    }}
                  >
                    <Truck className="h-4 w-4" aria-hidden="true" />
                    <span>Mulai Jalan</span>
                  </Button>
                )}
                {detailTarget.status === 'ON_THE_WAY' && (
                  <Button
                    type="button"
                    className="min-h-[44px] rounded-full bg-[#18181B] px-6 text-white hover:bg-[#27272A]"
                    onClick={() => {
                      const target = detailTarget;
                      setDetailTarget(null);
                      setWeighTarget(target);
                    }}
                  >
                    <Scale className="h-4 w-4" aria-hidden="true" />
                    <span>Timbang &amp; Selesaikan</span>
                  </Button>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
