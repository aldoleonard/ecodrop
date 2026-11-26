import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarCheck,
  Compass,
  Leaf,
  MapPin,
  Minus,
  Plus,
  QrCode,
  Scale,
  Truck,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { EcoDropLogo } from '@/components/shared/EcoDropLogo';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { cn, formatKg, formatPoints } from '@/lib/utils';
import { getHomePathForRole, useAuthStore } from '@/stores/auth.store';
import { ApiSuccessResponse } from '@/types/auth';
import { DropPoint, WasteCategory } from '@/types/spatial';

const HOW_IT_WORKS = [
  {
    step: '01',
    icon: CalendarCheck,
    title: 'Pilih mode penyetoran',
    description:
      'Pesan Jemput Rumah sesuai slot waktu (Pagi, Siang, Sore) atau buat tiket QR Setor Mandiri ke Drop-Point terdekat.',
  },
  {
    step: '02',
    icon: Scale,
    title: 'Timbangan transparan di tempat',
    description:
      'Kurir menimbang aktual per kategori di hadapan Anda lengkap dengan foto bukti dan tarif snapshot yang terkunci.',
  },
  {
    step: '03',
    icon: Wallet,
    title: 'Eco-Points & jejak CO₂e cair',
    description:
      'Poin langsung masuk ke Eco-Wallet untuk ditukar reward, dicairkan ke e-wallet/bank, dan menaikkan Eco-Tier warga.',
  },
] as const;

