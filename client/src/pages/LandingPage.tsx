import { useEffect, useMemo, useState } from 'react';
import L from 'leaflet';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock,
  Compass,
  Leaf,
  MapPin,
  Minus,
  Plus,
  QrCode,
  Scale,
  Truck,
} from 'lucide-react';
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';
import { Link } from 'react-router-dom';
import { EcoDropLogo } from '@/components/shared/EcoDropLogo';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { cn, formatKg, formatPoints } from '@/lib/utils';
import { getHomePathForRole, useAuthStore } from '@/stores/auth.store';
import { ApiSuccessResponse } from '@/types/auth';
import { DropPoint, WasteCategory } from '@/types/spatial';

const BANDUNG_CENTER: [number, number] = [-6.9147, 107.6098];

function createLandingPinIcon(status: DropPoint['capacityStatus']) {
  const fill =
    status === 'FULL' ? '#9B2242' : status === 'NEAR_FULL' ? '#8A5A12' : '#155E63';
  return L.divIcon({
    className: 'custom-dp-marker',
    html: `<div style="width:24px;height:24px;border-radius:9999px;background:${fill};border:3px solid #FFFFFF;box-shadow:0 4px 12px rgba(24,24,27,0.35);"></div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
}

const PROCESS_STEPS = [
  {
    no: '01',
    title: 'Jadwalkan jemput atau pilih Drop-Point',
    body: 'Pilih Jemput Rumah sesuai slot waktu (Pagi, Siang, Sore) atau buat tiket QR Setor Mandiri untuk diantar langsung ke Drop-Point terdekat.',
  },
  {
    no: '02',
    title: 'Timbangan aktual di tempat',
    body: 'Kurir menimbang tiap kategori di hadapan Anda dengan tarif snapshot yang sudah terkunci saat booking. Selisih di atas 20% wajib disertai catatan.',
  },
  {
    no: '03',
    title: 'Eco-Points dan jejak CO₂e otomatis tercatat',
    body: 'Poin langsung masuk ke Eco-Wallet untuk ditukar reward atau dicairkan ke e-wallet/bank, sekaligus menghitung kontribusi pengurangan karbon Anda.',
  },
] as const;

export function LandingPage() {
  const user = useAuthStore((s) => s.user);
  const [categories, setCategories] = useState<WasteCategory[]>([]);
  const [dropPoints, setDropPoints] = useState<DropPoint[]>([]);
  const [loading, setLoading] = useState(true);

  const [simCategoryId, setSimCategoryId] = useState('');
  const [simWeightKg, setSimWeightKg] = useState(5);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    let active = true;
    async function loadPublicData() {
      try {
        const [catRes, dpRes] = await Promise.all([
          api.get<ApiSuccessResponse<WasteCategory[]>>('/waste-categories'),
          api.get<ApiSuccessResponse<DropPoint[]>>('/drop-points', { params: { openOnly: 'true' } }),
        ]);
        if (!active) return;
        const activeCats = catRes.data.data.filter((c) => c.isActive);
        setCategories(activeCats);
        setDropPoints(dpRes.data.data);
        if (activeCats[0]) {
          setSimCategoryId(activeCats[0].id);
        }
      } catch {
        // Keep graceful fallback if backend is offline
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadPublicData();
    return () => {
      active = false;
    };
  }, []);

  const selectedSimCategory = useMemo(
    () => categories.find((c) => c.id === simCategoryId) ?? categories[0] ?? null,
    [categories, simCategoryId]
  );

  const highestRateCategory = useMemo(() => {
    if (categories.length === 0) return null;
    return [...categories].sort((a, b) => b.pointsPerKg - a.pointsPerKg)[0];
  }, [categories]);

  const simPoints = selectedSimCategory
    ? Math.round(simWeightKg * selectedSimCategory.pointsPerKg)
    : 0;
  const simCo2 = selectedSimCategory ? simWeightKg * selectedSimCategory.co2FactorPerKg : 0;

  const dashboardHref = user ? getHomePathForRole(user.role) : '/register';
  const mapHref =
    user?.role === 'USER'
      ? '/explore'
      : user?.role === 'COLLECTOR'
        ? '/collector/drop-points'
        : '/peta';

  return (
    <div className="min-h-[100dvh] bg-background text-foreground">
      {/* Seamless Sticky Header: borderless at top, frosted hairline border on scroll */}
      <header
        className={cn(
          'sticky top-0 z-40 h-16 transition-[background-color,border-color,backdrop-filter] duration-200',
          scrolled
            ? 'border-b border-border/80 bg-background/90 backdrop-blur-md'
            : 'border-b border-transparent bg-background'
        )}
      >
        <div className="mx-auto flex h-full max-w-[1360px] items-center justify-between gap-4 px-4 lg:px-8">
          <Link to="/" className="inline-flex items-center">
            <EcoDropLogo size="md" />
          </Link>

          <nav
            aria-label="Navigasi Utama"
            className="hidden items-center gap-8 text-sm font-medium text-muted-foreground md:flex"
          >
            <a href="#cara-kerja" className="transition-colors hover:text-foreground">
              Cara Kerja
            </a>
            <a href="#tarif-simulasi" className="transition-colors hover:text-foreground">
              Tarif &amp; Simulasi
            </a>
            <a href="#jaringan-bandung" className="transition-colors hover:text-foreground">
              Drop-Point
            </a>
            <Link to={mapHref} className="transition-colors hover:text-foreground">
              Peta Publik
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            {user ? (
              <Button asChild size="sm" className="rounded-full px-5">
                <Link to={dashboardHref}>
                  <span>Buka Dashboard</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm" className="rounded-full px-4">
                  <Link to="/login">Masuk</Link>
                </Button>
                <Button asChild size="sm" className="rounded-full px-5">
                  <Link to="/register">Daftar</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* BAND 1: Full-Viewport Asymmetric Bento Hero (exact 100dvh - 4rem header across all devices) */}
        <section className="animate-page-enter flex min-h-[calc(100dvh-4rem)] items-center bg-background py-8 sm:py-12">
          <div className="mx-auto grid w-full max-w-[1360px] grid-cols-1 items-center gap-10 px-4 lg:grid-cols-12 lg:gap-10 lg:px-8">
            {/* Left (6 cols): Editorial Headline, Copy, CTAs & Live Grounded Stats */}
            <div className="flex flex-col justify-center lg:col-span-6">
              <p className="text-sm font-semibold text-[#155E63]">
                Daur ulang terverifikasi · Kota Bandung
              </p>

              <h1 className="mt-4 font-display text-4xl font-extrabold leading-[1.07] tracking-tight text-foreground sm:text-5xl xl:text-[58px]">
                Setor limbah terpilah, ubah jadi{' '}
                <span className="text-[#155E63]">Eco-Points.</span>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Pesan penjemputan langsung ke rumah atau antar mandiri ke Drop-Point terdekat di Bandung. Setiap kilogram ditimbang transparan dan otomatis tercatat sebagai saldo poin serta reduksi CO₂e.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Button
                  asChild
                  size="lg"
                  className="min-h-[52px] w-full rounded-full px-7 text-sm sm:w-auto"
                >
                  <Link to={dashboardHref}>
                    <span>{user ? 'Masuk ke Dashboard' : 'Mulai Setor Sekarang'}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="min-h-[52px] w-full rounded-full bg-card px-6 text-sm sm:w-auto"
                >
                  <Link to={mapHref}>
                    <Compass className="h-4 w-4 text-[#155E63]" aria-hidden="true" />
                    <span>Buka Peta Drop-Point</span>
                  </Link>
                </Button>
              </div>

              <div className="mt-10 grid grid-cols-3 gap-6 border-t border-border/80 pt-6 sm:max-w-md">
                <div>
                  <p className="tabular-data font-display text-2xl font-bold text-foreground">
                    {loading ? '-' : dropPoints.length}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">Drop-Point aktif</p>
                </div>
                <div>
                  <p className="tabular-data font-display text-2xl font-bold text-[#155E63]">
                    {loading ? '-' : categories.length}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">Kategori limbah</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-bold text-foreground">100%</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">Tarif terkunci</p>
                </div>
              </div>
            </div>

            {/* Right (6 cols): Real-Data Asymmetric Bento Composition (Deep Petrol + Deep Charcoal + Pure White) */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-6">
              {/* Top Wide Bento Tile (Deep Petrol Brand Surface): Live Bandung Drop-Point Status */}
              <div className="ios-card dark-surface relative overflow-hidden bg-[#155E63] p-6 text-white sm:col-span-2">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 420 220"
                  fill="none"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  preserveAspectRatio="xMaxYMax slice"
                >
                  <circle cx="390" cy="200" r="85" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
                  <circle cx="390" cy="200" r="145" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
                </svg>

                <div className="relative z-10 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium text-white/75">Jaringan aktif · Kota Bandung</p>
                      <h2 className="mt-1 font-display text-xl font-bold text-white">
                        {loading ? 'Memuat titik setor...' : `${dropPoints.length} Drop-Point siap menerima setoran`}
                      </h2>
                    </div>
                    <Link
                      to={mapHref}
                      aria-label="Buka peta Drop-Point Bandung"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#18181B] transition-transform hover:scale-105"
                    >
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {loading ? (
                      <>
                        <Skeleton className="ios-subcard h-20 bg-white/15" />
                        <Skeleton className="ios-subcard h-20 bg-white/15" />
                      </>
                    ) : (
                      dropPoints.slice(0, 2).map((dp) => (
                        <Link
                          key={dp.id}
                          to={mapHref}
                          className="ios-subcard block bg-white/10 p-3.5 transition-colors hover:bg-white/15"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-white">
                              <MapPin className="h-3.5 w-3.5 shrink-0 text-white/80" aria-hidden="true" />
                              <span className="truncate">{dp.name}</span>
                            </span>
                            <span className="tabular-data shrink-0 text-xs font-bold text-white">
                              {Math.round(dp.occupancyPercent)}%
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-white/70">Buka {dp.operatingHours}</p>
                          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/20">
                            <div
                              className="h-full rounded-full bg-white"
                              style={{ width: `${Math.min(dp.occupancyPercent, 100)}%` }}
                            />
                          </div>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Bottom-Left Bento Tile (Deep Charcoal): Dual Service Modes */}
              <div className="ios-card dark-surface flex flex-col justify-between gap-5 border border-[#27272A] bg-[#18181B] p-6 text-white">
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#2E2E33] bg-[#222226] text-[#E4E4E7]">
                    <Truck className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#2E2E33] bg-[#222226] text-[#E4E4E7]">
                    <QrCode className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>

                <div>
                  <p className="text-xs font-medium text-[#A1A1AA]">Fleksibel sesuai kebutuhan</p>
                  <h3 className="mt-1 font-display text-lg font-bold text-white">
                    Jemput Rumah &amp; Setor Mandiri QR
                  </h3>
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#A1A1AA]">
                    <Clock className="h-3.5 w-3.5 shrink-0 text-[#D4D4D8]" aria-hidden="true" />
                    <span>Slot Pagi · Siang · Sore</span>
                  </p>
                </div>
              </div>

              {/* Bottom-Right Bento Tile (Pure White): Live Highest Tariff Highlight */}
              <a
                href="#tarif-simulasi"
                className="ios-card group flex flex-col justify-between gap-5 border border-border bg-card p-6 transition-colors hover:border-[#155E63]/40"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E9F4F4] text-[#155E63]">
                    <Leaf className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>

                <div>
                  <p className="text-xs font-medium text-muted-foreground">Insentif tertinggi saat ini</p>
                  <p className="tabular-data mt-1 font-display text-2xl font-bold text-[#155E63]">
                    {highestRateCategory ? `${formatPoints(highestRateCategory.pointsPerKg)}/kg` : '-'}
                  </p>
                  <p className="mt-1 truncate text-xs font-semibold text-foreground">
                    {highestRateCategory
                      ? `${highestRateCategory.name} · ${highestRateCategory.co2FactorPerKg.toFixed(1)} kg CO₂e`
                      : 'Lihat seluruh tarif kategori'}
                  </p>
                </div>
              </a>
            </div>
          </div>
        </section>

        {/* BAND 2: Full-Bleed Pure White — Open Swiss-Editorial 3-Step Flow (zero card clutter) */}
        <section
          id="cara-kerja"
          className="scroll-mt-16 border-t border-border/80 bg-card py-20 sm:py-28"
        >
          <div className="mx-auto max-w-[1360px] space-y-14 px-4 lg:px-8">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
              <div className="max-w-xl">
                <p className="text-sm font-semibold text-[#155E63]">Cara kerja</p>
                <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                  Tiga langkah sederhana dari rumah sampai poin masuk.
                </h2>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
                Seluruh proses mulai dari penjadwalan, verifikasi timbangan lapangan, hingga pencairan poin tercatat otomatis tanpa proses manual.
              </p>
            </div>

            <div className="grid grid-cols-1 divide-y divide-border border-y border-border md:grid-cols-3 md:divide-x md:divide-y-0">
              {PROCESS_STEPS.map((item) => (
                <div
                  key={item.no}
                  className="py-8 md:px-8 md:py-10 first:md:pl-0 last:md:pr-0"
                >
                  <span className="code-mono text-sm font-bold text-[#155E63]">{item.no}</span>
                  <h3 className="mt-4 font-display text-xl font-bold tracking-tight text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* BAND 3: Warm Paper — Live Tariff Ledger (7) + Interactive Simulator (5) */}
        <section
          id="tarif-simulasi"
          className="scroll-mt-16 border-t border-border/80 bg-background py-20 sm:py-28"
        >
          <div className="mx-auto max-w-[1360px] space-y-10 px-4 lg:px-8">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
              <div>
                <p className="text-sm font-semibold text-[#155E63]">Tarif &amp; simulasi</p>
                <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                  Tarif transparan per kilogram, terkunci saat booking.
                </h2>
              </div>
              <p className="max-w-md text-sm text-muted-foreground">
                Pilih salah satu kategori di daftar sebelah kiri untuk langsung melihat simulasi Eco-Points dan emisi CO₂e yang dicegah.
              </p>
            </div>

            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
              {/* Left 7 cols: Clean Editorial Tariff List */}
              <div className="ios-card border border-border bg-card p-5 sm:p-6 lg:col-span-7">
                <div className="flex items-center justify-between border-b border-border/80 pb-4">
                  <h3 className="font-display text-base font-bold text-foreground">
                    Kategori Limbah Aktif
                  </h3>
                  <span className="tabular-data text-xs font-semibold text-muted-foreground">
                    {categories.length} kategori
                  </span>
                </div>

                {loading ? (
                  <div className="mt-4 space-y-2.5">
                    {[1, 2, 3, 4].map((n) => (
                      <Skeleton key={n} className="ios-subcard h-16 w-full" />
                    ))}
                  </div>
                ) : (
                  <div className="mt-3 divide-y divide-border/70">
                    {categories.map((cat) => {
                      const isSelected = selectedSimCategory?.id === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setSimCategoryId(cat.id)}
                          className={cn(
                            'flex w-full items-center justify-between gap-4 rounded-[16px] px-3.5 py-3.5 text-left transition-colors',
                            isSelected ? 'bg-[#E9F4F4]' : 'hover:bg-muted/50'
                          )}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <p className="truncate font-display text-sm font-bold text-foreground">
                                {cat.name}
                              </p>
                              {isSelected && (
                                <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#155E63] text-white">
                                  <Check className="h-2.5 w-2.5" aria-hidden="true" />
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 truncate text-xs text-muted-foreground">
                              {cat.description || `Reduksi ${cat.co2FactorPerKg.toFixed(2)} kg CO₂e per kg`}
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="tabular-data font-display text-sm font-bold text-[#155E63]">
                              {formatPoints(cat.pointsPerKg)}/kg
                            </p>
                            <p className="tabular-data text-[11px] text-muted-foreground">
                              {cat.co2FactorPerKg.toFixed(2)} kg CO₂e
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Right 5 cols: Focused Interactive Simulator Panel */}
              <div className="ios-card dark-surface relative overflow-hidden border border-[#27272A] bg-primary p-6 text-white sm:p-7 lg:col-span-5">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 420 380"
                  fill="none"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  preserveAspectRatio="xMaxYMax slice"
                >
                  <circle cx="380" cy="340" r="110" stroke="#27272A" strokeWidth="1" />
                  <circle cx="380" cy="340" r="175" stroke="#232327" strokeWidth="1" />
                </svg>

                <div className="relative z-10 space-y-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium text-[#A1A1AA]">Kalkulator setoran</p>
                      <h3 className="mt-1 font-display text-xl font-bold text-white">
                        Estimasi Eco-Points
                      </h3>
                    </div>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#2E2E33] bg-[#222226] text-[#E4E4E7]">
                      <Scale className="h-[18px] w-[18px]" aria-hidden="true" />
                    </span>
                  </div>

                  <div className="ios-subcard border border-[#27272A] bg-[#202024] px-4 py-3">
                    <p className="text-[11px] text-[#A1A1AA]">Kategori dipilih</p>
                    <p className="mt-0.5 font-display text-base font-bold text-white">
                      {selectedSimCategory?.name ?? 'Pilih kategori di daftar'}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#A1A1AA]">Berat setoran</span>
                      {selectedSimCategory && (
                        <span className="tabular-data text-[#D4D4D8]">
                          {selectedSimCategory.pointsPerKg} PTS/kg
                        </span>
                      )}
                    </div>
                    <div className="flex h-12 items-center justify-between rounded-full border border-[#2E2E33] bg-[#222226] p-1.5">
                      <button
                        type="button"
                        onClick={() => setSimWeightKg((w) => Math.max(1, w - 1))}
                        disabled={simWeightKg <= 1}
                        aria-label="Kurangi berat simulasi"
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-[#2E2E33] text-white transition-colors hover:bg-[#3F3F46] disabled:opacity-40"
                      >
                        <Minus className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <span className="tabular-data font-display text-lg font-bold text-white">
                        {formatKg(simWeightKg, 0)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSimWeightKg((w) => Math.min(50, w + 1))}
                        disabled={simWeightKg >= 50}
                        aria-label="Tambah berat simulasi"
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#18181B] transition-colors hover:bg-white/90 disabled:opacity-40"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="ios-subcard border border-[#27272A] bg-[#202024] p-4">
                      <p className="text-[11px] text-[#A1A1AA]">Estimasi poin</p>
                      <p className="tabular-data mt-1 font-display text-2xl font-bold text-white">
                        +{formatPoints(simPoints)}
                      </p>
                    </div>
                    <div className="ios-subcard border border-[#27272A] bg-[#202024] p-4">
                      <p className="text-[11px] text-[#A1A1AA]">CO₂e dicegah</p>
                      <p className="tabular-data mt-1 font-display text-2xl font-bold text-white">
                        {simCo2.toFixed(1)} kg
                      </p>
                    </div>
                  </div>

                  <Button
                    asChild
                    size="lg"
                    className="min-h-[48px] w-full justify-between rounded-full bg-white px-5 text-[#18181B] hover:bg-white/90"
                  >
                    <Link to={user ? '/orders/new' : '/register'}>
                      <span>{user ? 'Buat Pesanan Sekarang' : 'Daftar & Mulai Setor'}</span>
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* BAND 4: Full-Bleed Deep Charcoal — Live Bandung Drop-Point Network & Interactive Map */}
        <section
          id="jaringan-bandung"
          className="dark-surface scroll-mt-16 bg-[#18181B] py-20 text-white sm:py-28"
        >
          <div className="mx-auto max-w-[1360px] space-y-10 px-4 lg:px-8">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
              <div className="max-w-xl">
                <p className="text-sm font-semibold text-[#5EEAD4]">Jaringan titik setor · Bandung</p>
                <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  Cek kapasitas Drop-Point secara langsung sebelum setor mandiri.
                </h2>
              </div>
              <Button
                asChild
                size="lg"
                className="min-h-[48px] w-full shrink-0 rounded-full bg-white px-6 text-[#18181B] hover:bg-white/90 sm:w-auto"
              >
                <Link to={mapHref}>
                  <Compass className="h-4 w-4 text-[#155E63]" aria-hidden="true" />
                  <span>Buka Peta Layar Penuh</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              {/* Left 5 cols: Clean Hairline Hub List (no heavy boxed clutter) */}
              <div className="divide-y divide-[#27272A] border-y border-[#27272A] lg:col-span-5">
                {loading ? (
                  <div className="space-y-4 py-4">
                    {[1, 2, 3].map((n) => (
                      <Skeleton key={n} className="h-20 w-full rounded-2xl bg-[#27272A]" />
                    ))}
                  </div>
                ) : (
                  dropPoints.slice(0, 4).map((dp) => {
                    const barColor =
                      dp.capacityStatus === 'FULL'
                        ? 'bg-[#9B2242]'
                        : dp.capacityStatus === 'NEAR_FULL'
                          ? 'bg-[#D97706]'
                          : 'bg-[#155E63]';

                    return (
                      <div key={dp.id} className="py-5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate font-display text-base font-bold text-white">
                              {dp.name}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-[#A1A1AA]">{dp.address}</p>
                            <p className="mt-1 text-[11px] text-[#71717A]">
                              Operasional {dp.operatingHours}
                            </p>
                          </div>
                          <span className="tabular-data shrink-0 text-sm font-bold text-white">
                            {Math.round(dp.occupancyPercent)}%
                          </span>
                        </div>
                        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#27272A]">
                          <div
                            className={cn('h-full rounded-full transition-[width] duration-300', barColor)}
                            style={{ width: `${Math.min(dp.occupancyPercent, 100)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Right 7 cols: Live Interactive Leaflet Map */}
              <div className="ios-card overflow-hidden border border-[#27272A] bg-[#212125] p-2 lg:col-span-7">
                <div className="h-[360px] w-full overflow-hidden rounded-[22px] lg:h-full lg:min-h-[420px]">
                  <MapContainer center={BANDUNG_CENTER} zoom={12} className="h-full w-full">
                    <TileLayer
                      attribution="&copy; OpenStreetMap contributors"
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    {dropPoints.map((dp) => (
                      <Marker
                        key={dp.id}
                        position={[dp.lat, dp.lng]}
                        icon={createLandingPinIcon(dp.capacityStatus)}
                      >
                        <Popup>
                          <div className="space-y-1 text-xs">
                            <p className="font-bold text-foreground">{dp.name}</p>
                            <p className="text-muted-foreground">{dp.operatingHours}</p>
                            <p className="tabular-data font-semibold text-[#155E63]">
                              Terisi {Math.round(dp.occupancyPercent)}%
                            </p>
                          </div>
                        </Popup>
                      </Marker>
                    ))}
                  </MapContainer>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* BAND 5: Full-Bleed Deep Petrol Brand Accent Band — Ties Directly to Logo Brand Color */}
        <section className="dark-surface bg-[#155E63] py-16 text-white sm:py-20">
          <div className="mx-auto flex max-w-[1360px] flex-col items-start justify-between gap-6 px-4 lg:flex-row lg:items-center lg:px-8">
            <div className="max-w-xl">
              <h2 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Mulai pilah limbah dari rumah hari ini.
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-white/80 sm:text-base">
                Daftar gratis dalam satu menit, jadwalkan penjemputan atau setor mandiri ke Drop-Point Bandung, dan kumpulkan Eco-Points secara transparan.
              </p>
            </div>

            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <Button
                asChild
                size="lg"
                className="min-h-[50px] rounded-full bg-white px-7 text-[#18181B] hover:bg-white/90"
              >
                <Link to={dashboardHref}>
                  <span>{user ? 'Buka Dashboard' : 'Buat Akun Warga'}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="min-h-[50px] rounded-full border-white/30 bg-transparent px-6 text-white hover:bg-white/10 hover:text-white"
              >
                <Link to={mapHref}>Lihat Peta Publik</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      {/* Minimal Editorial Footer */}
      <footer className="border-t border-border/80 bg-background">
        <div className="mx-auto flex max-w-[1360px] flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-muted-foreground sm:flex-row lg:px-8">
          <div className="flex items-center gap-3">
            <EcoDropLogo size="sm" />
            <span>· Ekonomi sirkular hiper-lokal Kota Bandung</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link to={mapHref} className="transition-colors hover:text-foreground">
              Peta Drop-Point
            </Link>
            <Link to="/login" className="transition-colors hover:text-foreground">
              Masuk
            </Link>
            <Link to="/register" className="transition-colors hover:text-foreground">
              Daftar
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
