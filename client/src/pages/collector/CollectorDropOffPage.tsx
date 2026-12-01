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
  Loader2,
  MapPin,
  QrCode,
  RotateCcw,
  Scale,
  Search,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { PublicProfileModal } from '@/components/gamification/PublicProfileModal';
import { OrderStatusBadge } from '@/components/shared/OrderStatusBadge';
import { WeighingVerificationModal } from '@/components/shared/WeighingVerificationModal';
import { Button } from '@/components/ui/button';
import { Modal, ModalCloseButton } from '@/components/ui/modal';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { formatDateTime, formatKg, formatPoints } from '@/lib/utils';
import { ApiSuccessResponse } from '@/types/auth';
import { OrderDto, PublicUserProfileDto, TIME_SLOT_LABELS } from '@/types/order';

interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
}

const HISTORY_PAGE_SIZE = 6;

export function CollectorDropOffPage() {
  const [bookingCode, setBookingCode] = useState('');
  const [searching, setSearching] = useState(false);

  // Found ticket dialog & weighing dialog states (Ticket stays mounted behind sub-modals)
  const [foundOrder, setFoundOrder] = useState<OrderDto | null>(null);
  const [ticketModalOpen, setTicketModalOpen] = useState(false);
  const [weighOrder, setWeighOrder] = useState<OrderDto | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Completed self-dropoff verifications by this collector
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
    const totalPoints = recentDropOffs.reduce((sum, ord) => sum + (ord.totalPointsEarned ?? 0), 0);
    return {
      count: recentDropOffs.length,
      totalKg,
      totalPoints,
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

  // Camera lifecycle for QR Scanner modal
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
    <div className="space-y-6">
      {/* Clean Editorial Header (consistent with Manifest Jemput & Pesanan Saya) */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold text-primary">
            Verifikasi Drop-Off · Kota Bandung
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-[32px]">
            Loket Setor Mandiri
          </h1>
        </div>

        <Button
          type="button"
          size="default"
          onClick={() => setScannerOpen(true)}
          className="w-full sm:w-auto"
        >
          <Camera className="h-4 w-4" aria-hidden="true" />
          <span>Pindai QR Kamera</span>
        </Button>
      </div>

      {/* Top 12-Col Bento Hero: Direct Verification Counter (7 cols) + Shift Summary & SOP (5 cols) */}
      <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
        {/* Left (7 cols): Signature Botanical Green Verification Counter */}
        <div className="ios-card relative flex flex-col justify-between gap-5 overflow-hidden bg-primary p-5 text-white sm:p-6 lg:col-span-7">
          <svg
            aria-hidden="true"
            viewBox="0 0 240 240"
            fill="none"
            className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 select-none"
          >
            <circle cx="170" cy="70" r="135" fill="#13694A" />
            <circle cx="170" cy="70" r="90" stroke="#1E8A63" strokeWidth="12" />
          </svg>

          <div className="relative z-10 flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-white">Loket verifikasi cepat</p>
              <h2 className="mt-1 font-display text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                Pindai QR atau Ketik Kode
              </h2>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-white/85 sm:text-sm">
                Buka tiket setor mandiri warga untuk menimbang limbah dan mencairkan Eco-Points otomatis.
              </p>
            </div>
            <span className="ios-chip hidden h-10 w-10 shrink-0 items-center justify-center bg-secondary text-tertiary sm:inline-flex">
              <QrCode className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>

          <form onSubmit={handleLookup} className="relative z-10 space-y-3">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                id="dropoff-code"
                type="text"
                inputMode="text"
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="search"
                value={bookingCode}
                onChange={(e) => setBookingCode(e.target.value.toUpperCase())}
                placeholder="Ketik kode ECO-XXXX..."
                aria-label="Kode Booking"
                className="code-mono flex h-10 w-full rounded-full border-0 bg-card pl-10 pr-10 text-base font-bold uppercase tracking-wider text-foreground placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:normal-case placeholder:tracking-normal placeholder:text-muted-foreground transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-primary sm:text-sm"
              />
              {bookingCode && (
                <button
                  type="button"
                  onClick={() => setBookingCode('')}
                  aria-label="Hapus kode booking"
                  className="absolute right-2 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-surface-low text-muted-foreground transition-colors hover:bg-secondary hover:text-tertiary"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <Button
                type="button"
                variant="inverse"
                size="default"
                onClick={() => setScannerOpen(true)}
                className="w-full text-primary"
              >
                <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Scan QR</span>
              </Button>

              <Button
                type="submit"
                variant="secondary"
                size="default"
                disabled={searching}
                className="w-full"
              >
                {searching ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Search className="h-4 w-4" aria-hidden="true" />
                )}
                <span>Cari Order</span>
              </Button>
            </div>
          </form>
        </div>

        {/* Right (5 cols): Soft Mint Summary + Concise Field SOP (uniform p-4 across all 3 inner cards) */}
        <div className="ios-card relative flex flex-col justify-between gap-3 overflow-hidden bg-secondary p-5 text-secondary-foreground sm:p-6 lg:col-span-5">
          <svg
            aria-hidden="true"
            viewBox="0 0 220 220"
            fill="none"
            className="pointer-events-none absolute -bottom-12 -left-12 h-44 w-44 select-none"
          >
            <circle cx="65" cy="155" r="120" fill="#BBE5D0" />
            <circle cx="65" cy="155" r="78" stroke="#DDF6EA" strokeWidth="12" />
          </svg>

          <div className="relative z-10 grid grid-cols-2 gap-3">
            <div className="ios-subcard bg-card p-4 text-foreground">
              <p className="text-xs font-semibold text-muted-foreground">Terverifikasi</p>
              <p className="tabular-data mt-1 font-display text-xl font-extrabold text-primary sm:text-2xl">
                {dropOffStats.count}
              </p>
            </div>
            <div className="ios-subcard bg-card p-4 text-foreground">
              <p className="text-xs font-semibold text-muted-foreground">Total Ditimbang</p>
              <p className="tabular-data mt-1 font-display text-xl font-extrabold text-foreground sm:text-2xl">
                {formatKg(dropOffStats.totalKg, 1)}
              </p>
            </div>
          </div>

          <div className="ios-subcard relative z-10 space-y-2 bg-card p-4 text-xs text-muted-foreground">
            <p className="font-display text-sm font-bold text-foreground">Ketentuan verifikasi loket</p>
            <ul className="space-y-1.5">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span>Cocokkan kode ECO-XXXX dengan Drop-Point tujuan warga.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span>Selisih berat aktual &gt; 20% wajib dilengkapi catatan timbangan.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span>Poin, bonus Eco-Tier, dan kapasitas hub terbarui otomatis.</span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Riwayat Verifikasi Setor Mandiri (Direct Card Grid + Search + Pagination, zero extra tab clicks) */}
      <section className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-extrabold text-foreground">
              Riwayat Verifikasi ({filteredHistory.length})
            </h2>
            <p className="text-xs text-muted-foreground">
              Pesanan setor mandiri yang telah Anda timbang dan selesaikan di Drop-Point.
            </p>
          </div>

          <div className="flex items-center gap-2 sm:w-80">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Cari kode, warga, hub..."
                aria-label="Cari riwayat verifikasi"
                className="flex h-10 w-full rounded-full border border-input bg-card pl-10 pr-9 text-base text-foreground placeholder:text-muted-foreground transition-colors focus-visible:border-[1.5px] focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none sm:text-sm"
              />
              {historySearch && (
                <button
                  type="button"
                  onClick={() => setHistorySearch('')}
                  aria-label="Hapus pencarian riwayat"
                  className="absolute right-2.5 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-surface-low text-muted-foreground transition-colors hover:bg-primary hover:text-white"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
            {historySearch && (
              <Button
                type="button"
                variant="tonal"
                size="sm"
                onClick={() => setHistorySearch('')}
                className="shrink-0 text-destructive-ink hover:bg-destructive-soft hover:text-destructive-ink"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset</span>
              </Button>
            )}
          </div>
        </div>

        {loadingRecent ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" aria-busy="true">
            <span className="sr-only">Memuat riwayat verifikasi setor mandiri...</span>
            {[1, 2, 3].map((n) => (
              <Skeleton key={n} className="ios-card h-56 w-full" />
            ))}
          </div>
        ) : filteredHistory.length === 0 ? (
          <div className="ios-card bg-surface-low px-6 py-12 text-center">
            <p className="font-display text-base font-bold text-foreground">
              {historySearch
                ? 'Tidak ada riwayat yang cocok.'
                : 'Belum ada riwayat verifikasi setor mandiri.'}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {historySearch
                ? 'Ubah kata kunci pencarian kode, nama warga, atau Drop-Point.'
                : 'Pindai QR atau ketik kode ECO-XXXX di loket atas untuk mulai menimbang.'}
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {paginatedHistory.map((ord) => (
                <article
                  key={ord.id}
                  className="ios-card group flex h-full flex-col justify-between gap-4 bg-surface-low p-5 transition-all duration-150 hover:bg-primary-soft/85 hover:ring-1 hover:ring-inset hover:ring-primary/25"
                >
                  <div className="space-y-3.5">
                    {/* Row 1: Locked h-7 Top Row (identical to Manifest Jemput & Pesanan Saya) */}
                    <div className="flex h-7 items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span className="code-mono inline-flex h-7 items-center truncate rounded-full bg-card px-3 text-xs font-bold text-foreground">
                          {ord.bookingCode}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(ord.bookingCode)}
                          aria-label={`Salin kode ${ord.bookingCode}`}
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-card text-muted-foreground transition-colors hover:bg-primary hover:text-white"
                        >
                          {copiedCode === ord.bookingCode ? (
                            <Check className="h-3.5 w-3.5 text-primary group-hover:text-white" aria-hidden="true" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                      <OrderStatusBadge status={ord.status} className="shrink-0" />
                    </div>

                    {/* Row 2: Citizen Name + Drop-Point & Completed Time */}
                    <div>
                      <button
                        type="button"
                        onClick={() => void openCitizenProfile(ord.user.id)}
                        className="group/name inline-flex max-w-full items-center gap-0.5 text-left font-display text-base font-extrabold text-foreground transition-colors hover:text-primary"
                        title="Lihat profil & Eco-Tier warga"
                      >
                        <span className="line-clamp-1">{ord.user.fullName}</span>
                        <ChevronRight
                          className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover/name:translate-x-0.5 group-hover/name:text-primary"
                          aria-hidden="true"
                        />
                      </button>

                      <div className="mt-1.5 space-y-1 text-xs text-muted-foreground">
                        <p className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                          <span className="truncate text-foreground/85">
                            {ord.dropPoint?.name ?? 'Drop-Point Bandung'}
                          </span>
                        </p>
                        <p className="flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span className="tabular-data truncate">
                            {formatDateTime(ord.completedAt ?? ord.updatedAt)}
                          </span>
                        </p>
                      </div>
                    </div>

                    {/* Row 3: Strictly 1-Row Waste Category Pills */}
                    <div className="flex h-7 items-center gap-1.5 overflow-hidden">
                      {ord.items[0] && (
                        <span className="min-w-0 truncate rounded-full bg-card px-3 py-1 text-xs font-semibold text-foreground/90">
                          {ord.items[0].wasteCategory.name}{' '}
                          <span className="tabular-data font-medium text-muted-foreground">
                            {formatKg(ord.items[0].actualWeightKg ?? ord.items[0].estimatedWeightKg, 1)}
                          </span>
                        </span>
                      )}
                      {ord.items.length > 1 && (
                        <span className="tabular-data shrink-0 whitespace-nowrap rounded-full bg-secondary px-2.5 py-1 text-xs font-bold text-tertiary">
                          +{ord.items.length - 1} lainnya
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Row 4: Bottom Pure White Metric & Detail Action Strip */}
                  <div className="ios-chip flex items-center justify-between gap-2 bg-card px-4 py-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-muted-foreground">
                        {formatKg(ord.totalActualWeightKg ?? ord.totalEstimatedWeightKg, 1)}
                      </p>
                      <p className="tabular-data font-display text-base font-extrabold text-primary">
                        +{formatPoints(ord.totalPointsEarned ?? 0)}
                      </p>
                    </div>

                    <Button
                      type="button"
                      variant="tonal"
                      size="sm"
                      onClick={() => {
                        setFoundOrder(ord);
                        setTicketModalOpen(true);
                      }}
                    >
                      <span>Detail</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </article>
              ))}
            </div>

            {totalHistoryPages > 1 && (
              <div className="flex flex-col items-center justify-between gap-3 pt-1 sm:flex-row">
                <p className="tabular-data text-xs font-medium text-muted-foreground">
                  Menampilkan {(safeHistoryPage - 1) * HISTORY_PAGE_SIZE + 1}-
                  {Math.min(safeHistoryPage * HISTORY_PAGE_SIZE, filteredHistory.length)} dari{' '}
                  {filteredHistory.length} verifikasi
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="tonal"
                    size="sm"
                    disabled={safeHistoryPage <= 1}
                    onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sebelumnya</span>
                  </Button>
                  <span className="tabular-data px-2 text-xs font-bold text-foreground">
                    {safeHistoryPage} / {totalHistoryPages}
                  </span>
                  <Button
                    type="button"
                    variant="tonal"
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
      </section>

      {/* Found Ticket Verification Dialog */}
      <Modal
        open={ticketModalOpen && Boolean(foundOrder)}
        onClose={() => setTicketModalOpen(false)}
        canClose={!weighOrder && !citizenProfile && !citizenProfileLoading}
        ariaLabel={`Detail Tiket ${foundOrder?.bookingCode ?? ''}`}
        className="max-w-lg"
        header={
          foundOrder && (
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="code-mono inline-flex h-7 items-center rounded-full bg-surface-low px-3 text-xs font-bold text-foreground">
                    {foundOrder.bookingCode}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(foundOrder.bookingCode)}
                    aria-label={`Salin kode ${foundOrder.bookingCode}`}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-surface-low text-muted-foreground transition-colors hover:bg-primary hover:text-white"
                  >
                    {copiedCode === foundOrder.bookingCode ? (
                      <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                  <OrderStatusBadge status={foundOrder.status} />
                </div>
                <button
                  type="button"
                  onClick={() => void openCitizenProfile(foundOrder.user.id)}
                  className="group/modal-name mt-2 inline-flex max-w-full items-center gap-1 text-left font-display text-lg font-extrabold text-foreground transition-colors hover:text-primary"
                >
                  <span className="truncate">{foundOrder.user.fullName}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground group-hover/modal-name:text-primary" aria-hidden="true" />
                </button>
                <p className="mt-0.5 tabular-nums text-xs text-muted-foreground">
                  {foundOrder.user.phone}
                </p>
              </div>
              <ModalCloseButton onClick={() => setTicketModalOpen(false)} ariaLabel="Tutup tiket" />
            </div>
          )
        }
        footer={
          foundOrder && (
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="tonal"
                size="default"
                onClick={() => setTicketModalOpen(false)}
                className="w-full sm:w-auto"
              >
                {foundOrder.status === 'PENDING' ? 'Batal' : 'Tutup'}
              </Button>
              {foundOrder.status === 'PENDING' && (
                <Button
                  type="button"
                  size="default"
                  onClick={() => setWeighOrder(foundOrder)}
                  className="w-full sm:w-auto"
                >
                  <Scale className="h-4 w-4" aria-hidden="true" />
                  <span>Input Timbangan &amp; Selesaikan</span>
                </Button>
              )}
            </div>
          )
        }
      >
        {foundOrder && (
          <div className="space-y-3">
            <div className="ios-subcard space-y-2 bg-surface-low p-4 text-xs">
              <p className="flex items-start gap-2 text-sm font-bold text-foreground">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span>{foundOrder.dropPoint?.name ?? '-'}</span>
              </p>
              <p className="flex items-center gap-2 text-muted-foreground">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span className="tabular-data">
                  {new Date(foundOrder.scheduledDate).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                  {', '}
                  {TIME_SLOT_LABELS[foundOrder.timeSlot]}
                </span>
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-muted-foreground">
                  Rincian kategori limbah ({foundOrder.items.length})
                </span>
                <span className="tabular-data font-extrabold text-primary">
                  {foundOrder.status === 'COMPLETED'
                    ? `+${formatPoints(foundOrder.totalPointsEarned ?? 0)}`
                    : `Est. ~${formatPoints(foundEstimatedPoints)}`}
                </span>
              </div>
              <div className="ios-subcard divide-y divide-border/70 bg-surface-low">
                {foundOrder.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-bold text-foreground">{item.wasteCategory.name}</p>
                      <p className="tabular-data text-[11px] text-muted-foreground">
                        Tarif {item.pointsPerKgSnapshot} PTS/kg
                      </p>
                    </div>
                    <span className="tabular-data font-bold text-foreground">
                      {item.actualWeightKg !== null
                        ? formatKg(item.actualWeightKg, 1)
                        : formatKg(item.estimatedWeightKg, 1)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Weighing Verification Modal */}
      <WeighingVerificationModal
        order={weighOrder}
        onClose={() => setWeighOrder(null)}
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
        header={
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-soft text-primary">
                <QrCode className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="font-display text-lg font-extrabold text-foreground">Pindai QR Code</h2>
            </div>
            <ModalCloseButton onClick={() => setScannerOpen(false)} ariaLabel="Tutup kamera" />
          </div>
        }
        footer={
          <Button
            type="button"
            variant="tonal"
            size="default"
            onClick={() => setScannerOpen(false)}
            className="w-full"
          >
            Tutup Pemindai
          </Button>
        }
      >
        <div className="space-y-3">
          {scannerError ? (
            <div className="ios-subcard bg-destructive-soft p-4 text-xs leading-relaxed text-destructive-ink">
              {scannerError}
            </div>
          ) : (
            <div className="ios-subcard relative aspect-square w-full overflow-hidden bg-[#101A15]">
              <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-10 rounded-[24px] border-2 border-white/85"
              />
            </div>
          )}

          <p className="text-center text-xs text-muted-foreground">
            {scannerError ? 'Gunakan input kode manual di loket verifikasi.' : scannerStatus}
          </p>
        </div>
      </Modal>

      {/* Citizen Public Profile Modal */}
      <PublicProfileModal
        profile={citizenProfile}
        loading={citizenProfileLoading}
        onClose={() => {
          setCitizenProfile(null);
          setCitizenProfileLoading(false);
        }}
      />
    </div>
  );
}
