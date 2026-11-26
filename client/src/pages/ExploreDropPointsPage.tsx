import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Crosshair,
  List,
  Map as MapIcon,
  MapPin,
  Recycle,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { CAPACITY_META, CapacityProgressBar } from '@/components/shared/CapacityProgressBar';
import { DropPointCard } from '@/components/shared/DropPointCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { SelectDropdown } from '@/components/ui/select-dropdown';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import {
  CARTODB_ATTRIBUTION,
  CARTODB_POSITRON_URL,
  createDropPointIcon,
  createUserPinIcon,
  DEFAULT_MAP_CENTER,
} from '@/lib/leaflet';
import { cn, formatKm, formatPoints } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { ApiSuccessResponse } from '@/types/auth';
import { CapacityStatus, DropPoint, WasteCategory } from '@/types/spatial';

function MapInteractionBridge({
  selected,
  userPin,
  onMapClick,
}: {
  selected: DropPoint | null;
  userPin: { lat: number; lng: number } | null;
  onMapClick: (lat: number, lng: number) => void;
}) {
  const map = useMap();

  useMapEvents({
    click(e) {
      onMapClick(
        Math.round(e.latlng.lat * 100000) / 100000,
        Math.round(e.latlng.lng * 100000) / 100000
      );
    },
  });

  useEffect(() => {
    if (selected) {
      map.flyTo([selected.lat, selected.lng], Math.max(map.getZoom(), 14), { duration: 0.4 });
    }
  }, [selected, map]);

  useEffect(() => {
    if (userPin && !selected) {
      map.flyTo([userPin.lat, userPin.lng], 13, { duration: 0.4 });
    }
  }, [userPin, selected, map]);

  return null;
}

interface ExploreDropPointsPageProps {
  embeddedInShell?: boolean;
}

