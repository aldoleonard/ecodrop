import { FormEvent, useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertOctagon,
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  CalendarClock,
  Camera,
  Check,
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
import { OrderStatusBadge } from '@/components/shared/OrderStatusBadge';
import { OrderTimelineStepper } from '@/components/shared/OrderTimelineStepper';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DatePicker } from '@/components/ui/date-picker';
import { Label } from '@/components/ui/label';
import { SelectDropdown } from '@/components/ui/select-dropdown';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { cn, formatKg, formatPoints } from '@/lib/utils';
import { useRealtimeStore } from '@/stores/realtime.store';
import { ApiSuccessResponse } from '@/types/auth';
import { OrderDto, OrderReviewDto, TIME_SLOT_LABELS, TimeSlot } from '@/types/order';

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');
const REVIEW_QUICK_TAGS = ['Tepat Waktu', 'Ramah', 'Timbangan Transparan', 'Rapi & Bersih'] as const;

export function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<OrderDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTags, setReviewTags] = useState<string[]>([]);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleSlot, setRescheduleSlot] = useState<TimeSlot>('MORNING');
  const [rescheduling, setRescheduling] = useState(false);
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

  useEffect(() => {
    if (!confirmCancel && !rescheduleOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (confirmCancel && !cancelling) setConfirmCancel(false);
        if (rescheduleOpen && !rescheduling) setRescheduleOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [confirmCancel, cancelling, rescheduleOpen, rescheduling]);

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
        <div className="ios-card space-y-5 border border-border bg-card p-6">
          <div className="space-y-1.5">
            <Skeleton className="h-5 w-48 rounded-full" />
            <Skeleton className="h-3.5 w-72 rounded-full" />
          </div>
          <div className="flex items-center justify-between gap-4">
            <Skeleton className="h-8 w-8 rounded-full" />
            <Skeleton className="h-0.5 flex-1" />
            <Skeleton className="h-8 w-8 rounded-full" />
            <Skeleton className="h-0.5 flex-1" />
            <Skeleton className="h-8 w-8 rounded-full" />
          </div>
          <Skeleton className="ios-subcard h-14 w-full" />
        </div>
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
          <div className="ios-card space-y-4 border border-border bg-card p-6 lg:col-span-8">
            <Skeleton className="h-5 w-48 rounded-full" />
            <Skeleton className="ios-subcard h-28 w-full" />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Skeleton className="ios-subcard h-20" />
              <Skeleton className="ios-subcard h-20" />
            </div>
            <Skeleton className="h-11 w-full rounded-full" />
          </div>
          <div className="ios-card space-y-4 border border-border bg-card p-6 lg:col-span-4">
            <Skeleton className="h-5 w-36 rounded-full" />
            <Skeleton className="ios-subcard mx-auto h-44 w-44" />
            <Skeleton className="h-11 w-full rounded-full" />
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
  const estimatedPointsTotal = order.items.reduce(
    (sum, item) => sum + Math.round(item.estimatedWeightKg * item.pointsPerKgSnapshot),
    0
  );

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3.5">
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
            <p className="mt-1 flex flex-wrap items-center text-xs text-muted-foreground">
              <span className="font-medium text-foreground">
                {isPickup ? 'Jemput Rumah' : 'Setor Mandiri'}
              </span>
              <span className="whitespace-pre"> · </span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-[#67676F]" aria-hidden="true" />
                <span className="tabular-data">
                  {new Date(order.scheduledDate).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                  {' · '}
                  {TIME_SLOT_LABELS[order.timeSlot]}
                </span>
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          {order.status === 'PENDING' && (
            <>
              <Button variant="outline" size="sm" onClick={openRescheduleModal} className="w-full sm:w-auto">
                <CalendarClock className="h-4 w-4" aria-hidden="true" />
                <span>Ubah Jadwal</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConfirmCancel(true)}
                className="w-full border-destructive/30 text-destructive-ink hover:bg-destructive-soft hover:text-destructive-ink sm:w-auto"
              >
                <XCircle className="h-4 w-4" aria-hidden="true" />
                <span>Batalkan Pesanan</span>
              </Button>
            </>
          )}

          {order.status === 'COMPLETED' && (
            <Button variant="outline" size="sm" onClick={() => window.print()} className="w-full sm:w-auto">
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

      {/* Full-Width Waste & Weighing Breakdown (grows cleanly for 1..N categories) */}
      <Card>
        <CardHeader>
          <CardTitle>Rincian Limbah &amp; Timbangan</CardTitle>
          <CardDescription>
            Perbandingan berat estimasi terhadap hasil timbangan aktual dengan tarif snapshot.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="ios-subcard overflow-x-auto border border-border">
            <table className="w-full min-w-[500px] text-left text-sm">
              <thead className="border-b border-border bg-muted/60 text-xs font-medium text-muted-foreground">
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
                  <tr key={item.id} className="transition-colors hover:bg-muted/35">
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
                <Camera className="h-3.5 w-3.5 shrink-0 text-[#67676F]" aria-hidden="true" />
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

      {/* Balanced 2-Column Fixed-Height Row: Logistics Details (7) + QR Pass / Incentive (5) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="flex flex-col lg:col-span-7">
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
              <div className="ios-subcard bg-muted/55 p-4">
                <p className="text-xs text-muted-foreground">
                  {isPickup ? 'Alamat penjemputan' : 'Drop-point tujuan'}
                </p>
                <p className="mt-1.5 flex items-start gap-2 text-sm font-semibold text-foreground">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#155E63]" aria-hidden="true" />
                  <span>{isPickup ? order.pickupAddress : order.dropPoint?.name}</span>
                </p>
              </div>
              <div className="ios-subcard bg-muted/55 p-4">
                <p className="text-xs text-muted-foreground">Kurir / Petugas</p>
                <p className="mt-1.5 flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Truck className="h-4 w-4 shrink-0 text-[#67676F]" aria-hidden="true" />
                  <span>{order.collector ? order.collector.fullName : 'Menunggu penugasan'}</span>
                </p>
              </div>
            </div>

            <div className="ios-subcard bg-muted/55 p-4">
              <p className="text-xs text-muted-foreground">Jadwal &amp; catatan layanan</p>
              <p className="mt-1 text-sm font-medium text-foreground">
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

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-full bg-muted/70 px-5 py-3 text-xs">
              <span className="font-medium text-muted-foreground">
                {order.totalPointsEarned !== null ? 'Total insentif diterima' : 'Estimasi poin dari tarif snapshot'}
              </span>
              <span className="tabular-data font-display text-sm font-bold text-[#155E63]">
                {order.totalPointsEarned !== null
                  ? `+${formatPoints(order.totalPointsEarned)}`
                  : `~${formatPoints(estimatedPointsTotal)}`}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Right (5 cols): Flush-Aligned Deep Charcoal QR Pass / Incentive Card */}
        <div className="lg:col-span-5">
          <div className="ios-card dark-surface relative flex h-full flex-col justify-between overflow-hidden border border-[#27272A] bg-primary p-6 text-white">
            <svg
              aria-hidden="true"
              viewBox="0 0 420 340"
              fill="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
              preserveAspectRatio="xMaxYMax slice"
            >
              <circle cx="380" cy="310" r="105" stroke="#27272A" strokeWidth="1" />
              <circle cx="380" cy="310" r="170" stroke="#232327" strokeWidth="1" />
              <circle cx="380" cy="310" r="240" stroke="#1F1F23" strokeWidth="1" />
            </svg>

            <div className="relative z-10 flex flex-1 flex-col justify-between gap-5">
              {!isPickup ? (
                <>
                  <div>
                    <p className="text-xs font-medium text-[#A1A1AA]">Tiket Setor Mandiri</p>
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
                    <div className="flex items-center justify-between rounded-full border border-[#27272A] bg-[#202024] py-1.5 pl-4 pr-1.5">
                      <span className="code-mono text-sm font-bold tracking-wider text-white">
                        {order.bookingCode}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopyCode(order.bookingCode)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white px-3.5 text-xs font-semibold text-foreground transition-colors hover:bg-white/90"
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
                      </button>
                    </div>

                    {order.totalPointsEarned !== null && (
                      <div className="flex items-center justify-between rounded-full border border-[#27272A] bg-[#202024] px-4 py-2.5 text-xs">
                        <span className="inline-flex items-center gap-1.5 text-[#D4D4D8]">
                          <Leaf className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA]" aria-hidden="true" />
                          <span>Insentif selesai</span>
                        </span>
                        <span className="tabular-data font-bold text-white">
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
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#2E2E33] bg-[#222226] text-[#E4E4E7]">
                      <Wallet className="h-[18px] w-[18px]" aria-hidden="true" />
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="ios-subcard border border-[#27272A] bg-[#202024] px-4 py-3">
                        <p className="text-[11px] text-[#A1A1AA]">Total berat</p>
                        <p className="tabular-data mt-1 font-display text-base font-bold text-white">
                          {formatKg(order.totalActualWeightKg ?? order.totalEstimatedWeightKg, 1)}
                        </p>
                      </div>
                      <div className="ios-subcard border border-[#27272A] bg-[#202024] px-4 py-3">
                        <p className="text-[11px] text-[#A1A1AA]">CO₂e dicegah</p>
                        <p className="tabular-data mt-1 font-display text-base font-bold text-white">
                          {order.totalCo2SavedKg !== null ? `${order.totalCo2SavedKg.toFixed(1)} kg` : '-'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between rounded-full border border-[#27272A] bg-[#202024] px-4 py-3 text-xs">
                      <span className="text-[#A1A1AA]">
                        {order.totalPointsEarned !== null ? 'Status insentif' : 'Estimasi poin'}
                      </span>
                      <span className="tabular-data font-semibold text-white">
                        {order.totalPointsEarned !== null
                          ? 'Masuk ke Eco-Wallet'
                          : `~${formatPoints(estimatedPointsTotal)}`}
                      </span>
                    </div>
                  </div>

                  <Button asChild className="w-full bg-white text-foreground hover:bg-white/90">
                    <Link to="/wallet">
                      <span>Buka Eco-Wallet</span>
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Citizen Rating & Feedback Card for Completed Orders */}
      {order.status === 'COMPLETED' && order.collector && (
        <Card>
          <CardHeader>
            <CardTitle>Penilaian Layanan Kurir</CardTitle>
            <CardDescription>
              {order.review
                ? `Penilaian Anda untuk ${order.collector.fullName} telah tercatat.`
                : `Bantu jaga kualitas penjemputan EcoDrop dengan menilai kinerja ${order.collector.fullName}.`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {order.review ? (
              <div className="ios-subcard space-y-3 bg-muted/55 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1" aria-label={`Rating ${order.review.rating} dari 5`}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={cn(
                          'h-5 w-5',
                          star <= order.review!.rating
                            ? 'fill-[#8A5A12] text-[#8A5A12]'
                            : 'text-border'
                        )}
                        aria-hidden="true"
                      />
                    ))}
                    <span className="tabular-data ml-2 font-display text-sm font-bold text-foreground">
                      {order.review.rating}.0 / 5
                    </span>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {new Date(order.review.createdAt).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>

                {order.review.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {order.review.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-[#E9F4F4] px-3 py-1 text-xs font-semibold text-[#155E63]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}

                {order.review.comment && (
                  <p className="text-sm text-foreground">"{order.review.comment}"</p>
                )}
              </div>
            ) : (
              <form onSubmit={handleSubmitReview} className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewRating(star)}
                        aria-label={`Beri ${star} bintang`}
                        className="flex h-10 w-10 items-center justify-center rounded-full transition-transform hover:scale-105 active:scale-95"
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
                    <span className="tabular-data ml-2 font-display text-sm font-bold text-foreground">
                      {reviewRating}.0 / 5
                    </span>
                  </div>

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
                    rows={2}
                    maxLength={300}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Bagikan pengalaman Anda soal ketepatan waktu, keramahan, atau proses timbangan..."
                    disabled={submittingReview}
                    className="w-full resize-none rounded-[20px] border border-input bg-white px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus:border-[1.5px] focus:border-primary focus:outline-none"
                  />
                </div>

                <div className="flex justify-end">
                  <Button type="submit" disabled={submittingReview} className="min-h-[44px] rounded-full px-6">
                    {submittingReview && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                    <span>Kirim Penilaian</span>
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      )}

      {/* Portaled Scroll-Locked Cancel Confirmation Modal */}
      {confirmCancel &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-label="Konfirmasi Pembatalan Pesanan"
          >
            <div className="ios-card animate-popover-in w-full max-w-md border border-border bg-card p-6 shadow-[0_20px_50px_rgba(24,24,27,0.2)]">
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
              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <Button variant="outline" onClick={() => setConfirmCancel(false)} disabled={cancelling}>
                  Kembali
                </Button>
                <Button variant="destructive" onClick={() => void handleConfirmCancel()} disabled={cancelling}>
                  {cancelling && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  <span>Ya, Batalkan</span>
                </Button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Portaled Reschedule Order Modal (no backdrop-click dismissal) */}
      {rescheduleOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-label="Ubah Jadwal Pesanan"
          >
            <div className="ios-card animate-popover-in w-full max-w-md border border-border bg-card p-6 shadow-[0_20px_50px_rgba(24,24,27,0.2)]">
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

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-[44px] rounded-full"
                    onClick={() => setRescheduleOpen(false)}
                    disabled={rescheduling}
                  >
                    Batal
                  </Button>
                  <Button
                    type="submit"
                    className="min-h-[44px] rounded-full"
                    disabled={rescheduling || !rescheduleDate}
                  >
                    {rescheduling && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                    <span>Simpan Jadwal</span>
                  </Button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
