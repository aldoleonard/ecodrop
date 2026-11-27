import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  History,
  Loader2,
  MapPin,
  QrCode,
  RotateCcw,
  Scale,
  Search,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { PublicProfileModal } from '@/components/gamification/PublicProfileModal';
import { OrderStatusBadge } from '@/components/shared/OrderStatusBadge';
import { WeighingVerificationModal } from '@/components/shared/WeighingVerificationModal';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Modal } from '@/components/ui/modal';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { cn, formatDateTime, formatKg, formatPoints } from '@/lib/utils';
import { ApiSuccessResponse } from '@/types/auth';
import { OrderDto, PublicUserProfileDto, TIME_SLOT_LABELS } from '@/types/order';

interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
}

type DropOffTab = 'verify' | 'history';
const HISTORY_PAGE_SIZE = 10;

export function CollectorDropOffPage() {
  const [activeTab, setActiveTab] = useState<DropOffTab>('verify');
  const [bookingCode, setBookingCode] = useState('');
  const [searching, setSearching] = useState(false);

  // Found ticket dialog & weighing dialog states (supports returning back to Ticket Dialog)
  const [foundOrder, setFoundOrder] = useState<OrderDto | null>(null);
  const [ticketModalOpen, setTicketModalOpen] = useState(false);
  const [weighOrder, setWeighOrder] = useState<OrderDto | null>(null);
  const [reopenTicketAfterProfile, setReopenTicketAfterProfile] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Completed self-dropoff verifications by this collector (History tab)
  const [recentDropOffs, setRecentDropOffs] = useState<OrderDto[]>([]);
  const [loadingRecent, setLoadingRecent] = useState(true);
  const [historySearch, setHistorySearch] = useState('');
  const [historyPage, setHistoryPage] = useState(1);

  // Citizen public profile preview
  const [citizenProfile, setCitizenProfile] = useState<PublicUserProfileDto | null>(null);
  const [citizenProfileLoading, setCitizenProfileLoading] = useState(false);

  // Live QR Camera Scanner state
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerError, setScannerError] = useState<string | null>(null);
  const [scannerStatus, setScannerStatus] = useState('Menyalakan kamera...');
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const loadRecentDropOffs = useCallback(async () => {
    setLoadingRecent(true);
    try {
      const res = await api.get<ApiSuccessResponse<OrderDto[]>>('/collector/orders', {
        params: { mode: 'SELF_DROPOFF', status: 'COMPLETED' },
      });
      setRecentDropOffs(res.data.data);
    } catch {
      // Non-critical history load
    } finally {
      setLoadingRecent(false);
    }
  }, []);

  useEffect(() => {
    void loadRecentDropOffs();
  }, [loadRecentDropOffs]);

  useEffect(() => {
    setHistoryPage(1);
  }, [historySearch]);

  const dropOffStats = useMemo(() => {
    const totalKg = recentDropOffs.reduce(
      (sum, ord) => sum + (ord.totalActualWeightKg ?? ord.totalEstimatedWeightKg),
      0
    );
    return {
      count: recentDropOffs.length,
      totalKg,
    };
  }, [recentDropOffs]);

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    if (!q) return recentDropOffs;
    return recentDropOffs.filter(
      (ord) =>
        ord.bookingCode.toLowerCase().includes(q) ||
        ord.user.fullName.toLowerCase().includes(q) ||
        (ord.dropPoint?.name ?? '').toLowerCase().includes(q)
    );
  }, [recentDropOffs, historySearch]);

  const totalHistoryPages = Math.max(1, Math.ceil(filteredHistory.length / HISTORY_PAGE_SIZE));
  const safeHistoryPage = Math.min(historyPage, totalHistoryPages);
  const paginatedHistory = useMemo(() => {
    const start = (safeHistoryPage - 1) * HISTORY_PAGE_SIZE;
    return filteredHistory.slice(start, start + HISTORY_PAGE_SIZE);
  }, [filteredHistory, safeHistoryPage]);

  function handleCopyCode(code: string) {
    void navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    toast.success(`Kode ${code} disalin`);
    window.setTimeout(() => setCopiedCode((prev) => (prev === code ? null : prev)), 1800);
  }

  const lookupCode = useCallback(async (rawCode: string) => {
    const cleaned = rawCode.trim().toUpperCase();
    if (cleaned.length < 4) {
      toast.error('Masukkan kode booking seperti ECO-8492');
      return;
    }

    setSearching(true);
    try {
      const res = await api.get<ApiSuccessResponse<OrderDto>>(
        `/collector/dropoff/${encodeURIComponent(cleaned)}`
      );
      setFoundOrder(res.data.data);
      setTicketModalOpen(true);
    } catch (err) {
      toast.error(getApiErrorMessage(err, `Kode ${cleaned} tidak ditemukan`));
    } finally {
      setSearching(false);
    }
  }, []);

  async function openCitizenProfile(userId: string) {
    setCitizenProfileLoading(true);
    setCitizenProfile(null);
    try {
      const res = await api.get<ApiSuccessResponse<PublicUserProfileDto>>(
        `/users/${userId}/public-profile`
      );
      setCitizenProfile(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat profil warga'));
    } finally {
      setCitizenProfileLoading(false);
    }
  }

  function handleLookup(e: FormEvent) {
    e.preventDefault();
    void lookupCode(bookingCode);
  }

  // Camera lifecycle for QR Scanner modal (scroll lock & Escape handled by shared <Modal>)
  useEffect(() => {
    if (!scannerOpen) return;

    let stream: MediaStream | null = null;
    let rafId = 0;
    let cancelled = false;

    async function startCamera() {
      setScannerError(null);
      setScannerStatus('Menyalakan kamera...');

      if (!navigator.mediaDevices?.getUserMedia) {
        setScannerError('Perangkat atau browser ini tidak mendukung akses kamera.');
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();

        const DetectorCtor = (
          window as unknown as {
            BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike;
          }
        ).BarcodeDetector;

        if (!DetectorCtor) {
          setScannerStatus(
            'Kamera aktif. Browser ini belum mendukung deteksi QR otomatis, silakan ketik kode ECO-XXXX secara manual.'
          );
          return;
        }

        const detector = new DetectorCtor({ formats: ['qr_code'] });
        setScannerStatus('Arahkan kamera ke QR Code pada layar warga...');

        const scanFrame = async () => {
          if (cancelled || !videoRef.current) return;
          try {
            if (videoRef.current.readyState >= 2) {
              const barcodes = await detector.detect(videoRef.current);
              const raw = barcodes[0]?.rawValue?.trim().toUpperCase();
              if (raw && raw.length >= 4) {
                setScannerOpen(false);
                setBookingCode(raw);
                toast.success(`QR terdeteksi: ${raw}`);
                void lookupCode(raw);
                return;
              }
            }
          } catch {
            // Keep scanning next frame
          }
          rafId = window.requestAnimationFrame(() => {
            void scanFrame();
          });
        };

        rafId = window.requestAnimationFrame(() => {
          void scanFrame();
        });
      } catch {
        setScannerError(
          'Izin kamera ditolak atau kamera tidak ditemukan. Pastikan izin kamera aktif atau masukkan kode secara manual.'
        );
      }
    }

    void startCamera();

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [scannerOpen, lookupCode]);

  const foundEstimatedPoints = useMemo(() => {
    if (!foundOrder) return 0;
    return foundOrder.items.reduce(
      (sum, item) => sum + Math.round(item.estimatedWeightKg * item.pointsPerKgSnapshot),
      0
    );
  }, [foundOrder]);

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Compact Editorial Header (keeps counter above the fold on mobile portrait) */}
      <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-end lg:gap-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-muted-foreground sm:text-sm">
              Verifikasi lapangan · Kota Bandung
            </p>
            <h1 className="mt-0.5 font-display text-xl font-bold tracking-tight text-foreground sm:mt-1 sm:text-[32px]">
              Verifikasi Setor Mandiri
            </h1>
          </div>
          <Button asChild variant="outline" size="sm" className="shrink-0 sm:hidden">
            <Link to="/collector/drop-points">
              <MapPin className="h-3.5 w-3.5 text-[#155E63]" aria-hidden="true" />
              <span>Peta Hub</span>
            </Link>
          </Button>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-border/80 pt-3 sm:gap-8 lg:border-t-0 lg:pt-0">
          <div className="flex items-center gap-6 sm:gap-8">
            <div>
              <p className="text-[11px] font-medium text-muted-foreground sm:text-xs">Terverifikasi</p>
              <p className="tabular-data font-display text-lg font-bold text-[#155E63] sm:mt-0.5 sm:text-2xl">
                {dropOffStats.count}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-muted-foreground sm:text-xs">Total Ditimbang</p>
              <p className="tabular-data font-display text-lg font-bold text-foreground sm:mt-0.5 sm:text-2xl">
                {formatKg(dropOffStats.totalKg, 1)}
              </p>
            </div>
          </div>

          <Button asChild variant="outline" size="default" className="hidden shrink-0 sm:inline-flex">
            <Link to="/collector/drop-points">
              <MapPin className="h-4 w-4 text-[#155E63]" aria-hidden="true" />
              <span>Pantau Peta Hub</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>

      {/* Focused 2-Tab Switcher Bar (single-line labels on all mobile widths) */}
      <div className="ios-card flex flex-col justify-between gap-2.5 border border-border bg-card p-1.5 sm:flex-row sm:items-center sm:p-2 lg:rounded-full">
        <div className="grid grid-cols-2 gap-1 sm:inline-flex sm:gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('verify')}
            className={cn(
              'inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-semibold transition-colors sm:px-4 sm:text-sm',
              activeTab === 'verify'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            <QrCode className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">Verifikasi</span>
            <span className="hidden sm:inline">Loket Verifikasi</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={cn(
              'tabular-data inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-semibold transition-colors sm:px-4 sm:text-sm',
              activeTab === 'history'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            <History className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">Riwayat ({dropOffStats.count})</span>
            <span className="hidden sm:inline">Riwayat Verifikasi ({dropOffStats.count})</span>
          </button>
        </div>

        {activeTab === 'history' && (
          <div className="flex flex-1 items-center gap-2 sm:max-w-xs sm:justify-end">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#67676F]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Cari kode, warga, hub..."
                aria-label="Cari riwayat verifikasi"
                className="flex h-10 w-full rounded-full border border-border bg-background/70 pl-10 pr-10 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus-visible:border-[1.5px] focus-visible:border-primary focus-visible:bg-card focus-visible:outline-none"
              />
              {historySearch && (
                <button
                  type="button"
                  onClick={() => setHistorySearch('')}
                  aria-label="Hapus pencarian riwayat"
                  className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-muted p-0 leading-none text-muted-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
                >
                  <X className="block h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </button>
              )}
            </div>
            {historySearch && (
              <Button
                type="button"
                variant="outline"
                size="default"
                onClick={() => setHistorySearch('')}
                className="shrink-0 text-muted-foreground hover:border-destructive/35 hover:bg-destructive-soft hover:text-destructive-ink"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset</span>
              </Button>
            )}
          </div>
        )}
      </div>

      {/* TAB 1: Centered Light Field-Ready Verification Counter (opens Ticket Dialog on match) */}
      {activeTab === 'verify' ? (
        <div className="mx-auto w-full max-w-xl sm:pt-2">
          <Card>
            <CardContent className="space-y-4 p-5 sm:space-y-5 sm:p-8">
              <div className="flex flex-col items-center text-center">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#E9F4F4] text-[#155E63] sm:h-12 sm:w-12">
                  <QrCode className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 className="mt-3 font-display text-lg font-bold text-foreground sm:mt-3.5 sm:text-xl">
                  Pindai QR atau Ketik Kode
                </h2>
                <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  Buka tiket setor mandiri warga untuk menimbang limbah dan mencairkan Eco-Points.
                </p>
              </div>

              <form onSubmit={handleLookup} className="space-y-3">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#67676F]"
                    aria-hidden="true"
                  />
                  <input
                    id="dropoff-code"
                    type="text"
                    value={bookingCode}
                    onChange={(e) => setBookingCode(e.target.value.toUpperCase())}
                    placeholder="Ketik kode ECO-XXXX..."
                    aria-label="Kode Booking"
                    className="code-mono flex h-11 w-full rounded-full border border-input bg-background/70 pl-11 pr-11 text-sm font-semibold uppercase tracking-wider text-foreground placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:normal-case placeholder:tracking-normal placeholder:text-muted-foreground transition-colors focus-visible:border-[1.5px] focus-visible:border-primary focus-visible:bg-card focus-visible:outline-none"
                  />
                  {bookingCode && (
                    <button
                      type="button"
                      onClick={() => setBookingCode('')}
                      aria-label="Hapus kode booking"
                      className="absolute right-2 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-muted p-0 leading-none text-muted-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
                    >
                      <X className="block h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="default"
                    onClick={() => setScannerOpen(true)}
                  >
                    <Camera className="h-4 w-4 text-[#155E63]" aria-hidden="true" />
                    <span>Scan QR</span>
                  </Button>

                  <Button type="submit" size="default" disabled={searching}>
                    {searching ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Search className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>Cari Order</span>
                  </Button>
                </div>
              </form>

              <div className="ios-subcard space-y-2 bg-background p-4 text-xs text-muted-foreground">
                <p className="font-semibold text-foreground">Ketentuan verifikasi di loket</p>
                <ul className="space-y-1.5">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#155E63]" aria-hidden="true" />
                    <span>Cocokkan kode ECO-XXXX dengan Drop-Point tujuan pada tiket warga.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#155E63]" aria-hidden="true" />
                    <span>Selisih berat aktual &gt; 20% wajib dilengkapi catatan timbangan.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#155E63]" aria-hidden="true" />
                    <span>Poin, bonus Eco-Tier warga, dan kapasitas hub terbarui otomatis.</span>
                  </li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        /* TAB 2: Dedicated Paginated Verification History */
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Riwayat Verifikasi Setor Mandiri</CardTitle>
            <CardDescription>
              Seluruh pesanan setor mandiri yang telah Anda timbang dan selesaikan di Drop-Point.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loadingRecent ? (
              <div className="space-y-2.5" aria-busy="true">
                <span className="sr-only">Memuat riwayat verifikasi setor mandiri...</span>
                {[1, 2, 3, 4].map((n) => (
                  <Skeleton key={n} className="ios-subcard h-20 w-full" />
                ))}
              </div>
            ) : filteredHistory.length === 0 ? (
              <div className="ios-subcard border border-dashed border-border p-10 text-center">
                <p className="text-sm font-semibold text-foreground">
                  {historySearch ? 'Tidak ada riwayat yang cocok.' : 'Belum ada riwayat verifikasi setor mandiri.'}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {historySearch
                    ? 'Ubah kata kunci pencarian kode, nama warga, atau Drop-Point.'
                    : 'Pindai QR atau masukkan kode ECO-XXXX di tab Loket Verifikasi untuk mulai menimbang.'}
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {paginatedHistory.map((ord) => (
                  <div
                    key={ord.id}
                    className="ios-subcard flex flex-col justify-between gap-2.5 bg-background p-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="code-mono rounded-full bg-card px-2.5 py-0.5 text-xs font-semibold text-foreground">
                          {ord.bookingCode}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(ord.bookingCode)}
                          aria-label={`Salin kode ${ord.bookingCode}`}
                          className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-border bg-card p-0 leading-none text-muted-foreground transition-colors hover:border-foreground/25 hover:text-foreground"
                        >
                          {copiedCode === ord.bookingCode ? (
                            <Check className="block h-3 w-3 shrink-0 text-[#155E63]" aria-hidden="true" />
                          ) : (
                            <Copy className="block h-3 w-3 shrink-0" aria-hidden="true" />
                          )}
                        </button>
                        <span className="tabular-data text-xs text-muted-foreground">
                          {formatDateTime(ord.completedAt ?? ord.updatedAt)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs">
                        <button
                          type="button"
                          onClick={() => void openCitizenProfile(ord.user.id)}
                          className="group inline-flex items-center gap-0.5 font-display text-sm font-bold text-foreground transition-colors hover:text-[#155E63]"
                        >
                          <span>{ord.user.fullName}</span>
                          <ChevronRight
                            className="h-3.5 w-3.5 text-muted-foreground group-hover:text-[#155E63]"
                            aria-hidden="true"
                          />
                        </button>
                        <span className="inline-flex items-center gap-1 text-muted-foreground">
                          <MapPin className="h-3 w-3 shrink-0 text-[#155E63]" aria-hidden="true" />
                          <span>{ord.dropPoint?.name ?? 'Drop-Point Bandung'}</span>
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center justify-between gap-3 border-t border-border/70 pt-2 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                      <span className="tabular-data font-display text-sm font-bold text-[#155E63]">
                        +{formatPoints(ord.totalPointsEarned ?? 0)}
                      </span>
                      <span className="tabular-data text-xs font-medium text-muted-foreground">
                        {formatKg(ord.totalActualWeightKg ?? ord.totalEstimatedWeightKg, 1)}
                      </span>
                    </div>
                  </div>
                ))}

                {totalHistoryPages > 1 && (
                  <div className="flex flex-col items-center justify-between gap-3 border-t border-border/80 pt-4 sm:flex-row">
                    <p className="tabular-data text-xs text-muted-foreground">
                      Menampilkan {(safeHistoryPage - 1) * HISTORY_PAGE_SIZE + 1}–
                      {Math.min(safeHistoryPage * HISTORY_PAGE_SIZE, filteredHistory.length)} dari{' '}
                      {filteredHistory.length} verifikasi
                    </p>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={safeHistoryPage <= 1}
                        onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                      >
                        <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Sebelumnya</span>
                      </Button>
                      <span className="tabular-data px-2 text-xs font-semibold text-foreground">
                        {safeHistoryPage} / {totalHistoryPages}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={safeHistoryPage >= totalHistoryPages}
                        onClick={() => setHistoryPage((p) => Math.min(totalHistoryPages, p + 1))}
                      >
                        <span>Berikutnya</span>
                        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Found Ticket Verification Dialog (opens immediately after QR scan or code lookup) */}
      <Modal
        open={ticketModalOpen && Boolean(foundOrder)}
        onClose={() => setTicketModalOpen(false)}
        ariaLabel={`Detail Tiket ${foundOrder?.bookingCode ?? ''}`}
        className="max-w-xl"
      >
        {foundOrder && (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="code-mono rounded-full bg-background px-3 py-1 text-xs font-semibold text-foreground">
                  {foundOrder.bookingCode}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyCode(foundOrder.bookingCode)}
                  aria-label={`Salin kode ${foundOrder.bookingCode}`}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-border bg-card p-0 leading-none text-muted-foreground transition-colors hover:border-foreground/25 hover:text-foreground"
                >
                  {copiedCode === foundOrder.bookingCode ? (
                    <Check className="block h-3 w-3 shrink-0 text-[#155E63]" aria-hidden="true" />
                  ) : (
                    <Copy className="block h-3 w-3 shrink-0" aria-hidden="true" />
                  )}
                </button>
                <OrderStatusBadge status={foundOrder.status} />
              </div>
              <button
                type="button"
                onClick={() => setTicketModalOpen(false)}
                aria-label="Tutup tiket"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full p-0 leading-none text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="block h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  const citizenId = foundOrder.user.id;
                  setReopenTicketAfterProfile(true);
                  setTicketModalOpen(false);
                  void openCitizenProfile(citizenId);
                }}
                className="ios-subcard group flex flex-col justify-start bg-background p-4 text-left transition-colors hover:bg-muted/80"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <p className="text-xs text-muted-foreground">Warga penyetor</p>
                  <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#155E63]">
                    <span>Profil</span>
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
                <p className="mt-1.5 truncate font-display text-sm font-bold text-foreground">
                  {foundOrder.user.fullName}
                </p>
                <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
                  {foundOrder.user.phone}
                </p>
              </button>

              <div className="ios-subcard bg-background p-4">
                <p className="text-xs text-muted-foreground">Drop-point &amp; jadwal</p>
                <p className="mt-1.5 flex items-start gap-1.5 text-sm font-semibold text-foreground">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#155E63]" aria-hidden="true" />
                  <span>{foundOrder.dropPoint?.name ?? '-'}</span>
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="tabular-data">
                    {new Date(foundOrder.scheduledDate).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}{' '}
                    · {TIME_SLOT_LABELS[foundOrder.timeSlot]}
                  </span>
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-muted-foreground">
                  Rincian limbah ({foundOrder.items.length} kategori)
                </span>
                <span className="tabular-data font-semibold text-[#155E63]">
                  Est. ~{formatPoints(foundEstimatedPoints)}
                </span>
              </div>
              <div className="ios-subcard divide-y divide-border border border-border bg-background">
                {foundOrder.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 px-4 py-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-foreground">{item.wasteCategory.name}</p>
                      <p className="tabular-data text-[11px] text-muted-foreground">
                        Tarif terkunci {item.pointsPerKgSnapshot} PTS/kg
                      </p>
                    </div>
                    <span className="tabular-data text-xs font-semibold text-foreground">
                      Est. {formatKg(item.estimatedWeightKg, 1)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {foundOrder.status === 'PENDING' ? (
              <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  size="default"
                  onClick={() => setTicketModalOpen(false)}
                  className="w-full sm:w-auto"
                >
                  Batal
                </Button>
                <Button
                  type="button"
                  size="default"
                  onClick={() => {
                    const target = foundOrder;
                    setTicketModalOpen(false);
                    setWeighOrder(target);
                  }}
                  className="w-full sm:w-auto"
                >
                  <Scale className="h-4 w-4" aria-hidden="true" />
                  <span>Input Timbangan &amp; Selesaikan</span>
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="ios-subcard bg-background p-3.5 text-center text-xs text-muted-foreground">
                  Order ini berstatus <strong className="text-foreground">{foundOrder.status}</strong> dan
                  tidak dapat diverifikasi ulang.
                </p>
                <div className="flex justify-end">
                  <Button type="button" size="default" onClick={() => setTicketModalOpen(false)}>
                    Tutup
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Weighing Verification Modal (canceling returns cleanly to the Ticket Dialog) */}
      <WeighingVerificationModal
        order={weighOrder}
        onClose={() => {
          setWeighOrder(null);
          if (foundOrder) {
            setTicketModalOpen(true);
          }
        }}
        onCompleted={() => {
          setWeighOrder(null);
          setFoundOrder(null);
          setTicketModalOpen(false);
          setBookingCode('');
          void loadRecentDropOffs();
        }}
      />

      {/* Shared Animated Live QR Scanner Modal */}
      <Modal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        ariaLabel="Pindai QR Code Setor Mandiri"
        className="max-w-md"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E9F4F4] text-[#155E63]">
              <QrCode className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="font-display text-lg font-bold text-foreground">Pindai QR Code</h2>
          </div>
          <button
            type="button"
            onClick={() => setScannerOpen(false)}
            aria-label="Tutup kamera"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full p-0 leading-none text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="block h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          {scannerError ? (
            <div className="ios-subcard border border-[#9B2242]/20 bg-[#FFF5F7] p-4 text-xs leading-relaxed text-[#9B2242]">
              {scannerError}
            </div>
          ) : (
            <div className="ios-subcard relative aspect-square w-full overflow-hidden bg-[#18181B]">
              <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-10 rounded-[24px] border-2 border-white/80"
              />
            </div>
          )}

          <p className="text-center text-xs text-muted-foreground">
            {scannerError ? 'Gunakan input kode manual di halaman utama.' : scannerStatus}
          </p>

          <Button
            type="button"
            variant="outline"
            size="default"
            onClick={() => setScannerOpen(false)}
            className="w-full"
          >
            Tutup Pemindai
          </Button>
        </div>
      </Modal>

      {/* Citizen Public Profile Modal (returns to Ticket Dialog when opened from Ticket) */}
      <PublicProfileModal
        profile={citizenProfile}
        loading={citizenProfileLoading}
        onClose={() => {
          setCitizenProfile(null);
          setCitizenProfileLoading(false);
          if (reopenTicketAfterProfile && foundOrder) {
            setReopenTicketAfterProfile(false);
            setTicketModalOpen(true);
          }
        }}
      />
    </div>
  );
}
