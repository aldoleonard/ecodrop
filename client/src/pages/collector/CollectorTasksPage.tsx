import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  ExternalLink,
  Hand,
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
import { CollectorRankEmblem } from '@/components/gamification/GamificationArtwork';
import { PublicProfileModal } from '@/components/gamification/PublicProfileModal';
import { OrderStatusBadge } from '@/components/shared/OrderStatusBadge';
import { WeighingVerificationModal } from '@/components/shared/WeighingVerificationModal';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { SelectDropdown } from '@/components/ui/select-dropdown';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { COLLECTOR_RANKS, getCollectorShiftProgress } from '@/lib/gamification';
import { cn, formatKg, formatPoints } from '@/lib/utils';
import { useRealtimeStore } from '@/stores/realtime.store';
import { ApiSuccessResponse } from '@/types/auth';
import {
  CollectorReputationDto,
  OrderDto,
  PublicUserProfileDto,
  TIME_SLOT_LABELS,
  TimeSlot,
} from '@/types/order';
import { DropPoint } from '@/types/spatial';

type ManifestTab = 'all' | 'active' | 'available' | 'completed';

const COMPLETED_PAGE_SIZE = 9;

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

function formatRating(rating: number): string {
  return Number.isInteger(rating) ? String(rating) : rating.toFixed(1);
}

function getCourierMonthlyMission(completedCount: number, totalWeighedKg: number, onTimeRate: number) {
  const monthIdx = new Date().getMonth();
  const monthLabel = new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  const cycle = monthIdx % 3;

  if (cycle === 0) {
    const target = 10;
    const current = Math.min(completedCount, target);
    const pct = Math.min(100, Math.round((completedCount / target) * 100));
    return {
      monthLabel,
      title: 'Tuntaskan 10 Penjemputan',
      progressText: `${current}/${target} tugas`,
      percent: pct,
      completed: completedCount >= target,
    };
  }
  if (cycle === 1) {
    const target = 50;
    const current = Math.min(totalWeighedKg, target);
    const pct = Math.min(100, Math.round((totalWeighedKg / target) * 100));
    return {
      monthLabel,
      title: 'Angkut 50 kg Limbah Terpilah',
      progressText: `${current.toFixed(1)}/${target} kg`,
      percent: pct,
      completed: totalWeighedKg >= target,
    };
  }
  const target = 90;
  const pct = Math.min(100, Math.round((onTimeRate / target) * 100));
  return {
    monthLabel,
    title: 'Ketepatan Jadwal 90%+',
    progressText: `${onTimeRate}% / ${target}%`,
    percent: pct,
    completed: onTimeRate >= target && completedCount >= 3,
  };
}

