import { useEffect, useMemo, useState } from 'react';
import L from 'leaflet';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  Check,
  Compass,
  Leaf,
  MapPin,
  Minus,
  Plus,
  QrCode,
  Scale,
  ShieldCheck,
  Truck,
  Wallet,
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
    html: `<div style="width:26px;height:26px;border-radius:9999px;background:${fill};border:3px solid #FFFFFF;box-shadow:0 4px 12px rgba(24,24,27,0.35);"></div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
}

export function LandingPage() {
  const user = useAuthStore((s) => s.user);
  const [categories, setCategories] = useState<WasteCategory[]>([]);
  const [dropPoints, setDropPoints] = useState<DropPoint[]>([]);
  const [loading, setLoading] = useState(true);

  // Simulator state (lives in Band 3: Tarif & Simulasi)
  const [simCategoryId, setSimCategoryId] = useState('');
  const [simWeightKg, setSimWeightKg] = useState(5);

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
        // Keep graceful fallback UI if backend is offline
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
      {/* Sticky Minimal Header */}
      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-4 px-4 lg:px-8">
          <Link to="/" className="inline-flex items-center">
            <EcoDropLogo size="md" />
          </Link>

          <nav
            aria-label="Navigasi Utama"
            className="hidden items-center gap-7 text-sm font-medium text-muted-foreground md:flex"
          >
            <a href="#keunggulan" className="transition-colors hover:text-foreground">
              Ekosistem
            </a>
            <a href="#tarif-simulasi" className="transition-colors hover:text-foreground">
              Tarif &amp; Simulasi
            </a>
            <a href="#jaringan-bandung" className="transition-colors hover:text-foreground">
              Drop-Point Bandung
            </a>
            <Link
              to={mapHref}
              className="inline-flex items-center gap-1.5 text-foreground transition-colors hover:text-[#155E63]"
            >
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Peta Publik</span>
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
                  <Link to="/register">Daftar Gratis</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* BAND 1: Warm Paper Flagship Hero + Live App-Frame Product Showcase */}
        <section className="animate-page-enter bg-background pb-16 pt-12 sm:pb-24 sm:pt-16">
          <div className="mx-auto max-w-[1360px] px-4 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <p className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-1.5 text-xs font-medium text-muted-foreground">
                <MapPin className="h-3.5 w-3.5 text-[#155E63]" aria-hidden="true" />
                <span>Platform daur ulang hiper-lokal · Kota Bandung</span>
              </p>

              <h1 className="mt-6 font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-foreground sm:text-5xl lg:text-[60px]">
                Setor limbah terpilah, ubah jadi Eco-Points.
              </h1>

              <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                Jemput langsung ke rumah atau antar mandiri ke Drop-Point terdekat di Bandung. Setiap kilogram ditimbang transparan dan otomatis tercatat sebagai saldo poin serta reduksi CO₂e.
              </p>

              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Button
                  asChild
                  size="lg"
                  className="min-h-[50px] w-full rounded-full px-7 transition-transform active:scale-[0.98] sm:w-auto"
                >
                  <Link to={dashboardHref}>
                    <span>{user ? 'Masuk ke Dashboard' : 'Mulai Setor Limbah'}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="min-h-[50px] w-full rounded-full bg-card px-6 transition-transform active:scale-[0.98] sm:w-auto"
                >
                  <Link to={mapHref}>
                    <Compass className="h-4 w-4 text-[#155E63]" aria-hidden="true" />
                    <span>Lihat Peta Drop-Point</span>
                  </Link>
                </Button>
              </div>
            </div>

            {/* Live Product App-Frame Preview (authentic EcoDrop UI inside a crisp framed stage) */}
            <div className="mt-12 sm:mt-14">
              <div className="ios-card overflow-hidden border border-border bg-card shadow-[0_24px_70px_rgba(24,24,27,0.08)]">
                {/* Subtle App Window Bar */}
                <div className="flex items-center justify-between border-b border-border/80 bg-background/70 px-5 py-3">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-border" />
                    <span className="h-2.5 w-2.5 rounded-full bg-border" />
                    <span className="h-2.5 w-2.5 rounded-full bg-border" />
                    <span className="ml-2 text-xs font-medium text-muted-foreground">
                      Ruang Warga · Kota Bandung
                    </span>
                  </div>
                  <span className="rounded-full bg-[#E9F4F4] px-3 py-0.5 text-[11px] font-semibold text-[#155E63]">
                    {loading ? 'Memuat jaringan...' : `${dropPoints.length} Drop-Point aktif`}
                  </span>
                </div>

                {/* Inside App Preview: 12-col Authentic EcoDrop Bento */}
                <div className="grid grid-cols-1 gap-4 bg-background/45 p-4 sm:p-6 lg:grid-cols-12">
                  {/* Left 5 cols: Dark Eco-Wallet Anchor */}
                  <div className="ios-subcard dark-surface relative flex flex-col justify-between gap-5 overflow-hidden bg-primary p-5 text-white lg:col-span-5">
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 360 240"
                      fill="none"
                      className="pointer-events-none absolute inset-0 h-full w-full"
                      preserveAspectRatio="xMaxYMax slice"
                    >
                      <circle cx="330" cy="220" r="90" stroke="#27272A" strokeWidth="1" />
                      <circle cx="330" cy="220" r="145" stroke="#232327" strokeWidth="1" />
                    </svg>
                    <div className="relative z-10 flex items-start justify-between">
                      <div>
                        <p className="text-xs text-[#A1A1AA]">Saldo Eco-Points aktif</p>
                        <p className="tabular-data mt-1 font-display text-3xl font-bold text-white">
                          2.745 PTS
                        </p>
                      </div>
                      <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#2E2E33] bg-[#222226] text-[#E4E4E7]">
                        <Wallet className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </div>
                    <div className="relative z-10 grid grid-cols-2 gap-2.5">
                      <div className="rounded-[14px] border border-[#27272A] bg-[#202024] p-3">
                        <p className="text-[11px] text-[#A1A1AA]">Limbah terpilah</p>
                        <p className="tabular-data mt-0.5 font-display text-sm font-bold text-white">
                          18,5 kg
                        </p>
                      </div>
                      <div className="rounded-[14px] border border-[#27272A] bg-[#202024] p-3">
                        <p className="text-[11px] text-[#A1A1AA]">CO₂e dicegah</p>
                        <p className="tabular-data mt-0.5 font-display text-sm font-bold text-white">
                          43,1 kg
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Right 7 cols: Live Order Progress + Live Drop-Point Snapshot */}
                  <div className="flex flex-col justify-between gap-4 lg:col-span-7">
                    <div className="ios-subcard border border-border bg-card p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="code-mono rounded-full bg-muted px-3 py-1 text-xs font-semibold text-foreground">
                            ECO-2026
                          </span>
                          <span className="text-xs font-medium text-muted-foreground">
                            Jemput Rumah · Pagi (08:00–12:00)
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EDF1F6] px-3 py-1 text-xs font-medium text-[#1B2D40]">
                          <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Menuju Lokasi</span>
                        </span>
                      </div>

                      <div className="mt-4 grid grid-cols-3 gap-2">
                        <div className="rounded-[14px] bg-muted/60 px-3 py-2.5">
                          <p className="text-[11px] text-[#155E63] font-semibold">01 · Booking</p>
                          <p className="mt-0.5 text-xs font-medium text-foreground">Terjadwal</p>
                        </div>
                        <div className="rounded-[14px] bg-primary px-3 py-2.5 text-white">
                          <p className="text-[11px] text-[#A1A1AA] font-semibold">02 · Kurir</p>
                          <p className="mt-0.5 text-xs font-semibold text-white">Menuju lokasi</p>
                        </div>
                        <div className="rounded-[14px] border border-border bg-card px-3 py-2.5">
                          <p className="text-[11px] text-muted-foreground font-semibold">03 · Selesai</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">Timbang &amp; poin</p>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {(dropPoints.slice(0, 2).length > 0
                        ? dropPoints.slice(0, 2)
                        : [
                            {
                              id: 'fallback-1',
                              name: 'Hub Dago Ir. H. Juanda',
                              operatingHours: '08:00 - 18:00',
                              occupancyPercent: 37,
                            },
                            {
                              id: 'fallback-2',
                              name: 'Drop Point Cihampelas',
                              operatingHours: '09:00 - 18:00',
                              occupancyPercent: 26,
                            },
                          ]
                      ).map((dp) => (
                        <div
                          key={dp.id}
                          className="ios-subcard border border-border bg-card px-4 py-3.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-xs font-bold text-foreground">{dp.name}</p>
                            <span className="tabular-data shrink-0 text-xs font-bold text-[#155E63]">
                              {Math.round(dp.occupancyPercent)}%
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            Buka {dp.operatingHours}
                          </p>
                          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-[#155E63]"
                              style={{ width: `${Math.min(dp.occupancyPercent, 100)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* BAND 2: Full-Bleed Pure White — True Asymmetric Bento Grid (7+5 / 5+7) */}
        <section
          id="keunggulan"
          className="scroll-mt-16 border-y border-border/80 bg-card py-16 sm:py-24"
        >
          <div className="mx-auto max-w-[1360px] space-y-10 px-4 lg:px-8">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
              <div className="max-w-xl">
                <p className="text-sm font-medium text-[#155E63]">Ekosistem sirkular terintegrasi</p>
                <h2 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                  Dirancang untuk warga, kurir lapangan, dan titik setor Bandung.
                </h2>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
                Tidak ada proses manual yang kabur. Mulai dari penjadwalan hingga saldo poin masuk ke Eco-Wallet, seluruh tahap tercatat real-time.
              </p>
            </div>

            {/* Asymmetric Bento Row A (7 + 5) & Row B (5 + 7) */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* Tile 1 (7 cols, Warm Paper): Dual Mode Pickup & QR Drop-Off */}
              <article className="ios-card flex flex-col justify-between gap-6 border border-border bg-background p-6 sm:p-7 lg:col-span-7">
                <div className="max-w-lg">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-card text-[#155E63] border border-border">
                    <Truck className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 font-display text-xl font-bold text-foreground sm:text-2xl">
                    Dua cara setor yang fleksibel sesuai rutinitas Anda
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    Pilih Jemput Rumah saat muatan besar dengan jadwal Pagi, Siang, atau Sore — atau gunakan Setor Mandiri dengan kode QR cepat di Drop-Point terdekat.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="ios-subcard border border-border bg-card p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-foreground">Jemput Rumah</span>
                      <Truck className="h-4 w-4 text-[#155E63]" aria-hidden="true" />
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                      Pin lokasi di peta, kurir datang sesuai slot, dan pantau status perjalanan secara langsung.
                    </p>
                  </div>
                  <div className="ios-subcard border border-border bg-card p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-foreground">Setor Mandiri QR</span>
                      <QrCode className="h-4 w-4 text-[#155E63]" aria-hidden="true" />
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                      Dapatkan tiket kode <span className="code-mono font-semibold text-foreground">ECO-XXXX</span> untuk dipindai petugas Drop-Point.
                    </p>
                  </div>
                </div>
              </article>

              {/* Tile 2 (5 cols, Deep Charcoal): Transparent Weighing & Snapshot Tariff */}
              <article className="ios-card dark-surface relative flex flex-col justify-between gap-6 overflow-hidden border border-[#27272A] bg-primary p-6 text-white sm:p-7 lg:col-span-5">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 320 260"
                  fill="none"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  preserveAspectRatio="xMaxYMax slice"
                >
                  <circle cx="290" cy="240" r="85" stroke="#27272A" strokeWidth="1" />
                  <circle cx="290" cy="240" r="140" stroke="#232327" strokeWidth="1" />
                </svg>

                <div className="relative z-10">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#2E2E33] bg-[#222226] text-[#E4E4E7]">
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 font-display text-xl font-bold text-white sm:text-2xl">
                    Timbangan transparan &amp; tarif terkunci
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#A1A1AA]">
                    Tarif poin per kilogram dikunci saat booking dibuat. Selisih timbangan di atas 20% wajib dilengkapi catatan lapangan dan foto bukti.
                  </p>
                </div>

                <div className="relative z-10 ios-subcard space-y-2 border border-[#27272A] bg-[#202024] p-4 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#A1A1AA]">Estimasi warga</span>
                    <span className="tabular-data font-medium text-[#D4D4D8]">5,0 kg</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#A1A1AA]">Timbangan aktual</span>
                    <span className="tabular-data font-bold text-white">5,2 kg · Terverifikasi</span>
                  </div>
                  <div className="flex items-center justify-between border-t border-[#27272A] pt-2">
                    <span className="text-[#A1A1AA]">Poin dikreditkan</span>
                    <span className="tabular-data font-bold text-white">+1.040 PTS</span>
                  </div>
                </div>
              </article>

              {/* Tile 3 (5 cols, Deep Petrol Accent Band): CO2e Impact Tracking */}
              <article className="ios-card relative flex flex-col justify-between gap-6 overflow-hidden bg-[#155E63] p-6 text-white sm:p-7 lg:col-span-5">
                <div>
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white">
                    <Leaf className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 font-display text-xl font-bold text-white sm:text-2xl">
                    Dampak emisi CO₂e terukur otomatis
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/80">
                    Setiap kilogram plastik, kertas, logam, jelantah, dan e-waste dihitung kontribusi pengurangan karbonnya serta akumulasi kolektif warga Kota Bandung.
                  </p>
                </div>

                <div className="ios-subcard flex items-center justify-between bg-white/10 px-4 py-3.5 text-xs">
                  <span className="font-medium text-white/90">Target kolektif Bandung</span>
                  <span className="tabular-data font-display text-sm font-bold text-white">
                    500 kg / periode
                  </span>
                </div>
              </article>

              {/* Tile 4 (7 cols, Warm Paper): Eco-Wallet, Rewards, & Eco-Tier */}
              <article className="ios-card flex flex-col justify-between gap-6 border border-border bg-background p-6 sm:p-7 lg:col-span-7">
                <div className="max-w-lg">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-[#155E63]">
                    <Award className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 font-display text-xl font-bold text-foreground sm:text-2xl">
                    Eco-Wallet, Reward &amp; Jenjang Eco-Tier
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    Kumpulkan Eco-Points untuk ditukar voucher, donasi, atau pencairan ke e-wallet/bank. Raih tantangan bulanan +150 PTS dan naikkan peringkat dari Perintis hingga Pelopor Bandung.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {[
                    { name: 'Perintis', kg: '0 kg' },
                    { name: 'Kontributor', kg: '10+ kg' },
                    { name: 'Penggerak', kg: '30+ kg' },
                    { name: 'Pelopor', kg: '75+ kg' },
                  ].map((t, i) => (
                    <div
                      key={t.name}
                      className={cn(
                        'ios-subcard border p-3.5',
                        i === 3
                          ? 'border-[#155E63]/30 bg-[#E9F4F4]'
                          : 'border-border bg-card'
                      )}
                    >
                      <p className="text-[11px] font-medium text-muted-foreground">Level {i + 1}</p>
                      <p className="mt-0.5 font-display text-sm font-bold text-foreground">{t.name}</p>
                      <p className="tabular-data mt-1 text-xs font-semibold text-[#155E63]">{t.kg}</p>
                    </div>
                  ))}
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* BAND 3: Warm Paper — Interactive Tariff Ledger (7) + Eco-Points Simulator (5) */}
        <section id="tarif-simulasi" className="scroll-mt-16 bg-background py-16 sm:py-24">
          <div className="mx-auto max-w-[1360px] space-y-10 px-4 lg:px-8">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
              <div>
                <p className="text-sm font-medium text-[#155E63]">Transparansi tarif Bandung</p>
                <h2 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                  Cek tarif kategori &amp; simulasi poin Anda
                </h2>
              </div>
              <p className="max-w-md text-sm text-muted-foreground">
                Klik salah satu kategori pada daftar di kiri untuk langsung menghitung estimasi poin dan reduksi emisi CO₂e.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Left 7 cols: Clean Editorial Live Tariff Ledger */}
              <div className="ios-card border border-border bg-card p-5 sm:p-6 lg:col-span-7">
                <div className="flex items-center justify-between border-b border-border/80 pb-4">
                  <div>
                    <h3 className="font-display text-base font-bold text-foreground">
                      Daftar Kategori Limbah Aktif
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Data langsung dari master tarif EcoDrop Bandung.
                    </p>
                  </div>
                  <span className="tabular-data rounded-full bg-muted px-3 py-1 text-xs font-semibold text-foreground">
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
                  <div className="mt-4 space-y-2">
                    {categories.map((cat) => {
                      const isSelected = selectedSimCategory?.id === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setSimCategoryId(cat.id)}
                          className={cn(
                            'ios-subcard flex w-full items-center justify-between gap-4 border px-4 py-3.5 text-left transition-colors',
                            isSelected
                              ? 'border-[#155E63]/35 bg-[#E9F4F4]'
                              : 'border-transparent bg-background/70 hover:border-border hover:bg-muted/60'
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

              {/* Right 5 cols: Interactive Calculator Card (moved out of Hero to where it belongs!) */}
              <div className="lg:col-span-5">
                <div className="ios-card dark-surface relative flex h-full flex-col justify-between gap-6 overflow-hidden border border-[#27272A] bg-primary p-6 text-white sm:p-7">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 420 380"
                    fill="none"
                    className="pointer-events-none absolute inset-0 h-full w-full"
                    preserveAspectRatio="xMaxYMax slice"
                  >
                    <circle cx="380" cy="340" r="110" stroke="#27272A" strokeWidth="1" />
                    <circle cx="380" cy="340" r="175" stroke="#232327" strokeWidth="1" />
                    <circle cx="380" cy="340" r="245" stroke="#1F1F23" strokeWidth="1" />
                  </svg>

                  <div className="relative z-10 space-y-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-medium text-[#A1A1AA]">Simulasi insentif</p>
                        <h3 className="mt-1 font-display text-xl font-bold text-white">
                          Hitung Estimasi Eco-Points
                        </h3>
                      </div>
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#2E2E33] bg-[#222226] text-[#E4E4E7]">
                        <Scale className="h-[18px] w-[18px]" aria-hidden="true" />
                      </span>
                    </div>

                    <div className="ios-subcard border border-[#27272A] bg-[#202024] px-4 py-3">
                      <p className="text-[11px] text-[#A1A1AA]">Kategori terpilih</p>
                      <p className="mt-0.5 font-display text-base font-bold text-white">
                        {selectedSimCategory?.name ?? 'Pilih kategori di samping'}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#A1A1AA]">Perkiraan berat setoran</span>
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
                  </div>

                  <Button
                    asChild
                    size="lg"
                    className="relative z-10 min-h-[48px] w-full justify-between rounded-full bg-white px-5 text-[#18181B] hover:bg-white/90"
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
          className="dark-surface scroll-mt-16 bg-[#18181B] py-16 text-white sm:py-24"
        >
          <div className="mx-auto max-w-[1360px] space-y-10 px-4 lg:px-8">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
              <div className="max-w-xl">
                <p className="text-sm font-medium text-[#A1A1AA]">Jaringan fisik · Kota Bandung</p>
                <h2 className="mt-1.5 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  Pantau kapasitas Drop-Point secara langsung sebelum berangkat.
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

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Left 5 cols: Live Dark Drop-Point List */}
              <div className="space-y-3 lg:col-span-5">
                {loading ? (
                  [1, 2, 3].map((n) => (
                    <Skeleton key={n} className="ios-subcard h-28 w-full bg-[#27272A]" />
                  ))
                ) : (
                  dropPoints.slice(0, 4).map((dp) => {
                    const barColor =
                      dp.capacityStatus === 'FULL'
                        ? 'bg-[#9B2242]'
                        : dp.capacityStatus === 'NEAR_FULL'
                          ? 'bg-[#D97706]'
                          : 'bg-[#2DD4BF]';

                    return (
                      <div
                        key={dp.id}
                        className="ios-subcard border border-[#27272A] bg-[#212125] p-4 transition-colors hover:border-[#3F3F46]"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate font-display text-sm font-bold text-white">
                              {dp.name}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-[#A1A1AA]">{dp.address}</p>
                            <p className="mt-1 text-[11px] text-[#71717A]">
                              Operasional {dp.operatingHours}
                            </p>
                          </div>
                          <span className="tabular-data shrink-0 rounded-full bg-[#2C2C31] px-2.5 py-1 text-xs font-bold text-white">
                            {Math.round(dp.occupancyPercent)}%
                          </span>
                        </div>
                        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#2C2C31]">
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

        {/* BAND 5: Pure White — Clean Editorial Closing CTA */}
        <section className="bg-card py-16 sm:py-20">
          <div className="mx-auto flex max-w-[1360px] flex-col items-start justify-between gap-6 px-4 lg:flex-row lg:items-center lg:px-8">
            <div className="max-w-xl">
              <h2 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                Mulai pilah limbah dari rumah hari ini.
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground sm:text-base">
                Daftar gratis dalam satu menit, jadwalkan penjemputan atau setor mandiri ke Drop-Point Bandung, dan pantau dampak lingkungan Anda secara transparan.
              </p>
            </div>

            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <Button asChild size="lg" className="min-h-[50px] rounded-full px-7">
                <Link to={dashboardHref}>
                  <span>{user ? 'Buka Dashboard' : 'Buat Akun Warga'}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="min-h-[50px] rounded-full px-6">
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
