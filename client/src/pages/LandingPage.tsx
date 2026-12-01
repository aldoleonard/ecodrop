import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  Check,
  ChevronDown,
  Compass,
  Flame,
  Leaf,
  MapPin,
  Minus,
  PackageCheck,
  Plus,
  QrCode,
  Scale,
  Sprout,
  Truck,
  Wallet,
} from 'lucide-react';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { Link } from 'react-router-dom';
import { TierEmblem } from '@/components/gamification/GamificationArtwork';
import { EcoDropLogo } from '@/components/shared/EcoDropLogo';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/lib/api';
import { cn, formatKg } from '@/lib/utils';
import { getHomePathForRole, useAuthStore } from '@/stores/auth.store';
import { ApiSuccessResponse } from '@/types/auth';
import { DropPoint, WasteCategory } from '@/types/spatial';

const BANDUNG_CENTER: [number, number] = [-6.9147, 107.6098];

function createLandingPinIcon(status: DropPoint['capacityStatus'], isActive = false) {
  const fill =
    status === 'FULL' ? '#8F1D36' : status === 'NEAR_FULL' ? '#7C4106' : '#177A52';
  const halo =
    status === 'FULL'
      ? 'rgba(143,29,54,0.22)'
      : status === 'NEAR_FULL'
        ? 'rgba(124,65,6,0.22)'
        : 'rgba(23,122,82,0.24)';
  const size = isActive ? 30 : 22;
  const shadow = isActive
    ? `0 0 0 7px ${halo}, 0 6px 16px rgba(18,23,20,0.24)`
    : '0 4px 12px rgba(18,23,20,0.18)';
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
      badgeClass: 'bg-[#FDE8EC] text-[#8F1D36]',
      barClass: 'bg-[#8F1D36]',
    };
  }
  if (status === 'NEAR_FULL') {
    return {
      label: 'Hampir penuh',
      badgeClass: 'bg-[#FDF0DC] text-[#7C4106]',
      barClass: 'bg-[#7C4106]',
    };
  }
  return {
    label: 'Tersedia',
    badgeClass: 'bg-primary-soft text-tertiary',
    barClass: 'bg-primary',
  };
}

const NAV_SECTIONS = [
  { id: 'keunggulan', label: 'Keunggulan' },
  { id: 'cara-kerja', label: 'Cara Kerja' },
  { id: 'tarif-simulasi', label: 'Tarif & Simulasi' },
  { id: 'jaringan-bandung', label: 'Peta Hub' },
  { id: 'faq', label: 'FAQ' },
] as const;

type NavSectionId = (typeof NAV_SECTIONS)[number]['id'];

const ECO_TIER_DATA = [
  {
    id: 'perintis',
    name: 'Perintis',
    minKg: '0 kg',
    bonus: 'Tarif Dasar',
    progress: 25,
    icon: Sprout,
    perk: 'Akses penuh layanan jemput rumah, setor mandiri QR, dan katalog reward.',
  },
  {
    id: 'kontributor',
    name: 'Kontributor',
    minKg: '10 kg',
    bonus: '+5% Eco-Points',
    progress: 50,
    icon: Leaf,
    perk: 'Bonus poin +5% otomatis di setiap setoran terverifikasi dan lencana Kontributor.',
  },
  {
    id: 'penggerak',
    name: 'Penggerak',
    minKg: '30 kg',
    bonus: '+10% Eco-Points',
    progress: 75,
    icon: Flame,
    perk: 'Bonus poin +10% otomatis, prioritas leaderboard bulanan, dan lencana Penggerak.',
  },
  {
    id: 'pelopor',
    name: 'Pelopor Bandung',
    minKg: '75 kg',
    bonus: '+15% Eco-Points',
    progress: 100,
    icon: Award,
    perk: 'Bonus maksimal +15% tiap setoran dan tanda Pelopor Bandung di profil publik.',
  },
] as const;

const FAQ_ITEMS = [
  {
    q: 'Apakah layanan jemput rumah EcoDrop dikenakan biaya?',
    a: 'Tidak ada biaya jemput tersembunyi. Anda cukup memilah limbah sesuai kategori dan memilih slot waktu pagi, siang, atau sore di area layanan Kota Bandung.',
  },
  {
    q: 'Bagaimana jika berat aktual berbeda dengan estimasi saat booking?',
    a: 'Kurir menimbang langsung di hadapan Anda memakai timbangan digital. Tarif per kilogram tetap terkunci sesuai saat booking, dan selisih di atas 20% wajib dilengkapi catatan kurir.',
  },
  {
    q: 'Ke mana saja Eco-Points dapat dicairkan atau ditukar?',
    a: 'Setiap 1 Eco-Point bernilai Rp 100. Saldo di Eco-Wallet bisa ditukar ke katalog reward ramah lingkungan atau dicairkan ke GoPay, OVO, DANA, maupun rekening bank.',
  },
  {
    q: 'Apa bedanya Jemput Rumah dan Setor Mandiri QR?',
    a: 'Jemput Rumah dijadwalkan agar kurir datang ke alamat Anda. Setor Mandiri QR memberi tiket kode ECO-XXXX yang bisa langsung Anda antar dan pindai di Drop-Point aktif terdekat.',
  },
  {
    q: 'Apa keuntungan naik tingkat Eco-Tier warga?',
    a: 'Semakin banyak total berat limbah terverifikasi yang Anda setor, akun Anda otomatis naik dari Perintis ke Kontributor (+5% PTS), Penggerak (+10% PTS), hingga Pelopor Bandung (+15% PTS).',
  },
];