export function ExploreDropPointsPage({ embeddedInShell = false }: ExploreDropPointsPageProps) {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();

  const [dropPoints, setDropPoints] = useState<DropPoint[]>([]);
  const [categories, setCategories] = useState<WasteCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [capacityStatus, setCapacityStatus] = useState<'' | CapacityStatus>('');
  const [radiusKm, setRadiusKm] = useState('');
  const [userPin, setUserPin] = useState<{ lat: number; lng: number } | null>(
    user?.defaultLat != null && user?.defaultLng != null
      ? { lat: user.defaultLat, lng: user.defaultLng }
      : null
  );
  const [locating, setLocating] = useState(false);

  const [selected, setSelected] = useState<DropPoint | null>(null);
  const [mobileView, setMobileView] = useState<'map' | 'list'>('map');

  const userPinIcon = useMemo(() => createUserPinIcon(), []);

  useEffect(() => {
    api
      .get<ApiSuccessResponse<WasteCategory[]>>('/waste-categories', {
        params: { activeOnly: 'true' },
      })
      .then((res) => setCategories(res.data.data))
      .catch(() => {});
  }, []);

  const fetchDropPoints = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, string> = { openOnly: 'true' };
      if (search.trim()) params.search = search.trim();
      if (categoryId) params.categoryId = categoryId;
      if (capacityStatus) params.capacityStatus = capacityStatus;
      if (userPin) {
        params.lat = String(userPin.lat);
        params.lng = String(userPin.lng);
        if (radiusKm) params.radiusKm = radiusKm;
      }
      const res = await api.get<ApiSuccessResponse<DropPoint[]>>('/drop-points', { params });
      setDropPoints(res.data.data);
      setSelected((prev) => {
        if (!prev) return null;
        return res.data.data.find((dp) => dp.id === prev.id) ?? null;
      });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Gagal memuat daftar drop-point.'));
    } finally {
      setLoading(false);
    }
  }, [search, categoryId, capacityStatus, radiusKm, userPin]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchDropPoints();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [fetchDropPoints]);

  function handleLocateMe() {
    if (!navigator.geolocation) {
      toast.error('Browser Anda tidak mendukung Geolocation. Klik peta untuk menaruh pin manual.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextPin = {
          lat: Math.round(pos.coords.latitude * 100000) / 100000,
          lng: Math.round(pos.coords.longitude * 100000) / 100000,
        };
        setUserPin(nextPin);
        setLocating(false);
        toast.success('Lokasi terdeteksi. Drop-point diurutkan dari yang terdekat.');
      },
      () => {
        setLocating(false);
        toast.error('Izin lokasi ditolak. Klik langsung di peta untuk memilih posisi Anda.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  function handleResetFilters() {
    setSearch('');
    setCategoryId('');
    setCapacityStatus('');
    setRadiusKm('');
  }

  function handleDropOffCta(dp: DropPoint) {
    const targetPath = `/orders/new?mode=SELF_DROPOFF&dropPointId=${dp.id}`;
    if (!user) {
      navigate(`/login?redirect=${encodeURIComponent(targetPath)}`);
      return;
    }
    navigate(targetPath);
  }

  const hasActiveFilters = Boolean(search.trim() || categoryId || capacityStatus || radiusKm);

  return (
    <div
      className={cn(
        'flex flex-col overflow-hidden',
        embeddedInShell ? 'min-h-0 flex-1' : 'h-[100dvh] bg-background'
      )}
    >
      {!embeddedInShell && (
        <header className="shrink-0 border-b border-border/80 bg-background/90 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between px-4 lg:px-8">
            <Link to="/" className="flex items-center gap-2.5 text-foreground">
              <span className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-primary text-primary-foreground">
                <Recycle className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
              <span className="font-display text-[17px] font-bold tracking-tight">EcoDrop</span>
              <span className="hidden text-xs text-muted-foreground sm:inline">
                · Peta Titik Setor Bandung
              </span>
            </Link>

            <div className="flex items-center gap-2">
              {user ? (
                <Button asChild size="sm">
                  <Link to="/dashboard">Buka Beranda</Link>
                </Button>
              ) : (
                <>
                  <Button asChild variant="outline" size="sm">
                    <Link to="/login">Masuk</Link>
                  </Button>
                  <Button asChild size="sm">
                    <Link to="/register">Daftar Warga</Link>
                  </Button>
                </>
              )}
            </div>
          </div>
        </header>
      )}

      {/* Viewport-locked workspace (zero outer page scroll across mobile, tablet, desktop) */}
      <div
        className={cn(
          'flex min-h-0 flex-1 flex-col gap-3',
          !embeddedInShell && 'mx-auto w-full max-w-[1360px] px-4 py-3 lg:px-8 lg:py-4'
        )}
      >
        {/* Concentric Pill Filter Toolbar (full-round on desktop 1-row to match inner pill controls) */}
        <div className="relative z-[600] shrink-0 rounded-[26px] border border-border bg-card p-2.5 lg:rounded-full">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
            {/* Search Pill with Custom Clear Button & Solid Focus Border */}
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama drop-point atau jalan di Bandung..."
                aria-label="Cari drop-point"
                className="flex h-10 w-full rounded-full border border-border bg-background/70 pl-10 pr-10 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus-visible:border-[1.5px] focus-visible:border-primary focus-visible:bg-card focus-visible:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Hapus kata pencarian"
                  className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-muted text-muted-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Filter Controls */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:flex lg:items-center">
              <SelectDropdown
                value={categoryId}
                onChange={setCategoryId}
                ariaLabel="Filter kategori limbah"
                shape="pill"
                className="w-full lg:w-44"
                options={[
                  { value: '', label: 'Semua Kategori' },
                  ...categories.map((cat) => ({ value: cat.id, label: cat.name })),
                ]}
              />

              <SelectDropdown
                value={capacityStatus}
                onChange={(v) => setCapacityStatus(v as '' | CapacityStatus)}
                ariaLabel="Filter kapasitas"
                shape="pill"
                className="w-full lg:w-44"
                options={[
                  { value: '', label: 'Semua Kapasitas' },
                  { value: 'AVAILABLE', label: 'Tersedia (<70%)' },
                  { value: 'NEAR_FULL', label: 'Hampir Penuh' },
                  { value: 'FULL', label: 'Penuh (>95%)' },
                ]}
              />

              <SelectDropdown
                value={radiusKm}
                onChange={setRadiusKm}
                disabled={!userPin}
                ariaLabel="Filter radius jarak"
                shape="pill"
                className="w-full lg:w-36"
                options={[
                  { value: '', label: 'Semua Jarak' },
                  { value: '3', label: '≤ 3 km' },
                  { value: '5', label: '≤ 5 km' },
                  { value: '10', label: '≤ 10 km' },
                  { value: '20', label: '≤ 20 km' },
                ]}
              />

              <Button
                type="button"
                variant="outline"
                onClick={handleLocateMe}
                disabled={locating}
                className="h-10 justify-center px-4"
              >
                <Crosshair className="h-4 w-4" aria-hidden="true" />
                <span className="truncate">{locating ? 'Mencari...' : 'Lokasi Saya'}</span>
              </Button>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="col-span-2 inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-border bg-card px-4 text-xs font-semibold text-muted-foreground transition-colors hover:border-destructive/35 hover:bg-destructive-soft hover:text-destructive-ink active:scale-[0.97] sm:col-span-4 lg:col-span-1"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Mobile & Tablet Segmented Switch */}
        <div className="flex shrink-0 rounded-full border border-border bg-card p-1 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileView('map')}
            className={cn(
              'flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-colors',
              mobileView === 'map' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
            )}
          >
            <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Peta</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileView('list')}
            className={cn(
              'flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-full text-xs font-semibold transition-colors',
              mobileView === 'list' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
            )}
          >
            <List className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Daftar ({dropPoints.length})</span>
          </button>
        </div>

        {/* Split-Pane Bento Explorer (fills 100% of remaining viewport height) */}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-3.5 lg:grid-cols-12">
          {/* Left Panel: Independently Scrollable Drop-Point List */}
          <div
            className={cn(
              'min-h-0 flex-col gap-2.5 lg:col-span-4',
              mobileView === 'map' ? 'hidden lg:flex' : 'flex'
            )}
          >
            <div className="flex shrink-0 items-center justify-between px-1 text-xs text-muted-foreground">
              <span>
                <strong className="tabular-data font-semibold text-foreground">{dropPoints.length}</strong>{' '}
                titik aktif{userPin ? ' · Urutan terdekat' : ''}
              </span>

              {userPin && (
                <button
                  type="button"
                  onClick={() => {
                    setUserPin(null);
                    setRadiusKm('');
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
                >
                  <span>Hapus Pin</span>
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-0.5 pr-1.5">
              {loading ? (
                <div className="space-y-2.5" aria-busy="true">
                  <span className="sr-only">Memuat daftar drop-point...</span>
                  {[1, 2, 3, 4].map((n) => (
                    <div key={n} className="ios-card space-y-3 border border-border bg-card p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 space-y-1.5">
                          <Skeleton className="h-4 w-40 rounded-full" />
                          <Skeleton className="h-3 w-52 rounded-full" />
                        </div>
                        <Skeleton className="h-5 w-14 rounded-full" />
                      </div>
                      <Skeleton className="h-3 w-28 rounded-full" />
                      <div className="space-y-1.5">
                        <div className="flex justify-between">
                          <Skeleton className="h-3 w-24 rounded-full" />
                          <Skeleton className="h-3 w-20 rounded-full" />
                        </div>
                        <Skeleton className="h-2 w-full rounded-full" />
                      </div>
                      <div className="flex gap-1.5">
                        <Skeleton className="h-5 w-20 rounded-full" />
                        <Skeleton className="h-5 w-24 rounded-full" />
                        <Skeleton className="h-5 w-16 rounded-full" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : error ? (
                <div className="ios-card border border-destructive/20 bg-destructive-soft p-5 text-sm text-destructive-ink">
                  <p className="font-medium">{error}</p>
                  <Button variant="outline" size="sm" onClick={() => void fetchDropPoints()} className="mt-3">
                    Coba Lagi
                  </Button>
                </div>
              ) : dropPoints.length === 0 ? (
                <div className="ios-card border border-border bg-card p-6 text-center">
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <MapPin className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h2 className="mt-3 font-display text-base font-bold text-foreground">
                    Tidak ada drop-point yang cocok
                  </h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Ubah filter kategori, kapasitas, atau perlebar radius pencarian Anda.
                  </p>
                  {hasActiveFilters && (
                    <Button variant="outline" size="sm" onClick={handleResetFilters} className="mt-4">
                      Reset Filter
                    </Button>
                  )}
                </div>
              ) : (
                dropPoints.map((dp) => (
                  <DropPointCard
                    key={dp.id}
                    dropPoint={dp}
                    selected={selected?.id === dp.id}
                    onSelect={(item) => {
                      setSelected(item);
                      setMobileView('map');
                    }}
                  />
                ))
              )}
            </div>
          </div>

          {/* Right Panel: Full-Height Interactive Leaflet Map + Slide-Over Detail Sheet */}
          <div
            className={cn(
              'ios-card relative min-h-0 overflow-hidden border border-border bg-card lg:col-span-8',
              mobileView === 'list' ? 'hidden lg:block' : 'block flex-1'
            )}
          >
            <MapContainer
              center={userPin ? [userPin.lat, userPin.lng] : DEFAULT_MAP_CENTER}
              zoom={12}
              className="z-0 h-full w-full"
              scrollWheelZoom
            >
              <TileLayer url={CARTODB_POSITRON_URL} attribution={CARTODB_ATTRIBUTION} />
              <MapInteractionBridge
                selected={selected}
                userPin={userPin}
                onMapClick={(lat, lng) => {
                  setUserPin({ lat, lng });
                  toast.message('Pin lokasi diperbarui, mengurutkan ulang jarak terdekat...');
                }}
              />

              {userPin && <Marker position={[userPin.lat, userPin.lng]} icon={userPinIcon} />}

              {dropPoints.map((dp) => (
                <Marker
                  key={dp.id}
                  position={[dp.lat, dp.lng]}
                  icon={createDropPointIcon(dp.capacityStatus, selected?.id === dp.id)}
                  eventHandlers={{
                    click: () => setSelected(dp),
                  }}
                />
              ))}
            </MapContainer>

            {/* Interactive Top-Left Pin Chip (with direct close button to clear pin) */}
            {!selected && (
              <div className="absolute left-14 top-3 z-[400] hidden items-center gap-2 rounded-full border border-border bg-card/95 py-1.5 pl-3.5 pr-2 text-[11px] font-medium text-foreground shadow-sm backdrop-blur-sm sm:inline-flex">
                {userPin ? (
                  <>
                    <span className="text-muted-foreground">Pin aktif:</span>
                    <span className="code-mono font-semibold">
                      {userPin.lat.toFixed(4)}, {userPin.lng.toFixed(4)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setUserPin(null);
                        setRadiusKm('');
                      }}
                      aria-label="Hapus pin lokasi"
                      className="flex h-5 w-5 items-center justify-center rounded-full bg-muted text-muted-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </>
                ) : (
                  <span className="pr-1.5 text-muted-foreground">
                    Klik titik mana saja di peta untuk menghitung jarak terdekat
                  </span>
                )}
              </div>
            )}

            {/* Calm Floating Map Legend */}
            <div className="pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap items-center gap-3 rounded-full border border-border bg-card/95 px-3.5 py-1.5 text-[11px] font-medium shadow-sm backdrop-blur-sm">
              <span className="inline-flex items-center gap-1.5 text-[#155E63]">
                <span className="h-2 w-2 rounded-full bg-[#155E63]" />
                Tersedia
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#8A5A12]">
                <span className="h-2 w-2 rounded-full bg-[#8A5A12]" />
                Hampir Penuh
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#9B2242]">
                <span className="h-2 w-2 rounded-full bg-[#9B2242]" />
                Penuh
              </span>
            </div>

            {/* Slide-Over Detail Sheet */}
            {selected && (
              <aside
                aria-label="Detail Drop-Point"
                className="ios-card animate-popover-in absolute inset-x-3 bottom-3 z-[500] flex max-h-[82%] flex-col border border-border bg-card p-5 shadow-[0_16px_40px_rgba(24,24,27,0.14)] lg:inset-y-3 lg:left-auto lg:right-3 lg:max-h-none lg:w-[368px]"
              >
                <div className="flex shrink-0 items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={CAPACITY_META[selected.capacityStatus].badgeVariant}>
                        {CAPACITY_META[selected.capacityStatus].label}
                      </Badge>
                      {selected.distanceKm !== null && (
                        <Badge variant="neutral" className="tabular-data">
                          {formatKm(selected.distanceKm)}
                        </Badge>
                      )}
                    </div>
                    <h2 className="mt-2 font-display text-lg font-bold text-foreground">
                      {selected.name}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    aria-label="Tutup detail drop-point"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="mt-3 min-h-0 flex-1 space-y-4 overflow-y-auto pr-0.5">
                  <div className="space-y-2 text-xs text-muted-foreground">
                    <p className="flex items-start gap-2">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-foreground" aria-hidden="true" />
                      <span className="text-foreground/85">{selected.address}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Clock className="h-3.5 w-3.5 shrink-0 text-foreground" aria-hidden="true" />
                      <span className="tabular-data text-foreground/85">
                        Jam operasional {selected.operatingHours}
                      </span>
                    </p>
                  </div>

                  <div className="ios-subcard bg-muted/60 p-3.5">
                    <CapacityProgressBar
                      currentLoadKg={selected.currentLoadKg}
                      maxCapacityKg={selected.maxCapacityKg}
                      occupancyPercent={selected.occupancyPercent}
                      capacityStatus={selected.capacityStatus}
                    />
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold text-muted-foreground">
                      Kategori limbah &amp; tarif poin
                    </h3>
                    <div className="ios-subcard mt-2 divide-y divide-border border border-border bg-card">
                      {selected.categories.map((cat) => (
                        <div key={cat.id} className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                          <span className="font-medium text-foreground">{cat.name}</span>
                          <div className="flex items-center gap-2.5">
                            <span className="tabular-data font-semibold text-foreground">
                              {formatPoints(cat.pointsPerKg)}/kg
                            </span>
                            <span className="tabular-data text-muted-foreground">
                              {cat.co2FactorPerKg.toFixed(1)} kg CO₂e
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-4 shrink-0 pt-1">
                  <Button
                    size="lg"
                    className="w-full"
                    disabled={selected.capacityStatus === 'FULL' || !selected.isActive}
                    onClick={() => handleDropOffCta(selected)}
                  >
                    {selected.capacityStatus === 'FULL' ? (
                      'Kapasitas Penuh — Pilih Titik Lain'
                    ) : (
                      <>
                        <span>Setor ke Sini</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </>
                    )}
                  </Button>
                </div>
              </aside>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
