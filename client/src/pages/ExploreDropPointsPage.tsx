import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Compass,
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
import { Input } from '@/components/ui/input';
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
    <div className={cn(!embeddedInShell && 'min-h-screen bg-background')}>
      {!embeddedInShell && (
        <header className="sticky top-0 z-30 bg-background/85 px-4 pt-3 pb-2 backdrop-blur-md lg:px-6">
          <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between rounded-full border border-border/80 bg-card/95 px-4 shadow-sm">
            <Link to="/" className="flex items-center gap-2.5 text-foreground">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#14171F] text-white">
                <Recycle className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="font-display text-base font-bold tracking-tight">
                EcoDrop<span className="text-primary">.</span>
              </span>
              <span className="ml-1 hidden text-xs text-muted-foreground sm:inline">
                Peta Titik Setor Bandung
              </span>
            </Link>

            <div className="flex items-center gap-2">
              {user ? (
                <Button asChild size="sm" className="rounded-full px-4">
                  <Link to="/dashboard">Buka Dashboard</Link>
                </Button>
              ) : (
                <>
                  <Button asChild variant="outline" size="sm" className="rounded-full px-4">
                    <Link to="/login">Masuk</Link>
                  </Button>
                  <Button asChild size="sm" className="rounded-full px-4">
                    <Link to="/register">Daftar Warga</Link>
                  </Button>
                </>
              )}
            </div>
          </div>
        </header>
      )}

      <div
        className={cn(
          'mx-auto max-w-[1440px]',
          embeddedInShell ? 'space-y-4' : 'space-y-4 px-4 py-4 lg:px-6 lg:py-5'
        )}
      >
        {/* Filter Bar */}
        <div className="rounded-[24px] border border-border/80 bg-card p-4 shadow-sm">
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama drop-point atau alamat..."
                aria-label="Cari drop-point"
                className="pl-9"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:flex lg:items-center">
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                aria-label="Filter kategori limbah"
                className="h-10 rounded-lg border border-input bg-card px-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">Semua Kategori</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>

              <select
                value={capacityStatus}
                onChange={(e) => setCapacityStatus(e.target.value as '' | CapacityStatus)}
                aria-label="Filter kapasitas"
                className="h-10 rounded-lg border border-input bg-card px-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">Semua Kapasitas</option>
                <option value="AVAILABLE">Tersedia (&lt;70%)</option>
                <option value="NEAR_FULL">Hampir Penuh (70–95%)</option>
                <option value="FULL">Penuh (&gt;95%)</option>
              </select>

              <select
                value={radiusKm}
                onChange={(e) => setRadiusKm(e.target.value)}
                disabled={!userPin}
                aria-label="Filter radius jarak"
                className="h-10 rounded-lg border border-input bg-card px-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
              >
                <option value="">Semua Jarak</option>
                <option value="3">Radius ≤ 3 km</option>
                <option value="5">Radius ≤ 5 km</option>
                <option value="10">Radius ≤ 10 km</option>
                <option value="20">Radius ≤ 20 km</option>
              </select>

              <Button
                type="button"
                variant="outline"
                onClick={handleLocateMe}
                disabled={locating}
                className="justify-center"
              >
                <Crosshair className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>{locating ? 'Mencari...' : 'Lokasi Saya'}</span>
              </Button>
            </div>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-xs text-muted-foreground">
            <div className="flex flex-wrap items-center gap-2">
              <Compass className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              {userPin ? (
                <span>
                  Pin posisi aktif:{' '}
                  <strong className="tabular-data font-medium text-foreground">
                    {userPin.lat.toFixed(4)}, {userPin.lng.toFixed(4)}
                  </strong>{' '}
                  (diurutkan jarak Haversine terdekat). Klik peta untuk memindahkan pin.
                </span>
              ) : (
                <span>
                  Klik <strong>Lokasi Saya</strong> atau klik titik mana saja di peta untuk mengurutkan jarak terdekat.
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {userPin && (
                <button
                  type="button"
                  onClick={() => {
                    setUserPin(null);
                    setRadiusKm('');
                  }}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Hapus Pin
                </button>
              )}
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1 text-xs font-medium text-destructive-ink hover:underline"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Reset Filter
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Mobile View Toggle */}
        <div className="flex rounded-full border border-border bg-card p-1 shadow-sm lg:hidden">
          <button
            type="button"
            onClick={() => setMobileView('map')}
            className={cn(
              'flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-full text-sm font-medium transition-colors',
              mobileView === 'map' ? 'bg-[#14171F] text-white' : 'text-muted-foreground'
            )}
          >
            <MapIcon className="h-4 w-4" aria-hidden="true" />
            <span>Peta</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileView('list')}
            className={cn(
              'flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-full text-sm font-medium transition-colors',
              mobileView === 'list' ? 'bg-[#14171F] text-white' : 'text-muted-foreground'
            )}
          >
            <List className="h-4 w-4" aria-hidden="true" />
            <span>Daftar ({dropPoints.length})</span>
          </button>
        </div>

        {/* Split-Pane Bento Explorer */}
        <div className="grid grid-cols-1 gap-4 lg:h-[calc(100vh-230px)] lg:min-h-[540px] lg:grid-cols-12">
          {/* Left Panel: Drop-Point List */}
          <div
            className={cn(
              'flex flex-col gap-3 overflow-y-auto pr-0.5 lg:col-span-4',
              mobileView === 'map' ? 'hidden lg:flex' : 'flex'
            )}
          >
            <div className="flex items-center justify-between px-1 text-xs text-muted-foreground">
              <span>
                Menampilkan <strong className="tabular-data text-foreground">{dropPoints.length}</strong>{' '}
                drop-point aktif
              </span>
              {userPin && <span>Urutan: Terdekat</span>}
            </div>

            {loading ? (
              <div className="space-y-3" aria-busy="true">
                <span className="sr-only">Memuat daftar drop-point...</span>
                {[1, 2, 3].map((n) => (
                  <Skeleton key={n} className="h-40 rounded-2xl" />
                ))}
              </div>
            ) : error ? (
              <div className="rounded-2xl border border-rose-300 bg-destructive-soft p-5 text-sm text-destructive-ink">
                <p className="font-medium">{error}</p>
                <Button variant="outline" size="sm" onClick={() => void fetchDropPoints()} className="mt-3">
                  Coba Lagi
                </Button>
              </div>
            ) : dropPoints.length === 0 ? (
              <div className="rounded-2xl border border-border bg-card p-6 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                  <MapPin className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="mt-3 font-display text-base font-semibold text-foreground">
                  Tidak ada drop-point yang cocok
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Ubah kombinasi kategori limbah, kapasitas, atau perlebar radius pencarian Anda.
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
                  onSelect={(item) => setSelected(item)}
                />
              ))
            )}
          </div>

          {/* Right Panel: Interactive Leaflet Map + Slide-Over Detail Drawer */}
          <div
            className={cn(
              'relative overflow-hidden rounded-[28px] border border-border/80 bg-card shadow-sm lg:col-span-8',
              mobileView === 'list' ? 'hidden lg:block' : 'block h-[520px] lg:h-full'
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
                  toast.message('Pin lokasi diperbarui, menghitung ulang jarak Haversine...');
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

            {/* Map Legend */}
            <div className="pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap gap-1.5 rounded-xl border border-border bg-card/95 px-2.5 py-2 text-[11px] shadow-md">
              <span className="inline-flex items-center gap-1 font-medium text-[#0E7490]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#0E7490]" />
                Tersedia (&lt;70%)
              </span>
              <span className="inline-flex items-center gap-1 font-medium text-[#854D0E]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#A16207]" />
                Hampir Penuh (70–95%)
              </span>
              <span className="inline-flex items-center gap-1 font-medium text-[#9F1239]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#BE123C]" />
                Penuh (&gt;95%)
              </span>
            </div>

            {/* Detail Drawer */}
            {selected && (
              <aside
                aria-label="Detail Drop-Point"
                className="absolute inset-x-3 bottom-3 z-[500] max-h-[82%] overflow-y-auto rounded-2xl border border-border bg-card p-5 shadow-lg lg:inset-y-3 lg:left-auto lg:right-3 lg:max-h-none lg:w-[370px]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={CAPACITY_META[selected.capacityStatus].badgeVariant}>
                        {CAPACITY_META[selected.capacityStatus].label}
                      </Badge>
                      <Badge variant={selected.isActive ? 'primary' : 'neutral'}>
                        {selected.isActive ? 'Buka' : 'Tutup'}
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
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setSelected(null)}
                    aria-label="Tutup detail drop-point"
                    className="h-8 w-8 shrink-0"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>

                <div className="mt-3 space-y-2 text-xs text-slate-700">
                  <p className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <span>{selected.address}</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Clock className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <span className="tabular-data">Jam operasional: {selected.operatingHours}</span>
                  </p>
                </div>

                <div className="mt-4 rounded-xl border border-border bg-muted/50 p-3.5">
                  <CapacityProgressBar
                    currentLoadKg={selected.currentLoadKg}
                    maxCapacityKg={selected.maxCapacityKg}
                    occupancyPercent={selected.occupancyPercent}
                    capacityStatus={selected.capacityStatus}
                  />
                </div>

                <div className="mt-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Kategori Limbah & Tarif
                  </h3>
                  <div className="mt-2 divide-y divide-border rounded-xl border border-border">
                    {selected.categories.map((cat) => (
                      <div key={cat.id} className="flex items-center justify-between px-3 py-2 text-xs">
                        <span className="font-medium text-foreground">{cat.name}</span>
                        <div className="flex items-center gap-2">
                          <span className="tabular-data font-semibold text-accent-ink">
                            {formatPoints(cat.pointsPerKg)}/kg
                          </span>
                          <span className="tabular-data text-muted-foreground">
                            {cat.co2FactorPerKg.toFixed(2)} kg CO₂e
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-5">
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
