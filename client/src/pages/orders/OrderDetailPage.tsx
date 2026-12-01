import { FormEvent, Suspense, lazy, useCallback, useEffect, useState } from 'react';
import {
  AlertOctagon,
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  CalendarClock,
  Camera,
  Check,
  ChevronRight,
  Clock,
  Copy,
  Leaf,
  Loader2,
  MapPin,
  Printer,
  Star,
  Truck,
  Wallet,
  XCircle,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { PublicProfileModal } from '@/components/gamification/PublicProfileModal';
import { OrderStatusBadge } from '@/components/shared/OrderStatusBadge';
import { OrderTimelineStepper } from '@/components/shared/OrderTimelineStepper';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DatePicker } from '@/components/ui/date-picker';
import { Label } from '@/components/ui/label';
import { Modal, ModalCloseButton } from '@/components/ui/modal';
import { SelectDropdown } from '@/components/ui/select-dropdown';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { cn, formatKg, formatPoints } from '@/lib/utils';
import { useRealtimeStore } from '@/stores/realtime.store';
import { ApiSuccessResponse } from '@/types/auth';
import {
  OrderDto,
  OrderReviewDto,
  PublicUserProfileDto,
  TIME_SLOT_LABELS,
  TimeSlot,
} from '@/types/order';

const CourierLiveMap = lazy(() =>
  import('@/components/maps/CourierLiveMap').then((m) => ({ default: m.CourierLiveMap }))
);

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');
const REVIEW_QUICK_TAGS = [
  'Tepat Waktu',
  'Cepat',
  'Timbangan Akurat',
  'Ramah',
  'Rapi & Bersih',
  'Komunikatif',
] as const;

