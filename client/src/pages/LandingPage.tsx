import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Compass,
  Leaf,
  Minus,
  Plus,
  QrCode,
  Scale,
  Truck,
  Wallet,
} from 'lucide-react';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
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

function createLandingPinIcon(status: DropPoint['capacityStatus'], isActive = false) {
  const fill =
    status === 'FULL' ? '#9B2242' : status === 'NEAR_FULL' ? '#8A5A12' : '#155E63';
  const halo =
    status === 'FULL'
      ? 'rgba(155,34,66,0.26)'
      : status === 'NEAR_FULL'
        ? 'rgba(138,90,18,0.26)'
        : 'rgba(21,94,99,0.26)';
  const size = isActive ? 30 : 22;
  const shadow = isActive
    ? `0 0 0 7px ${halo}, 0 6px 16px rgba(24,24,27,0.35)`
    : '0 4px 12px rgba(24,24,27,0.3)';
  const innerDot = isActive
    ? '<span style="width:8px;height:8px;border-radius:9999px;background:#FFFFFF;display:block;"></span>'
    : '';

  return L.divIcon({
    className: 'custom-dp-marker',
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${fill};border:3px solid #FFFFFF;box-shadow:${shadow};display:flex;align-items:center;justify-content:center;transition:transform 150ms ease-out;">${innerDot}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -(size / 2 + 4)],
  });
}

function MapFocusController({ target }: { target: DropPoint | null }) {
  const map = useMap();
  useEffect(() => {
    if (!target) return;
    map.flyTo([target.lat, target.lng], 14, { duration: 0.65 });
  }, [map, target]);
  return null;
}

function getCapacityBadge(status: DropPoint['capacityStatus']) {
  if (status === 'FULL') {
    return {
      label: 'Penuh',
      badgeClass: 'bg-[#FBF0F3] text-[#9B2242]',
      barClass: 'bg-[#9B2242]',
    };
  }
  if (status === 'NEAR_FULL') {
    return {
      label: 'Hampir penuh',
      badgeClass: 'bg-[#FDF6E9] text-[#8A5A12]',
      barClass: 'bg-[#8A5A12]',
    };
  }
  return {
    label: 'Tersedia',
    badgeClass: 'bg-[#E9F4F4] text-[#155E63]',
    barClass: 'bg-[#155E63]',
  };
}

const NAV_SECTIONS = [
  { id: 'cara-kerja', label: 'Cara Kerja' },
  { id: 'tarif-simulasi', label: 'Tarif & Simulasi' },
  { id: 'jaringan-bandung', label: 'Peta Publik' },
] as const;

type NavSectionId = (typeof NAV_SECTIONS)[number]['id'];