export function LandingPage() {
  const user = useAuthStore((s) => s.user);
  const [categories, setCategories] = useState<WasteCategory[]>([]);
  const [dropPoints, setDropPoints] = useState<DropPoint[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedTierIdx, setSelectedTierIdx] = useState(2);
  const [stepMode, setStepMode] = useState<'pickup' | 'dropoff'>('pickup');
  const [simCategoryId, setSimCategoryId] = useState('');
  const [simWeightKg, setSimWeightKg] = useState(5);
  const [selectedDropPointId, setSelectedDropPointId] = useState<string | null>(null);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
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

  /* Lightweight GPU composite-only scroll reveal observer (transform + opacity only) */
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
      { rootMargin: '0px 0px -6% 0px', threshold: 0.08 }
    );

    for (const el of targets) observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 16);
      if (y < 160) setActiveSection(null);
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

  const activeTier = ECO_TIER_DATA[selectedTierIdx];

  const simPoints = selectedSimCategory
    ? Math.round(simWeightKg * selectedSimCategory.pointsPerKg)
    : 0;
  const simRupiah = simPoints * 100;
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
      {/* Clean Modern Header with Tactile Soft-Square Buttons */}
      <header
        className={cn(
          'fixed inset-x-0 top-0 z-40 h-[72px] bg-card transition-[border-color] duration-200',
          scrolled ? 'border-b border-border' : 'border-b border-transparent'
        )}
      >
        <div className="mx-auto flex h-full max-w-[1320px] items-center justify-between gap-2 px-4 sm:px-5 lg:gap-4 lg:px-8">
          <Link
            to="/"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="inline-flex shrink-0 items-center"
          >
            <EcoDropLogo size="md" />
          </Link>

          <nav
            aria-label="Navigasi Utama"
            className="hidden shrink-0 items-center gap-0.5 rounded-full bg-surface-low p-1 md:flex lg:gap-1"
          >
            {NAV_SECTIONS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={() => setActiveSection(item.id)}
                  className={cn(
                    'inline-flex h-9 items-center whitespace-nowrap rounded-full px-2.5 text-[13px] transition-all duration-150 lg:px-4 lg:text-sm',
                    isActive
                      ? 'bg-card font-bold text-primary'
                      : 'font-medium text-muted-foreground hover:text-foreground'
                  )}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            {user ? (
              <Button asChild size="sm">
                <Link to={dashboardHref}>
                  <span>Dashboard</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <Button asChild size="sm">
                <Link to="/login">Mulai Setor</Link>
              </Button>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* SECTION 1: Spacious Full-Viewport 50/50 Material You Dual Bento Hero (Zero AI-Slop Pills) */}
        <section
          id="beranda"
          className="animate-page-enter flex min-h-[100svh] items-center bg-background pb-6 pt-[88px] lg:h-[100svh] lg:pb-6 lg:pt-[84px]"
        >
          <div className="mx-auto w-full max-w-[1320px] px-5 lg:px-8">
            <div className="grid grid-cols-1 items-stretch gap-5 lg:h-[calc(100svh-112px)] lg:max-h-[720px] lg:grid-cols-12">
              {/* Left 6 Cols: Soft Mint-Jade Hero Card (#CBEEDD) with Diagonally Balanced Material You Geometry */}
              <div className="ios-card relative flex flex-col justify-center overflow-hidden bg-secondary p-7 text-secondary-foreground sm:p-10 lg:col-span-6 lg:p-12">
                {/* Balanced diagonal Material You botanical-geometric pattern across corners */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 640 680"
                  preserveAspectRatio="xMidYMid slice"
                  fill="none"
                  className="pointer-events-none absolute inset-0 h-full w-full select-none"
                >
                  {/* Soft top-left corner anchor */}
                  <circle cx="0" cy="0" r="135" fill="#C1E9D6" />
                  {/* Top-right concentric botanical disc */}
                  <circle cx="640" cy="24" r="210" fill="#BBE5D0" />
                  <circle cx="640" cy="24" r="138" stroke="#DDF6EA" strokeWidth="14" />
                  {/* Bottom-left complementary diagonal disc */}
                  <circle cx="56" cy="680" r="180" fill="#BBE5D0" />
                  <circle cx="56" cy="680" r="112" stroke="#DDF6EA" strokeWidth="12" />
                  {/* Subtle Material You tilted botanical capsule bottom-right */}
                  <rect
                    x="468"
                    y="556"
                    width="124"
                    height="46"
                    rx="23"
                    transform="rotate(-16 468 556)"
                    fill="#BBE5D0"
                  />
                </svg>

                <div className="relative flex flex-col justify-center py-6 lg:py-0">
                  <h1 className="font-display text-[36px] font-extrabold leading-[1.06] tracking-[-0.035em] text-foreground sm:text-5xl xl:text-[54px] xl:leading-[1.03]">
                    Pilah limbah rumah, ubah jadi{' '}
                    <span className="text-primary">Eco-Points.</span>
                  </h1>
                  <p className="mt-5 max-w-md text-sm font-medium leading-relaxed text-foreground/80 sm:text-base">
                    Jadwalkan jemput ke rumah atau setor mandiri di Drop-Point Bandung. Timbangan
                    digital jujur, poin dan progres Eco-Tier tercatat otomatis.
                  </p>

                  <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                    <Button asChild size="lg" className="w-full sm:w-auto">
                      <Link to={dashboardHref}>
                        <span>{user ? 'Buka Dashboard' : 'Mulai Setor Gratis'}</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </Button>
                    <Button asChild variant="inverse" size="lg" className="w-full sm:w-auto">
                      <a href="#jaringan-bandung">
                        <Compass className="h-4 w-4 text-primary" aria-hidden="true" />
                        <span>Lihat Peta Hub</span>
                      </a>
                    </Button>
                  </div>
                </div>
              </div>

              {/* Right 6 Cols: Sculpted Illustration Card with Single Focused Bottom-Right Cutout */}
              <div className="relative lg:col-span-6">
                <div className="ios-card h-full w-full overflow-hidden bg-primary-soft">
                  <img
                    src="/hero-ecodrop-material.jpg"
                    alt="Ilustrasi Material You kurir EcoDrop Bandung menerima limbah daur ulang terpilah dari warga"
                    className="aspect-[4/3] h-full w-full object-cover object-center lg:aspect-auto"
                  />
                </div>

                {/* Sculpted Bottom-Right Cutout Bay with 1 Focused Proof Card (Zero Divider Line) */}
                <div className="absolute -bottom-px -right-px z-10 rounded-tl-[26px] bg-background pb-px pl-3 pr-px pt-3 sm:pl-3.5 sm:pt-3.5">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 26 26"
                    fill="currentColor"
                    className="pointer-events-none absolute -left-[25px] bottom-0 block h-[26px] w-[26px] text-background"
                  >
                    <path d="M26 26H0A26 26 0 0 0 26 0Z" />
                  </svg>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 26 26"
                    fill="currentColor"
                    className="pointer-events-none absolute -top-[25px] right-0 block h-[26px] w-[26px] text-background"
                  >
                    <path d="M26 26H0A26 26 0 0 0 26 0Z" />
                  </svg>

                  <a
                    href="#jaringan-bandung"
                    className="ios-subcard group flex items-center gap-3 bg-primary-soft px-4 py-2.5 transition-colors duration-150 hover:bg-secondary sm:px-4 sm:py-3"
                  >
                    <span className="ios-chip flex h-9 w-9 shrink-0 items-center justify-center bg-primary text-white">
                      <MapPin className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="tabular-data font-display text-sm font-extrabold leading-none text-foreground sm:text-base">
                        {dropPoints.length > 0 ? `${dropPoints.length}+ Hub Bandung` : '6+ Hub Bandung'}
                      </p>
                      <p className="mt-1 text-[11px] font-semibold text-muted-foreground sm:text-xs">
                        Jemput &amp; setor QR aktif
                      </p>
                    </div>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: Clean 4-Card Material You Story Flow (Zero Nested Bottom Pills) */}
        <section className="bg-background py-16 sm:py-20">
          <div className="mx-auto max-w-[1320px] space-y-10 px-5 lg:px-8">
            <div data-reveal="" className="grid grid-cols-1 items-end gap-4 lg:grid-cols-12 lg:gap-10">
              <div className="lg:col-span-7">
                <h2 className="font-display text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
                  Bikin Bandung lebih bersih, mulai dari rumah.
                </h2>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground lg:col-span-5">
                Empat langkah ringkas yang menghubungkan rumah warga, kurir lapangan, dan
                Drop-Point aktif dalam satu sistem gamifikasi transparan.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              <article
                data-reveal=""
                style={{ '--reveal-delay': '40ms' } as React.CSSProperties}
                className="ios-card flex flex-col justify-between gap-8 bg-surface-low p-6"
              >
                <div className="flex items-center justify-between">
                  <span className="ios-chip flex h-12 w-12 items-center justify-center bg-card text-primary">
                    <PackageCheck className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="tabular-data font-display text-2xl font-extrabold text-muted-foreground/45">
                    01
                  </span>
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-foreground">Pilah Limbah</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    Pisahkan plastik, kardus, logam, kaca, minyak jelantah, atau e-waste dari rumah.
                  </p>
                </div>
              </article>

              <article
                data-reveal=""
                style={{ '--reveal-delay': '100ms' } as React.CSSProperties}
                className="ios-card flex flex-col justify-between gap-8 bg-primary-soft p-6 text-tertiary"
              >
                <div className="flex items-center justify-between">
                  <span className="ios-chip flex h-12 w-12 items-center justify-center bg-card text-primary">
                    <Scale className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="tabular-data font-display text-2xl font-extrabold text-primary/35">
                    02
                  </span>
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold">Timbang Jujur</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-tertiary/85">
                    Kurir menimbang langsung di hadapan Anda memakai tarif snapshot yang terkunci.
                  </p>
                </div>
              </article>

              <article
                data-reveal=""
                style={{ '--reveal-delay': '160ms' } as React.CSSProperties}
                className="ios-card flex flex-col justify-between gap-8 bg-secondary p-6 text-secondary-foreground"
              >
                <div className="flex items-center justify-between">
                  <span className="ios-chip flex h-12 w-12 items-center justify-center bg-card text-primary">
                    <QrCode className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="tabular-data font-display text-2xl font-extrabold text-foreground/25">
                    03
                  </span>
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold">Loket QR Cepat</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-foreground/80">
                    Antar mandiri memakai kode ECO-XXXX dan selesaikan verifikasi kurang dari 30
                    detik.
                  </p>
                </div>
              </article>

              <article
                data-reveal=""
                style={{ '--reveal-delay': '220ms' } as React.CSSProperties}
                className="ios-card flex flex-col justify-between gap-8 bg-primary p-6 text-white"
              >
                <div className="flex items-center justify-between">
                  <span className="ios-chip flex h-12 w-12 items-center justify-center bg-secondary text-foreground">
                    <Award className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="tabular-data font-display text-2xl font-extrabold text-white/30">
                    04
                  </span>
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold">Cairkan &amp; Naik Tier</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-white/90">
                    Kumpulkan lencana, naik level Eco-Tier untuk bonus +15%, dan cairkan ke e-wallet.
                  </p>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* SECTION 3: Focused 2-Card Gamification & Live Tracking Bento (Unified White Canvas) */}
        <section id="keunggulan" className="scroll-mt-16 bg-background py-16 sm:py-20">
          <div className="mx-auto max-w-[1320px] space-y-8 px-5 lg:px-8">
            <div data-reveal="" className="grid grid-cols-1 items-end gap-4 lg:grid-cols-12 lg:gap-10">
              <div className="lg:col-span-7">
                <p className="text-sm font-bold text-primary">Gamifikasi &amp; transparansi</p>
                <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
                  Daur ulang rutin yang seru, adil, dan terukur.
                </h2>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground lg:col-span-5">
                Makin sering menyetor, makin besar bonus poin otomatis Anda - dan setiap prosesnya
                bisa dipantau langsung.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Left 7 Cols: Focused Eco-Tier Explorer (Zero Middle Void, 1 Active Tier Badge Icon, Zero Pill Bloat) */}
              <div
                data-reveal=""
                style={{ '--reveal-delay': '40ms' } as React.CSSProperties}
                className="ios-card flex flex-col gap-5 bg-surface-low p-6 lg:col-span-7"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-xl font-bold text-foreground">
                      Naik level, dapat bonus poin.
                    </h3>
                    <p className="mt-1 text-xs font-medium text-muted-foreground">
                      Klik level di bawah untuk melihat keuntungan tiap tier warga.
                    </p>
                  </div>
                  <span className="hidden rounded-full bg-secondary px-3.5 py-1.5 text-xs font-bold text-secondary-foreground sm:inline-flex">
                    4 Level Eco-Tier
                  </span>
                </div>

                <div className="flex flex-1 flex-col gap-3">
                  {/* Concise 4-Pill Tier Switcher */}
                  <div
                    className="grid grid-cols-2 gap-2.5 sm:grid-cols-4"
                    role="tablist"
                    aria-label="Pilih level Eco-Tier"
                  >
                    {ECO_TIER_DATA.map((tier, idx) => {
                      const isSelected = selectedTierIdx === idx;
                      return (
                        <button
                          key={tier.id}
                          type="button"
                          role="tab"
                          aria-selected={isSelected}
                          onClick={() => setSelectedTierIdx(idx)}
                          className={cn(
                            'select-none touch-manipulation rounded-full px-4 py-2.5 text-center font-display text-xs font-bold transition-colors sm:text-sm',
                            isSelected
                              ? 'bg-primary text-white'
                              : 'bg-card text-foreground hover:bg-muted'
                          )}
                        >
                          {tier.name.replace(' Bandung', '')}
                        </button>
                      );
                    })}
                  </div>

                  {/* Single Clean Pure White Focal Detail Card (fills height evenly, no middle void) */}
                  <div className="ios-subcard flex flex-1 flex-col justify-between gap-5 bg-card p-5 sm:p-6">
                    <div className="flex items-center gap-3.5">
                      <TierEmblem level={selectedTierIdx + 1} size={52} />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-muted-foreground">
                          Bonus level {activeTier.name}
                        </p>
                        <p className="tabular-data mt-0.5 whitespace-nowrap font-display text-xl font-extrabold text-primary sm:text-3xl">
                          {activeTier.bonus}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-muted-foreground">
                          Target akumulasi berat
                        </span>
                        <span className="tabular-data font-bold text-foreground">
                          Mulai {activeTier.minKg}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-low">
                        <div
                          className="h-full rounded-full bg-primary transition-[width] duration-300"
                          style={{ width: `${activeTier.progress}%` }}
                        />
                      </div>
                    </div>

                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {activeTier.perk}
                    </p>
                  </div>
                </div>
              </div>

              {/* Right 5 Cols: Authentic EcoDrop Live Tracking Preview */}
              <div
                data-reveal=""
                style={{ '--reveal-delay': '100ms' } as React.CSSProperties}
                className="ios-card flex flex-col justify-between gap-5 bg-primary p-6 text-white lg:col-span-5"
              >
                <div>
                  <p className="text-xs font-bold text-white">Pelacakan langsung</p>
                  <h3 className="mt-1 font-display text-xl font-bold text-white">
                    Pantau setoran di setiap tahap.
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-white/85">
                    Warga dan kurir melihat progres timbangan hingga poin cair secara real-time.
                  </p>
                </div>

                <div className="ios-subcard space-y-5 bg-card p-5 text-foreground">
                  <div className="flex items-center justify-between gap-2">
                    <span className="code-mono text-xs font-bold text-muted-foreground">
                      #ECO-2048
                    </span>
                    <span className="rounded-full bg-secondary px-3 py-1 text-[11px] font-bold text-secondary-foreground">
                      Kurir Menuju Lokasi
                    </span>
                  </div>

                  {/* Visual 3-Node Icon Stepper (scannable in 1 second) */}
                  <div className="relative">
                    {/* Connecting track behind the 3 circular nodes */}
                    <div
                      aria-hidden="true"
                      className="absolute left-5 right-5 top-5 h-1 -translate-y-1/2 rounded-full bg-surface-low"
                    >
                      <div className="h-full w-1/2 rounded-full bg-primary" />
                    </div>

                    <div className="relative grid grid-cols-3 gap-2">
                      <div className="flex flex-col items-start">
                        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-white">
                          <Check className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <p className="mt-2 text-xs font-bold text-foreground">Terjadwal</p>
                        <p className="tabular-data text-[11px] font-semibold text-primary">09:05</p>
                      </div>

                      <div className="flex flex-col items-center text-center">
                        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-primary ring-4 ring-primary-soft">
                          <Truck className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <p className="mt-2 text-xs font-bold text-foreground">Dijemput</p>
                        <p className="tabular-data text-[11px] font-semibold text-primary">09:40</p>
                      </div>

                      <div className="flex flex-col items-end text-right">
                        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-low text-muted-foreground">
                          <Wallet className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <p className="mt-2 text-xs font-semibold text-muted-foreground">
                          Poin Cair
                        </p>
                        <p className="tabular-data text-[11px] font-semibold text-muted-foreground">
                          ~10:02
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="ios-chip flex items-center justify-between gap-2 bg-surface-low px-3 py-2.5 text-[11px] sm:px-3.5 sm:text-xs">
                    <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-muted-foreground sm:gap-2">
                      <Scale className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                      <span className="whitespace-nowrap">6,5 kg · Plastik &amp; Kardus</span>
                    </span>
                    <span className="tabular-data shrink-0 whitespace-nowrap font-display font-extrabold text-primary">
                      +1.300 PTS
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4: Simple, Clean 3-Card Material You Visual Cara Kerja (1 Toggle Only, Zero Click Fatigue) */}
        <section id="cara-kerja" className="scroll-mt-16 bg-background py-16 sm:py-20">
          <div className="mx-auto max-w-[1320px] space-y-8 px-5 lg:px-8">
            <div data-reveal="" className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
              <div className="max-w-xl">
                <p className="text-sm font-bold text-primary">Cara kerja</p>
                <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
                  Tiga langkah mudah dari rumah ke Eco-Points.
                </h2>
              </div>

              <div
                role="tablist"
                aria-label="Mode penyetoran"
                className="inline-grid grid-cols-2 rounded-full bg-surface-low p-1.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={stepMode === 'pickup'}
                  onClick={() => setStepMode('pickup')}
                  className={cn(
                    'inline-flex h-9 select-none touch-manipulation items-center justify-center gap-2 rounded-full px-5 text-xs font-bold transition-colors',
                    stepMode === 'pickup'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-foreground hover:bg-muted'
                  )}
                >
                  <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Jemput Rumah</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={stepMode === 'dropoff'}
                  onClick={() => setStepMode('dropoff')}
                  className={cn(
                    'inline-flex h-9 select-none touch-manipulation items-center justify-center gap-2 rounded-full px-5 text-xs font-bold transition-colors',
                    stepMode === 'dropoff'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-foreground hover:bg-muted'
                  )}
                >
                  <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Setor Mandiri QR</span>
                </button>
              </div>
            </div>

            {/* 3 Equal Static Bento Cards (Uniform Geometry, Zero Stretching Voids, 1-Line Anchored Fact Bar) */}
            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              {/* Step 01 */}
              <article
                data-reveal=""
                style={{ '--reveal-delay': '40ms' } as React.CSSProperties}
                className="ios-card flex flex-col gap-5 bg-surface-low p-6"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="tabular-data rounded-full bg-card px-3 py-1 font-display text-xs font-extrabold text-primary">
                    Langkah 01
                  </span>
                  <span className="ios-chip flex h-10 w-10 items-center justify-center bg-card text-primary">
                    {stepMode === 'pickup' ? (
                      <Truck className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <QrCode className="h-4 w-4" aria-hidden="true" />
                    )}
                  </span>
                </div>

                <div>
                  <h3 className="font-display text-lg font-bold text-foreground">
                    {stepMode === 'pickup' ? 'Pilih jadwal jemput' : 'Dapatkan kode QR setor'}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {stepMode === 'pickup'
                      ? 'Pilih kategori limbah terpilah dan tentukan jam kedatangan kurir gratis se-Bandung.'
                      : 'Pilih Drop-Point terdekat lalu terima kode tiket QR untuk verifikasi cepat di loket.'}
                  </p>
                </div>

                <div className="ios-chip mt-auto flex items-center justify-between gap-2 bg-card px-4 py-3 text-xs">
                  <span className="font-semibold text-muted-foreground">
                    {stepMode === 'pickup' ? 'Slot harian' : 'Kode tiket'}
                  </span>
                  <span className={cn('font-bold text-foreground', stepMode === 'dropoff' ? 'code-mono' : 'tabular-data')}>
                    {stepMode === 'pickup' ? 'Pagi · Siang · Sore' : 'ECO-2048'}
                  </span>
                </div>
              </article>

              {/* Step 02 */}
              <article
                data-reveal=""
                style={{ '--reveal-delay': '100ms' } as React.CSSProperties}
                className="ios-card flex flex-col gap-5 bg-primary-soft p-6 text-tertiary"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="tabular-data rounded-full bg-card px-3 py-1 font-display text-xs font-extrabold text-primary">
                    Langkah 02
                  </span>
                  <span className="ios-chip flex h-10 w-10 items-center justify-center bg-card text-primary">
                    <Scale className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>

                <div>
                  <h3 className="font-display text-lg font-bold text-foreground">
                    {stepMode === 'pickup'
                      ? 'Timbang jujur di tempat'
                      : 'Scan & timbang cepat'}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-tertiary/85">
                    {stepMode === 'pickup'
                      ? 'Kurir menimbang langsung di hadapan Anda memakai timbangan digital dengan tarif terkunci.'
                      : 'Petugas Drop-Point memindai kode QR dan menimbang muatan Anda tanpa antre lama.'}
                  </p>
                </div>

                <div className="ios-chip mt-auto flex items-center justify-between gap-2 bg-card px-4 py-3 text-xs">
                  <span className="font-semibold text-muted-foreground">
                    {stepMode === 'pickup' ? 'Jaminan tarif' : 'Durasi loket'}
                  </span>
                  <span className="tabular-data font-bold text-primary">
                    {stepMode === 'pickup' ? 'Terkunci saat booking' : '< 30 detik'}
                  </span>
                </div>
              </article>

              {/* Step 03 */}
              <article
                data-reveal=""
                style={{ '--reveal-delay': '160ms' } as React.CSSProperties}
                className="ios-card flex flex-col gap-5 bg-secondary p-6 text-secondary-foreground"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="tabular-data rounded-full bg-card px-3 py-1 font-display text-xs font-extrabold text-primary">
                    Langkah 03
                  </span>
                  <span className="ios-chip flex h-10 w-10 items-center justify-center bg-card text-primary">
                    <Wallet className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>

                <div>
                  <h3 className="font-display text-lg font-bold text-foreground">
                    Poin &amp; CO₂e langsung cair
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-foreground/80">
                    Eco-Points plus bonus Eco-Tier masuk otomatis ke dompet dan siap ditarik kapan
                    saja.
                  </p>
                </div>

                <div className="ios-chip mt-auto flex items-center justify-between gap-2 bg-card px-4 py-3 text-xs">
                  <span className="font-semibold text-muted-foreground">Pencairan</span>
                  <span className="font-bold text-foreground">GoPay · OVO · DANA · Bank</span>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* SECTION 5: Signature Solid Brand Green Tarif & Simulasi Card (Framed Material You ios-card, equal edges) */}
        <section id="tarif-simulasi" className="scroll-mt-16 bg-background py-12 sm:py-16">
          <div className="mx-auto max-w-[1320px] px-5 lg:px-8">
            <div className="ios-card relative overflow-hidden bg-primary p-6 text-white sm:p-10 lg:p-12">
              {/* Corner-pinned Material You botanical arcs (stay visible on mobile portrait & ultrawide desktop) */}
              <svg
                aria-hidden="true"
                viewBox="0 0 320 320"
                fill="none"
                className="pointer-events-none absolute -right-16 -top-16 h-60 w-60 select-none sm:h-80 sm:w-80 lg:h-96 lg:w-96"
              >
                <circle cx="240" cy="80" r="200" fill="#13694A" />
                <circle cx="240" cy="80" r="136" stroke="#1E8A63" strokeWidth="16" />
              </svg>
              <svg
                aria-hidden="true"
                viewBox="0 0 320 320"
                fill="none"
                className="pointer-events-none absolute -bottom-16 -left-16 h-56 w-56 select-none sm:h-72 sm:w-72 lg:h-88 lg:w-88"
              >
                <circle cx="80" cy="240" r="190" fill="#13694A" />
                <circle cx="80" cy="240" r="126" stroke="#1E8A63" strokeWidth="14" />
              </svg>

              <div className="relative z-10 space-y-8 sm:space-y-10">
            <div data-reveal="" className="grid grid-cols-1 items-end gap-5 lg:grid-cols-12 lg:gap-10">
              <div className="lg:col-span-7">
                <p className="text-sm font-bold text-white">Tarif &amp; simulasi</p>
                <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                  Hitung estimasi poin sebelum setor.
                </h2>
              </div>
              <p className="text-sm leading-relaxed text-white/85 lg:col-span-5">
                Pilih salah satu kategori limbah di bawah, lalu atur berat untuk melihat simulasi
                poin dan pengurangan karbon CO₂e.
              </p>
            </div>

            {/* Category Selector + Calculator wrapped in space-y-5 so vertical gap === horizontal gap (20px) */}
            <div className="space-y-5">
              {loading ? (
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5" aria-busy="true">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Skeleton key={n} className="ios-subcard h-24 w-full bg-white/15" />
                  ))}
                </div>
              ) : categories.length > 0 ? (
                <div className="grid grid-cols-2 gap-3.5 md:grid-cols-[repeat(auto-fit,minmax(165px,1fr))] md:gap-4">
                  {categories.map((cat, idx) => {
                    const isSelected = selectedSimCategory?.id === cat.id;
                    const isOddLastOnMobile =
                      categories.length % 2 === 1 && idx === categories.length - 1;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSimCategoryId(cat.id)}
                        aria-pressed={isSelected}
                        className={cn(
                          'ios-subcard flex select-none touch-manipulation flex-col justify-between gap-3 p-3.5 text-left transition-colors sm:p-4',
                          isOddLastOnMobile && 'col-span-2 md:col-span-1',
                          isSelected
                            ? 'bg-secondary text-secondary-foreground'
                            : 'bg-card text-foreground hover:bg-muted'
                        )}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <p className="whitespace-nowrap font-display text-[13px] font-bold sm:text-sm">
                            {cat.name}
                          </p>
                          {isSelected && (
                            <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary text-white sm:h-5 sm:w-5">
                              <Check className="h-2.5 w-2.5 sm:h-3 sm:w-3" aria-hidden="true" />
                            </span>
                          )}
                        </div>
                        <div>
                          <p
                            className={cn(
                              'tabular-data font-display text-sm font-extrabold',
                              isSelected ? 'text-tertiary' : 'text-primary'
                            )}
                          >
                            {cat.pointsPerKg} PTS/kg
                          </p>
                          <p
                            className={cn(
                              'tabular-data text-[11px] font-medium',
                              isSelected ? 'text-tertiary/85' : 'text-muted-foreground'
                            )}
                          >
                            {cat.co2FactorPerKg.toFixed(1)} kg CO₂e/kg
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="ios-subcard bg-card p-6 text-center text-sm text-muted-foreground">
                  Daftar tarif kategori akan tampil otomatis saat server backend aktif.
                </div>
              )}

              {/* 2-Part Split Calculator Bento (Pure White Input Card + Solid Primary Result Card on Mint Wash) */}
              <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
                <div
                  data-reveal=""
                  style={{ '--reveal-delay': '40ms' } as React.CSSProperties}
                  className="ios-card flex flex-col justify-between gap-5 bg-card p-6 lg:col-span-7"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-primary">Kategori terpilih</p>
                      <h3 className="mt-1 font-display text-xl font-extrabold text-foreground">
                        {selectedSimCategory?.name ?? 'Pilih kategori limbah'}
                      </h3>
                      {selectedSimCategory?.description && (
                        <p className="mt-1 min-h-[2.5rem] text-sm leading-snug text-muted-foreground">
                          {selectedSimCategory.description}
                        </p>
                      )}
                    </div>
                    <span className="tabular-data shrink-0 rounded-full bg-primary-soft px-3.5 py-1.5 text-xs font-bold text-tertiary">
                      {selectedSimCategory ? `${selectedSimCategory.pointsPerKg} PTS/kg` : '-'}
                    </span>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-muted-foreground">Atur perkiraan berat</span>
                      <span className="tabular-data font-bold text-foreground">
                        {simWeightKg} kg × {selectedSimCategory?.pointsPerKg ?? 0} PTS
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3 rounded-full bg-surface-low p-2">
                      <button
                        type="button"
                        onClick={() => setSimWeightKg((w) => Math.max(1, w - 1))}
                        aria-label="Kurangi berat 1 kg"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-card text-foreground transition-colors hover:bg-muted"
                      >
                        <Minus className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <span className="tabular-data font-display text-2xl font-extrabold text-foreground">
                        {simWeightKg} kg
                      </span>
                      <button
                        type="button"
                        onClick={() => setSimWeightKg((w) => Math.min(100, w + 1))}
                        aria-label="Tambah berat 1 kg"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary text-white transition-colors hover:bg-primary-hover"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="grid grid-cols-4 gap-2.5">
                      {[2, 5, 10, 20].map((kg) => (
                        <button
                          key={kg}
                          type="button"
                          onClick={() => setSimWeightKg(kg)}
                          className={cn(
                            'tabular-data h-9 rounded-full text-xs font-bold transition-colors',
                            simWeightKg === kg
                              ? 'bg-primary text-white'
                              : 'bg-surface-low text-foreground hover:bg-muted'
                          )}
                        >
                          {kg} kg
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Solid Soft Mint-Jade Result Card (pops cleanly against #167956 Brand Emerald section) */}
                <div
                  data-reveal=""
                  style={{ '--reveal-delay': '100ms' } as React.CSSProperties}
                  className="ios-card flex flex-col justify-between gap-5 bg-secondary p-6 text-secondary-foreground lg:col-span-5"
                >
                  <div>
                    <p className="text-xs font-bold text-tertiary">Hasil simulasi</p>
                    <h3 className="mt-1 font-display text-xl font-extrabold text-foreground">
                      Estimasi Setoran Anda
                    </h3>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="ios-subcard bg-card p-3.5 sm:p-4">
                      <p className="text-xs font-semibold text-muted-foreground">Eco-Points</p>
                      <p className="tabular-data mt-1 whitespace-nowrap font-display text-lg font-extrabold text-primary sm:text-2xl">
                        +{simPoints.toLocaleString('id-ID')}{' '}
                        <span className="text-xs font-bold sm:text-sm">PTS</span>
                      </p>
                      <p className="tabular-data mt-1 text-[11px] font-semibold text-foreground">
                        Rp {simRupiah.toLocaleString('id-ID')}
                      </p>
                    </div>

                    <div className="ios-subcard bg-card p-3.5 sm:p-4">
                      <p className="text-xs font-semibold text-muted-foreground">CO₂e dicegah</p>
                      <p className="tabular-data mt-1 whitespace-nowrap font-display text-lg font-extrabold text-foreground sm:text-2xl">
                        {simCo2.toFixed(1)}{' '}
                        <span className="text-xs font-bold sm:text-sm">kg</span>
                      </p>
                      <p className="mt-1 text-[11px] font-semibold text-muted-foreground">
                        Otomatis tercatat
                      </p>
                    </div>
                  </div>

                  <Button asChild size="lg" className="w-full">
                    <Link to={user ? dashboardHref : '/login'}>
                      <span>{user ? 'Buat Setoran Sekarang' : 'Mulai Setor Sekarang'}</span>
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              </div>
            </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 6: Clean No-Scroll Peta Publik Bandung (Top 3 Featured Hubs + Action Footer + Live Map) */}
        <section id="jaringan-bandung" className="scroll-mt-16 bg-background py-16 sm:py-20">
          <div className="mx-auto max-w-[1320px] space-y-8 px-5 lg:px-8">
            <div data-reveal="" className="grid grid-cols-1 items-end gap-4 lg:grid-cols-12 lg:gap-10">
              <div className="lg:col-span-7">
                <p className="text-sm font-bold text-primary">Peta publik Bandung</p>
                <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
                  Cek kapasitas Drop-Point secara langsung.
                </h2>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground lg:col-span-5">
                Klik salah satu Drop-Point atau pin pada peta untuk melihat kapasitas muatan
                harian sebelum Anda berangkat setor mandiri.
              </p>
            </div>

            <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
              {/* Left 4 Cols: Zero Inner Scrollbar — Top 3 Hubs + Standard Full-Width Primary CTA */}
              <div
                data-reveal=""
                style={{ '--reveal-delay': '40ms' } as React.CSSProperties}
                className="ios-card flex flex-col justify-between gap-4 bg-surface-low p-6 lg:col-span-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-base font-bold text-foreground">
                      Hub Populer Bandung
                    </h3>
                    <span className="tabular-data rounded-full bg-secondary px-3 py-1 text-xs font-bold text-secondary-foreground">
                      {dropPoints.length} titik aktif
                    </span>
                  </div>

                  {loading ? (
                    <div className="space-y-3">
                      {[1, 2, 3].map((n) => (
                        <Skeleton key={n} className="ios-subcard h-24 w-full" />
                      ))}
                    </div>
                  ) : dropPoints.length === 0 ? (
                    <div className="ios-subcard bg-card p-5 text-center text-xs font-medium text-muted-foreground">
                      Belum ada data Drop-Point aktif yang dapat ditampilkan.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {dropPoints.slice(0, 3).map((dp) => {
                        const cap = getCapacityBadge(dp.capacityStatus);
                        const isActive = selectedDropPointId === dp.id;
                        return (
                          <button
                            key={dp.id}
                            type="button"
                            onClick={() => setSelectedDropPointId(dp.id)}
                            className={cn(
                              'ios-subcard w-full select-none touch-manipulation p-4 text-left transition-colors',
                              isActive
                                ? 'bg-secondary text-secondary-foreground'
                                : 'bg-card text-foreground hover:bg-muted'
                            )}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="font-display text-sm font-bold leading-snug text-foreground">
                                {dp.name}
                              </p>
                              <span
                                className={cn(
                                  'shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold',
                                  isActive ? 'bg-card text-foreground' : cap.badgeClass
                                )}
                              >
                                {cap.label}
                              </span>
                            </div>
                            <p
                              className={cn(
                                'mt-1 flex items-start gap-1.5 text-xs font-medium leading-snug',
                                isActive ? 'text-foreground/80' : 'text-muted-foreground'
                              )}
                            >
                              <MapPin className="mt-0.5 h-3 w-3 shrink-0 text-primary" aria-hidden="true" />
                              <span>{dp.address.split(',').slice(0, 2).join(',')}</span>
                            </p>
                            <div className="mt-2.5 flex items-center gap-2.5">
                              <div
                                className={cn(
                                  'h-1.5 flex-1 overflow-hidden rounded-full',
                                  isActive ? 'bg-card' : 'bg-surface-low'
                                )}
                              >
                                <div
                                  className={cn('h-full rounded-full', cap.barClass)}
                                  style={{ width: `${Math.min(100, Math.round(dp.occupancyPercent))}%` }}
                                />
                              </div>
                              <span
                                className={cn(
                                  'tabular-data text-[11px] font-bold',
                                  isActive ? 'text-foreground' : 'text-muted-foreground'
                                )}
                              >
                                {formatKg(dp.currentLoadKg, 0)} / {formatKg(dp.maxCapacityKg, 0)}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <Button asChild size="lg" className="w-full">
                  <Link to={mapHref}>
                    <Compass className="h-4 w-4" aria-hidden="true" />
                    <span>
                      Buka Peta Layar Penuh
                      {dropPoints.length > 0 ? ` (${dropPoints.length} Titik)` : ''}
                    </span>
                  </Link>
                </Button>
              </div>

              <div
                data-reveal=""
                style={{ '--reveal-delay': '100ms' } as React.CSSProperties}
                className="ios-card overflow-hidden bg-surface-low p-2 lg:col-span-8"
              >
                <div className="ios-subcard h-[380px] w-full overflow-hidden lg:h-full lg:min-h-[460px]">
                  <MapContainer
                    center={BANDUNG_CENTER}
                    zoom={12}
                    scrollWheelZoom={false}
                    className="h-full w-full"
                  >
                    <TileLayer
                      attribution="&copy; OpenStreetMap contributors"
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    <MapFocusController target={selectedDropPoint} />
                    {dropPoints.map((dp) => {
                      const isActive = selectedDropPointId === dp.id;
                      const cap = getCapacityBadge(dp.capacityStatus);
                      return (
                        <Marker
                          key={dp.id}
                          position={[dp.lat, dp.lng]}
                          icon={createLandingPinIcon(dp.capacityStatus, isActive)}
                          ref={(ref) => {
                            markerRefs.current[dp.id] = ref;
                          }}
                          eventHandlers={{
                            click: () => setSelectedDropPointId(dp.id),
                          }}
                        >
                          <Popup>
                            <div className="space-y-1 text-xs">
                              <p className="font-bold text-foreground">{dp.name}</p>
                              <p className="text-muted-foreground">{dp.address}</p>
                              <p className="tabular-data font-semibold text-primary">
                                {cap.label} · {Math.round(dp.occupancyPercent)}% terisi
                              </p>
                            </div>
                          </Popup>
                        </Marker>
                      );
                    })}
                  </MapContainer>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 7: FAQ Interaktif (5/7 Bento Accordion on Unified Pure White Canvas) */}
        <section id="faq" className="scroll-mt-16 bg-background py-16 sm:py-20">
          <div className="mx-auto max-w-[1320px] px-5 lg:px-8">
            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-10">
              <div data-reveal="" className="space-y-3 lg:col-span-5">
                <p className="text-sm font-bold text-primary">Pertanyaan umum</p>
                <h2 className="font-display text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
                  Hal yang sering ditanyakan warga.
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Ringkasan aturan penjemputan, timbangan digital, hingga pencairan saldo
                  Eco-Points di Bandung.
                </p>
              </div>

              <div
                data-reveal=""
                style={{ '--reveal-delay': '80ms' } as React.CSSProperties}
                className="space-y-3 lg:col-span-7"
              >
                {FAQ_ITEMS.map((item, idx) => {
                  const isOpen = openFaqIndex === idx;
                  return (
                    <div key={item.q} className="ios-subcard bg-surface-low p-5">
                      <button
                        type="button"
                        onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                        aria-expanded={isOpen}
                        className="flex w-full items-center justify-between gap-4 text-left"
                      >
                        <span className="font-display text-base font-bold text-foreground">
                          {item.q}
                        </span>
                        <span
                          className={cn(
                            'flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-transform duration-150',
                            isOpen
                              ? 'rotate-180 bg-secondary text-secondary-foreground'
                              : 'bg-card text-foreground'
                          )}
                        >
                          <ChevronDown className="h-4 w-4" aria-hidden="true" />
                        </span>
                      </button>
                      {isOpen && (
                        <p className="mt-3 pr-10 text-sm leading-relaxed text-muted-foreground">
                          {item.a}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 8: Closing Soft Mint-Jade Bento CTA with Layered Material You Botanical Geometry */}
        <section className="bg-background py-12 sm:py-16">
          <div className="mx-auto max-w-[1320px] px-5 lg:px-8">
            <div
              data-reveal=""
              className="ios-card relative overflow-hidden bg-secondary p-8 text-center text-secondary-foreground sm:p-14"
            >
              {/* Corner-pinned Material You botanical arcs (visible across mobile portrait & desktop) */}
              <svg
                aria-hidden="true"
                viewBox="0 0 260 260"
                fill="none"
                className="pointer-events-none absolute -bottom-12 -left-12 h-44 w-44 select-none sm:h-64 sm:w-64"
              >
                <circle cx="65" cy="195" r="155" fill="#BBE5D0" />
                <circle cx="65" cy="195" r="100" stroke="#DDF6EA" strokeWidth="14" />
              </svg>
              <svg
                aria-hidden="true"
                viewBox="0 0 260 260"
                fill="none"
                className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 select-none sm:h-64 sm:w-64"
              >
                <circle cx="195" cy="65" r="155" fill="#BBE5D0" />
                <circle cx="195" cy="65" r="100" stroke="#DDF6EA" strokeWidth="14" />
              </svg>

              <div className="relative">
                <h2 className="mx-auto max-w-2xl font-display text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
                  Siap ubah limbah rumah jadi Bandung yang lebih bersih?
                </h2>
                <p className="mx-auto mt-3 max-w-lg text-sm font-medium leading-relaxed text-foreground/80">
                  Daftar gratis dalam satu menit, jadwalkan penjemputan pertama Anda, dan pantau
                  saldo Eco-Points dari satu dashboard.
                </p>
                <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
                  <Button asChild size="lg" className="w-full sm:w-auto">
                    <Link to={user ? dashboardHref : '/login'}>
                      <span>{user ? 'Masuk ke Dashboard' : 'Mulai Setor Gratis'}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </Button>
                  <Button asChild variant="inverse" size="lg" className="w-full sm:w-auto">
                    <Link to={mapHref}>
                      <Compass className="h-4 w-4 text-primary" aria-hidden="true" />
                      <span>Eksplorasi Peta Hub</span>
                    </Link>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Full-Width Pure White Footer (Symmetric Bottom Bar Padding) */}
      <footer className="border-t border-border bg-background pb-6 pt-12 text-foreground">
        <div className="mx-auto max-w-[1320px] px-5 lg:px-8">
          <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-md space-y-2.5">
              <EcoDropLogo size="md" />
              <p className="text-sm leading-relaxed text-muted-foreground">
                Platform daur ulang terverifikasi dengan timbangan digital &amp; Eco-Points untuk
                warga Kota Bandung.
              </p>
            </div>

            <nav
              aria-label="Navigasi Footer"
              className="flex flex-wrap items-center gap-x-6 gap-y-2.5 text-sm font-semibold text-muted-foreground"
            >
              <a href="#keunggulan" className="transition-colors hover:text-primary">
                Keunggulan
              </a>
              <a href="#cara-kerja" className="transition-colors hover:text-primary">
                Cara Kerja
              </a>
              <a href="#tarif-simulasi" className="transition-colors hover:text-primary">
                Tarif &amp; Simulasi
              </a>
              <a href="#jaringan-bandung" className="transition-colors hover:text-primary">
                Peta Hub
              </a>
              <a href="#faq" className="transition-colors hover:text-primary">
                FAQ
              </a>
              <Link to="/login" className="font-bold text-primary transition-colors hover:text-primary-hover">
                Masuk
              </Link>
            </nav>
          </div>

          <div className="mt-8 flex flex-col justify-between gap-2 border-t border-border/70 pt-6 text-xs font-medium text-muted-foreground sm:flex-row sm:items-center">
            <p>© {new Date().getFullYear()} EcoDrop Bandung · Operasional 08:00 - 20:00 WIB.</p>
            <p>Tarif &amp; kapasitas Drop-Point diperbarui secara real-time.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
