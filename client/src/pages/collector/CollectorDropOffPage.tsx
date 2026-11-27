import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Camera,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Loader2,
  MapPin,
  QrCode,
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
import { Modal } from '@/components/ui/modal';
import { api, getApiErrorMessage } from '@/lib/api';
import { formatKg } from '@/lib/utils';
import { ApiSuccessResponse } from '@/types/auth';
import { OrderDto, PublicUserProfileDto } from '@/types/order';

const VERIFICATION_STEPS = [
  {
    number: '01',
    icon: QrCode,
    title: 'Pindai QR atau ketik kode',
    description:
      'Gunakan tombol Scan QR atau ketik kode ECO-XXXX dari layar tiket setor mandiri warga.',
  },
  {
    number: '02',
    icon: Scale,
    title: 'Timbang per kategori',
    description:
      'Masukkan berat aktual per kategori. Selisih di atas 20% wajib dilengkapi catatan lapangan.',
  },
  {
    number: '03',
    icon: CheckCircle2,
    title: 'Poin cair otomatis',
    description:
      'Eco-Points warga, bonus Eco-Tier, reduksi CO₂e, dan kapasitas Drop-Point diperbarui secara atomik.',
  },
] as const;

interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
}

export function CollectorDropOffPage() {
  const [bookingCode, setBookingCode] = useState('');
  const [searching, setSearching] = useState(false);
  const [foundOrder, setFoundOrder] = useState<OrderDto | null>(null);
  const [weighOpen, setWeighOpen] = useState(false);

  // Citizen public profile preview
  const [citizenProfile, setCitizenProfile] = useState<PublicUserProfileDto | null>(null);
  const [citizenProfileLoading, setCitizenProfileLoading] = useState(false);

  // Live QR Camera Scanner state
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerError, setScannerError] = useState<string | null>(null);
  const [scannerStatus, setScannerStatus] = useState('Menyalakan kamera...');
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const lookupCode = useCallback(async (rawCode: string) => {
    const cleaned = rawCode.trim().toUpperCase();
    if (cleaned.length < 4) {
      toast.error('Masukkan kode booking seperti ECO-8492');
      return;
    }

    setSearching(true);
    setFoundOrder(null);
    try {
      const res = await api.get<ApiSuccessResponse<OrderDto>>(
        `/collector/dropoff/${encodeURIComponent(cleaned)}`
      );
      setFoundOrder(res.data.data);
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

  function handleClearSearch() {
    setBookingCode('');
    setFoundOrder(null);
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

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-muted-foreground">
            Verifikasi lapangan · Kota Bandung
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground sm:text-[32px]">
            Verifikasi Setor Mandiri
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Pindai QR Code warga atau masukkan kode booking untuk menimbang dan menyelesaikan setor mandiri.
          </p>
        </div>

        <Button asChild variant="outline" size="default" className="w-full shrink-0 sm:w-auto">
          <Link to="/collector/drop-points">
            <MapPin className="h-4 w-4 text-[#155E63]" aria-hidden="true" />
            <span>Pantau Peta Hub</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
          </Link>
        </Button>
      </div>

      {/* Unified Verification Command Pill Bar */}
      <form
        onSubmit={handleLookup}
        className="rounded-[26px] border border-border bg-card p-2.5 lg:rounded-full"
      >
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#67676F]"
              aria-hidden="true"
            />
            <input
              id="dropoff-code"
              type="text"
              value={bookingCode}
              onChange={(e) => setBookingCode(e.target.value.toUpperCase())}
              placeholder="Masukkan kode booking ECO-XXXX..."
              aria-label="Kode Booking"
              className="code-mono flex h-10 w-full rounded-full border border-border bg-background/70 pl-10 pr-10 text-sm font-semibold uppercase tracking-wider text-foreground placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:normal-case placeholder:tracking-normal placeholder:text-muted-foreground transition-colors focus-visible:border-[1.5px] focus-visible:border-primary focus-visible:bg-card focus-visible:outline-none"
            />
            {bookingCode && (
              <button
                type="button"
                onClick={handleClearSearch}
                aria-label="Hapus kode booking"
                className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-muted text-muted-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 lg:flex lg:items-center">
            <Button type="button" variant="outline" size="default" onClick={() => setScannerOpen(true)}>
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
        </div>
      </form>

      {/* Main Verification Workspace */}
      {foundOrder ? (
        <section className="ios-card border border-border bg-card p-5 sm:p-6">
          <div className="flex flex-col gap-4 border-b border-border/80 pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="code-mono rounded-full bg-muted px-3 py-1 text-xs font-semibold text-foreground">
                  {foundOrder.bookingCode}
                </span>
                <OrderStatusBadge status={foundOrder.status} />
              </div>
              <button
                type="button"
                onClick={() => void openCitizenProfile(foundOrder.user.id)}
                className="group inline-flex items-center gap-1 text-left font-display text-xl font-bold text-foreground transition-colors hover:text-[#155E63]"
                title="Lihat profil & Eco-Tier warga"
              >
                <span>{foundOrder.user.fullName}</span>
                <ChevronRight
                  className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-[#155E63]"
                  aria-hidden="true"
                />
              </button>
              {foundOrder.dropPoint && (
                <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <MapPin className="h-4 w-4 shrink-0 text-[#155E63]" aria-hidden="true" />
                  <span>{foundOrder.dropPoint.name}</span>
                </p>
              )}
            </div>

            {foundOrder.status === 'PENDING' && (
              <Button size="lg" className="w-full shrink-0 sm:w-auto" onClick={() => setWeighOpen(true)}>
                <Scale className="h-4 w-4" aria-hidden="true" />
                <span>Input Timbangan &amp; Selesaikan</span>
              </Button>
            )}
          </div>

          <div className="mt-5 space-y-3">
            <p className="text-xs font-semibold text-muted-foreground">
              Rincian limbah ({foundOrder.items.length} kategori)
            </p>
            <div className="ios-subcard divide-y divide-border border border-border bg-background">
              {foundOrder.items.map((item) => (
                <div key={item.id} className="flex items-center justify-between px-4 py-3 text-sm">
                  <span className="font-semibold text-foreground">{item.wasteCategory.name}</span>
                  <span className="tabular-data text-muted-foreground">
                    Estimasi {formatKg(item.estimatedWeightKg, 2)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {foundOrder.status !== 'PENDING' && (
            <p className="ios-subcard mt-4 bg-background p-3.5 text-center text-xs text-muted-foreground">
              Order ini berstatus <strong className="text-foreground">{foundOrder.status}</strong> dan tidak dapat
              diverifikasi ulang.
            </p>
          )}
        </section>
      ) : (
        <section className="ios-card border border-border bg-card p-5 sm:p-6">
          <div className="flex items-center gap-3 pb-5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E9F4F4] text-[#155E63]">
              <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-foreground">
                Alur Verifikasi Setor Mandiri
              </h2>
              <p className="text-xs text-muted-foreground">
                Ikuti 3 langkah ringkas berikut saat warga tiba di Drop-Point.
              </p>
            </div>
          </div>

          <ol className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {VERIFICATION_STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <li
                  key={step.number}
                  className="ios-subcard flex flex-col justify-between bg-background p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-card text-[#155E63]">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="code-mono text-xs font-semibold text-muted-foreground">
                      {step.number}
                    </span>
                  </div>
                  <div className="mt-3.5">
                    <p className="text-sm font-bold text-foreground">{step.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {step.description}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {/* Weighing Verification Modal */}
      <WeighingVerificationModal
        order={weighOpen ? foundOrder : null}
        onClose={() => setWeighOpen(false)}
        onCompleted={() => {
          setWeighOpen(false);
          setFoundOrder(null);
          setBookingCode('');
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
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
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