export function LandingPage() {
  const user = useAuthStore((s) => s.user);
  const [categories, setCategories] = useState<WasteCategory[]>([]);
  const [dropPoints, setDropPoints] = useState<DropPoint[]>([]);
  const [loading, setLoading] = useState(true);

  // Interactive simulator state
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
  const mapHref = user?.role === 'USER' ? '/explore' : user?.role === 'COLLECTOR' ? '/collector/drop-points' : '/peta';

  return (
    <div className="min-h-[100dvh] bg-background text-foreground">
      {/* Sticky Minimal Header */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-4 px-4 lg:px-8">
          <Link to="/" className="inline-flex items-center">
            <EcoDropLogo size="md" />
          </Link>

          <nav aria-label="Navigasi Utama" className="hidden items-center gap-6 text-sm font-medium text-muted-foreground md:flex">
            <a href="#cara-kerja" className="transition-colors hover:text-foreground">
              Cara Kerja
            </a>
            <a href="#tarif-limbah" className="transition-colors hover:text-foreground">
              Tarif Limbah
            </a>
            <a href="#drop-point" className="transition-colors hover:text-foreground">
              Drop-Point
            </a>
            <Link to={mapHref} className="inline-flex items-center gap-1.5 text-foreground transition-colors hover:text-[#155E63]">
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

      <main className="mx-auto max-w-[1360px] space-y-16 px-4 py-10 sm:py-14 lg:space-y-20 lg:px-8">
        {/* Section 1: Asymmetric Hero Bento (7 + 5) */}
        <section className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="space-y-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-medium text-muted-foreground">
              <MapPin className="h-3.5 w-3.5 text-[#155E63]" aria-hidden="true" />
              <span>Layanan daur ulang hiper-lokal · Kota Bandung</span>
            </div>

            <h1 className="font-display text-4xl font-extrabold leading-[1.1] tracking-tight text-foreground sm:text-5xl lg:text-[54px]">
              Setor limbah terpilah, ubah jadi Eco-Points.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Pesan penjemputan langsung ke rumah atau antar mandiri ke Drop-Point terdekat di Bandung. Setiap kilogram ditimbang transparan dan otomatis dikonversi menjadi saldo poin serta catatan reduksi CO₂e.
            </p>

            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
              <Button asChild size="lg" className="min-h-[48px] rounded-full px-7">
                <Link to={dashboardHref}>
                  <span>{user ? 'Masuk ke Dashboard' : 'Mulai Setor Limbah'}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="min-h-[48px] rounded-full px-6">
                <Link to={mapHref}>
                  <Compass className="h-4 w-4 text-[#155E63]" aria-hidden="true" />
                  <span>Jelajahi Peta Drop-Point</span>
                </Link>
              </Button>
            </div>

            <div className="grid grid-cols-3 gap-4 border-t border-border/80 pt-6 sm:max-w-lg">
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
                <p className="mt-0.5 text-xs text-muted-foreground">Kategori terpilah</p>
              </div>
              <div>
                <p className="font-display text-2xl font-bold text-foreground">2 Mode</p>
                <p className="mt-0.5 text-xs text-muted-foreground">Jemput &amp; Drop-Off</p>
              </div>
            </div>
          </div>

          {/* Interactive Product Simulator Card (Deep Charcoal #18181B) */}
          <div className="lg:col-span-5">
            <div className="ios-card dark-surface relative overflow-hidden border border-[#27272A] bg-primary p-6 text-white sm:p-7">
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
                    <p className="text-xs font-medium text-[#A1A1AA]">Simulasi langsung tarif Bandung</p>
                    <h2 className="mt-1 font-display text-xl font-bold text-white">
                      Hitung Estimasi Eco-Points
                    </h2>
                  </div>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#2E2E33] bg-[#222226] text-[#E4E4E7]">
                    <Scale className="h-[18px] w-[18px]" aria-hidden="true" />
                  </span>
                </div>

                {/* Live Category Selector Pills */}
                <div className="space-y-2">
                  <p className="text-xs font-medium text-[#A1A1AA]">Pilih jenis limbah</p>
                  {loading ? (
                    <div className="flex flex-wrap gap-2">
                      <Skeleton className="h-8 w-24 rounded-full bg-[#27272A]" />
                      <Skeleton className="h-8 w-28 rounded-full bg-[#27272A]" />
                      <Skeleton className="h-8 w-24 rounded-full bg-[#27272A]" />
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {categories.slice(0, 6).map((cat) => {
                        const active = selectedSimCategory?.id === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setSimCategoryId(cat.id)}
                            className={cn(
                              'rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors',
                              active
                                ? 'border-white bg-white text-[#18181B]'
                                : 'border-[#2E2E33] bg-[#222226] text-[#D4D4D8] hover:border-[#52525B] hover:text-white'
                            )}
                          >
                            {cat.name}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Weight Stepper */}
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

                {/* Live Result Output */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="ios-subcard border border-[#27272A] bg-[#202024] p-4">
                    <p className="text-[11px] text-[#A1A1AA]">Estimasi insentif</p>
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
        </section>

        {/* Section 2: 3-Step Workflow */}
        <section id="cara-kerja" className="scroll-mt-24 space-y-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Alur layanan EcoDrop</p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground sm:text-[30px]">
                Tiga langkah dari rumah hingga poin cair
              </h2>
            </div>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-card px-3 py-1.5 border border-border">
                <Truck className="h-3.5 w-3.5 text-[#155E63]" aria-hidden="true" />
                <span>Jemput Rumah</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-card px-3 py-1.5 border border-border">
                <QrCode className="h-3.5 w-3.5 text-[#155E63]" aria-hidden="true" />
                <span>Setor Mandiri QR</span>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {HOW_IT_WORKS.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.step}
                  className="ios-card flex flex-col justify-between border border-border bg-card p-6"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#E9F4F4] text-[#155E63]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="code-mono text-xs font-semibold text-muted-foreground">
                      {item.step}
                    </span>
                  </div>
                  <div className="mt-6">
                    <h3 className="font-display text-lg font-bold text-foreground">{item.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                      {item.description}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Section 3: Live Waste Category Tariffs */}
        <section id="tarif-limbah" className="scroll-mt-24 space-y-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Transparansi tarif real-time</p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground sm:text-[30px]">
                Kategori Limbah &amp; Nilai Insentif
              </h2>
            </div>
            <p className="max-w-sm text-xs text-muted-foreground sm:text-right">
              Tarif dikunci otomatis (snapshot) saat pesanan dibuat sehingga hasil timbangan selalu transparan.
            </p>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <Skeleton key={n} className="h-44 rounded-[30px]" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((cat) => (
                <article
                  key={cat.id}
                  className="ios-card flex flex-col justify-between border border-border bg-card p-6"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-display text-base font-bold text-foreground">{cat.name}</h3>
                      <span className="tabular-data shrink-0 rounded-full bg-[#E9F4F4] px-3 py-1 text-xs font-bold text-[#155E63]">
                        {formatPoints(cat.pointsPerKg)}/kg
                      </span>
                    </div>
                    {cat.description && (
                      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                        {cat.description}
                      </p>
                    )}
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-border/80 pt-3.5 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <Leaf className="h-3.5 w-3.5 text-[#155E63]" aria-hidden="true" />
                      <span>Reduksi karbon</span>
                    </span>
                    <span className="tabular-data font-semibold text-foreground">
                      {cat.co2FactorPerKg.toFixed(2)} kg CO₂e / kg
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Section 4: Live Bandung Drop-Points Preview */}
        <section id="drop-point" className="scroll-mt-24 space-y-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Jaringan titik setor · Kota Bandung</p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground sm:text-[30px]">
                Drop-Point Aktif di Sekitar Anda
              </h2>
            </div>
            <Button asChild variant="outline" className="w-full rounded-full sm:w-auto">
              <Link to={mapHref}>
                <Compass className="h-4 w-4 text-[#155E63]" aria-hidden="true" />
                <span>Buka Peta Interaktif</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <Skeleton key={n} className="h-44 rounded-[30px]" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {dropPoints.slice(0, 3).map((dp) => {
                const barColor =
                  dp.capacityStatus === 'FULL'
                    ? 'bg-[#9B2242]'
                    : dp.capacityStatus === 'NEAR_FULL'
                      ? 'bg-[#8A5A12]'
                      : 'bg-[#155E63]';

                return (
                  <article
                    key={dp.id}
                    className="ios-card flex flex-col justify-between border border-border bg-card p-6"
                  >
                    <div>
                      <h3 className="font-display text-base font-bold text-foreground">{dp.name}</h3>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                        {dp.address}
                      </p>
                      <p className="mt-2 text-xs font-medium text-foreground/80">
                        Jam operasional: {dp.operatingHours}
                      </p>
                    </div>

                    <div className="mt-5 space-y-1.5 border-t border-border/80 pt-3.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Okupansi saat ini</span>
                        <span className="tabular-data font-bold text-foreground">
                          {dp.occupancyPercent.toFixed(0)}%
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className={cn('h-full rounded-full transition-[width] duration-300', barColor)}
                          style={{ width: `${Math.min(dp.occupancyPercent, 100)}%` }}
                        />
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Section 5: Clean Closing CTA Band */}
        <section className="ios-card dark-surface relative overflow-hidden border border-[#27272A] bg-primary p-7 text-white sm:p-10">
          <svg
            aria-hidden="true"
            viewBox="0 0 600 220"
            fill="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
            preserveAspectRatio="xMaxYMid slice"
          >
            <circle cx="560" cy="110" r="95" stroke="#27272A" strokeWidth="1" />
            <circle cx="560" cy="110" r="165" stroke="#232327" strokeWidth="1" />
            <circle cx="560" cy="110" r="235" stroke="#1F1F23" strokeWidth="1" />
          </svg>

          <div className="relative z-10 flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-xl">
              <h2 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Siap mulai memilah limbah dari rumah?
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#A1A1AA]">
                Daftar gratis dalam satu menit, jadwalkan penjemputan atau setor mandiri ke Drop-Point Bandung, dan pantau dampak lingkungan Anda secara transparan.
              </p>
            </div>

            <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row">
              <Button
                asChild
                size="lg"
                className="min-h-[48px] rounded-full bg-white px-7 text-[#18181B] hover:bg-white/90"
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
                className="min-h-[48px] rounded-full border-[#3F3F46] bg-transparent px-6 text-white hover:bg-[#27272A] hover:text-white"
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
