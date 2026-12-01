import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BadgeCheck,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Hand,
  Info,
  Loader2,
  Lock,
  Map as MapIcon,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  QrCode,
  RotateCcw,
  Scale,
  Search,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import L from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { CollectorRankEmblem } from '@/components/gamification/GamificationArtwork';
import { PublicProfileModal } from '@/components/gamification/PublicProfileModal';
import { EmptyState } from '@/components/shared/EmptyState';
import { OrderStatusBadge } from '@/components/shared/OrderStatusBadge';
import { WeighingVerificationModal } from '@/components/shared/WeighingVerificationModal';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Modal, ModalCloseButton } from '@/components/ui/modal';
import { Pill } from '@/components/ui/pill';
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

const PAGE_SIZE = 6;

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
  html: `<div style="width:28px;height:28px;border-radius:9999px;background:#167956;border:3px solid #FFFFFF;box-shadow:0 4px 12px rgba(22,121,86,0.35);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:9999px;background:#FFFFFF;"></div></div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

interface UnifiedManifestItem {
  order: OrderDto;
  variant: 'active' | 'available' | 'completed';
}

export function CollectorTasksPage() {
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [availableOrders, setAvailableOrders] = useState<OrderDto[]>([]);
  const [reputation, setReputation] = useState<CollectorReputationDto | null>(null);
  const [dropPoints, setDropPoints] = useState<DropPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [startingId, setStartingId] = useState<string | null>(null);
  const [pingingLocationId, setPingingLocationId] = useState<string | null>(null);
  const [fieldCancelTarget, setFieldCancelTarget] = useState<OrderDto | null>(null);
  const [fieldCancelReason, setFieldCancelReason] = useState('');
  const [fieldCancelling, setFieldCancelling] = useState(false);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [claimTarget, setClaimTarget] = useState<OrderDto | null>(null);
  const [weighTarget, setWeighTarget] = useState<OrderDto | null>(null);
  const [declineTarget, setDeclineTarget] = useState<OrderDto | null>(null);
  const [declineReason, setDeclineReason] = useState('');
  const [declining, setDeclining] = useState(false);
  const [detailTarget, setDetailTarget] = useState<OrderDto | null>(null);
  const [showRouteMap, setShowRouteMap] = useState(false);
  const [rankModalOpen, setRankModalOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [selectedProfile, setSelectedProfile] = useState<PublicUserProfileDto | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const activeTab: ManifestTab =
    tabParam === 'active' || tabParam === 'available' || tabParam === 'completed' ? tabParam : 'all';
  const slotParam = searchParams.get('slot');
  const slotFilter: 'ALL' | TimeSlot =
    slotParam === 'MORNING' || slotParam === 'AFTERNOON' || slotParam === 'EVENING'
      ? slotParam
      : 'ALL';
  const searchQuery = searchParams.get('q') ?? '';

  const updateManifestParams = useCallback(
    (updates: { tab?: ManifestTab; slot?: 'ALL' | TimeSlot; q?: string }) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (updates.tab !== undefined) {
            if (updates.tab === 'all') next.delete('tab');
            else next.set('tab', updates.tab);
          }
          if (updates.slot !== undefined) {
            if (updates.slot === 'ALL') next.delete('slot');
            else next.set('slot', updates.slot);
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
    [setSearchParams]
  );

  const setActiveTab = (next: ManifestTab) => updateManifestParams({ tab: next });
  const setSlotFilter = (next: 'ALL' | TimeSlot) => updateManifestParams({ slot: next });
  const setSearchQuery = (next: string) => updateManifestParams({ q: next });
  const [page, setPage] = useState(1);
  const manifestSectionRef = useRef<HTMLElement | null>(null);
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
    setPage(1);
  }, [searchQuery, slotFilter, activeTab]);

  // Automatic background GPS broadcast while courier has ON_THE_WAY orders (throttled every 20s)
  const onTheWayOrderIdsKey = useMemo(
    () =>
      orders
        .filter((o) => o.status === 'ON_THE_WAY')
        .map((o) => o.id)
        .sort()
        .join(','),
    [orders]
  );

  useEffect(() => {
    if (!onTheWayOrderIdsKey || !('geolocation' in navigator)) return;
    const ids = onTheWayOrderIdsKey.split(',').filter(Boolean);
    let lastSentAt = 0;

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const now = Date.now();
        if (now - lastSentAt < 20000) return;
        lastSentAt = now;
        const { latitude: lat, longitude: lng } = pos.coords;
        for (const orderId of ids) {
          void api.patch(`/collector/orders/${orderId}/location`, { lat, lng }).catch(() => {});
        }
      },
      () => {
        // Silent fallback if browser denies geolocation permission
      },
      { enableHighAccuracy: false, maximumAge: 15000, timeout: 10000 }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [onTheWayOrderIdsKey]);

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

  async function handlePingLiveLocation(order: OrderDto) {
    setPingingLocationId(order.id);
    try {
      const sendCoords = async (lat: number, lng: number) => {
        const res = await api.patch<
          ApiSuccessResponse<{ etaMinutes: number }>
        >(`/collector/orders/${order.id}/location`, { lat, lng });
        toast.success(
          `Lokasi live dikirim ke warga (ETA ±${res.data.data.etaMinutes} menit)`
        );
        await loadTasks();
      };

      // Use real browser GPS if available, otherwise step 30% closer toward pickup pin for demo
      const fallbackStep = () => {
        const targetLat = order.pickupLat ?? -6.9175;
        const targetLng = order.pickupLng ?? 107.6191;
        const curLat = order.courierLastLat ?? targetLat + 0.012;
        const curLng = order.courierLastLng ?? targetLng - 0.012;
        return {
          lat: Number((curLat + (targetLat - curLat) * 0.35).toFixed(6)),
          lng: Number((curLng + (targetLng - curLng) * 0.35).toFixed(6)),
        };
      };

      if ('geolocation' in navigator) {
        await new Promise<void>((resolve) => {
          navigator.geolocation.getCurrentPosition(
            async (pos) => {
              await sendCoords(pos.coords.latitude, pos.coords.longitude);
              resolve();
            },
            async () => {
              const step = fallbackStep();
              await sendCoords(step.lat, step.lng);
              resolve();
            },
            { timeout: 3500 }
          );
        });
      } else {
        const step = fallbackStep();
        await sendCoords(step.lat, step.lng);
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memperbarui lokasi kurir'));
    } finally {
      setPingingLocationId(null);
    }
  }

  async function handleFieldCancelSubmit(e: FormEvent) {
    e.preventDefault();
    if (!fieldCancelTarget) return;
    if (fieldCancelReason.trim().length < 8) {
      toast.error('Alasan pembatalan minimal 8 karakter');
      return;
    }
    setFieldCancelling(true);
    try {
      await api.patch(`/collector/orders/${fieldCancelTarget.id}/cancel`, {
        reason: fieldCancelReason.trim(),
      });
      toast.success(`Order ${fieldCancelTarget.bookingCode} dibatalkan dan dilaporkan ke admin.`);
      setFieldCancelTarget(null);
      setFieldCancelReason('');
      await loadTasks();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal membatalkan pesanan'));
    } finally {
      setFieldCancelling(false);
    }
  }

  async function handleClaimOrder(order: OrderDto) {
    setClaimingId(order.id);
    try {
      await api.patch(`/collector/orders/${order.id}/claim`);
      toast.success(`Tugas ${order.bookingCode} berhasil diambil ke manifest Anda`);
      setClaimTarget(null);
      setDetailTarget(null);
      await loadTasks();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal mengambil tugas penjemputan'));
      setClaimTarget(null);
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
      setDetailTarget(null);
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

  const rankProgress = useMemo(() => {
    const shift = getCollectorShiftProgress(metrics.completedCount, metrics.totalWeighedKg);
    const levelIdx = Math.max(
      0,
      COLLECTOR_RANKS.findIndex((r) => r.name === shift.rankName)
    );
    const currentRank = COLLECTOR_RANKS[levelIdx];
    const nextRank = COLLECTOR_RANKS[levelIdx + 1] ?? null;
    const progressPercent = nextRank
      ? Math.min(
          100,
          Math.max(
            0,
            Math.round(((metrics.totalWeighedKg - currentRank.minKg) / (nextRank.minKg - currentRank.minKg)) * 100)
          )
        )
      : 100;

    return {
      level: levelIdx + 1,
      totalLevels: COLLECTOR_RANKS.length,
      name: shift.rankName,
      nextRankName: shift.nextRankName,
      remainingKg: shift.remainingKgToNextRank,
      progressPercent,
    };
  }, [metrics.completedCount, metrics.totalWeighedKg]);

  function handleCopyCode(code: string) {
    void navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    toast.success(`Kode ${code} disalin`);
    window.setTimeout(() => setCopiedCode((prev) => (prev === code ? null : prev)), 1800);
  }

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

  // Unified ordered list with pagination across ALL tabs (mirrors UserOrdersPage!)
  const unifiedItems = useMemo<UnifiedManifestItem[]>(() => {
    const list: UnifiedManifestItem[] = [];
    if (activeTab === 'all' || activeTab === 'active') {
      list.push(...activeOrders.map((order) => ({ order, variant: 'active' as const })));
    }
    if (activeTab === 'all' || activeTab === 'available') {
      list.push(...filteredAvailable.map((order) => ({ order, variant: 'available' as const })));
    }
    if (activeTab === 'all' || activeTab === 'completed') {
      list.push(...completedOrders.map((order) => ({ order, variant: 'completed' as const })));
    }
    return list;
  }, [activeTab, activeOrders, filteredAvailable, completedOrders]);

  const totalPages = Math.max(1, Math.ceil(unifiedItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return unifiedItems.slice(start, start + PAGE_SIZE);
  }, [unifiedItems, safePage]);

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

  const hasActiveFilter = searchQuery.trim().length > 0 || slotFilter !== 'ALL' || activeTab !== 'all';

  function resetFilters() {
    updateManifestParams({ tab: 'all', slot: 'ALL', q: '' });
  }

  /** Card UI pixel-matched with UserOrdersPage (uniform height, corner arc pattern, bottom white strip, h-9 buttons) */
  function renderOrderCard(order: OrderDto, variant: 'active' | 'available' | 'completed') {
    const isActive = variant === 'active';
    const addressText = order.pickupAddress ?? order.dropPoint?.name ?? 'Lokasi belum tersedia';
    const scheduledText = `${new Date(order.scheduledDate).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })}, ${TIME_SLOT_LABELS[order.timeSlot]}`;

    return (
      <article
        key={`${variant}-${order.id}`}
        className={cn(
          'ios-card group relative flex h-full flex-col justify-between gap-4 overflow-hidden p-5 transition-all duration-150',
          isActive
            ? 'bg-secondary/55 hover:bg-secondary/80 hover:ring-1 hover:ring-inset hover:ring-primary/30'
            : 'bg-surface-low hover:bg-primary-soft/85 hover:ring-1 hover:ring-inset hover:ring-primary/25'
        )}
      >
        {/* Subtle Material You Corner Arc Pattern on Active Cards (mirrors UserOrdersPage) */}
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
          {/* Row 1: Locked h-6 Top Row (unified Pill height) */}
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
            <OrderStatusBadge status={order.status} className="shrink-0" />
          </div>

          {/* Row 2: Citizen Name + Strictly 2 Single-Line Meta Rows (WhatsApp inline so card height NEVER changes!) */}
          <div>
            <button
              type="button"
              onClick={() => void openPublicProfile(order.user.id)}
              className="group/name inline-flex max-w-full items-center gap-0.5 text-left font-display text-base font-extrabold text-foreground transition-colors hover:text-primary"
              title="Lihat profil & Eco-Tier warga"
            >
              <span className="line-clamp-1">{order.user.fullName}</span>
              <ChevronRight
                className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover/name:translate-x-0.5 group-hover/name:text-primary"
                aria-hidden="true"
              />
            </button>

            <div className="mt-1.5 space-y-1 text-xs text-muted-foreground">
              <p className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span className="truncate text-foreground/85">{addressText}</span>
              </p>
              <div className="flex items-center gap-3 overflow-hidden">
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="tabular-data truncate">{scheduledText}</span>
                </span>
                {isActive && (
                  <a
                    href={buildWhatsAppUrl(order.user.phone, order.user.fullName, order.bookingCode)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 font-bold text-primary hover:underline"
                    title={`Hubungi ${order.user.fullName} via WhatsApp`}
                  >
                    <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>WhatsApp</span>
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Row 3: Strictly 1-Row Waste Category Pills (uniform height across all cards) */}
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
            {variant !== 'completed' && order.userNotes && (
              <span className="shrink-0 whitespace-nowrap rounded-full bg-warning-soft px-2.5 py-1 text-xs font-bold text-warning">
                Catatan
              </span>
            )}
          </div>
        </div>

        {/* Row 4: Bottom Pure White Metric & Uniform size="sm" (h-9) Action Strip (identical to UserOrdersPage) */}
        <div className="ios-chip relative z-10 flex items-center justify-between gap-2 bg-card px-4 py-3">
          <div className="min-w-0">
            {variant === 'completed' ? (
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
            {variant === 'completed' && (
              <Button
                type="button"
                variant="tonal"
                size="sm"
                onClick={() => setDetailTarget(order)}
              >
                <span>Detail</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            )}

            {variant === 'available' && (
              <>
                <Button
                  type="button"
                  variant="tonal"
                  size="sm"
                  onClick={() => setDetailTarget(order)}
                >
                  <span>Detail</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={claimingId === order.id}
                  onClick={() => setClaimTarget(order)}
                >
                  {claimingId === order.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Hand className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>Ambil</span>
                </Button>
              </>
            )}

            {variant === 'active' && (
              <>
                <Button
                  type="button"
                  variant="tonal"
                  size="sm"
                  onClick={() => setDetailTarget(order)}
                >
                  <span>Detail</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
                {order.status === 'ASSIGNED' ? (
                  <Button
                    type="button"
                    size="sm"
                    disabled={startingId === order.id}
                    onClick={() => void handleStartTrip(order)}
                  >
                    {startingId === order.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>Mulai</span>
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setWeighTarget(order)}
                  >
                    <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Timbang</span>
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      </article>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Clean Editorial Header */}
      <div className="order-1 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold text-primary">Manifest Lapangan · Kota Bandung</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-[32px]">
            Rute Penjemputan Hari Ini
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {activePins.length > 0 && (
            <Button
              type="button"
              variant="tonal"
              size="default"
              onClick={() => setShowRouteMap(true)}
              className="flex-1 sm:flex-none"
            >
              <MapIcon className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Peta Rute ({activePins.length})</span>
            </Button>
          )}
          <Button asChild size="default" className="flex-1 sm:flex-none">
            <Link to="/collector/dropoff">
              <QrCode className="h-4 w-4" aria-hidden="true" />
              <span>Verifikasi Drop-Off</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* Row 1: Flush 7 / 5 Hero Bento (desktop top; below active manifest on mobile so couriers see jobs immediately) */}
      {loading && orders.length === 0 ? (
        <div className="order-3 grid grid-cols-1 gap-4 lg:order-2 lg:grid-cols-12" aria-busy="true">
          <Skeleton className="ios-card h-48 lg:col-span-7" />
          <Skeleton className="ios-card h-48 lg:col-span-5" />
        </div>
      ) : (
        <div className="order-3 grid grid-cols-1 items-stretch gap-4 lg:order-2 lg:grid-cols-12">
          {/* Left (7 cols): Botanical Emerald Shift Load & Performance Hero */}
          <div className="ios-card relative flex flex-col justify-between gap-4 overflow-hidden bg-primary p-5 text-white sm:p-6 lg:col-span-7">
            <svg
              aria-hidden="true"
              viewBox="0 0 240 240"
              fill="none"
              className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 select-none"
            >
              <circle cx="170" cy="70" r="130" fill="#13694A" />
              <circle cx="170" cy="70" r="88" stroke="#1E8A63" strokeWidth="12" />
            </svg>

            <div className="relative z-10 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-white">Beban muatan aktif</p>
                <div className="mt-1.5 flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-2.5">
                  <p className="tabular-data font-display text-3xl font-extrabold leading-none tracking-tight text-white sm:text-4xl">
                    {formatKg(metrics.activeLoadKg, 1)}
                  </p>
                  <p className="text-xs font-medium text-white/90">
                    dari {metrics.activeCount} titik jemput aktif
                  </p>
                </div>
              </div>

              {availableOrders.length > 0 ? (
                <Button
                  type="button"
                  variant="inverse"
                  size="sm"
                  onClick={() => {
                    setActiveTab('available');
                    window.requestAnimationFrame(() => {
                      manifestSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    });
                  }}
                  className="shrink-0 text-primary"
                >
                  <Hand className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">{availableOrders.length} Antrean Tersedia</span>
                  <span className="sm:hidden">{availableOrders.length} Antrean</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </Button>
              ) : (
                <Pill variant="mint">
                  <BadgeCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Antrean aman</span>
                </Pill>
              )}
            </div>

            <div className="relative z-10 grid grid-cols-3 gap-2.5">
              <div className="ios-chip bg-card p-3 text-foreground">
                <p className="text-[11px] font-semibold text-muted-foreground">Selesai</p>
                <p className="tabular-data mt-0.5 font-display text-lg font-extrabold text-primary sm:text-xl">
                  {metrics.completedCount}
                </p>
              </div>
              <div className="ios-chip bg-card p-3 text-foreground">
                <p className="text-[11px] font-semibold text-muted-foreground">Ditimbang</p>
                <p className="tabular-data mt-0.5 font-display text-lg font-extrabold text-foreground sm:text-xl">
                  {formatKg(metrics.totalWeighedKg, 1)}
                </p>
              </div>
              <div className="ios-chip bg-card p-3 text-foreground">
                <p className="text-[11px] font-semibold text-muted-foreground">Ketepatan</p>
                <p className="tabular-data mt-0.5 font-display text-lg font-extrabold text-primary sm:text-xl">
                  {reputation?.onTimeRate ?? 100}%
                </p>
              </div>
            </div>
          </div>

          {/* Right (5 cols): Soft Mint Courier Rank / Tier Card (mirrors Eco-Tier card on UserDashboardPage!) */}
          <div className="ios-card relative flex flex-col justify-between gap-4 overflow-hidden bg-secondary p-5 text-secondary-foreground sm:p-6 lg:col-span-5">
            <svg
              aria-hidden="true"
              viewBox="0 0 220 220"
              fill="none"
              className="pointer-events-none absolute -bottom-12 -left-12 h-44 w-44 select-none"
            >
              <circle cx="65" cy="155" r="120" fill="#BBE5D0" />
              <circle cx="65" cy="155" r="78" stroke="#DDF6EA" strokeWidth="12" />
            </svg>

            <div className="relative z-10 flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <CollectorRankEmblem totalKg={metrics.totalWeighedKg} size={46} />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-tertiary">
                    Eco-Tier Kurir · Level {rankProgress.level}/{rankProgress.totalLevels}
                  </p>
                  <h2 className="mt-0.5 truncate font-display text-lg font-extrabold text-foreground sm:text-xl">
                    {rankProgress.name}
                  </h2>
                </div>
              </div>

              <Button
                type="button"
                variant="inverse"
                size="sm"
                onClick={() => setRankModalOpen(true)}
                aria-label="Lihat 3 level Eco-Tier kurir"
                className="shrink-0 px-3 sm:px-3.5"
              >
                <Info className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span className="hidden sm:inline">Lihat 3 Level</span>
                <span className="sm:hidden">Detail</span>
              </Button>
            </div>

            <div className="ios-subcard relative z-10 space-y-2.5 bg-card p-4 text-foreground">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-muted-foreground">
                  {rankProgress.nextRankName
                    ? `Menuju ${rankProgress.nextRankName}`
                    : 'Eco-Tier tertinggi kurir Bandung tercapai'}
                </span>
                <span className="tabular-data font-extrabold text-primary">
                  {rankProgress.progressPercent}%
                </span>
              </div>
              <div className="space-y-1.5">
                <div className="h-2 w-full overflow-hidden rounded-full bg-surface-low">
                  <div
                    className="h-full rounded-full bg-primary transition-[width] duration-300"
                    style={{ width: `${rankProgress.progressPercent}%` }}
                  />
                </div>
                <p className="tabular-data text-xs font-medium text-muted-foreground">
                  {rankProgress.nextRankName
                    ? `Kurang ${formatKg(rankProgress.remainingKg, 1)} lagi untuk naik tier`
                    : `Total ${formatKg(metrics.totalWeighedKg, 1)} limbah telah terverifikasi`}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Crisp Hub Capacity Alert Card (clean mobile wrap, right-aligned CTA) */}
      {!loading && busiestCrowdedHub && (
        <div className="order-4 flex flex-col gap-2.5 rounded-[16px] bg-warning-soft px-4 py-3.5 text-xs text-warning sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:text-sm lg:order-3">
          <div className="flex min-w-0 items-start gap-2.5 sm:items-center">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 sm:mt-0" aria-hidden="true" />
            <p className="min-w-0 leading-relaxed">
              <strong>{crowdedDropPoints.length} hub Bandung sedang padat</strong> · tertinggi di{' '}
              <strong>{busiestCrowdedHub.name}</strong> ({Math.round(busiestCrowdedHub.occupancyPercent)}%).
            </p>
          </div>
          <Link
            to="/collector/drop-points"
            className="inline-flex shrink-0 items-center gap-1 self-end font-bold hover:underline sm:self-auto"
          >
            <span>Cek Peta Hub</span>
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      )}

      {/* Row 2: Clean Standard h-10 Toolbar + Paginated Manifest Cards (prioritized on mobile!) */}
      <section ref={manifestSectionRef} className="order-2 scroll-mt-20 space-y-6 lg:order-4">
        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          <div className="grid shrink-0 grid-cols-2 gap-1 rounded-[24px] bg-surface-low p-1 sm:inline-flex sm:h-10 sm:items-center sm:rounded-full">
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
                  'tabular-data inline-flex h-8 select-none touch-manipulation items-center justify-center whitespace-nowrap rounded-full px-3 text-xs font-bold transition-colors sm:px-4 sm:text-sm',
                  activeTab === tabItem.key
                    ? 'bg-primary text-primary-foreground'
                    : 'text-foreground hover:bg-muted'
                )}
              >
                {tabItem.label}
              </button>
            ))}
          </div>

          <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center lg:justify-end">
            <div className="relative flex-1 lg:max-w-[260px]">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kode, warga, alamat..."
                aria-label="Cari tugas penjemputan"
                className="flex h-10 w-full rounded-full border border-border bg-card pl-10 pr-9 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus-visible:border-[1.5px] focus-visible:border-primary focus-visible:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-surface-low text-muted-foreground transition-colors hover:bg-primary hover:text-white"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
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
                  variant="tonal"
                  size="default"
                  onClick={resetFilters}
                  className="shrink-0 text-destructive-ink hover:bg-destructive-soft hover:text-destructive-ink"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </Button>
              )}
            </div>
          </div>
        </div>

        {loading && orders.length === 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <Skeleton key={n} className="ios-card h-56" />
            ))}
          </div>
        ) : orders.length === 0 && availableOrders.length === 0 ? (
          <div className="ios-card bg-surface-low p-10 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-card">
              <Truck className="h-5 w-5 text-primary" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-lg font-extrabold text-foreground">
              Belum ada tugas penjemputan
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
              Pesanan Jemput Rumah baru dari warga atau tugas dari Admin akan muncul otomatis di sini.
            </p>
            <div className="mt-5 flex justify-center">
              <Button asChild variant="secondary" size="default">
                <Link to="/collector/dropoff">
                  <QrCode className="h-4 w-4" aria-hidden="true" />
                  <span>Buka Verifikasi Drop-Off</span>
                </Link>
              </Button>
            </div>
          </div>
        ) : unifiedItems.length === 0 ? (
          <EmptyState
            icon={<Truck className="h-5 w-5" aria-hidden="true" />}
            title="Tidak ada tugas yang cocok dengan filter"
            description="Ubah tab, kata kunci pencarian, atau slot waktu untuk melihat manifest lainnya."
            onReset={resetFilters}
          />
        ) : (
          <div className={cn('space-y-5 transition-opacity duration-200', loading && 'opacity-60')}>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {paginatedItems.map(({ order, variant }) => renderOrderCard(order, variant))}
            </div>

            {/* Unified Pagination Bar (consistent across all tabs) */}
            {totalPages > 1 && (
              <div className="flex flex-col items-center justify-between gap-3 pt-1 sm:flex-row">
                <p className="tabular-data text-xs text-muted-foreground">
                  Menampilkan {(safePage - 1) * PAGE_SIZE + 1}-
                  {Math.min(safePage * PAGE_SIZE, unifiedItems.length)} dari {unifiedItems.length} tugas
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
      </section>

      {/* Route Map Modal */}
      <Modal
        open={showRouteMap && activePins.length > 0}
        onClose={() => setShowRouteMap(false)}
        ariaLabel="Peta Rute Penjemputan Aktif"
        className="sm:max-w-2xl"
        header={
          activePins.length > 0 && (
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-extrabold text-foreground">
                  Peta Rute Aktif ({activePins.length} Titik)
                </h2>
                <p className="text-xs text-muted-foreground">
                  Ketuk pin untuk melihat alamat atau buka langsung di Google Maps.
                </p>
              </div>
              <ModalCloseButton onClick={() => setShowRouteMap(false)} ariaLabel="Tutup peta rute" />
            </div>
          )
        }
        footer={
          activePins.length > 0 && (
            <div className="flex justify-end">
              <Button type="button" variant="tonal" size="default" onClick={() => setShowRouteMap(false)} className="w-full sm:w-auto">
                Tutup
              </Button>
            </div>
          )
        }
      >
        {activePins.length > 0 && (
          <div className="space-y-3">
            <div className="h-64 w-full overflow-hidden rounded-[18px] sm:h-80">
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
                          className="inline-block pt-1 font-bold text-primary underline"
                        >
                          Buka Google Maps
                        </a>
                      </div>
                    </Popup>
                  </Marker>
                ))}
              </MapContainer>
            </div>

            <div className="space-y-2">
              {activePins.map((ord, idx) => (
                <div
                  key={ord.id}
                  className="ios-chip flex items-center justify-between gap-3 bg-surface-low px-3.5 py-2.5 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="tabular-data flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary font-bold text-white">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-bold text-foreground">
                        {ord.user.fullName} · <span className="code-mono">{ord.bookingCode}</span>
                      </p>
                      <p className="truncate text-muted-foreground">{ord.pickupAddress}</p>
                    </div>
                  </div>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${ord.pickupLat},${ord.pickupLng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-card px-3 font-bold text-primary transition-colors hover:bg-primary hover:text-white"
                  >
                    <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Maps</span>
                  </a>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>

      {/* Courier Eco-Tier Modal */}
      <Modal
        open={rankModalOpen}
        onClose={() => setRankModalOpen(false)}
        ariaLabel="Sistem Eco-Tier Kurir"
        className="sm:max-w-xl"
        header={
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <CollectorRankEmblem totalKg={metrics.totalWeighedKg} size={42} />
              <div>
                <h2 className="font-display text-lg font-extrabold text-foreground">
                  Sistem Eco-Tier Kurir
                </h2>
                <p className="text-xs text-muted-foreground">
                  Tingkatkan total tonase terverifikasi untuk membuka tier lapangan berikutnya.
                </p>
              </div>
            </div>
            <ModalCloseButton onClick={() => setRankModalOpen(false)} />
          </div>
        }
        footer={
          <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <Button asChild variant="tonal" size="default" onClick={() => setRankModalOpen(false)} className="w-full sm:w-auto">
              <Link to="/collector/performance">
                <span>Lihat Semua Pencapaian</span>
                <ArrowUpRight className="h-4 w-4 text-primary" aria-hidden="true" />
              </Link>
            </Button>
            <Button type="button" size="default" onClick={() => setRankModalOpen(false)} className="w-full sm:w-auto">
              Mengerti
            </Button>
          </div>
        }
      >
        <div className="space-y-2">
          {COLLECTOR_RANKS.map((rank, idx) => {
            const isCurrent = rankProgress.level === idx + 1;
            const isUnlocked = metrics.totalWeighedKg >= rank.minKg;
            const isCompleted = isUnlocked && !isCurrent;

            return (
              <div
                key={rank.name}
                className={cn(
                  'ios-subcard flex items-start justify-between gap-3 p-3.5 transition-colors',
                  isCurrent
                    ? 'bg-secondary text-secondary-foreground'
                    : isCompleted
                      ? 'bg-surface-low text-foreground'
                      : 'bg-surface-low/60 opacity-75'
                )}
              >
                <div className="flex min-w-0 items-start gap-3">
                  <CollectorRankEmblem totalKg={rank.minKg} size={40} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p
                        className={cn(
                          'font-display text-sm font-bold',
                          isUnlocked ? 'text-foreground' : 'text-muted-foreground'
                        )}
                      >
                        Level {idx + 1} · {rank.name}
                      </p>
                      {isCurrent && (
                        <span className="whitespace-nowrap rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-bold text-white">
                          Tier Anda
                        </span>
                      )}
                      {isCompleted && (
                        <span className="whitespace-nowrap rounded-full bg-card px-2.5 py-0.5 text-[10px] font-bold text-primary">
                          Terlewati
                        </span>
                      )}
                      {!isUnlocked && (
                        <span className="whitespace-nowrap rounded-full bg-card px-2.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                          Terkunci
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {rank.description}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <span className="tabular-data text-xs font-extrabold text-foreground">
                    {rank.minKg === 0 ? '0 kg' : `${rank.minKg}+ kg`}
                  </span>
                  {isCurrent ? (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-white">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  ) : isCompleted ? (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary-soft text-primary">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  ) : (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-card text-muted-foreground">
                      <Lock className="h-3 w-3" aria-hidden="true" />
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Modal>

      {/* Collector Order Detail Modal (mounted first so sub-modals stack cleanly above it) */}
      <Modal
        open={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        canClose={!weighTarget && !declineTarget && !selectedProfile && !profileLoading}
        ariaLabel={`Detail Pesanan ${detailTarget?.bookingCode ?? ''}`}
        header={
          detailTarget && (
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Pill variant="soft" className="code-mono font-bold">
                    {detailTarget.bookingCode}
                  </Pill>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(detailTarget.bookingCode)}
                    aria-label={`Salin kode ${detailTarget.bookingCode}`}
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-surface-low text-muted-foreground transition-colors hover:bg-secondary hover:text-tertiary"
                  >
                    {copiedCode === detailTarget.bookingCode ? (
                      <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                  <OrderStatusBadge status={detailTarget.status} />
                </div>
                <button
                  type="button"
                  onClick={() => void openPublicProfile(detailTarget.user.id)}
                  className="group inline-flex items-center gap-1 pt-0.5 text-left font-display text-lg font-extrabold text-foreground transition-colors hover:text-primary"
                >
                  <span>{detailTarget.user.fullName}</span>
                  <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary" aria-hidden="true" />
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
                    className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
                  >
                    <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Hubungi via WhatsApp</span>
                  </a>
                </div>
              </div>
              <ModalCloseButton onClick={() => setDetailTarget(null)} ariaLabel="Tutup detail pesanan" />
            </div>
          )
        }
        footer={
          detailTarget && (
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
              {detailTarget.status !== 'ON_THE_WAY' && detailTarget.status !== 'ASSIGNED' && (
                <Button type="button" variant="tonal" size="default" onClick={() => setDetailTarget(null)} className="w-full sm:w-auto">
                  Tutup
                </Button>
              )}
              {detailTarget.status === 'PENDING' && (
                <Button
                  type="button"
                  size="default"
                  disabled={claimingId === detailTarget.id}
                  onClick={() => setClaimTarget(detailTarget)}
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
                    variant="tonal"
                    size="default"
                    onClick={() => {
                      setDeclineTarget(detailTarget);
                      setDeclineReason('');
                    }}
                    className="w-full text-destructive-ink hover:bg-destructive-soft hover:text-destructive-ink sm:w-auto"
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
                <>
                  <Button
                    type="button"
                    variant="tonal"
                    size="default"
                    className="w-full text-destructive-ink hover:bg-destructive-soft hover:text-destructive-ink sm:w-auto"
                    onClick={() => {
                      setFieldCancelTarget(detailTarget);
                      setFieldCancelReason('');
                    }}
                  >
                    <XCircle className="h-4 w-4" aria-hidden="true" />
                    <span>Batalkan / Fiktif</span>
                  </Button>
                  <Button
                    type="button"
                    size="default"
                    onClick={() => setWeighTarget(detailTarget)}
                    className="w-full sm:w-auto"
                  >
                    <Scale className="h-4 w-4" aria-hidden="true" />
                    <span>Timbang &amp; Selesaikan</span>
                  </Button>
                </>
              )}
            </div>
          )
        }
      >
        {detailTarget && (
          <div className="space-y-3">
            <div className="ios-subcard space-y-2 bg-surface-low p-4 text-xs">
              <p className="flex items-start gap-2 text-sm font-bold text-foreground">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span>{detailTarget.pickupAddress ?? detailTarget.dropPoint?.name ?? '-'}</span>
              </p>
              <p className="flex items-center gap-2 text-muted-foreground">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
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
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1">
                {detailTarget.pickupLat !== null && detailTarget.pickupLng !== null && (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${detailTarget.pickupLat},${detailTarget.pickupLng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
                  >
                    <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Buka di Google Maps</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
                {detailTarget.status === 'ON_THE_WAY' && (
                  <button
                    type="button"
                    disabled={pingingLocationId === detailTarget.id}
                    onClick={() => void handlePingLiveLocation(detailTarget)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-tertiary hover:text-primary hover:underline disabled:opacity-50"
                  >
                    {pingingLocationId === detailTarget.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>Sinkronkan GPS Sekarang</span>
                  </button>
                )}
              </div>
            </div>

            {detailTarget.userNotes && (
              <div className="ios-subcard bg-warning-soft p-3.5 text-xs text-warning">
                <p className="font-bold">Catatan warga</p>
                <p className="mt-1">{detailTarget.userNotes}</p>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-muted-foreground">
                  Rincian kategori limbah ({detailTarget.items.length})
                </span>
                <span className="tabular-data font-extrabold text-foreground">
                  Total estimasi {formatKg(detailTarget.totalEstimatedWeightKg, 1)}
                </span>
              </div>
              <div className="ios-subcard divide-y divide-border/70 bg-surface-low">
                {detailTarget.items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
                    <div>
                      <p className="font-bold text-foreground">{item.wasteCategory.name}</p>
                      <p className="tabular-data text-[11px] text-muted-foreground">
                        Tarif {item.pointsPerKgSnapshot} PTS/kg
                      </p>
                    </div>
                    <span className="tabular-data font-bold text-foreground">
                      {formatKg(item.actualWeightKg ?? item.estimatedWeightKg, 1)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Stacked Sub-Modals (render cleanly above Detail Modal) */}
      <WeighingVerificationModal
        order={weighTarget}
        onClose={() => setWeighTarget(null)}
        onCompleted={() => {
          setWeighTarget(null);
          setDetailTarget(null);
          void loadTasks();
        }}
      />

      <Modal
        open={Boolean(declineTarget)}
        onClose={() => {
          setDeclineTarget(null);
          setDeclineReason('');
        }}
        canClose={!declining}
        ariaLabel={`Tolak Tugas ${declineTarget?.bookingCode ?? ''}`}
        className="max-w-md"
        header={
          declineTarget && (
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold text-foreground">Kembalikan Tugas?</h2>
              <ModalCloseButton
                disabled={declining}
                onClick={() => {
                  setDeclineTarget(null);
                  setDeclineReason('');
                }}
              />
            </div>
          )
        }
        footer={
          declineTarget && (
            <div className="flex items-center justify-end gap-2.5">
              <Button
                type="button"
                variant="tonal"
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
                form="collector-decline-form"
                variant="destructive"
                size="default"
                disabled={declining || declineReason.trim().length < 5}
              >
                {declining && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>Kembalikan</span>
              </Button>
            </div>
          )
        }
      >
        {declineTarget && (
          <>
            <p className="text-sm text-muted-foreground">
              Tugas <strong className="code-mono text-foreground">{declineTarget.bookingCode}</strong> akan
              dikembalikan ke antrean <strong className="text-foreground">Menunggu</strong> dan Admin akan menerima
              notifikasi.
            </p>

            <form id="collector-decline-form" onSubmit={handleDeclineSubmit} className="mt-4 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="decline-reason">Alasan penolakan (min. 5 karakter)</Label>
                <textarea
                  id="decline-reason"
                  rows={3}
                  value={declineReason}
                  onChange={(e) => setDeclineReason(e.target.value)}
                  placeholder="Contoh: Kapasitas bak kendaraan sudah penuh untuk rute ini..."
                  disabled={declining}
                  className="w-full resize-none rounded-[18px] border border-input bg-white px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus:border-[1.5px] focus:border-primary focus:outline-none"
                />
              </div>
            </form>
          </>
        )}
      </Modal>

      {/* Claim Confirmation Modal (prevents accidental tap on Ambil) */}
      <Modal
        open={Boolean(claimTarget)}
        onClose={() => setClaimTarget(null)}
        canClose={!claimingId}
        ariaLabel={`Ambil Tugas ${claimTarget?.bookingCode ?? ''}`}
        className="max-w-md"
        header={
          claimTarget && (
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold text-foreground">
                Ambil Tugas Penjemputan?
              </h2>
              <ModalCloseButton
                disabled={Boolean(claimingId)}
                onClick={() => setClaimTarget(null)}
              />
            </div>
          )
        }
        footer={
          claimTarget && (
            <div className="flex items-center justify-end gap-2.5">
              <Button
                type="button"
                variant="tonal"
                size="default"
                onClick={() => setClaimTarget(null)}
                disabled={Boolean(claimingId)}
              >
                Batal
              </Button>
              <Button
                type="button"
                size="default"
                disabled={claimingId === claimTarget.id}
                onClick={() => void handleClaimOrder(claimTarget)}
              >
                {claimingId === claimTarget.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Hand className="h-4 w-4" aria-hidden="true" />
                )}
                <span>Ya, Ambil Tugas</span>
              </Button>
            </div>
          )
        }
      >
        {claimTarget && (
          <>
            <p className="text-sm text-muted-foreground">
              Pesanan <strong className="code-mono text-foreground">{claimTarget.bookingCode}</strong> akan
              masuk ke daftar tugas aktif Anda.
            </p>

            <div className="ios-subcard mt-4 space-y-1.5 bg-surface-low p-4 text-xs">
              <p className="font-display text-sm font-bold text-foreground">
                {claimTarget.user.fullName}
              </p>
              <p className="flex items-start gap-1.5 text-foreground/85">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span>{claimTarget.pickupAddress ?? '-'}</span>
              </p>
              <p className="tabular-data flex items-center gap-1.5 text-muted-foreground">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span>
                  {new Date(claimTarget.scheduledDate).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                  {', '}
                  {TIME_SLOT_LABELS[claimTarget.timeSlot]} · Est.{' '}
                  <strong className="text-foreground">
                    {formatKg(claimTarget.totalEstimatedWeightKg, 1)}
                  </strong>
                </span>
              </p>
            </div>
          </>
        )}
      </Modal>

      {/* Field Cancel / Fake Order Modal */}
      <Modal
        open={Boolean(fieldCancelTarget)}
        onClose={() => !fieldCancelling && setFieldCancelTarget(null)}
        canClose={!fieldCancelling}
        ariaLabel="Batalkan order di lapangan"
        className="max-w-md"
        header={
          fieldCancelTarget && (
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-extrabold text-foreground">
                  Batalkan Order di Lapangan
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {fieldCancelTarget.bookingCode} · {fieldCancelTarget.user.fullName}
                </p>
              </div>
              <ModalCloseButton onClick={() => setFieldCancelTarget(null)} disabled={fieldCancelling} />
            </div>
          )
        }
        footer={
          fieldCancelTarget && (
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="tonal"
                onClick={() => setFieldCancelTarget(null)}
                disabled={fieldCancelling}
              >
                Tutup
              </Button>
              <Button type="submit" form="collector-field-cancel-form" variant="destructive" disabled={fieldCancelling}>
                {fieldCancelling ? 'Mengirim...' : 'Batalkan & Laporkan'}
              </Button>
            </div>
          )
        }
      >
        {fieldCancelTarget && (
          <form id="collector-field-cancel-form" onSubmit={handleFieldCancelSubmit} className="space-y-2">
            <Label htmlFor="field-cancel-reason">Alasan Pembatalan / Laporan Fiktif</Label>
            <textarea
              id="field-cancel-reason"
              required
              minLength={8}
              rows={3}
              value={fieldCancelReason}
              onChange={(e) => setFieldCancelReason(e.target.value)}
              placeholder="Misal: Alamat tidak ditemukan, warga tidak dapat dihubungi selama 15 menit"
              className="w-full resize-none rounded-[14px] border border-input bg-card p-3 text-sm text-foreground outline-none focus:border-primary"
            />
            <p className="text-[11px] text-muted-foreground">
              Laporan ini akan diteruskan otomatis ke Admin untuk evaluasi akun warga.
            </p>
          </form>
        )}
      </Modal>

      {/* Public Profile Modal */}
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
