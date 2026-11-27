import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  AlertOctagon,
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  CalendarClock,
  Camera,
  Check,
  ChevronRight,
  Copy,
  Leaf,
  Loader2,
  MapPin,
  Printer,
  Star,
  Truck,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { PublicProfileModal } from '@/components/gamification/PublicProfileModal';
import { OrderStatusBadge } from '@/components/shared/OrderStatusBadge';
import { OrderTimelineStepper } from '@/components/shared/OrderTimelineStepper';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DatePicker } from '@/components/ui/date-picker';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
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
      <div className="space-y-6" aria-busy="true">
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
        <div className="ios-card space-y-4 border border-border bg-card p-5 sm:p-6">
          <div className="space-y-1.5">
            <Skeleton className="h-5 w-48 rounded-full" />
            <Skeleton className="h-3.5 w-72 rounded-full" />
          </div>
          <Skeleton className="ios-subcard h-16 w-full" />
        </div>
        <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
          <div className="ios-card space-y-3.5 border border-border bg-card p-5 sm:p-6 lg:col-span-7">
            <div className="space-y-1.5">
              <Skeleton className="h-5 w-52 rounded-full" />
              <Skeleton className="h-3.5 w-80 max-w-full rounded-full" />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Skeleton className="ios-subcard h-20 w-full" />
              <Skeleton className="ios-subcard h-20 w-full" />
            </div>
            <Skeleton className="ios-subcard h-20 w-full" />
            <Skeleton className="ios-subcard h-12 w-full" />
          </div>
          <div className="flex flex-col gap-4 lg:col-span-5">
            <div className="ios-card flex flex-1 flex-col justify-between gap-4 border border-border bg-card p-5 sm:p-6">
              <div className="space-y-2">
                <Skeleton className="h-3.5 w-28 rounded-full" />
                <Skeleton className="h-8 w-40 rounded-full" />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <Skeleton className="ios-subcard h-16 w-full" />
                <Skeleton className="ios-subcard h-16 w-full" />
              </div>
              <Skeleton className="h-10 w-full rounded-full" />
            </div>
            <Skeleton className="ios-card h-20 w-full" />
          </div>
        </div>
        <div className="ios-card space-y-4 border border-border bg-card p-5 sm:p-6">
          <div className="space-y-1.5">
            <Skeleton className="h-5 w-48 rounded-full" />
            <Skeleton className="h-3.5 w-72 max-w-full rounded-full" />
          </div>
          <Skeleton className="ios-subcard h-28 w-full" />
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
  const estimatedPointsTotal = order.items.reduce(
    (sum, item) => sum + Math.round(item.estimatedWeightKg * item.pointsPerKgSnapshot),
    0
  );

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <Button asChild variant="outline" size="icon" aria-label="Kembali ke Pesanan" className="mt-0.5 shrink-0">
            <Link to="/orders">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="code-mono font-display text-2xl font-bold tracking-tight text-foreground sm:text-[28px]">
                {order.bookingCode}
              </h1>
              <OrderStatusBadge status={order.status} />
            </div>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              <span className="font-medium text-foreground">
                {isPickup ? 'Jemput Rumah' : 'Setor Mandiri'}
              </span>
              {' · '}
              <Calendar className="mr-1 inline-block h-3.5 w-3.5 -translate-y-[1px] align-middle" aria-hidden="true" />
              <span className="tabular-data">
                {new Date(order.scheduledDate).toLocaleDateString('id-ID', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
                {' · '}
                {TIME_SLOT_LABELS[order.timeSlot]}
              </span>
            </p>
          </div>
        </div>

        <div className="print:hidden">
          {order.status === 'PENDING' && (
            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
              <Button variant="outline" size="default" onClick={openRescheduleModal} className="w-full sm:w-auto">
                <CalendarClock className="h-4 w-4" aria-hidden="true" />
                <span>Ubah Jadwal</span>
              </Button>
              <Button
                variant="outline"
                size="default"
                onClick={() => setConfirmCancel(true)}
                className="w-full border-destructive/30 text-destructive-ink hover:bg-destructive-soft hover:text-destructive-ink sm:w-auto"
              >
                <XCircle className="h-4 w-4" aria-hidden="true" />
                <span>Batalkan</span>
              </Button>
            </div>
          )}

          {order.status === 'COMPLETED' && (
            <Button variant="outline" size="default" onClick={() => window.print()} className="w-full sm:w-auto">
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Cetak Bukti Setoran</span>
            </Button>
          )}
        </div>
      </div>

      {/* Discrepancy / Collector Notes Banner */}
      {order.collectorNotes && (
        <div className="ios-card border border-destructive/25 bg-destructive-soft p-5 text-sm text-destructive-ink">
          <div className="flex items-start gap-3">
            <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-[#9B2242]" aria-hidden="true" />
            <div>
              <p className="font-semibold">Catatan Verifikasi Timbangan Kurir</p>
              <p className="mt-0.5 text-xs leading-relaxed sm:text-sm">{order.collectorNotes}</p>
            </div>
          </div>
        </div>
      )}

      {/* Timeline Stepper */}
      <Card>
        <CardHeader>
          <CardTitle>Timeline Progres Pesanan</CardTitle>
          <CardDescription>Setiap perpindahan status tercatat otomatis secara real-time.</CardDescription>
        </CardHeader>
        <CardContent>
          <OrderTimelineStepper
            mode={order.mode}
            status={order.status}
            histories={order.statusHistories}
          />
        </CardContent>
      </Card>

      {/* True Flush Bento Grid (stretch equal height in both PICKUP & SELF_DROPOFF, zero dead voids) */}
      <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
        {/* Left Column (7 cols) */}
        <div className="flex flex-col gap-4 lg:col-span-7">
          <Card className={cn(!isPickup ? '' : 'flex-1')}>
            <CardHeader className="pb-4">
              <CardTitle>
                {isPickup ? 'Detail Penjemputan & Petugas' : 'Detail Setor Mandiri & Petugas'}
              </CardTitle>
              <CardDescription>
                Informasi lokasi, jadwal layanan, petugas verifikasi, dan ringkasan poin pesanan.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="ios-subcard bg-background p-4">
                  <p className="text-xs text-muted-foreground">
                    {isPickup ? 'Alamat penjemputan' : 'Drop-point tujuan'}
                  </p>
                  <p className="mt-1.5 flex items-start gap-2 text-sm font-semibold text-foreground">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#155E63]" aria-hidden="true" />
                    <span>{isPickup ? order.pickupAddress : order.dropPoint?.name}</span>
                  </p>
                </div>

                {order.collector ? (
                  <button
                    type="button"
                    onClick={() => void openCollectorProfile(order.collector!.id)}
                    className="ios-subcard group flex flex-col justify-start bg-background p-4 text-left transition-colors hover:bg-muted/80"
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <p className="text-xs text-muted-foreground">Kurir / Petugas</p>
                      <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#155E63]">
                        <span>Profil</span>
                        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </div>
                    <p className="mt-1.5 flex items-center gap-2 text-sm font-semibold text-foreground">
                      <Truck className="h-4 w-4 shrink-0 text-[#155E63]" aria-hidden="true" />
                      <span className="truncate">{order.collector.fullName}</span>
                    </p>
                  </button>
                ) : (
                  <div className="ios-subcard bg-background p-4">
                    <p className="text-xs text-muted-foreground">Kurir / Petugas</p>
                    <p className="mt-1.5 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
                      <Truck className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Menunggu penugasan</span>
                    </p>
                  </div>
                )}
              </div>

              <div className="ios-subcard bg-background p-4">
                <p className="text-xs text-muted-foreground">Jadwal &amp; catatan layanan</p>
                <p className="mt-1 text-sm font-semibold text-foreground">
                  {new Date(order.scheduledDate).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}{' '}
                  · {TIME_SLOT_LABELS[order.timeSlot]}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {order.userNotes ? `Catatan warga: ${order.userNotes}` : 'Tidak ada catatan tambahan dari warga.'}
                </p>
              </div>

              <div className="ios-subcard flex flex-wrap items-center justify-between gap-2 bg-background px-4 py-3 text-xs">
                <span className="font-medium text-muted-foreground">
                  {order.totalPointsEarned !== null ? 'Total insentif diterima' : 'Estimasi poin dari tarif terkunci'}
                </span>
                <span className="tabular-data font-display text-sm font-bold text-[#155E63]">
                  {order.totalPointsEarned !== null
                    ? `+${formatPoints(order.totalPointsEarned)}`
                    : `~${formatPoints(estimatedPointsTotal)}`}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Bottom-Left Companion Bento Card for SELF_DROPOFF (aligns flush with tall QR card) */}
          {!isPickup && (
            <div className="ios-card flex flex-1 flex-col justify-center border border-border bg-card p-5 sm:p-6">
              {order.status === 'COMPLETED' && order.collector ? (
                order.review ? (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1" aria-label={`Rating ${order.review.rating} dari 5`}>
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={cn(
                              'h-4 w-4',
                              star <= order.review!.rating
                                ? 'fill-[#8A5A12] text-[#8A5A12]'
                                : 'text-border'
                            )}
                            aria-hidden="true"
                          />
                        ))}
                        <span className="tabular-data ml-1.5 font-display text-sm font-bold text-foreground">
                          {order.review.rating} / 5
                        </span>
                      </div>
                      <span className="text-xs font-semibold text-[#155E63]">Penilaian terkirim</span>
                    </div>
                    {order.review.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {order.review.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full bg-[#E9F4F4] px-2.5 py-0.5 text-[11px] font-semibold text-[#155E63]"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                    {order.review.comment && (
                      <p className="text-xs italic text-muted-foreground">"{order.review.comment}"</p>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                      <p className="font-display text-sm font-bold text-foreground">
                        Beri penilaian untuk {order.collector.fullName}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Ulasan Anda membantu memperbarui grafik performa petugas.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="default"
                      onClick={() => setReviewOpen(true)}
                      className="w-full shrink-0 sm:w-auto"
                    >
                      <Star className="h-4 w-4 text-[#8A5A12]" aria-hidden="true" />
                      <span>Beri Penilaian</span>
                    </Button>
                  </div>
                )
              ) : (
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div>
                    <p className="font-display text-sm font-bold text-foreground">Panduan Setor Mandiri</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                      Tunjukkan QR Code di kanan kepada petugas di {order.dropPoint?.name} saat menimbang limbah.
                    </p>
                  </div>
                  <Button asChild variant="outline" size="default" className="w-full shrink-0 sm:w-auto">
                    <Link to="/wallet">
                      <span>Buka Eco-Wallet</span>
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column (5 cols) */}
        <div className="flex flex-col gap-4 lg:col-span-5">
          <div className={cn('ios-card flex flex-col justify-between gap-5 border border-[#27272A] bg-primary p-5 text-white sm:p-6', !isPickup && 'flex-1')}>
            {!isPickup ? (
              <>
                <div>
                  <p className="text-xs font-medium text-[#94D2D6]">Tiket Setor Mandiri</p>
                  <h2 className="mt-1 font-display text-lg font-bold text-white">
                    QR Code Verifikasi
                  </h2>
                  <p className="mt-0.5 text-xs text-[#A1A1AA]">
                    Tunjukkan ke petugas di {order.dropPoint?.name}.
                  </p>
                </div>

                <div className="ios-subcard mx-auto w-fit bg-white p-4">
                  <QRCodeSVG value={order.bookingCode} size={172} fgColor="#18181B" />
                </div>

                <div className="space-y-2.5">
                  <div className="ios-subcard flex items-center justify-between gap-3 border border-[#27272A] bg-[#202024] px-4 py-2.5">
                    <div>
                      <p className="text-[11px] text-[#A1A1AA]">Kode booking</p>
                      <span className="code-mono text-sm font-bold tracking-wider text-white">
                        {order.bookingCode}
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="inverse"
                      size="sm"
                      onClick={() => handleCopyCode(order.bookingCode)}
                      className="shrink-0"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#155E63]" aria-hidden="true" />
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

                  {order.totalPointsEarned !== null && (
                    <div className="ios-subcard flex items-center justify-between border border-[#27272A] bg-[#202024] px-4 py-3 text-xs">
                      <span className="inline-flex items-center gap-1.5 text-[#D4D4D8]">
                        <Leaf className="h-3.5 w-3.5 shrink-0 text-[#94D2D6]" aria-hidden="true" />
                        <span>Insentif selesai</span>
                      </span>
                      <span className="tabular-data font-bold text-[#94D2D6]">
                        +{formatPoints(order.totalPointsEarned)}
                      </span>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-[#A1A1AA]">Insentif Eco-Points</p>
                    <p className="tabular-data mt-1.5 font-display text-3xl font-bold text-white">
                      {order.totalPointsEarned !== null
                        ? `+${formatPoints(order.totalPointsEarned)}`
                        : 'Menunggu timbang'}
                    </p>
                  </div>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#2E2E33] bg-[#222226] text-[#94D2D6]">
                    <Wallet className="h-[18px] w-[18px]" aria-hidden="true" />
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="ios-subcard border border-[#27272A] bg-[#202024] p-4">
                    <p className="text-xs text-[#A1A1AA]">Total berat</p>
                    <p className="tabular-data mt-1 font-display text-base font-bold text-white">
                      {formatKg(order.totalActualWeightKg ?? order.totalEstimatedWeightKg, 1)}
                    </p>
                  </div>
                  <div className="ios-subcard border border-[#27272A] bg-[#202024] p-4">
                    <p className="text-xs text-[#A1A1AA]">CO₂e dicegah</p>
                    <p className="tabular-data mt-1 font-display text-base font-bold text-[#94D2D6]">
                      {order.totalCo2SavedKg !== null ? `${order.totalCo2SavedKg.toFixed(1)} kg` : '-'}
                    </p>
                  </div>
                </div>

                <Button asChild variant="inverse" size="default" className="w-full">
                  <Link to="/wallet">
                    <span>Buka Eco-Wallet</span>
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
              </>
            )}
          </div>

          {/* Bottom-Right Companion Bento Card for PICKUP (aligns flush with left Logistics card) */}
          {isPickup && (
            <div className="ios-card flex flex-1 flex-col justify-center border border-border bg-card p-5 sm:p-6">
              {order.status === 'COMPLETED' && order.collector ? (
                order.review ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1" aria-label={`Rating ${order.review.rating} dari 5`}>
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={cn(
                              'h-4 w-4',
                              star <= order.review!.rating
                                ? 'fill-[#8A5A12] text-[#8A5A12]'
                                : 'text-border'
                            )}
                            aria-hidden="true"
                          />
                        ))}
                        <span className="tabular-data ml-1.5 font-display text-sm font-bold text-foreground">
                          {order.review.rating} / 5
                        </span>
                      </div>
                      <span className="text-xs font-semibold text-[#155E63]">Terkirim</span>
                    </div>
                    {order.review.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {order.review.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full bg-[#E9F4F4] px-2.5 py-0.5 text-[11px] font-semibold text-[#155E63]"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-bold text-foreground">
                        Nilai {order.collector.fullName}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Bantu perbarui skor radar kurir.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="default"
                      onClick={() => setReviewOpen(true)}
                      className="shrink-0"
                    >
                      <Star className="h-4 w-4 text-[#8A5A12]" aria-hidden="true" />
                      <span>Nilai</span>
                    </Button>
                  </div>
                )
              ) : (
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-display text-sm font-bold text-foreground">Status Penjemputan</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {order.totalPointsEarned !== null
                        ? 'Eco-Points sudah masuk ke saldo aktif Anda.'
                        : `Estimasi insentif sekitar ${formatPoints(estimatedPointsTotal)} setelah ditimbang.`}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Waste & Weighing Breakdown (Mobile Stacked Cards + Desktop Crisp Table) */}
      <Card>
        <CardHeader>
          <CardTitle>Rincian Limbah &amp; Timbangan</CardTitle>
          <CardDescription>
            Perbandingan berat estimasi terhadap hasil timbangan aktual dengan tarif terkunci.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Mobile Portrait Stacked Breakdown (zero horizontal scroll) */}
          <div className="space-y-2.5 sm:hidden">
            {order.items.map((item) => (
              <div key={item.id} className="ios-subcard space-y-2 bg-background p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-display text-sm font-bold text-foreground">
                    {item.wasteCategory.name}
                  </p>
                  <span className="tabular-data font-display text-sm font-bold text-[#155E63]">
                    {item.pointsAwarded !== null ? `+${formatPoints(item.pointsAwarded)}` : '-'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 border-t border-border/70 pt-2">
                  <div>
                    <p className="text-[11px] text-muted-foreground">Estimasi</p>
                    <p className="tabular-data font-medium text-foreground">
                      {formatKg(item.estimatedWeightKg, 1)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Aktual</p>
                    <p className="tabular-data font-semibold text-foreground">
                      {item.actualWeightKg !== null ? formatKg(item.actualWeightKg, 1) : '-'}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-muted-foreground">Tarif</p>
                    <p className="tabular-data font-medium text-muted-foreground">
                      {item.pointsPerKgSnapshot}/kg
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop/Tablet Clean Table */}
          <div className="ios-subcard hidden overflow-hidden border border-border sm:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-background text-xs font-medium text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3 text-right">Estimasi</th>
                  <th className="px-4 py-3 text-right">Aktual</th>
                  <th className="px-4 py-3 text-right">Tarif</th>
                  <th className="px-4 py-3 text-right">Poin Final</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {order.items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-3 font-semibold text-foreground">{item.wasteCategory.name}</td>
                    <td className="tabular-data px-4 py-3 text-right text-muted-foreground">
                      {formatKg(item.estimatedWeightKg, 1)}
                    </td>
                    <td className="tabular-data px-4 py-3 text-right font-semibold text-foreground">
                      {item.actualWeightKg !== null ? formatKg(item.actualWeightKg, 1) : '-'}
                    </td>
                    <td className="tabular-data px-4 py-3 text-right text-xs text-muted-foreground">
                      {item.pointsPerKgSnapshot} PTS/kg
                    </td>
                    <td className="tabular-data px-4 py-3 text-right font-bold text-[#155E63]">
                      {item.pointsAwarded !== null ? `+${formatPoints(item.pointsAwarded)}` : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {order.proofImageUrl && (
            <div className="space-y-2 pt-1">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <Camera className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Foto bukti timbangan</span>
              </p>
              <img
                src={`${API_ORIGIN}${order.proofImageUrl}`}
                alt={`Bukti timbangan ${order.bookingCode}`}
                className="ios-subcard max-h-72 border border-border object-cover"
              />
            </div>
          )}
        </CardContent>
      </Card>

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
      >
        {order.collector && (
          <>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-foreground">Penilaian Layanan Kurir</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Nilai kinerja <strong className="text-foreground">{order.collector.fullName}</strong> untuk pesanan{' '}
                  <span className="code-mono">{order.bookingCode}</span>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => !submittingReview && setReviewOpen(false)}
                aria-label="Tutup"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmitReview} className="mt-4 space-y-4">
              {/* Star Rating */}
              <div className="ios-subcard flex items-center justify-between bg-background px-4 py-3">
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
                            ? 'fill-[#8A5A12] text-[#8A5A12]'
                            : 'text-muted-foreground/35 hover:text-[#8A5A12]/60'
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

              {/* 6 Radar-Aligned Praise Tags (consistent Label size) */}
              <div className="space-y-2">
                <Label>Apresiasi kategori layanan (opsional)</Label>
                <div className="flex flex-wrap gap-1.5">
                  {REVIEW_QUICK_TAGS.map((tag) => {
                    const active = reviewTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleReviewTag(tag)}
                        className={cn(
                          'rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
                          active
                            ? 'border-[#155E63] bg-[#E9F4F4] text-[#155E63]'
                            : 'border-border bg-card text-muted-foreground hover:border-foreground/30 hover:text-foreground'
                        )}
                      >
                        {tag}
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

              <div className="flex items-center justify-end gap-3 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="default"
                  onClick={() => setReviewOpen(false)}
                  disabled={submittingReview}
                >
                  Batal
                </Button>
                <Button type="submit" size="default" disabled={submittingReview}>
                  {submittingReview && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  <span>Kirim Penilaian</span>
                </Button>
              </div>
            </form>
          </>
        )}
      </Modal>

      {/* Animated Cancel Confirmation Modal */}
      <Modal
        open={confirmCancel}
        onClose={() => !cancelling && setConfirmCancel(false)}
        canClose={!cancelling}
        ariaLabel="Konfirmasi Pembatalan Pesanan"
        className="max-w-md"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-foreground">Batalkan Pesanan?</h2>
          <button
            type="button"
            onClick={() => !cancelling && setConfirmCancel(false)}
            aria-label="Tutup"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          Pesanan <strong className="code-mono text-foreground">{order.bookingCode}</strong> akan
          dibatalkan secara permanen dan tidak dapat diaktifkan kembali.
        </p>
        <div className="mt-5 flex items-center justify-end gap-3">
          <Button variant="outline" size="default" onClick={() => setConfirmCancel(false)} disabled={cancelling}>
            Kembali
          </Button>
          <Button variant="destructive" size="default" onClick={() => void handleConfirmCancel()} disabled={cancelling}>
            {cancelling && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            <span>Ya, Batalkan</span>
          </Button>
        </div>
      </Modal>

      {/* Animated Reschedule Order Modal */}
      <Modal
        open={rescheduleOpen}
        onClose={() => !rescheduling && setRescheduleOpen(false)}
        canClose={!rescheduling}
        ariaLabel="Ubah Jadwal Pesanan"
        className="max-w-md"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-foreground">Ubah Jadwal Pesanan</h2>
          <button
            type="button"
            onClick={() => !rescheduling && setRescheduleOpen(false)}
            aria-label="Tutup"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Pilih tanggal dan slot waktu baru untuk pesanan{' '}
          <strong className="code-mono text-foreground">{order.bookingCode}</strong>.
        </p>

        <form onSubmit={handleRescheduleSubmit} className="mt-4 space-y-4">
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

          <div className="flex items-center justify-end gap-3 pt-1">
            <Button
              type="button"
              variant="outline"
              size="default"
              onClick={() => setRescheduleOpen(false)}
              disabled={rescheduling}
            >
              Batal
            </Button>
            <Button type="submit" size="default" disabled={rescheduling}>
              {rescheduling && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>Simpan Jadwal</span>
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