export function LandingPage() {
  const user = useAuthStore((s) => s.user);
  const [categories, setCategories] = useState<WasteCategory[]>([]);
  const [dropPoints, setDropPoints] = useState<DropPoint[]>([]);
  const [loading, setLoading] = useState(true);

  const [simCategoryId, setSimCategoryId] = useState('');
  const [simWeightKg, setSimWeightKg] = useState(5);
  const [selectedDropPointId, setSelectedDropPointId] = useState<string | null>(null);
  const [stepMode, setStepMode] = useState<'pickup' | 'dropoff'>('pickup');
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState<NavSectionId | null>(null);
  const markerRefs = useRef<Record<string, L.Marker | null>>({});

  useEffect(() => {
    if (!selectedDropPointId) return;
    const marker = markerRefs.current[selectedDropPointId];
    if (marker) {
      marker.openPopup();
    }
  }, [selectedDropPointId]);

  useEffect(() => {
    const targets = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));
    if (targets.length === 0) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      for (const el of targets) el.setAttribute('data-reveal', 'visible');
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.setAttribute('data-reveal', 'visible');
            observer.unobserve(entry.target);
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
    );

    for (const el of targets) observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 12);
      if (y < 160) {
        setActiveSection(null);
      }
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const sectionEls = NAV_SECTIONS.map((s) => document.getElementById(s.id)).filter(
      (el): el is HTMLElement => Boolean(el)
    );
    if (sectionEls.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (window.scrollY < 160) {
          setActiveSection(null);
          return;
        }
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveSection(visible[0].target.id as NavSectionId);
        }
      },
      { rootMargin: '-25% 0px -45% 0px', threshold: [0.1, 0.3, 0.6] }
    );

    for (const el of sectionEls) observer.observe(el);
    return () => observer.disconnect();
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

  const selectedDropPoint = useMemo(
    () => dropPoints.find((dp) => dp.id === selectedDropPointId) ?? null,
    [dropPoints, selectedDropPointId]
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
          <Link
            to="/"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="inline-flex items-center"
          >
            <EcoDropLogo size="md" />
          </Link>

          <nav
            aria-label="Navigasi Utama"
            className="hidden h-full items-center gap-1 md:flex"
          >
            {NAV_SECTIONS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={() => setActiveSection(item.id)}
                  className={cn(
                    'relative inline-flex h-full items-center px-4 text-sm transition-colors duration-150',
                    isActive
                      ? 'font-semibold text-foreground after:absolute after:inset-x-3 after:bottom-0 after:h-[2px] after:rounded-full after:bg-foreground'
                      : 'font-medium text-muted-foreground hover:text-foreground'
                  )}
                >
                  {item.label}
                </a>
              );
            })}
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
                <Button asChild variant="outline" size="sm" className="rounded-full bg-card px-5">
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
        {/* BAND 1: Full-Viewport Editorial Top Split + Panoramic Visual Canvas (100svh - 4rem header) */}
        <section
          id="beranda"
          className="animate-page-enter flex min-h-[calc(100svh-4rem)] scroll-mt-16 items-center bg-background py-5 sm:py-7 lg:py-8"
        >
          <div className="mx-auto flex w-full max-w-[1360px] flex-col gap-6 px-4 sm:gap-8 lg:gap-9 lg:px-8">
            {/* Top Row: Asymmetric Editorial Split (Headline left, equal-height copy & CTAs right) */}
            <div className="grid grid-cols-1 items-stretch gap-5 sm:gap-6 lg:grid-cols-12 lg:gap-10">
              <div className="flex items-center lg:col-span-7">
                <h1 className="font-display text-[32px] font-extrabold leading-[1.08] tracking-tight text-foreground sm:text-5xl xl:text-[58px] xl:leading-[1.04]">
                  Setor limbah terpilah, ubah jadi{' '}
                  <span className="text-[#155E63]">Eco-Points.</span>
                </h1>
              </div>

              <div className="flex flex-col justify-between gap-5 lg:col-span-5">
                <p className="text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
                  Jemput ke rumah atau antar ke Drop-Point Bandung. Timbangan transparan, poin dan catatan CO₂e masuk otomatis.
                </p>

                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3">
                  <Button
                    asChild
                    size="lg"
                    className="min-h-[48px] w-full rounded-full px-7 text-sm sm:w-auto"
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
                    className="min-h-[48px] w-full rounded-full bg-card px-6 text-sm sm:w-auto"
                  >
                    <a href="#jaringan-bandung">
                      <Compass className="h-4 w-4 text-[#155E63]" aria-hidden="true" />
                      <span>Lihat Peta Bandung</span>
                    </a>
                  </Button>
                </div>
              </div>
            </div>

            {/* Bottom Row: Full-Width Ultra-Wide 21:9 Urban Bandung Illustration Stage */}
            <div className="ios-card overflow-hidden border border-border/75 bg-[#F7F6F2] shadow-[0_1px_2px_rgba(24,24,27,0.03)]">
              <img
                src="/hero-ecodrop-wide.jpg"
                alt="Ilustrasi vektor Drop-Point daur ulang dan armada van operasional EcoDrop di jalanan urban Kota Bandung"
                className="aspect-[16/9] w-full object-cover object-bottom sm:aspect-[21/9] lg:h-[min(56svh,490px)] lg:aspect-auto"
              />
            </div>
          </div>
        </section>

        {/* BAND 2: Full-Bleed Pure White — 3-Column Visual-Top Bento Showcase */}
        <section
          id="cara-kerja"
          className="scroll-mt-16 bg-card py-16 sm:py-20 lg:py-24"
        >
          <div className="mx-auto max-w-[1360px] space-y-10 px-4 lg:space-y-12 lg:px-8">
            <div data-reveal="" className="grid grid-cols-1 items-end gap-4 lg:grid-cols-12 lg:gap-10">
              <div className="lg:col-span-7">
                <p className="text-sm font-semibold text-[#155E63]">Cara kerja</p>
                <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                  Dari setor sampai saldo masuk.
                </h2>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground lg:col-span-5">
                Tiga tahap tercatat otomatis dari penjadwalan hingga saldo poin dan jejak karbon masuk ke akun Anda.
              </p>
            </div>

            <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-3">
              {/* Step 01: Interactive Mode Switcher inside locked 164px Visual Stage */}
              <article
                data-reveal=""
                style={{ '--reveal-delay': '40ms' } as React.CSSProperties}
                className="ios-card flex flex-col gap-5 bg-background p-6"
              >
                <div className="ios-subcard flex h-[168px] flex-col justify-between bg-card p-4">
                  <div
                    role="tablist"
                    aria-label="Mode penyetoran"
                    className="grid grid-cols-2 rounded-full bg-background p-1"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={stepMode === 'pickup'}
                      onClick={() => setStepMode('pickup')}
                      className={cn(
                        'inline-flex h-9 items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-colors',
                        stepMode === 'pickup'
                          ? 'bg-[#18181B] text-white'
                          : 'text-muted-foreground hover:text-foreground'
                      )}
                    >
                      <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Jemput</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={stepMode === 'dropoff'}
                      onClick={() => setStepMode('dropoff')}
                      className={cn(
                        'inline-flex h-9 items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-colors',
                        stepMode === 'dropoff'
                          ? 'bg-[#18181B] text-white'
                          : 'text-muted-foreground hover:text-foreground'
                      )}
                    >
                      <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Mandiri QR</span>
                    </button>
                  </div>

                  <div className="grid">
                    <div
                      aria-hidden={stepMode !== 'pickup'}
                      className={cn(
                        'col-start-1 row-start-1 grid grid-cols-3 gap-1.5',
                        stepMode !== 'pickup' && 'invisible pointer-events-none select-none'
                      )}
                    >
                      {(
                        [
                          { id: 'pagi', label: 'Pagi', hours: '08:00-12:00' },
                          { id: 'siang', label: 'Siang', hours: '12:00-15:00' },
                          { id: 'sore', label: 'Sore', hours: '15:00-18:00' },
                        ] as const
                      ).map((slot) => (
                        <div
                          key={slot.id}
                          className="flex h-[68px] flex-col justify-center rounded-[14px] bg-background px-2.5"
                        >
                          <p className="text-xs font-bold text-foreground">{slot.label}</p>
                          <p className="tabular-data mt-0.5 whitespace-nowrap text-[10.5px] text-muted-foreground">
                            {slot.hours}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div
                      aria-hidden={stepMode !== 'dropoff'}
                      className={cn(
                        'col-start-1 row-start-1 flex h-[68px] items-center justify-between gap-3 rounded-[14px] bg-background px-3.5',
                        stepMode !== 'dropoff' && 'invisible pointer-events-none select-none'
                      )}
                    >
                      <div className="min-w-0">
                        <p className="code-mono text-sm font-bold text-foreground">ECO-DROP-BDG</p>
                        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                          Pindai di Drop-Point aktif
                        </p>
                      </div>
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#E9F4F4] text-[#155E63]">
                        <QrCode className="h-5 w-5" aria-hidden="true" />
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <span className="tabular-data font-display text-3xl font-extrabold leading-none tracking-tight text-[#155E63]">
                    01
                  </span>
                  <h3 className="mt-2.5 font-display text-lg font-bold tracking-tight text-foreground">
                    Pilih cara setor
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    Jadwalkan jemput ke rumah sesuai slot waktu atau antar mandiri memakai tiket QR.
                  </p>
                </div>
              </article>

              {/* Step 02: On-Site Weighing Verification inside locked 164px Visual Stage */}
              <article
                data-reveal=""
                style={{ '--reveal-delay': '110ms' } as React.CSSProperties}
                className="ios-card flex flex-col gap-5 bg-background p-6"
              >
                <div className="ios-subcard flex h-[168px] flex-col justify-between bg-card p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-muted-foreground">
                      Timbangan lapangan
                    </span>
                    <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#E9F4F4] text-[#155E63]">
                      <Scale className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-[14px] bg-background px-3 py-2">
                      <p className="text-[11px] text-muted-foreground">Estimasi</p>
                      <p className="tabular-data font-display text-base font-bold text-foreground">
                        5,0 kg
                      </p>
                    </div>
                    <div className="rounded-[14px] bg-[#E9F4F4] px-3 py-2">
                      <p className="text-[11px] text-[#155E63]">Aktual</p>
                      <p className="tabular-data font-display text-base font-bold text-[#155E63]">
                        5,2 kg
                      </p>
                    </div>
                  </div>

                  <p className="text-[11px] font-medium text-muted-foreground">
                    Tarif terkunci · Selisih &gt;20% wajib catatan kurir
                  </p>
                </div>

                <div>
                  <span className="tabular-data font-display text-3xl font-extrabold leading-none tracking-tight text-[#155E63]">
                    02
                  </span>
                  <h3 className="mt-2.5 font-display text-lg font-bold tracking-tight text-foreground">
                    Timbang transparan di tempat
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    Kurir menimbang tiap kategori di hadapan Anda dengan tarif snapshot yang terkunci.
                  </p>
                </div>
              </article>

              {/* Step 03: Automated Wallet & CO2e Output inside locked 164px Visual Stage */}
              <article
                data-reveal=""
                style={{ '--reveal-delay': '180ms' } as React.CSSProperties}
                className="ios-card flex flex-col gap-5 bg-background p-6"
              >
                <div className="ios-subcard flex h-[168px] flex-col justify-between bg-card p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] text-muted-foreground">Eco-Wallet</p>
                      <p className="tabular-data font-display text-lg font-extrabold text-foreground">
                        +1.300 PTS
                      </p>
                    </div>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-background text-foreground">
                      <Wallet className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </div>

                  <div className="h-px bg-border/70" />

                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] text-muted-foreground">Jejak CO₂e</p>
                      <p className="tabular-data font-display text-lg font-extrabold text-[#155E63]">
                        12,4 kg CO₂e
                      </p>
                    </div>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-[#E9F4F4] text-[#155E63]">
                      <Leaf className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </div>
                </div>

                <div>
                  <span className="tabular-data font-display text-3xl font-extrabold leading-none tracking-tight text-[#155E63]">
                    03
                  </span>
                  <h3 className="mt-2.5 font-display text-lg font-bold tracking-tight text-foreground">
                    Poin &amp; jejak CO₂e otomatis
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    Saldo langsung masuk untuk ditukar reward atau dicairkan ke e-wallet dan rekening bank.
                  </p>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* BAND 3: Warm Paper — Aligned Bento Tariff Ledger (7) + Interactive Simulator (5) */}
        <section
          id="tarif-simulasi"
          className="scroll-mt-16 bg-background py-16 sm:py-20 lg:py-24"
        >
          <div className="mx-auto max-w-[1360px] space-y-10 px-4 lg:space-y-12 lg:px-8">
            <div data-reveal="" className="grid grid-cols-1 items-end gap-4 lg:grid-cols-12 lg:gap-10">
              <div className="lg:col-span-7">
                <p className="text-sm font-semibold text-[#155E63]">Tarif &amp; simulasi</p>
                <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                  Tarif per kilogram, terkunci saat booking.
                </h2>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground lg:col-span-5">
                Pilih kategori limbah dan atur perkiraan berat untuk melihat simulasi Eco-Points serta reduksi CO₂e.
              </p>
            </div>

            <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
              {/* Left 7 cols: Pure White Bento Tariff List (zero colliding dividers, uniform p-6 / gap-5) */}
              <div
                data-reveal=""
                style={{ '--reveal-delay': '40ms' } as React.CSSProperties}
                className="ios-card flex flex-col gap-5 bg-card p-6 lg:col-span-7"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-bold tracking-tight text-foreground">
                      Kategori Limbah Aktif
                    </h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Klik salah satu kategori untuk menghitung estimasi
                    </p>
                  </div>
                  <span className="tabular-data shrink-0 whitespace-nowrap rounded-full bg-background px-3 py-1 text-xs font-semibold text-foreground">
                    {loading ? '-' : `${categories.length} kategori`}
                  </span>
                </div>

                {loading ? (
                  <div className="flex flex-1 flex-col gap-2.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Skeleton key={n} className="ios-subcard h-[70px] w-full" />
                    ))}
                  </div>
                ) : categories.length === 0 ? (
                  <div className="ios-subcard flex flex-1 items-center justify-center bg-background p-8 text-center text-sm text-muted-foreground">
                    Daftar kategori limbah belum tersedia saat ini.
                  </div>
                ) : (
                  <div className="flex flex-1 flex-col gap-2.5">
                    {categories.map((cat) => {
                      const isSelected = selectedSimCategory?.id === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => setSimCategoryId(cat.id)}
                          className={cn(
                            'ios-subcard flex min-h-[70px] w-full flex-1 items-center justify-between gap-4 px-4 py-3.5 text-left transition-[background-color,box-shadow,transform] duration-150 active:scale-[0.99]',
                            isSelected
                              ? 'bg-[#E9F4F4] ring-1 ring-inset ring-[#155E63]/25'
                              : 'bg-background hover:bg-muted'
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
                            <p className="tabular-data mt-0.5 text-[11px] text-muted-foreground">
                              {cat.co2FactorPerKg.toFixed(2)} kg CO₂e
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Right 5 cols: Single Dark Anchor Simulator Panel (matte #18181B, uniform p-6 / gap-5) */}
              <div
                data-reveal=""
                style={{ '--reveal-delay': '110ms' } as React.CSSProperties}
                className="ios-card dark-surface flex flex-col gap-5 bg-[#18181B] p-6 text-white lg:col-span-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[#94D2D6]">Simulasi setoran</p>
                    <h3 className="mt-1 font-display text-xl font-bold tracking-tight text-white">
                      Estimasi Eco-Points
                    </h3>
                  </div>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-white/10 text-white">
                    <Scale className="h-5 w-5" aria-hidden="true" />
                  </span>
                </div>

                {/* Uniform 12px (gap-3) vertical & horizontal subcard Bento grid */}
                <div className="flex flex-1 flex-col gap-3">
                  {/* Selected Category + Rate Summary */}
                  <div className="ios-subcard flex items-center justify-between gap-3 bg-white/[0.07] p-4">
                    <div className="min-w-0">
                      <p className="text-xs text-zinc-400">Kategori dipilih</p>
                      <p className="mt-0.5 truncate font-display text-base font-bold text-white">
                        {selectedSimCategory?.name ?? 'Pilih kategori di daftar'}
                      </p>
                    </div>
                    {selectedSimCategory && (
                      <span className="tabular-data shrink-0 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#94D2D6]">
                        {selectedSimCategory.pointsPerKg} PTS/kg
                      </span>
                    )}
                  </div>

                  {/* Tactile Weight Stepper + 1-Tap Presets (sm = h-9 / 36px) */}
                  <div className="ios-subcard space-y-3 bg-white/[0.07] p-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-400">Perkiraan berat</span>
                      {selectedSimCategory && (
                        <span className="tabular-data text-zinc-300">
                          {simWeightKg} kg × {selectedSimCategory.pointsPerKg} PTS
                        </span>
                      )}
                    </div>

                    <div className="flex h-12 items-center justify-between rounded-full bg-[#18181B] p-1.5">
                      <button
                        type="button"
                        onClick={() => setSimWeightKg((w) => Math.max(1, w - 1))}
                        disabled={simWeightKg <= 1}
                        aria-label="Kurangi berat simulasi"
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white transition-[transform,background-color] duration-150 hover:bg-white/20 active:scale-[0.95] disabled:opacity-35"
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
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#18181B] transition-[transform,background-color] duration-150 hover:bg-background active:scale-[0.95] disabled:opacity-35"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="grid grid-cols-4 gap-2">
                      {[2, 5, 10, 20].map((preset) => {
                        const active = simWeightKg === preset;
                        return (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setSimWeightKg(preset)}
                            className={cn(
                              'tabular-data inline-flex h-9 items-center justify-center rounded-full px-2 text-xs font-semibold transition-[transform,background-color,color] duration-150 active:scale-[0.96]',
                              active
                                ? 'bg-white text-[#18181B]'
                                : 'bg-white/[0.06] text-zinc-300 hover:bg-white/[0.12] hover:text-white'
                            )}
                          >
                            {preset} kg
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Live Calculation Output — flex-1 so height aligns cleanly with left tariff card */}
                  <div className="grid flex-1 grid-cols-2 gap-3">
                    <div className="ios-subcard flex min-w-0 flex-col justify-center bg-white/[0.07] p-4">
                      <p className="text-xs text-zinc-400">Estimasi poin</p>
                      <p className="tabular-data mt-1 whitespace-nowrap font-display text-lg font-extrabold tracking-tight text-white sm:text-2xl">
                        +{formatPoints(simPoints)}
                      </p>
                    </div>
                    <div className="ios-subcard flex min-w-0 flex-col justify-center bg-white/[0.07] p-4">
                      <p className="text-xs text-zinc-400">CO₂e dicegah</p>
                      <p className="tabular-data mt-1 whitespace-nowrap font-display text-lg font-extrabold tracking-tight text-[#94D2D6] sm:text-2xl">
                        {simCo2.toFixed(1)} kg
                      </p>
                    </div>
                  </div>
                </div>

                <Button
                  asChild
                  variant="inverse"
                  size="lg"
                  className="w-full justify-between px-6"
                >
                  <Link to={user ? '/orders/new' : '/register'}>
                    <span>{user ? 'Buat Pesanan Sekarang' : 'Daftar & Mulai Setor'}</span>
                    <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </section>

        {/* BAND 4: Full-Bleed Pure White — Interactive Bento Drop-Point Directory (5) + Direct Squircle Map (7) */}
        <section
          id="jaringan-bandung"
          className="scroll-mt-16 bg-card py-16 sm:py-20 lg:py-24"
        >
          <div className="mx-auto max-w-[1360px] space-y-10 px-4 lg:space-y-12 lg:px-8">
            <div data-reveal="" className="grid grid-cols-1 items-end gap-4 lg:grid-cols-12 lg:gap-10">
              <div className="lg:col-span-7">
                <p className="text-sm font-semibold text-[#155E63]">Peta publik</p>
                <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                  Cek kapasitas Drop-Point Bandung secara langsung.
                </h2>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground lg:col-span-5">
                Klik salah satu Drop-Point untuk melihat posisinya di peta, jam operasional, dan sisa kapasitas sebelum berangkat.
              </p>
            </div>

            <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
              {/* Left 5 cols: Warm Paper Bento Directory Card (uniform p-6 / gap-5) */}
              <div
                data-reveal=""
                style={{ '--reveal-delay': '40ms' } as React.CSSProperties}
                className="ios-card flex flex-col gap-5 bg-background p-6 lg:col-span-5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-bold tracking-tight text-foreground">
                      Drop-Point Aktif
                    </h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Pilih lokasi untuk memfokuskan peta
                    </p>
                  </div>
                  <span className="tabular-data shrink-0 whitespace-nowrap rounded-full bg-card px-3 py-1 text-xs font-semibold text-foreground">
                    {loading ? '-' : `${dropPoints.length} titik`}
                  </span>
                </div>

                {loading ? (
                  <div className="flex flex-1 flex-col gap-2.5">
                    {[1, 2, 3, 4].map((n) => (
                      <Skeleton key={n} className="ios-subcard h-[94px] w-full" />
                    ))}
                  </div>
                ) : dropPoints.length === 0 ? (
                  <div className="ios-subcard flex flex-1 items-center justify-center bg-card p-8 text-center text-sm text-muted-foreground">
                    Belum ada Drop-Point yang beroperasi saat ini.
                  </div>
                ) : (
                  <div className="flex flex-1 flex-col gap-2.5">
                    {dropPoints.slice(0, 4).map((dp) => {
                      const status = getCapacityBadge(dp.capacityStatus);
                      const isSelected = selectedDropPointId === dp.id;
                      return (
                        <button
                          key={dp.id}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => setSelectedDropPointId(dp.id)}
                          className={cn(
                            'ios-subcard flex flex-1 flex-col justify-between gap-2.5 p-4 text-left transition-[background-color,box-shadow,transform] duration-150 active:scale-[0.99]',
                            isSelected
                              ? 'bg-[#E9F4F4] ring-1 ring-inset ring-[#155E63]/25'
                              : 'bg-card hover:bg-muted/60'
                          )}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="truncate font-display text-sm font-bold text-foreground">
                                {dp.name}
                              </p>
                              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                {dp.address}
                              </p>
                            </div>
                            <span
                              className={cn(
                                'shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                                status.badgeClass
                              )}
                            >
                              {status.label}
                            </span>
                          </div>

                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                              <span>Operasional {dp.operatingHours}</span>
                              <span className="tabular-data font-semibold text-foreground">
                                Terisi {Math.round(dp.occupancyPercent)}%
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                              <div
                                className={cn(
                                  'h-full rounded-full transition-[width] duration-300',
                                  status.barClass
                                )}
                                style={{ width: `${Math.min(dp.occupancyPercent, 100)}%` }}
                              />
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                <Button
                  asChild
                  variant="default"
                  size="lg"
                  className="w-full justify-between px-6"
                >
                  <Link to={mapHref}>
                    <span className="inline-flex items-center gap-2">
                      <Compass className="h-4 w-4 text-[#94D2D6]" aria-hidden="true" />
                      <span>Buka Peta Layar Penuh</span>
                    </span>
                    <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </Link>
                </Button>
              </div>

              {/* Right 7 cols: Direct Single Squircle Map Container (zero extra outer wrapper) */}
              <div
                data-reveal=""
                style={{ '--reveal-delay': '110ms' } as React.CSSProperties}
                className="ios-card relative h-[380px] overflow-hidden border border-border/80 bg-[#EFECE7] lg:col-span-7 lg:h-auto lg:min-h-[520px]"
              >
                <MapContainer center={BANDUNG_CENTER} zoom={12} className="h-full w-full">
                  <TileLayer
                    attribution="&copy; OpenStreetMap contributors"
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  <MapFocusController target={selectedDropPoint} />
                  {dropPoints.map((dp) => {
                    const status = getCapacityBadge(dp.capacityStatus);
                    const isSelected = selectedDropPointId === dp.id;
                    return (
                      <Marker
                        key={dp.id}
                        ref={(instance) => {
                          markerRefs.current[dp.id] = instance;
                        }}
                        position={[dp.lat, dp.lng]}
                        zIndexOffset={isSelected ? 1000 : 0}
                        icon={createLandingPinIcon(dp.capacityStatus, isSelected)}
                        eventHandlers={{
                          click: () => setSelectedDropPointId(dp.id),
                        }}
                      >
                        <Popup>
                          <div className="space-y-2.5 pr-4">
                            <div className="space-y-1">
                              <span
                                className={cn(
                                  'inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold',
                                  status.badgeClass
                                )}
                              >
                                {status.label}
                              </span>
                              <p className="font-display text-sm font-bold leading-snug text-foreground">
                                {dp.name}
                              </p>
                              <p className="text-[11px] leading-relaxed text-muted-foreground">
                                {dp.address}
                              </p>
                            </div>

                            <div className="space-y-1.5 border-t border-border/70 pt-2">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-muted-foreground">{dp.operatingHours}</span>
                                <span className="tabular-data font-bold text-[#155E63]">
                                  {Math.round(dp.occupancyPercent)}%
                                </span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                <div
                                  className={cn('h-full rounded-full', status.barClass)}
                                  style={{ width: `${Math.min(dp.occupancyPercent, 100)}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        </Popup>
                      </Marker>
                    );
                  })}
                </MapContainer>
              </div>
            </div>
          </div>
        </section>

        {/* BAND 5: Full-Bleed Deep Charcoal Finale — Contained Deep Petrol Brand CTA Card + Dark Editorial Footer */}
        <section className="dark-surface bg-[#18181B] pt-16 pb-10 text-white sm:pt-20 sm:pb-12">
          <div className="mx-auto max-w-[1360px] px-4 lg:px-8">
            <div
              data-reveal=""
              className="ios-card grid grid-cols-1 items-center gap-8 bg-[#155E63] p-8 text-white sm:p-10 lg:grid-cols-12 lg:gap-10 lg:p-12"
            >
              <div className="lg:col-span-7">
                <p className="text-sm font-semibold text-white/80">Mulai dari rumah</p>
                <h2 className="mt-2.5 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                  Jadwalkan setor pertama Anda hari ini.
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/80">
                  Buat akun warga gratis, pilih Jemput Rumah atau Setor Mandiri QR, dan pantau saldo Eco-Points beserta catatan CO₂e dari satu tempat.
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row lg:col-span-5 lg:justify-end">
                <Button
                  asChild
                  variant="inverse"
                  size="lg"
                  className="min-h-[50px] w-full px-7 sm:w-auto"
                >
                  <Link to={dashboardHref}>
                    <span>{user ? 'Buka Dashboard' : 'Buat Akun Warga'}</span>
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="min-h-[50px] w-full border-white/30 bg-transparent px-6 text-white hover:border-white/50 hover:bg-white/10 hover:text-white sm:w-auto"
                >
                  <Link to={mapHref}>
                    <span>Buka Peta Publik</span>
                    <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </div>

            <footer className="mt-10 flex flex-col justify-between gap-6 border-t border-white/10 pt-8 text-xs text-zinc-400 sm:flex-row sm:items-center">
              <EcoDropLogo variant="inverted" size="sm" />

              <nav aria-label="Navigasi Footer" className="flex flex-wrap items-center gap-x-6 gap-y-2">
                <a href="#cara-kerja" className="py-1 transition-colors hover:text-white">
                  Cara Kerja
                </a>
                <a href="#tarif-simulasi" className="py-1 transition-colors hover:text-white">
                  Tarif &amp; Simulasi
                </a>
                <Link to={mapHref} className="py-1 transition-colors hover:text-white">
                  Peta Publik
                </Link>
                {!user && (
                  <>
                    <Link to="/login" className="py-1 transition-colors hover:text-white">
                      Masuk
                    </Link>
                    <Link to="/register" className="py-1 font-semibold text-white transition-colors hover:text-[#94D2D6]">
                      Daftar
                    </Link>
                  </>
                )}
              </nav>
            </footer>
          </div>
        </section>
      </main>
    </div>
  );
}