export function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [order, setOrder] = useState<OrderDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTags, setReviewTags] = useState<string[]>([]);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleSlot, setRescheduleSlot] = useState<TimeSlot>('MORNING');
  const [rescheduling, setRescheduling] = useState(false);
  const [collectorProfile, setCollectorProfile] = useState<PublicUserProfileDto | null>(null);
  const [collectorProfileLoading, setCollectorProfileLoading] = useState(false);
  const lastOrderEventAt = useRealtimeStore((s) => s.lastOrderEventAt);
  const liveLocation = useRealtimeStore((s) => (id ? s.courierLocations[id] : undefined));

  const loadOrder = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await api.get<ApiSuccessResponse<OrderDto>>(`/orders/${id}`);
      setOrder(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat detail pesanan'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadOrder();
  }, [loadOrder, lastOrderEventAt]);

  async function openCollectorProfile(collectorId: string) {
    setCollectorProfileLoading(true);
    setCollectorProfile(null);
    try {
      const res = await api.get<ApiSuccessResponse<PublicUserProfileDto>>(
        `/users/${collectorId}/public-profile`
      );
      setCollectorProfile(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat profil kurir'));
    } finally {
      setCollectorProfileLoading(false);
    }
  }

  function openRescheduleModal() {
    if (!order) return;
    setRescheduleDate(new Date(order.scheduledDate).toISOString().slice(0, 10));
    setRescheduleSlot(order.timeSlot);
    setRescheduleOpen(true);
  }

  async function handleRescheduleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!order || rescheduling || !rescheduleDate) return;
    setRescheduling(true);
    try {
      const res = await api.patch<ApiSuccessResponse<OrderDto>>(`/orders/${order.id}/reschedule`, {
        scheduledDate: rescheduleDate,
        timeSlot: rescheduleSlot,
      });
      setOrder(res.data.data);
      setRescheduleOpen(false);
      toast.success('Jadwal pesanan berhasil diperbarui');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal mengubah jadwal pesanan'));
    } finally {
      setRescheduling(false);
    }
  }

  async function handleConfirmCancel() {
    if (!order || cancelling) return;
    setCancelling(true);
    try {
      const res = await api.patch<ApiSuccessResponse<OrderDto>>(`/orders/${order.id}/cancel`);
      setOrder(res.data.data);
      setConfirmCancel(false);
      toast.success('Pesanan berhasil dibatalkan');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal membatalkan pesanan'));
    } finally {
      setCancelling(false);
    }
  }

  function handleCopyCode(code: string) {
    void navigator.clipboard?.writeText(code);
    setCopiedCode(true);
    toast.success(`Kode ${code} disalin`);
    window.setTimeout(() => setCopiedCode(false), 2000);
  }

  function toggleReviewTag(tag: string) {
    setReviewTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  }

  async function handleSubmitReview(e: FormEvent) {
    e.preventDefault();
    if (!order || submittingReview) return;
    setSubmittingReview(true);
    try {
      const res = await api.post<ApiSuccessResponse<OrderReviewDto>>(`/orders/${order.id}/review`, {
        rating: reviewRating,
        tags: reviewTags,
        comment: reviewComment.trim() || undefined,
      });
      setOrder((prev) => (prev ? { ...prev, review: res.data.data } : prev));
      setReviewOpen(false);
      toast.success('Terima kasih! Penilaian kurir berhasil disimpan');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal mengirim penilaian kurir'));
    } finally {
      setSubmittingReview(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-5" aria-busy="true">
        <span className="sr-only">Memuat detail pesanan...</span>
        <div className="flex items-center gap-3.5">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <Skeleton className="h-7 w-32 rounded-full" />
              <Skeleton className="h-6 w-24 rounded-full" />
            </div>
            <Skeleton className="h-3.5 w-56 rounded-full" />
          </div>
        </div>
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-8">
            <div className="ios-card space-y-4 bg-surface-low p-5 sm:p-6">
              <Skeleton className="h-5 w-44 rounded-full" />
              <Skeleton className="ios-subcard h-24 w-full" />
              <Skeleton className="ios-subcard h-14 w-full" />
            </div>
            <div className="ios-card space-y-4 bg-surface-low p-5 sm:p-6">
              <Skeleton className="h-5 w-48 rounded-full" />
              <Skeleton className="ios-subcard h-32 w-full" />
            </div>
            <div className="ios-card space-y-3 bg-surface-low p-5 sm:p-6">
              <Skeleton className="h-5 w-52 rounded-full" />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Skeleton className="ios-subcard h-20 w-full" />
                <Skeleton className="ios-subcard h-20 w-full" />
              </div>
            </div>
          </div>
          <div className="space-y-4 lg:col-span-4">
            <div className="ios-card space-y-4 bg-surface-low p-5 sm:p-6">
              <Skeleton className="h-4 w-28 rounded-full" />
              <Skeleton className="h-8 w-40 rounded-full" />
              <Skeleton className="ios-subcard h-28 w-full" />
              <Skeleton className="h-10 w-full rounded-full" />
            </div>
            <div className="ios-card space-y-3 bg-surface-low p-5">
              <Skeleton className="h-4 w-32 rounded-full" />
              <Skeleton className="h-3.5 w-full rounded-full" />
              <Skeleton className="h-3.5 w-5/6 rounded-full" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center p-10 text-center">
          <p className="text-sm text-muted-foreground">Pesanan tidak ditemukan.</p>
          <Button asChild variant="outline" size="sm" className="mt-4">
            <Link to="/orders">Kembali ke Pesanan</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const isPickup = order.mode === 'PICKUP';
  const isCompleted = order.status === 'COMPLETED';
  const isCancelled = order.status === 'CANCELLED';
  const needsReview = isCompleted && Boolean(order.collector) && !order.review;
  const estimatedPointsTotal = order.items.reduce(
    (sum, item) => sum + Math.round(item.estimatedWeightKg * item.pointsPerKgSnapshot),
    0
  );
  const guideSteps = isPickup
    ? [
        'Siapkan limbah terpilah di alamat jemput sebelum slot jadwal dimulai.',
        'Kurir menimbang limbah langsung di lokasi menggunakan timbangan digital.',
        'Eco-Points masuk otomatis ke Eco-Wallet dan Anda dapat menilai kurir.',
      ]
    : [
        `Bawa limbah terpilah ke ${order.dropPoint?.name ?? 'Drop-Point tujuan'}.`,
        'Tunjukkan QR Code atau kode booking di atas ke petugas verifikasi.',
        'Petugas menimbang limbah dan Eco-Points langsung masuk ke saldo Anda.',
      ];

  return (
    <div className="space-y-5">
      {/* Header: Booking Code, Status, Schedule & Primary Order Actions */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <Button
            type="button"
            variant="tonal"
            size="icon"
            aria-label="Kembali ke Pesanan"
            className="mt-1 shrink-0"
            onClick={() => {
              if (window.history.length > 1) {
                navigate(-1);
              } else {
                navigate('/orders');
              }
            }}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Button>
          <div>
            <p className="text-xs font-bold text-primary">
              Detail Pesanan · {isPickup ? 'Jemput di Rumah' : 'Setor Mandiri'}
            </p>
            <div className="mt-0.5 flex flex-wrap items-center gap-2.5">
              <h1 className="code-mono font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-[30px]">
                {order.bookingCode}
              </h1>
              <OrderStatusBadge status={order.status} />
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="tabular-data">
                {new Date(order.scheduledDate).toLocaleDateString('id-ID', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
                {', '}
                {TIME_SLOT_LABELS[order.timeSlot]}
              </span>
            </p>
          </div>
        </div>

        <div className="print:hidden">
          {order.status === 'PENDING' && (
            <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center">
              <Button variant="tonal" size="default" onClick={openRescheduleModal} className="w-full sm:w-auto">
                <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Ubah Jadwal</span>
              </Button>
              <Button
                variant="tonal"
                size="default"
                onClick={() => setConfirmCancel(true)}
                className="w-full text-destructive-ink hover:bg-destructive-soft hover:text-destructive-ink sm:w-auto"
              >
                <XCircle className="h-4 w-4" aria-hidden="true" />
                <span>Batalkan</span>
              </Button>
            </div>
          )}

          {isCompleted && (
            <Button variant="secondary" size="default" onClick={() => window.print()} className="w-full sm:w-auto">
              <Printer className="h-4 w-4 text-tertiary" aria-hidden="true" />
              <span>Cetak Bukti Setoran</span>
            </Button>
          )}
        </div>
      </div>

      {/* Live Courier ETA & Real-Time Map when ON_THE_WAY */}
      {isPickup && order.status === 'ON_THE_WAY' && (
        <div className="ios-card space-y-4 bg-secondary/70 p-4 sm:p-5 print:hidden">
          <div className="flex items-center gap-3">
            <span className="ios-chip flex h-10 w-10 shrink-0 items-center justify-center bg-primary text-white">
              <Truck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-base font-extrabold leading-tight text-foreground">
                Kurir Menuju Lokasi Anda
              </p>
              <p className="mt-0.5 truncate text-xs font-medium text-tertiary">
                {order.collector ? `Kurir ${order.collector.fullName}` : 'Petugas penjemputan EcoDrop'}
              </p>
            </div>
          </div>

          {(() => {
            const etaIso = liveLocation?.estimatedArrivalAt ?? order.estimatedArrivalAt;
            const updatedIso = liveLocation?.updatedAt ?? order.courierLocationUpdatedAt;
            const etaDate = etaIso ? new Date(etaIso) : null;
            const diffMin = etaDate
              ? Math.max(1, Math.round((etaDate.getTime() - Date.now()) / 60000))
              : null;
            const clockStr = etaDate
              ? etaDate.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
              : null;
            const updatedStr = updatedIso
              ? new Date(updatedIso).toLocaleTimeString('id-ID', {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })
              : null;

            return (
              <div className="ios-chip grid grid-cols-2 divide-x divide-border/70 bg-card px-3.5 py-3">
                <div className="min-w-0 pr-3">
                  <p className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                    <Clock className="h-3 w-3 shrink-0 text-primary" aria-hidden="true" />
                    <span>Estimasi tiba</span>
                  </p>
                  <p className="tabular-data mt-0.5 font-display text-sm font-extrabold text-foreground sm:text-base">
                    {diffMin !== null ? `±${diffMin} menit` : 'Dihitung...'}
                  </p>
                  {clockStr && (
                    <p className="tabular-data text-[11px] text-muted-foreground">
                      Sekitar {clockStr} WIB
                    </p>
                  )}
                </div>

                <div className="min-w-0 pl-3">
                  <p className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                    <MapPin className="h-3 w-3 shrink-0 text-primary" aria-hidden="true" />
                    <span>Pembaruan GPS</span>
                  </p>
                  <p className="tabular-data mt-0.5 font-display text-sm font-extrabold text-primary sm:text-base">
                    {updatedStr ?? 'Menunggu sinyal'}
                  </p>
                  <p className="text-[11px] text-muted-foreground">Otomatis via peta</p>
                </div>
              </div>
            );
          })()}

          {order.pickupLat != null && order.pickupLng != null && (
            <Suspense fallback={<Skeleton className="h-52 w-full rounded-[16px]" />}>
              <CourierLiveMap
                pickupLat={order.pickupLat}
                pickupLng={order.pickupLng}
                courierLat={liveLocation?.lat ?? order.courierLastLat ?? null}
                courierLng={liveLocation?.lng ?? order.courierLastLng ?? null}
                courierName={order.collector?.fullName}
              />
            </Suspense>
          )}
        </div>
      )}

      {/* Priority Banner 1: Courier Rating CTA (Promoted to top when order is completed!) */}
      {needsReview && order.collector && (
        <div className="ios-card flex flex-col justify-between gap-4 bg-secondary p-5 text-tertiary sm:flex-row sm:items-center print:hidden">
          <div className="flex items-start gap-3.5">
            <span className="ios-chip flex h-11 w-11 shrink-0 items-center justify-center bg-primary text-white">
              <Star className="h-5 w-5 fill-white text-white" aria-hidden="true" />
            </span>
            <div>
              <p className="font-display text-base font-extrabold text-foreground">
                Bagaimana layanan {order.collector.fullName}?
              </p>
              <p className="mt-0.5 text-sm text-tertiary/85">
                Pesanan selesai dan poin sudah masuk. Beri penilaian untuk memperbarui skor performa petugas.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="default"
            size="default"
            onClick={() => setReviewOpen(true)}
            className="w-full shrink-0 sm:w-auto"
          >
            <Star className="h-4 w-4" aria-hidden="true" />
            <span>Beri Penilaian Kurir</span>
          </Button>
        </div>
      )}

      {/* Priority Banner 2: Submitted Review Receipt (Compact & gratifying) */}
      {isCompleted && order.collector && order.review && (
        <div className="flex flex-col justify-between gap-3 rounded-[16px] bg-surface-low p-4 sm:flex-row sm:items-center sm:px-5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1" aria-label={`Rating ${order.review.rating} dari 5`}>
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  className={cn(
                    'h-4 w-4',
                    star <= order.review!.rating ? 'fill-warning text-warning' : 'text-border'
                  )}
                  aria-hidden="true"
                />
              ))}
              <span className="tabular-data ml-1 font-display text-sm font-extrabold text-foreground">
                {order.review.rating} / 5
              </span>
            </div>
            <span className="text-xs text-muted-foreground">
              Penilaian Anda untuk <strong className="text-foreground">{order.collector.fullName}</strong>
            </span>
            {order.review.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {order.review.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-card px-2.5 py-0.5 text-xs font-semibold text-primary"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>
          {order.review.comment && (
            <p className="text-xs italic text-muted-foreground sm:max-w-xs sm:text-right">
              "{order.review.comment}"
            </p>
          )}
        </div>
      )}

      {/* Discrepancy / Collector Notes Banner */}
      {order.collectorNotes && (
        <div className="ios-card bg-destructive-soft p-5 text-sm text-destructive-ink">
          <div className="flex items-start gap-3">
            <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
            <div>
              <p className="font-bold">Catatan Verifikasi Timbangan Kurir</p>
              <p className="mt-0.5 text-sm leading-relaxed">{order.collectorNotes}</p>
            </div>
          </div>
        </div>
      )}

      {/* Main Asymmetric Workspace: items-start guarantees ZERO dead vertical space in any card */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Left Primary Column (8 cols): Progress -> Waste Breakdown -> Logistics Info */}
        <div className="space-y-5 lg:col-span-8">
          {/* Section 1: Progres Pesanan */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Progres Pesanan</CardTitle>
              <CardDescription>
                Status diperbarui otomatis saat petugas memproses setoran Anda.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <OrderTimelineStepper
                mode={order.mode}
                status={order.status}
                histories={order.statusHistories}
              />
            </CardContent>
          </Card>

          {/* Section 2: Rincian Limbah & Timbangan */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Rincian Limbah &amp; Timbangan</CardTitle>
              <CardDescription>
                Tarif poin dikunci saat pesanan dibuat. Poin final mengikuti hasil timbangan aktual.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Mobile Stacked Cards */}
              <div className="space-y-2.5 sm:hidden">
                {order.items.map((item) => (
                  <div key={item.id} className="ios-subcard space-y-2.5 bg-card p-4 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-display text-sm font-extrabold text-foreground">
                        {item.wasteCategory.name}
                      </p>
                      <span className="tabular-data font-display text-sm font-extrabold text-primary">
                        {item.pointsAwarded !== null
                          ? `+${formatPoints(item.pointsAwarded)}`
                          : `~${formatPoints(Math.round(item.estimatedWeightKg * item.pointsPerKgSnapshot))}`}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 border-t border-border/70 pt-2.5">
                      <div>
                        <p className="text-xs text-muted-foreground">Estimasi</p>
                        <p className="tabular-data font-semibold text-foreground">
                          {formatKg(item.estimatedWeightKg, 1)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Aktual</p>
                        <p className="tabular-data font-bold text-foreground">
                          {item.actualWeightKg !== null ? formatKg(item.actualWeightKg, 1) : '-'}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-muted-foreground">Tarif</p>
                        <p className="tabular-data font-medium text-muted-foreground">
                          {item.pointsPerKgSnapshot}/kg
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop / Tablet Table with Total Footer */}
              <div className="ios-subcard hidden overflow-hidden border border-border/70 bg-card sm:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border/70 bg-secondary/70 text-xs font-bold text-tertiary">
                    <tr>
                      <th className="px-4 py-3">Kategori</th>
                      <th className="px-4 py-3 text-right">Estimasi</th>
                      <th className="px-4 py-3 text-right">Aktual</th>
                      <th className="px-4 py-3 text-right">Tarif</th>
                      <th className="px-4 py-3 text-right">Poin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70 bg-card">
                    {order.items.map((item) => (
                      <tr key={item.id}>
                        <td className="px-4 py-3.5 font-bold text-foreground">{item.wasteCategory.name}</td>
                        <td className="tabular-data px-4 py-3.5 text-right text-muted-foreground">
                          {formatKg(item.estimatedWeightKg, 1)}
                        </td>
                        <td className="tabular-data px-4 py-3.5 text-right font-bold text-foreground">
                          {item.actualWeightKg !== null ? formatKg(item.actualWeightKg, 1) : '-'}
                        </td>
                        <td className="tabular-data px-4 py-3.5 text-right text-xs text-muted-foreground">
                          {item.pointsPerKgSnapshot} PTS/kg
                        </td>
                        <td className="tabular-data px-4 py-3.5 text-right font-extrabold text-primary">
                          {item.pointsAwarded !== null
                            ? `+${formatPoints(item.pointsAwarded)}`
                            : `~${formatPoints(Math.round(item.estimatedWeightKg * item.pointsPerKgSnapshot))}`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="border-t border-border bg-primary-soft/80 text-xs">
                    <tr>
                      <td className="px-4 py-3 font-bold text-foreground">Total</td>
                      <td className="tabular-data px-4 py-3 text-right font-semibold text-muted-foreground">
                        {formatKg(order.totalEstimatedWeightKg, 1)}
                      </td>
                      <td className="tabular-data px-4 py-3 text-right font-bold text-foreground">
                        {order.totalActualWeightKg !== null ? formatKg(order.totalActualWeightKg, 1) : '-'}
                      </td>
                      <td className="px-4 py-3 text-right text-muted-foreground">
                        {order.totalPointsEarned !== null ? 'Final' : 'Estimasi'}
                      </td>
                      <td className="tabular-data px-4 py-3 text-right font-display text-sm font-extrabold text-primary">
                        {order.totalPointsEarned !== null
                          ? `+${formatPoints(order.totalPointsEarned)}`
                          : `~${formatPoints(estimatedPointsTotal)}`}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {order.proofImageUrl && (
                <div className="space-y-2 pt-1">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                    <Camera className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                    <span>Foto bukti timbangan</span>
                  </p>
                  <img
                    src={`${API_ORIGIN}${order.proofImageUrl}`}
                    alt={`Bukti timbangan ${order.bookingCode}`}
                    className="ios-subcard max-h-72 object-cover"
                  />
                </div>
              )}
            </CardContent>
          </Card>

          {/* Section 3: Informasi Lokasi, Jadwal & Petugas */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>{isPickup ? 'Detail Lokasi & Kurir' : 'Detail Drop-Point & Petugas'}</CardTitle>
              <CardDescription>
                Informasi tempat layanan, jadwal yang dipilih, dan petugas yang menangani pesanan.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="ios-subcard bg-card p-4">
                <p className="text-xs font-medium text-muted-foreground">
                  {isPickup ? 'Alamat penjemputan' : 'Drop-point tujuan'}
                </p>
                <p className="mt-1.5 flex items-start gap-2 text-sm font-bold text-foreground">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>{isPickup ? order.pickupAddress : order.dropPoint?.name}</span>
                </p>
              </div>

              {order.collector ? (
                <button
                  type="button"
                  onClick={() => void openCollectorProfile(order.collector!.id)}
                  className="ios-subcard group flex flex-col justify-start bg-card p-4 text-left transition-colors hover:bg-primary-soft/75"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <p className="text-xs font-medium text-muted-foreground">Kurir / Petugas</p>
                    <span className="inline-flex items-center gap-0.5 text-xs font-bold text-primary">
                      <span>Lihat profil</span>
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </div>
                  <p className="mt-1.5 flex items-center gap-2 text-sm font-bold text-foreground">
                    <Truck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <span className="truncate">{order.collector.fullName}</span>
                  </p>
                </button>
              ) : (
                <div className="ios-subcard bg-card p-4">
                  <p className="text-xs font-medium text-muted-foreground">Kurir / Petugas</p>
                  <p className="mt-1.5 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
                    <Truck className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Menunggu penugasan</span>
                  </p>
                </div>
              )}

              <div className="ios-subcard bg-card p-4">
                <p className="text-xs font-medium text-muted-foreground">Jadwal layanan</p>
                <p className="mt-1.5 text-sm font-bold text-foreground">
                  {new Date(order.scheduledDate).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {TIME_SLOT_LABELS[order.timeSlot]}
                </p>
              </div>

              <div className="ios-subcard bg-card p-4">
                <p className="text-xs font-medium text-muted-foreground">Catatan Anda</p>
                <p className="mt-1.5 text-sm leading-relaxed text-foreground">
                  {order.userNotes ? order.userNotes : 'Tidak ada catatan tambahan.'}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Sticky Action Rail (4 cols): Always visible above the fold; moves to top on mobile for active QR Self-Dropoff */}
        <div
          className={cn(
            'space-y-4 lg:sticky lg:top-24 lg:col-span-4',
            !isPickup && !isCompleted && !isCancelled ? 'order-first lg:order-last' : ''
          )}
        >
          {/* Rail Card 1: Primary Hero Card (QR Ticket for Self-Dropoff / Incentive Summary for Pickup) */}
          <div className="ios-card flex flex-col gap-3.5 bg-primary p-5 text-white">
            {!isPickup ? (
              <>
                <div>
                  <p className="text-xs font-bold text-secondary">Tiket Setor Mandiri</p>
                  <h2 className="mt-0.5 font-display text-lg font-extrabold text-white">
                    QR Code Verifikasi
                  </h2>
                  <p className="mt-0.5 text-xs text-white/85">
                    Tunjukkan ke petugas di {order.dropPoint?.name}.
                  </p>
                </div>

                <div className="ios-subcard mx-auto w-fit bg-white p-3.5">
                  <QRCodeSVG value={order.bookingCode} size={152} fgColor="#101A15" />
                </div>

                <div className="space-y-2.5">
                  <div className="ios-chip flex items-center justify-between gap-2 bg-card px-3.5 py-2.5 text-foreground">
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-muted-foreground">Kode booking</p>
                      <span className="code-mono text-sm font-extrabold tracking-wider text-foreground">
                        {order.bookingCode}
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="tonal"
                      size="sm"
                      onClick={() => handleCopyCode(order.bookingCode)}
                      className="shrink-0"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                          <span>Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Salin</span>
                        </>
                      )}
                    </Button>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="ios-chip bg-card p-3 text-foreground">
                      <p className="text-[11px] font-medium text-muted-foreground">
                        {order.totalPointsEarned !== null ? 'Poin masuk' : 'Estimasi poin'}
                      </p>
                      <p className="tabular-data mt-0.5 font-display text-sm font-extrabold text-primary">
                        {order.totalPointsEarned !== null
                          ? `+${formatPoints(order.totalPointsEarned)}`
                          : `~${formatPoints(estimatedPointsTotal)}`}
                      </p>
                    </div>
                    <div className="ios-chip bg-card p-3 text-foreground">
                      <p className="text-[11px] font-medium text-muted-foreground">CO₂e dicegah</p>
                      <p className="tabular-data mt-0.5 font-display text-sm font-extrabold text-foreground">
                        {order.totalCo2SavedKg !== null ? `${order.totalCo2SavedKg.toFixed(1)} kg` : '-'}
                      </p>
                    </div>
                  </div>
                </div>

                <Button asChild variant="inverse" size="default" className="w-full">
                  <Link to="/wallet">
                    <span>Buka Eco-Wallet</span>
                    <ArrowUpRight className="h-4 w-4 text-primary" aria-hidden="true" />
                  </Link>
                </Button>
              </>
            ) : (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-secondary">
                      {order.totalPointsEarned !== null ? 'Insentif Diterima' : 'Estimasi Insentif'}
                    </p>
                    <p className="tabular-data mt-1 font-display text-3xl font-extrabold text-white">
                      {order.totalPointsEarned !== null
                        ? `+${formatPoints(order.totalPointsEarned)}`
                        : `~${formatPoints(estimatedPointsTotal)}`}
                    </p>
                    <p className="mt-1 text-xs text-white/85">
                      {order.totalPointsEarned !== null
                        ? 'Sudah masuk ke saldo aktif Eco-Wallet.'
                        : 'Dihitung final dari hasil timbangan kurir.'}
                    </p>
                  </div>
                  <span className="ios-chip flex h-10 w-10 shrink-0 items-center justify-center bg-secondary text-tertiary">
                    <Wallet className="h-5 w-5" aria-hidden="true" />
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="ios-chip bg-card p-3.5 text-foreground">
                    <p className="text-[11px] font-medium text-muted-foreground">
                      {order.totalActualWeightKg !== null ? 'Berat aktual' : 'Estimasi berat'}
                    </p>
                    <p className="tabular-data mt-0.5 font-display text-base font-extrabold text-foreground">
                      {formatKg(order.totalActualWeightKg ?? order.totalEstimatedWeightKg, 1)}
                    </p>
                  </div>
                  <div className="ios-chip bg-card p-3.5 text-foreground">
                    <p className="text-[11px] font-medium text-muted-foreground">CO₂e dicegah</p>
                    <p className="tabular-data mt-0.5 font-display text-base font-extrabold text-primary">
                      {order.totalCo2SavedKg !== null ? `${order.totalCo2SavedKg.toFixed(1)} kg` : '-'}
                    </p>
                  </div>
                </div>

                <div className="ios-chip flex items-center justify-between gap-2 bg-card px-3.5 py-2.5 text-foreground">
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-muted-foreground">Kode booking</p>
                    <span className="code-mono text-sm font-extrabold tracking-wider text-foreground">
                      {order.bookingCode}
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="tonal"
                    size="sm"
                    onClick={() => handleCopyCode(order.bookingCode)}
                    className="shrink-0"
                  >
                    {copiedCode ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                        <span>Tersalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Salin</span>
                      </>
                    )}
                  </Button>
                </div>

                <Button asChild variant="inverse" size="default" className="w-full">
                  <Link to="/wallet">
                    <span>Buka Eco-Wallet</span>
                    <ArrowUpRight className="h-4 w-4 text-primary" aria-hidden="true" />
                  </Link>
                </Button>
              </>
            )}
          </div>

          {/* Rail Card 2: Scannable 3-Step Guide for New Users (Relevant, concise, zero bloat) */}
          {!isCancelled && (
            <Card>
              <CardHeader className="pb-2.5">
                <div className="flex items-center gap-2">
                  <Leaf className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <CardTitle className="text-sm">
                    {isPickup ? 'Alur Penjemputan' : 'Cara Setor Mandiri'}
                  </CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <ol className="space-y-2.5">
                  {guideSteps.map((step, index) => (
                    <li key={step} className="flex items-start gap-2.5 text-xs leading-relaxed text-muted-foreground">
                      <span className="tabular-data mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-secondary font-bold text-tertiary">
                        {index + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Shared Courier Public Profile Modal (Radar + Badges) */}
      <PublicProfileModal
        profile={collectorProfile}
        loading={collectorProfileLoading}
        onClose={() => {
          setCollectorProfile(null);
          setCollectorProfileLoading(false);
        }}
      />

      {/* Animated Courier Rating Dialog */}
      <Modal
        open={Boolean(reviewOpen && order.collector)}
        onClose={() => !submittingReview && setReviewOpen(false)}
        canClose={!submittingReview}
        ariaLabel="Penilaian Layanan Kurir"
        className="max-w-md"
        header={
          order.collector && (
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-foreground">Penilaian Layanan Kurir</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Nilai kinerja <strong className="text-foreground">{order.collector.fullName}</strong> untuk pesanan{' '}
                  <span className="code-mono">{order.bookingCode}</span>.
                </p>
              </div>
              <ModalCloseButton disabled={submittingReview} onClick={() => setReviewOpen(false)} />
            </div>
          )
        }
        footer={
          order.collector && (
            <div className="flex items-center justify-end gap-2.5">
              <Button
                type="button"
                variant="tonal"
                size="default"
                onClick={() => setReviewOpen(false)}
                disabled={submittingReview}
              >
                Batal
              </Button>
              <Button type="submit" form="order-review-form" size="default" disabled={submittingReview}>
                {submittingReview && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>Kirim Penilaian</span>
              </Button>
            </div>
          )
        }
      >
        {order.collector && (
          <form id="order-review-form" onSubmit={handleSubmitReview} className="space-y-4">
              {/* Star Rating */}
              <div className="ios-chip flex items-center justify-between bg-surface-low px-4 py-3">
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      aria-label={`Beri ${star} bintang`}
                      className="flex h-9 w-9 items-center justify-center rounded-full transition-transform hover:scale-105 active:scale-95"
                    >
                      <Star
                        className={cn(
                          'h-6 w-6 transition-colors',
                          star <= reviewRating
                            ? 'fill-warning text-warning'
                            : 'text-muted-foreground/35 hover:text-warning/60'
                        )}
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
                <span className="tabular-data font-display text-base font-bold text-foreground">
                  {reviewRating} / 5
                </span>
              </div>

              {/* 6 Radar-Aligned Praise Tags (Material You borderless tonal chips) */}
              <div className="space-y-2">
                <div>
                  <Label>Apresiasi kategori layanan (opsional)</Label>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Bintang jadi skor dasar radar kurir; pilih tag untuk bonus apresiasi.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {REVIEW_QUICK_TAGS.map((tag) => {
                    const active = reviewTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleReviewTag(tag)}
                        aria-pressed={active}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors',
                          active
                            ? 'bg-primary text-white'
                            : 'bg-surface-low text-muted-foreground hover:bg-primary-soft hover:text-foreground'
                        )}
                      >
                        {active && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                        <span>{tag}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="review-comment">Ulasan singkat (opsional)</Label>
                <textarea
                  id="review-comment"
                  rows={3}
                  maxLength={300}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Bagikan pengalaman Anda soal ketepatan waktu, keramahan, atau proses timbangan..."
                  disabled={submittingReview}
                  className="w-full resize-none rounded-[18px] border border-input bg-white px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus:border-[1.5px] focus:border-primary focus:outline-none"
                />
              </div>
          </form>
        )}
      </Modal>

      {/* Animated Cancel Confirmation Modal */}
      <Modal
        open={confirmCancel}
        onClose={() => !cancelling && setConfirmCancel(false)}
        canClose={!cancelling}
        ariaLabel="Konfirmasi Pembatalan Pesanan"
        className="max-w-md"
        header={
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-foreground">Batalkan Pesanan?</h2>
            <ModalCloseButton disabled={cancelling} onClick={() => setConfirmCancel(false)} />
          </div>
        }
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <Button variant="tonal" size="default" onClick={() => setConfirmCancel(false)} disabled={cancelling}>
              Kembali
            </Button>
            <Button variant="destructive" size="default" onClick={() => void handleConfirmCancel()} disabled={cancelling}>
              {cancelling && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>Ya, Batalkan</span>
            </Button>
          </div>
        }
      >
        <p className="text-sm text-muted-foreground">
          Pesanan <strong className="code-mono text-foreground">{order.bookingCode}</strong> akan
          dibatalkan secara permanen dan tidak dapat diaktifkan kembali.
        </p>
      </Modal>

      {/* Animated Reschedule Order Modal */}
      <Modal
        open={rescheduleOpen}
        onClose={() => !rescheduling && setRescheduleOpen(false)}
        canClose={!rescheduling}
        ariaLabel="Ubah Jadwal Pesanan"
        className="max-w-md"
        header={
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-foreground">Ubah Jadwal Pesanan</h2>
            <ModalCloseButton disabled={rescheduling} onClick={() => setRescheduleOpen(false)} />
          </div>
        }
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="tonal"
              size="default"
              onClick={() => setRescheduleOpen(false)}
              disabled={rescheduling}
            >
              Batal
            </Button>
            <Button type="submit" form="order-reschedule-form" size="default" disabled={rescheduling}>
              {rescheduling && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>Simpan Jadwal</span>
            </Button>
          </div>
        }
      >
        <p className="text-sm text-muted-foreground">
          Pilih tanggal dan slot waktu baru untuk pesanan{' '}
          <strong className="code-mono text-foreground">{order.bookingCode}</strong>.
        </p>

        <form id="order-reschedule-form" onSubmit={handleRescheduleSubmit} className="mt-4 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="reschedule-date">Tanggal Baru</Label>
            <DatePicker
              id="reschedule-date"
              value={rescheduleDate}
              onChange={setRescheduleDate}
              minDate={new Date().toISOString().slice(0, 10)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="reschedule-slot">Slot Waktu Baru</Label>
            <SelectDropdown
              id="reschedule-slot"
              value={rescheduleSlot}
              onChange={(v) => setRescheduleSlot(v as TimeSlot)}
              shape="field"
              className="w-full"
              options={(['MORNING', 'AFTERNOON', 'EVENING'] as TimeSlot[]).map((slot) => ({
                value: slot,
                label: TIME_SLOT_LABELS[slot],
              }))}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