function estimateOrderPoints(order: OrderDto): number {
  return order.items.reduce(
    (sum, item) => sum + Math.round(item.estimatedWeightKg * item.pointsPerKgSnapshot),
    0
  );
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
  const [detailTarget, setDetailTarget] = useState<OrderDto | null>(null);
  const [showRouteMap, setShowRouteMap] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Public Profile Modal (inspect citizen tier/badges)
  const [selectedProfile, setSelectedProfile] = useState<PublicUserProfileDto | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  // Filter & pagination state
  const [activeTab, setActiveTab] = useState<ManifestTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [slotFilter, setSlotFilter] = useState<'ALL' | TimeSlot>('ALL');
  const [completedPage, setCompletedPage] = useState(1);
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
    setCompletedPage(1);
  }, [searchQuery, slotFilter, activeTab]);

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
    let activeLoadKg = 0;
    let completedCount = 0;
    let totalWeighedKg = 0;

    for (const order of orders) {
      if (order.status === 'ASSIGNED' || order.status === 'ON_THE_WAY') {
        activeCount += 1;
        activeLoadKg += order.totalEstimatedWeightKg;
      } else if (order.status === 'COMPLETED') {
        completedCount += 1;
        totalWeighedKg += order.totalActualWeightKg ?? order.totalEstimatedWeightKg;
      }
    }

    return { activeCount, activeLoadKg, completedCount, totalWeighedKg };
  }, [orders]);

  // Priority #1 next stop for the Dark Focus Card (ON_THE_WAY first, then earliest ASSIGNED)
  const priorityOrder = useMemo(() => {
    const onTheWay = orders.find((o) => o.status === 'ON_THE_WAY');
    if (onTheWay) return onTheWay;
    return orders.find((o) => o.status === 'ASSIGNED') ?? null;
  }, [orders]);

  function handleCopyCode(code: string) {
    void navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    toast.success(`Kode ${code} disalin`);
    window.setTimeout(() => setCopiedCode((prev) => (prev === code ? null : prev)), 1800);
  }

  const shiftStats = useMemo(
    () => getCollectorShiftProgress(metrics.completedCount, metrics.totalWeighedKg),
    [metrics.completedCount, metrics.totalWeighedKg]
  );

  const rankLevel = useMemo(
    () => Math.max(1, COLLECTOR_RANKS.findIndex((r) => r.name === shiftStats.rankName) + 1),
    [shiftStats.rankName]
  );

  const monthlyMission = useMemo(
    () =>
      getCourierMonthlyMission(
        metrics.completedCount,
        metrics.totalWeighedKg,
        reputation?.onTimeRate ?? 100
      ),
    [metrics.completedCount, metrics.totalWeighedKg, reputation?.onTimeRate]
  );

  const matchesSearchAndSlot = useCallback(
    (order: OrderDto) => {
      if (slotFilter !== 'ALL' && order.timeSlot !== slotFilter) return false;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        order.bookingCode.toLowerCase().includes(q) ||
        order.user.fullName.toLowerCase().includes(q) ||
        (order.pickupAddress ?? '').toLowerCase().includes(q)
      );
    },
    [searchQuery, slotFilter]
  );

  const activeOrders = useMemo(
    () =>
      orders.filter(
        (o) => (o.status === 'ASSIGNED' || o.status === 'ON_THE_WAY') && matchesSearchAndSlot(o)
      ),
    [orders, matchesSearchAndSlot]
  );

  const filteredAvailable = useMemo(
    () => availableOrders.filter(matchesSearchAndSlot),
    [availableOrders, matchesSearchAndSlot]
  );

  const completedOrders = useMemo(
    () => orders.filter((o) => o.status === 'COMPLETED' && matchesSearchAndSlot(o)),
    [orders, matchesSearchAndSlot]
  );

  const totalCompletedPages = Math.max(1, Math.ceil(completedOrders.length / COMPLETED_PAGE_SIZE));
  const safeCompletedPage = Math.min(completedPage, totalCompletedPages);
  const paginatedCompleted = useMemo(() => {
    const start = (safeCompletedPage - 1) * COMPLETED_PAGE_SIZE;
    return completedOrders.slice(start, start + COMPLETED_PAGE_SIZE);
  }, [completedOrders, safeCompletedPage]);

  const activePins = useMemo(
    () => activeOrders.filter((o) => o.pickupLat !== null && o.pickupLng !== null),
    [activeOrders]
  );

  const crowdedDropPoints = useMemo(
    () => dropPoints.filter((dp) => dp.capacityStatus === 'FULL' || dp.capacityStatus === 'NEAR_FULL'),
    [dropPoints]
  );

  const busiestCrowdedHub = useMemo(() => {
    if (crowdedDropPoints.length === 0) return null;
    return [...crowdedDropPoints].sort((a, b) => b.occupancyPercent - a.occupancyPercent)[0];
  }, [crowdedDropPoints]);

  const showActiveSection = activeTab === 'all' || activeTab === 'active';
  const showAvailableSection = activeTab === 'all' || activeTab === 'available';
  const showCompletedSection = activeTab === 'all' || activeTab === 'completed';

  const visibleCount =
    (showActiveSection ? activeOrders.length : 0) +
    (showAvailableSection ? filteredAvailable.length : 0) +
    (showCompletedSection ? completedOrders.length : 0);

  const hasActiveFilter = searchQuery.trim().length > 0 || slotFilter !== 'ALL' || activeTab !== 'all';

  function resetFilters() {
    setSearchQuery('');
    setSlotFilter('ALL');
    setActiveTab('all');
  }

  const priorityMapsUrl =
    priorityOrder && priorityOrder.pickupLat !== null && priorityOrder.pickupLng !== null
      ? `https://www.google.com/maps/search/?api=1&query=${priorityOrder.pickupLat},${priorityOrder.pickupLng}`
      : null;

  return (
    <div className="space-y-6">
      {/* Editorial Shift Header + Inline KPIs + Drop-Off CTA */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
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

      {/* Top 5/7 Operational Command Bento Row (Left: Next Priority Stop Anchor | Right: Shift Load & Hub Telemetry) */}
      {loading ? (
        <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12" aria-busy="true">
          <span className="sr-only">Memuat ringkasan manifest kurir...</span>
          <div className="ios-card flex flex-col justify-between gap-4 border border-border bg-card p-5 sm:p-6 lg:col-span-5">
            <div className="space-y-2">
              <Skeleton className="h-3.5 w-32 rounded-full" />
              <Skeleton className="h-6 w-48 rounded-full" />
              <Skeleton className="h-4 w-full rounded-full" />
            </div>
            <Skeleton className="ios-subcard h-16 w-full" />
            <div className="grid grid-cols-2 gap-2.5">
              <Skeleton className="h-10 rounded-full" />
              <Skeleton className="h-10 rounded-full" />
            </div>
          </div>
          <div className="ios-card flex flex-col justify-between gap-4 border border-border bg-card p-5 sm:p-6 lg:col-span-7">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Skeleton className="h-11 w-11 rounded-2xl" />
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-40 rounded-full" />
                  <Skeleton className="h-3 w-28 rounded-full" />
                </div>
              </div>
              <Skeleton className="h-9 w-36 rounded-full" />
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <Skeleton className="ios-subcard h-20" />
              <Skeleton className="ios-subcard h-20" />
              <Skeleton className="ios-subcard h-20" />
            </div>
            <Skeleton className="ios-subcard h-12 w-full" />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
          {/* Left (5 cols): Matte Deep Charcoal Next-Stop Focus Card */}
          <div className="ios-card flex flex-col justify-between gap-4 border border-[#27272A] bg-primary p-5 text-white selection:bg-white selection:text-foreground sm:p-6 lg:col-span-5">
            {priorityOrder ? (
              <>
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#94D2D6]">
                      {priorityOrder.status === 'ON_THE_WAY' ? 'Sedang Menuju Lokasi' : 'Prioritas Berikutnya'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="code-mono rounded-full border border-[#2E2E33] bg-[#202024] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                        {priorityOrder.bookingCode}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyCode(priorityOrder.bookingCode)}
                        aria-label={`Salin kode ${priorityOrder.bookingCode}`}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-[#2E2E33] bg-[#202024] p-0 leading-none text-[#D4D4D8] transition-colors hover:border-white/40 hover:text-white"
                      >
                        {copiedCode === priorityOrder.bookingCode ? (
                          <Check className="block h-3 w-3 shrink-0 text-[#94D2D6]" aria-hidden="true" />
                        ) : (
                          <Copy className="block h-3 w-3 shrink-0" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={() => void openPublicProfile(priorityOrder.user.id)}
                      className="group inline-flex max-w-full items-center gap-1 text-left font-display text-lg font-bold text-white transition-colors hover:text-[#94D2D6]"
                    >
                      <span className="truncate">{priorityOrder.user.fullName}</span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-[#A1A1AA] group-hover:text-[#94D2D6]" aria-hidden="true" />
                    </button>
                    <p className="mt-1 flex items-start gap-2 text-xs leading-relaxed text-[#D4D4D8]">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#94D2D6]" aria-hidden="true" />
                      <span className="line-clamp-2">{priorityOrder.pickupAddress}</span>
                    </p>
                  </div>
                </div>

                <div className="ios-subcard flex items-center justify-between gap-3 border border-[#27272A] bg-[#202024] px-4 py-3 text-xs">
                  <span className="tabular-data text-[#D4D4D8]">
                    {TIME_SLOT_LABELS[priorityOrder.timeSlot]}
                  </span>
                  <span className="tabular-data font-bold text-[#94D2D6]">
                    Est. {formatKg(priorityOrder.totalEstimatedWeightKg, 1)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {priorityMapsUrl ? (
                    <Button
                      asChild
                      variant="ghost"
                      size="default"
                      className="border border-[#2E2E33] bg-[#202024] text-white hover:bg-[#2A2A2F] hover:text-white"
                    >
                      <a href={priorityMapsUrl} target="_blank" rel="noopener noreferrer">
                        <Navigation className="h-4 w-4 text-[#94D2D6]" aria-hidden="true" />
                        <span>Rute Maps</span>
                      </a>
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="default"
                      onClick={() => setDetailTarget(priorityOrder)}
                      className="border border-[#2E2E33] bg-[#202024] text-white hover:bg-[#2A2A2F] hover:text-white"
                    >
                      <Eye className="h-4 w-4 text-[#94D2D6]" aria-hidden="true" />
                      <span>Detail</span>
                    </Button>
                  )}

                  {priorityOrder.status === 'ON_THE_WAY' ? (
                    <Button
                      type="button"
                      variant="inverse"
                      size="default"
                      onClick={() => setWeighTarget(priorityOrder)}
                    >
                      <Scale className="h-4 w-4" aria-hidden="true" />
                      <span>Timbang</span>
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="inverse"
                      size="default"
                      disabled={startingId === priorityOrder.id}
                      onClick={() => void handleStartTrip(priorityOrder)}
                    >
                      {startingId === priorityOrder.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Truck className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>Mulai Jalan</span>
                    </Button>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-[#94D2D6]">Status Manifest</p>
                    <h2 className="mt-1 font-display text-xl font-bold text-white">
                      Rute Aktif Kosong
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-[#A1A1AA]">
                      {availableOrders.length > 0
                        ? `Ada ${availableOrders.length} pesanan Jemput Rumah warga siap Anda ambil ke manifest.`
                        : 'Belum ada penjemputan aktif. Pesanan baru dari warga atau Admin akan muncul otomatis.'}
                    </p>
                  </div>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#2E2E33] bg-[#222226] text-[#94D2D6]">
                    <Truck className="h-5 w-5" aria-hidden="true" />
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <Button
                    type="button"
                    variant="inverse"
                    size="default"
                    disabled={availableOrders.length === 0}
                    onClick={() => setActiveTab('available')}
                  >
                    <Hand className="h-4 w-4" aria-hidden="true" />
                    <span>Tersedia ({availableOrders.length})</span>
                  </Button>
                  <Button
                    asChild
                    variant="ghost"
                    size="default"
                    className="border border-[#2E2E33] bg-[#202024] text-white hover:bg-[#2A2A2F] hover:text-white"
                  >
                    <Link to="/collector/dropoff">
                      <QrCode className="h-4 w-4 text-[#94D2D6]" aria-hidden="true" />
                      <span>Loket QR</span>
                    </Link>
                  </Button>
                </div>
              </>
            )}
          </div>

          {/* Right (7 cols): Shift Load, Monthly Mission & Hub Capacity Telemetry (strict overflow guard) */}
          <div className="ios-card flex min-w-0 flex-col justify-between gap-4 overflow-hidden border border-border bg-card p-5 sm:p-6 lg:col-span-7">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex min-w-0 items-center gap-3">
                <CollectorRankEmblem totalKg={metrics.totalWeighedKg} size={44} />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-display text-sm font-bold text-foreground">
                      Lv.{rankLevel} · {shiftStats.rankName}
                    </p>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-background px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-foreground">
                      <Star className="h-3 w-3 fill-[#8A5A12] text-[#8A5A12]" aria-hidden="true" />
                      <span>
                        {reputation?.averageRating !== null && reputation?.averageRating !== undefined
                          ? `${formatRating(reputation.averageRating)} / 5`
                          : 'Kurir Baru'}
                      </span>
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    Kapasitas muatan, misi bulanan, dan status hub Bandung.
                  </p>
                </div>
              </div>

              <Button asChild variant="outline" size="sm" className="w-full shrink-0 sm:w-auto">
                <Link to="/collector/performance">
                  <span>Pencapaian &amp; Performa</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#155E63]" aria-hidden="true" />
                </Link>
              </Button>
            </div>

            {/* 3 Telemetry Subcards (uniform height & min-w-0) */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className="ios-subcard min-w-0 bg-background p-3.5">
                <p className="text-[11px] font-medium text-muted-foreground">Beban muatan aktif</p>
                <p className="tabular-data mt-1 font-display text-lg font-bold text-foreground">
                  {formatKg(metrics.activeLoadKg, 1)}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  dari {metrics.activeCount} titik jemput
                </p>
              </div>

              <div className="ios-subcard flex min-w-0 flex-col justify-between bg-background p-3.5">
                <div className="flex items-center justify-between gap-1 text-[11px]">
                  <span className="truncate font-medium text-muted-foreground">Misi bulan ini</span>
                  <span className="tabular-data shrink-0 font-bold text-[#155E63]">
                    {monthlyMission.percent}%
                  </span>
                </div>
                <p className="tabular-data mt-1 truncate font-display text-sm font-bold text-foreground">
                  {monthlyMission.progressText}
                </p>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-[#155E63] transition-[width] duration-300"
                    style={{ width: `${monthlyMission.percent}%` }}
                  />
                </div>
              </div>

              <div className="ios-subcard min-w-0 bg-background p-3.5">
                <p className="text-[11px] font-medium text-muted-foreground">Ketepatan jadwal</p>
                <p className="tabular-data mt-1 font-display text-lg font-bold text-[#155E63]">
                  {reputation?.onTimeRate ?? 100}%
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Penyelesaian {reputation?.completionRate ?? 100}%
                </p>
              </div>
            </div>

            {/* Bottom Hub Status + Route Map Toggle (strict min-w-0 so zero horizontal overflow) */}
            <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              {busiestCrowdedHub ? (
                <div className="ios-subcard flex min-w-0 flex-1 items-center justify-between gap-2.5 border border-[#8A5A12]/25 bg-[#FBF3E4] px-3.5 py-2 text-xs text-[#8A5A12]">
                  <span className="flex min-w-0 items-center gap-2">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      <strong>{crowdedDropPoints.length} hub padat</strong> · tertinggi {busiestCrowdedHub.name} (
                      {Math.round(busiestCrowdedHub.occupancyPercent)}%)
                    </span>
                  </span>
                  <Link to="/collector/drop-points" className="shrink-0 font-semibold underline">
                    Peta Hub
                  </Link>
                </div>
              ) : (
                <div className="ios-subcard flex min-w-0 flex-1 items-center justify-between gap-2.5 bg-background px-3.5 py-2 text-xs text-muted-foreground">
                  <span className="flex min-w-0 items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#155E63]" aria-hidden="true" />
                    <span className="truncate">
                      Seluruh <strong className="text-foreground">{dropPoints.length} hub Bandung</strong> kapasitas normal
                    </span>
                  </span>
                  <Link
                    to="/collector/drop-points"
                    className="shrink-0 font-semibold text-[#155E63] hover:underline"
                  >
                    Peta Hub
                  </Link>
                </div>
              )}

              {activePins.length > 0 && (
                <Button
                  type="button"
                  variant={showRouteMap ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setShowRouteMap((prev) => !prev)}
                  className="w-full shrink-0 sm:w-auto"
                >
                  <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{showRouteMap ? 'Tutup Peta' : `Peta Rute (${activePins.length})`}</span>
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Collapsible Route Map (only when toggled) */}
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

      {/* Clean .ios-card Quick Tabs + Search + Slot Filter Toolbar (consistent squircle corners, never full-pill) */}
      <div className="ios-card flex flex-col justify-between gap-2.5 border border-border bg-card p-2.5 lg:flex-row lg:items-center">
        <div className="grid shrink-0 grid-cols-2 gap-1 sm:grid-cols-4 lg:inline-flex lg:gap-1">
          {[
            {
              key: 'all' as const,
              label: `Semua (${metrics.activeCount + availableOrders.length + metrics.completedCount})`,
            },
            { key: 'active' as const, label: `Aktif (${metrics.activeCount})` },
            { key: 'available' as const, label: `Tersedia (${availableOrders.length})` },
            { key: 'completed' as const, label: `Selesai (${metrics.completedCount})` },
          ].map((tabItem) => (
            <button
              key={tabItem.key}
              type="button"
              onClick={() => setActiveTab(tabItem.key)}
              className={cn(
                'tabular-data inline-flex h-10 items-center justify-center whitespace-nowrap rounded-full px-3.5 text-xs font-semibold transition-colors sm:text-sm',
                activeTab === tabItem.key
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              {tabItem.label}
            </button>
          ))}
        </div>

        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center lg:justify-end">
          <div className="relative flex-1 lg:max-w-[260px]">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#67676F]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kode, warga, alamat..."
              aria-label="Cari tugas penjemputan"
              className="flex h-10 w-full rounded-full border border-border bg-background/70 pl-10 pr-9 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus-visible:border-[1.5px] focus-visible:border-primary focus-visible:bg-card focus-visible:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Hapus pencarian"
                className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-muted p-0 leading-none text-muted-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
              >
                <X className="block h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <SelectDropdown
              value={slotFilter}
              onChange={(v) => setSlotFilter(v as 'ALL' | TimeSlot)}
              options={SLOT_FILTER_OPTIONS}
              ariaLabel="Filter slot waktu"
              placeholder="Semua Slot"
              shape="pill"
              menuAlign="right"
              className="w-full sm:w-48"
            />

            {hasActiveFilter && (
              <Button
                type="button"
                variant="outline"
                size="default"
                onClick={resetFilters}
                className="shrink-0 text-muted-foreground hover:border-destructive/35 hover:bg-destructive-soft hover:text-destructive-ink"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset</span>
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Manifest Content */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="ios-card flex flex-col justify-between gap-4 border border-border bg-card p-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-6 w-28 rounded-full" />
                  <Skeleton className="h-6 w-24 rounded-full" />
                </div>
                <div className="space-y-1.5">
                  <Skeleton className="h-5 w-40 rounded-full" />
                  <Skeleton className="h-3.5 w-48 rounded-full" />
                </div>
                <Skeleton className="ios-subcard h-16 w-full" />
                <Skeleton className="h-6 w-32 rounded-full" />
              </div>
              <div className="flex gap-2 border-t border-border/80 pt-3.5">
                <Skeleton className="h-10 w-24 rounded-full" />
                <Skeleton className="h-10 flex-1 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      ) : orders.length === 0 && availableOrders.length === 0 ? (
        <div className="ios-card border border-border bg-card p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-background">
            <Truck className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-lg font-bold text-foreground">
            Belum ada tugas penjemputan
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
            Pesanan Jemput Rumah baru dari warga atau tugas dari Admin akan muncul otomatis di sini.
          </p>
          <div className="mt-5 flex justify-center">
            <Button asChild variant="outline" size="default">
              <Link to="/collector/dropoff">
                <QrCode className="h-4 w-4" aria-hidden="true" />
                <span>Buka Verifikasi Drop-Off</span>
              </Link>
            </Button>
          </div>
        </div>
      ) : visibleCount === 0 ? (
        <div className="ios-card border border-border bg-card p-10 text-center">
          <h2 className="font-display text-base font-bold text-foreground">
            Tidak ada tugas yang cocok dengan filter
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Ubah tab, kata kunci pencarian, atau slot waktu untuk melihat manifest lainnya.
          </p>
          <Button type="button" variant="outline" size="default" onClick={resetFilters} className="mt-4">
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset Filter</span>
          </Button>
        </div>
      ) : (
        <div className="space-y-7">
          {/* Active Pickup Queue */}
          {showActiveSection && activeOrders.length > 0 && (
            <section className="space-y-3.5">
              <div className="flex flex-col gap-0.5 px-1 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="font-display text-base font-bold text-foreground">
                  Tugas Jemput Aktif{' '}
                  <span className="tabular-data ml-1 text-sm font-medium text-muted-foreground">
                    ({activeOrders.length})
                  </span>
                </h2>
                <span className="text-xs text-muted-foreground">
                  Klik nama warga untuk cek Eco-Tier &amp; lencana publik
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {activeOrders.map((order) => {
                  const isOnTheWay = order.status === 'ON_THE_WAY';
                  const mapsUrl =
                    order.pickupLat !== null && order.pickupLng !== null
                      ? `https://www.google.com/maps/search/?api=1&query=${order.pickupLat},${order.pickupLng}`
                      : null;
                  const estPts = estimateOrderPoints(order);

                  return (
                    <article
                      key={order.id}
                      className={cn(
                        'ios-card flex flex-col justify-between border bg-card p-5 transition-colors',
                        isOnTheWay ? 'border-[1.5px] border-[#18181B]' : 'border-border'
                      )}
                    >
                      <div className="space-y-3">
                        {/* Row 1: Code + Copy + Status */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="code-mono rounded-full bg-background px-2.5 py-1 text-xs font-semibold text-foreground">
                              {order.bookingCode}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyCode(order.bookingCode)}
                              aria-label={`Salin kode ${order.bookingCode}`}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-border bg-card p-0 leading-none text-muted-foreground transition-colors hover:border-foreground/25 hover:text-foreground"
                            >
                              {copiedCode === order.bookingCode ? (
                                <Check className="block h-3 w-3 shrink-0 text-[#155E63]" aria-hidden="true" />
                              ) : (
                                <Copy className="block h-3 w-3 shrink-0" aria-hidden="true" />
                              )}
                            </button>
                          </div>
                          <OrderStatusBadge status={order.status} />
                        </div>

                        {/* Row 2: Citizen Name + Weight/Pts */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => void openPublicProfile(order.user.id)}
                              className="group inline-flex max-w-full items-center gap-0.5 text-left font-display text-base font-bold text-foreground transition-colors hover:text-[#155E63]"
                              title="Lihat profil & Eco-Tier warga"
                            >
                              <span className="truncate">{order.user.fullName}</span>
                              <ChevronRight
                                className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-[#155E63]"
                                aria-hidden="true"
                              />
                            </button>
                            <div className="mt-0.5 flex items-center gap-2.5 text-xs">
                              <a
                                href={`tel:${order.user.phone}`}
                                className="tabular-nums text-muted-foreground transition-colors hover:text-foreground"
                              >
                                {order.user.phone}
                              </a>
                              <a
                                href={buildWhatsAppUrl(order.user.phone, order.user.fullName, order.bookingCode)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-semibold text-[#155E63] hover:underline"
                              >
                                <MessageCircle className="h-3 w-3" aria-hidden="true" />
                                <span>WA</span>
                              </a>
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="tabular-data font-display text-sm font-bold text-foreground">
                              {formatKg(order.totalEstimatedWeightKg, 1)}
                            </p>
                            <p className="tabular-data text-[11px] font-semibold text-[#155E63]">
                              ~{formatPoints(estPts)}
                            </p>
                          </div>
                        </div>

                        {/* Row 3: Compact Fixed-Height Location & Schedule Subcard (always 2 lines, zero height drift) */}
                        <div className="ios-subcard space-y-1 bg-background p-3 text-xs">
                          <p className="flex items-center gap-1.5 font-medium text-foreground">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#155E63]" aria-hidden="true" />
                            <span className="truncate">{order.pickupAddress}</span>
                          </p>
                          <p className="flex items-center gap-1.5 text-muted-foreground">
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

                        {/* Row 4: Single-row Waste Pill + Notes indicator */}
                        <div className="flex items-center gap-1.5 overflow-hidden">
                          {order.items[0] && (
                            <span className="min-w-0 truncate rounded-full bg-background px-2.5 py-1 text-xs font-medium text-foreground/85">
                              {order.items[0].wasteCategory.name}{' '}
                              <span className="tabular-data text-muted-foreground">
                                {formatKg(order.items[0].actualWeightKg ?? order.items[0].estimatedWeightKg, 1)}
                              </span>
                            </span>
                          )}
                          {order.items.length > 1 && (
                            <span className="shrink-0 rounded-full bg-muted px-2 py-1 text-[11px] font-semibold text-muted-foreground">
                              +{order.items.length - 1}
                            </span>
                          )}
                          {order.userNotes && (
                            <span className="shrink-0 rounded-full bg-[#FBF3E4] px-2 py-1 text-[11px] font-semibold text-[#8A5A12]">
                              Catatan
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Strictly 1-Row Unified Action Footer (zero height mismatch across cards) */}
                      <div className="mt-4 flex items-center gap-2 border-t border-border/80 pt-3.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => setDetailTarget(order)}
                          aria-label={`Detail pesanan ${order.bookingCode}`}
                          title="Lihat detail pesanan"
                        >
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        </Button>

                        {mapsUrl && (
                          <Button asChild variant="outline" size="icon" title="Buka di Google Maps">
                            <a
                              href={mapsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Buka rute ${order.bookingCode} di Google Maps`}
                            >
                              <Navigation className="h-4 w-4 text-[#155E63]" aria-hidden="true" />
                            </a>
                          </Button>
                        )}

                        {order.status === 'ASSIGNED' && (
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            onClick={() => {
                              setDeclineTarget(order);
                              setDeclineReason('');
                            }}
                            aria-label={`Tolak tugas ${order.bookingCode}`}
                            title="Tolak & kembalikan ke antrean"
                            className="text-muted-foreground hover:border-destructive/35 hover:bg-destructive-soft hover:text-destructive-ink"
                          >
                            <XCircle className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        )}

                        {order.status === 'ASSIGNED' && (
                          <Button
                            size="default"
                            className="flex-1"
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
                          <Button size="default" className="flex-1" onClick={() => setWeighTarget(order)}>
                            <Scale className="h-4 w-4" aria-hidden="true" />
                            <span>Timbang</span>
                          </Button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {/* Available Open Pickup Pool (Hybrid Self-Claim) */}
          {showAvailableSection && filteredAvailable.length > 0 && (
            <section className="space-y-3.5">
              <div className="flex flex-col gap-0.5 px-1 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="font-display text-base font-bold text-foreground">
                  Antrean Jemput Tersedia{' '}
                  <span className="tabular-data ml-1 text-sm font-medium text-muted-foreground">
                    ({filteredAvailable.length})
                  </span>
                </h2>
                <span className="text-xs text-muted-foreground">
                  Pesanan Jemput Rumah warga yang siap Anda ambil langsung ke manifest
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {filteredAvailable.map((order) => {
                  const estPts = estimateOrderPoints(order);
                  return (
                    <article
                      key={order.id}
                      className="ios-card flex flex-col justify-between border border-border bg-card p-5"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="code-mono rounded-full bg-background px-2.5 py-1 text-xs font-semibold text-foreground">
                              {order.bookingCode}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyCode(order.bookingCode)}
                              aria-label={`Salin kode ${order.bookingCode}`}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-border bg-card p-0 leading-none text-muted-foreground transition-colors hover:border-foreground/25 hover:text-foreground"
                            >
                              {copiedCode === order.bookingCode ? (
                                <Check className="block h-3 w-3 shrink-0 text-[#155E63]" aria-hidden="true" />
                              ) : (
                                <Copy className="block h-3 w-3 shrink-0" aria-hidden="true" />
                              )}
                            </button>
                          </div>
                          <OrderStatusBadge status={order.status} />
                        </div>

                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => void openPublicProfile(order.user.id)}
                              className="group inline-flex max-w-full items-center gap-0.5 text-left font-display text-base font-bold text-foreground transition-colors hover:text-[#155E63]"
                              title="Lihat profil & Eco-Tier warga"
                            >
                              <span className="truncate">{order.user.fullName}</span>
                              <ChevronRight
                                className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-[#155E63]"
                                aria-hidden="true"
                              />
                            </button>
                            <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
                              {order.user.phone}
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="tabular-data font-display text-sm font-bold text-foreground">
                              {formatKg(order.totalEstimatedWeightKg, 1)}
                            </p>
                            <p className="tabular-data text-[11px] font-semibold text-[#155E63]">
                              ~{formatPoints(estPts)}
                            </p>
                          </div>
                        </div>

                        <div className="ios-subcard space-y-1 bg-background p-3 text-xs">
                          <p className="flex items-center gap-1.5 font-medium text-foreground">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#155E63]" aria-hidden="true" />
                            <span className="truncate">{order.pickupAddress}</span>
                          </p>
                          <p className="flex items-center gap-1.5 text-muted-foreground">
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

                        <div className="flex items-center gap-1.5 overflow-hidden">
                          {order.items[0] && (
                            <span className="min-w-0 truncate rounded-full bg-background px-2.5 py-1 text-xs font-medium text-foreground/85">
                              {order.items[0].wasteCategory.name}{' '}
                              <span className="tabular-data text-muted-foreground">
                                {formatKg(order.items[0].estimatedWeightKg, 1)}
                              </span>
                            </span>
                          )}
                          {order.items.length > 1 && (
                            <span className="shrink-0 rounded-full bg-muted px-2 py-1 text-[11px] font-semibold text-muted-foreground">
                              +{order.items.length - 1}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 flex items-center gap-2 border-t border-border/80 pt-3.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => setDetailTarget(order)}
                          aria-label={`Detail pesanan ${order.bookingCode}`}
                          title="Lihat detail pesanan"
                        >
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        <Button
                          size="default"
                          className="flex-1"
                          disabled={claimingId === order.id}
                          onClick={() => void handleClaimOrder(order)}
                        >
                          {claimingId === order.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          ) : (
                            <Hand className="h-4 w-4" aria-hidden="true" />
                          )}
                          <span>Ambil Tugas</span>
                        </Button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {/* Completed Manifest History (paginated 9 per page) */}
          {showCompletedSection && completedOrders.length > 0 && (
            <section className="space-y-3.5">
              <div className="flex items-center justify-between px-1">
                <h2 className="font-display text-base font-bold text-foreground">
                  Riwayat Selesai Ditimbang{' '}
                  <span className="tabular-data ml-1 text-sm font-medium text-muted-foreground">
                    ({completedOrders.length})
                  </span>
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {paginatedCompleted.map((order) => (
                  <article
                    key={order.id}
                    className="ios-card flex flex-col justify-between border border-border bg-card p-5 sm:p-6"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="code-mono rounded-full bg-background px-3 py-1 text-xs font-semibold text-foreground">
                            {order.bookingCode}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyCode(order.bookingCode)}
                            aria-label={`Salin kode ${order.bookingCode}`}
                            className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-border bg-card p-0 leading-none text-muted-foreground transition-colors hover:border-foreground/25 hover:text-foreground"
                          >
                            {copiedCode === order.bookingCode ? (
                              <Check className="block h-3 w-3 shrink-0 text-[#155E63]" aria-hidden="true" />
                            ) : (
                              <Copy className="block h-3 w-3 shrink-0" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                        <OrderStatusBadge status={order.status} />
                      </div>

                      <div>
                        <button
                          type="button"
                          onClick={() => void openPublicProfile(order.user.id)}
                          className="group inline-flex max-w-full items-center gap-1 text-left font-display text-base font-bold text-foreground transition-colors hover:text-[#155E63]"
                          title="Lihat profil & Eco-Tier warga"
                        >
                          <span className="truncate">{order.user.fullName}</span>
                          <ChevronRight
                            className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-[#155E63]"
                            aria-hidden="true"
                          />
                        </button>
                        <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
                          {new Date(order.scheduledDate).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}{' '}
                          · {TIME_SLOT_LABELS[order.timeSlot]}
                        </p>
                      </div>

                      <p className="flex items-start gap-2 text-xs text-foreground/85">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#67676F]" aria-hidden="true" />
                        <span className="line-clamp-1">{order.pickupAddress ?? order.dropPoint?.name ?? '-'}</span>
                      </p>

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
                          <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">
                            +{order.items.length - 1} lainnya
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="ios-subcard mt-4 flex items-center justify-between gap-2 bg-background px-3.5 py-2.5 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-medium text-muted-foreground">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#155E63]" aria-hidden="true" />
                        <span className="tabular-data">
                          {formatKg(order.totalActualWeightKg ?? order.totalEstimatedWeightKg, 1)}
                        </span>
                      </span>
                      <span className="font-display font-bold tabular-nums text-[#155E63]">
                        +{formatPoints(order.totalPointsEarned ?? 0)}
                      </span>
                    </div>
                  </article>
                ))}
              </div>

              {totalCompletedPages > 1 && (
                <div className="flex flex-col items-center justify-between gap-3 pt-2 sm:flex-row">
                  <p className="tabular-data text-xs text-muted-foreground">
                    Menampilkan {(safeCompletedPage - 1) * COMPLETED_PAGE_SIZE + 1}–
                    {Math.min(safeCompletedPage * COMPLETED_PAGE_SIZE, completedOrders.length)} dari{' '}
                    {completedOrders.length} riwayat
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={safeCompletedPage <= 1}
                      onClick={() => setCompletedPage((p) => Math.max(1, p - 1))}
                    >
                      <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Sebelumnya</span>
                    </Button>
                    <span className="tabular-data px-2 text-xs font-semibold text-foreground">
                      {safeCompletedPage} / {totalCompletedPages}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={safeCompletedPage >= totalCompletedPages}
                      onClick={() => setCompletedPage((p) => Math.min(totalCompletedPages, p + 1))}
                    >
                      <span>Berikutnya</span>
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {/* Weighing Verification Modal */}
      <WeighingVerificationModal
        order={weighTarget}
        onClose={() => setWeighTarget(null)}
        onCompleted={() => {
          setWeighTarget(null);
          setDetailTarget(null);
          void loadTasks();
        }}
      />

      {/* Decline Task Modal */}
      <Modal
        open={Boolean(declineTarget)}
        onClose={() => {
          setDeclineTarget(null);
          setDeclineReason('');
        }}
        canClose={!declining}
        ariaLabel={`Tolak Tugas ${declineTarget?.bookingCode ?? ''}`}
        className="max-w-md"
      >
        {declineTarget && (
          <>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-foreground">Kembalikan Tugas?</h2>
              <button
                type="button"
                onClick={() => {
                  if (!declining) {
                    setDeclineTarget(null);
                    setDeclineReason('');
                  }
                }}
                aria-label="Tutup"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full p-0 leading-none text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="block h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Tugas <strong className="code-mono text-foreground">{declineTarget.bookingCode}</strong> akan
              dikembalikan ke antrean <strong className="text-foreground">Menunggu</strong> dan Admin akan menerima
              notifikasi.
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
                  size="default"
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
                  size="default"
                  disabled={declining || declineReason.trim().length < 5}
                >
                  {declining && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  <span>Kembalikan</span>
                </Button>
              </div>
            </form>
          </>
        )}
      </Modal>

      {/* Collector Order Detail Modal (stays mounted calmly behind Citizen Profile / Weighing sub-modals) */}
      <Modal
        open={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        canClose={!weighTarget && !selectedProfile && !profileLoading}
        ariaLabel={`Detail Pesanan ${detailTarget?.bookingCode ?? ''}`}
      >
        {detailTarget && (
          <>
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="code-mono rounded-full bg-background px-3 py-1 text-xs font-semibold text-foreground">
                    {detailTarget.bookingCode}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(detailTarget.bookingCode)}
                    aria-label={`Salin kode ${detailTarget.bookingCode}`}
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-border bg-card p-0 leading-none text-muted-foreground transition-colors hover:border-foreground/25 hover:text-foreground"
                  >
                    {copiedCode === detailTarget.bookingCode ? (
                      <Check className="block h-3 w-3 shrink-0 text-[#155E63]" aria-hidden="true" />
                    ) : (
                      <Copy className="block h-3 w-3 shrink-0" aria-hidden="true" />
                    )}
                  </button>
                  <OrderStatusBadge status={detailTarget.status} />
                </div>
                <button
                  type="button"
                  onClick={() => void openPublicProfile(detailTarget.user.id)}
                  className="group inline-flex items-center gap-1 pt-0.5 text-left font-display text-lg font-bold text-foreground transition-colors hover:text-[#155E63]"
                >
                  <span>{detailTarget.user.fullName}</span>
                  <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-[#155E63]" aria-hidden="true" />
                </button>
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
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full p-0 leading-none text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="block h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div className="ios-subcard space-y-2 bg-background p-4 text-xs">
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
                <div className="ios-subcard divide-y divide-border border border-border bg-background">
                  {detailTarget.items.map((item) => (
                    <div key={item.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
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
              <Button type="button" variant="outline" size="default" onClick={() => setDetailTarget(null)} className="w-full sm:w-auto">
                Tutup
              </Button>
              {detailTarget.status === 'PENDING' && (
                <Button
                  type="button"
                  size="default"
                  disabled={claimingId === detailTarget.id}
                  onClick={() => {
                    const target = detailTarget;
                    setDetailTarget(null);
                    void handleClaimOrder(target);
                  }}
                  className="w-full sm:w-auto"
                >
                  <Hand className="h-4 w-4" aria-hidden="true" />
                  <span>Terima &amp; Ambil Tugas</span>
                </Button>
              )}
              {detailTarget.status === 'ASSIGNED' && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    size="default"
                    onClick={() => {
                      const target = detailTarget;
                      setDetailTarget(null);
                      setDeclineTarget(target);
                      setDeclineReason('');
                    }}
                    className="w-full border-destructive/30 text-destructive-ink hover:bg-destructive-soft hover:text-destructive-ink sm:w-auto"
                  >
                    <XCircle className="h-4 w-4" aria-hidden="true" />
                    <span>Tolak Tugas</span>
                  </Button>
                  <Button
                    type="button"
                    size="default"
                    disabled={startingId === detailTarget.id}
                    onClick={() => {
                      const target = detailTarget;
                      setDetailTarget(null);
                      void handleStartTrip(target);
                    }}
                    className="w-full sm:w-auto"
                  >
                    <Truck className="h-4 w-4" aria-hidden="true" />
                    <span>Mulai Jalan</span>
                  </Button>
                </>
              )}
              {detailTarget.status === 'ON_THE_WAY' && (
                <Button
                  type="button"
                  size="default"
                  onClick={() => setWeighTarget(detailTarget)}
                  className="w-full sm:w-auto"
                >
                  <Scale className="h-4 w-4" aria-hidden="true" />
                  <span>Timbang &amp; Selesaikan</span>
                </Button>
              )}
            </div>
          </>
        )}
      </Modal>

      {/* Public Profile Modal (stacks over Detail Modal with zero re-animation) */}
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
