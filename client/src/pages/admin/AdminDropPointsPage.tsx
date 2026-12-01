import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  History,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  RotateCcw,
  Truck,
} from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { CapacityProgressBar } from '@/components/shared/CapacityProgressBar';
import { EmptyState } from '@/components/shared/EmptyState';
import { CoordinatePickerMap } from '@/components/shared/CoordinatePickerMap';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal, ModalCloseButton } from '@/components/ui/modal';
import { SearchInput } from '@/components/ui/search-input';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { cn, formatDateTime, formatKg } from '@/lib/utils';
import { ApiSuccessResponse } from '@/types/auth';
import { DropPoint, EvacuationLogItem, WasteCategory } from '@/types/spatial';

type HubFilter = 'all' | 'critical' | 'active' | 'inactive';
const PAGE_SIZE = 6;

const dropPointFormSchema = z.object({
  name: z.string().trim().min(3, 'Nama minimal 3 karakter').max(120),
  address: z.string().trim().min(5, 'Alamat minimal 5 karakter').max(300),
  lat: z.coerce.number().min(-90, 'Latitude tidak valid').max(90),
  lng: z.coerce.number().min(-180, 'Longitude tidak valid').max(180),
  operatingHours: z.string().trim().min(3, 'Jam operasional wajib diisi').max(60),
  maxCapacityKg: z.coerce.number().positive('Kapasitas harus > 0').max(100000),
  isActive: z.boolean(),
  wasteCategoryIds: z.array(z.string()).min(1, 'Pilih minimal satu kategori limbah'),
});

export function AdminDropPointsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [dropPoints, setDropPoints] = useState<DropPoint[]>([]);
  const [categories, setCategories] = useState<WasteCategory[]>([]);
  const [loading, setLoading] = useState(true);

  const filterParam = searchParams.get('filter');
  const hubFilter: HubFilter =
    filterParam === 'critical' || filterParam === 'active' || filterParam === 'inactive'
      ? filterParam
      : 'all';
  const search = searchParams.get('q') ?? '';

  const updateHubParams = useCallback(
    (updates: { filter?: HubFilter; q?: string }) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (updates.filter !== undefined) {
            if (updates.filter === 'all') next.delete('filter');
            else next.set('filter', updates.filter);
          }
          if (updates.q !== undefined) {
            if (!updates.q) next.delete('q');
            else next.set('q', updates.q);
          }
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const setHubFilter = (next: HubFilter) => updateHubParams({ filter: next });
  const setSearch = (next: string) => updateHubParams({ q: next });
  const [page, setPage] = useState(1);

  // Form Modal State
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<DropPoint | null>(null);
  const [formState, setFormState] = useState({
    name: '',
    address: '',
    lat: '-6.9125',
    lng: '107.6155',
    operatingHours: '08:00 - 17:00',
    maxCapacityKg: '400',
    isActive: true,
    wasteCategoryIds: [] as string[],
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [savingForm, setSavingForm] = useState(false);

  // Evacuation Modal State
  const [evacTarget, setEvacTarget] = useState<DropPoint | null>(null);
  const [partnerName, setPartnerName] = useState('');
  const [evacNotes, setEvacNotes] = useState('');
  const [submittingEvac, setSubmittingEvac] = useState(false);

  // Evacuation History Modal State
  const [historyTarget, setHistoryTarget] = useState<DropPoint | null>(null);
  const [historyLogs, setHistoryLogs] = useState<EvacuationLogItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [dpRes, catRes] = await Promise.all([
        api.get<ApiSuccessResponse<DropPoint[]>>('/drop-points'),
        api.get<ApiSuccessResponse<WasteCategory[]>>('/waste-categories'),
      ]);
      setDropPoints(dpRes.data.data);
      setCategories(catRes.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat data drop-point'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    setPage(1);
  }, [hubFilter, search]);

  function openCreateModal() {
    setEditing(null);
    setFormErrors({});
    setFormState({
      name: '',
      address: '',
      lat: '-6.9125',
      lng: '107.6155',
      operatingHours: '08:00 - 17:00',
      maxCapacityKg: '400',
      isActive: true,
      wasteCategoryIds: categories.filter((c) => c.isActive).map((c) => c.id),
    });
    setFormOpen(true);
  }

  function openEditModal(dp: DropPoint) {
    setEditing(dp);
    setFormErrors({});
    setFormState({
      name: dp.name,
      address: dp.address,
      lat: String(dp.lat),
      lng: String(dp.lng),
      operatingHours: dp.operatingHours,
      maxCapacityKg: String(dp.maxCapacityKg),
      isActive: dp.isActive,
      wasteCategoryIds: dp.categories.map((c) => c.id),
    });
    setFormOpen(true);
  }

  function toggleCategoryId(id: string) {
    setFormState((prev) => ({
      ...prev,
      wasteCategoryIds: prev.wasteCategoryIds.includes(id)
        ? prev.wasteCategoryIds.filter((item) => item !== id)
        : [...prev.wasteCategoryIds, id],
    }));
  }

  async function handleSaveDropPoint(e: FormEvent) {
    e.preventDefault();
    setFormErrors({});
    const parsed = dropPointFormSchema.safeParse(formState);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!next[key]) next[key] = issue.message;
      }
      setFormErrors(next);
      return;
    }

    setSavingForm(true);
    try {
      if (editing) {
        await api.patch(`/drop-points/${editing.id}`, parsed.data);
        toast.success(`Drop-point "${parsed.data.name}" diperbarui`);
      } else {
        await api.post('/drop-points', parsed.data);
        toast.success(`Drop-point "${parsed.data.name}" ditambahkan`);
      }
      setFormOpen(false);
      await loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menyimpan drop-point'));
    } finally {
      setSavingForm(false);
    }
  }

  async function handleEvacuateSubmit(e: FormEvent) {
    e.preventDefault();
    if (!evacTarget) return;
    setSubmittingEvac(true);
    try {
      await api.post(`/drop-points/${evacTarget.id}/evacuate`, {
        partnerName: partnerName.trim() || undefined,
        notes: evacNotes.trim() || undefined,
      });
      toast.success(`Pengosongan ${evacTarget.name} tercatat. Kapasitas direset ke 0 kg.`);
      setEvacTarget(null);
      setPartnerName('');
      setEvacNotes('');
      await loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal mencatat pengosongan'));
    } finally {
      setSubmittingEvac(false);
    }
  }

  async function openHistoryModal(dp: DropPoint) {
    setHistoryTarget(dp);
    setLoadingHistory(true);
    setHistoryLogs([]);
    try {
      const res = await api.get<ApiSuccessResponse<EvacuationLogItem[]>>(
        `/drop-points/${dp.id}/evacuations`,
        { params: { limit: 30 } }
      );
      setHistoryLogs(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat riwayat pengosongan'));
    } finally {
      setLoadingHistory(false);
    }
  }

  const activeCount = dropPoints.filter((dp) => dp.isActive).length;
  const inactiveCount = dropPoints.length - activeCount;
  const totalLoadKg = dropPoints.reduce((sum, dp) => sum + dp.currentLoadKg, 0);
  const criticalCount = dropPoints.filter((dp) => dp.isActive && dp.occupancyPercent >= 80).length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...dropPoints]
      .filter((dp) => {
        if (hubFilter === 'critical' && !(dp.isActive && dp.occupancyPercent >= 80)) return false;
        if (hubFilter === 'active' && !dp.isActive) return false;
        if (hubFilter === 'inactive' && dp.isActive) return false;
        if (q) {
          return dp.name.toLowerCase().includes(q) || dp.address.toLowerCase().includes(q);
        }
        return true;
      })
      .sort((a, b) => b.occupancyPercent - a.occupancyPercent);
  }, [dropPoints, hubFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedDropPoints = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, safePage]);

  return (
    <div className="space-y-6">
      {/* Editorial Header + Inline Network Health Metrics + Primary Action */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-bold text-primary">Jaringan Hub · Kota Bandung</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-[32px]">
            Manajemen Drop-Point
          </h1>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between lg:gap-7">
          <div className="grid grid-cols-3 gap-4 border-t border-border/70 pt-3.5 sm:flex sm:items-center sm:gap-7 sm:border-t-0 sm:pt-0">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Hub aktif</p>
              <p className="tabular-data mt-0.5 font-display text-lg font-extrabold text-foreground sm:text-xl">
                {activeCount}/{dropPoints.length}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Total beban</p>
              <p className="tabular-data mt-0.5 font-display text-lg font-extrabold text-primary sm:text-xl">
                {formatKg(totalLoadKg, 1)}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Kritis (≥80%)</p>
              <p
                className={cn(
                  'tabular-data mt-0.5 font-display text-lg font-extrabold sm:text-xl',
                  criticalCount > 0 ? 'text-destructive' : 'text-foreground'
                )}
              >
                {criticalCount}
              </p>
            </div>
          </div>

          <Button onClick={openCreateModal} size="default" className="w-full shrink-0 sm:w-auto">
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Tambah Drop-Point</span>
          </Button>
        </div>
      </div>

      {/* Unified Borderless Filter Toolbar (Full-width 4-col tabs on mobile, inline on sm+) */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="grid w-full grid-cols-2 gap-1 rounded-[22px] bg-surface-low p-1 sm:inline-flex sm:h-10 sm:w-fit sm:self-start sm:items-center sm:rounded-full">
          {[
            { key: 'all' as const, label: 'Semua', count: dropPoints.length },
            { key: 'critical' as const, label: 'Kritis', count: criticalCount },
            { key: 'active' as const, label: 'Aktif', count: activeCount },
            { key: 'inactive' as const, label: 'Nonaktif', count: inactiveCount },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setHubFilter(tab.key)}
              className={cn(
                'tabular-data inline-flex h-8 select-none touch-manipulation items-center justify-center whitespace-nowrap rounded-full px-3 text-xs font-bold transition-colors sm:px-4 sm:text-sm',
                hubFilter === tab.key
                  ? tab.key === 'critical' && criticalCount > 0
                    ? 'bg-destructive text-white'
                    : 'bg-primary text-primary-foreground'
                  : 'text-foreground hover:bg-muted'
              )}
            >
              <span>{tab.label} ({tab.count})</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Cari nama hub atau alamat..."
            ariaLabel="Cari drop-point"
            className="flex-1 lg:w-72 lg:flex-none"
          />

          {(hubFilter !== 'all' || search.trim().length > 0) && (
            <Button
              type="button"
              variant="tonal"
              size="sm"
              onClick={() => updateHubParams({ filter: 'all', q: '' })}
              className="shrink-0 text-destructive-ink hover:bg-destructive-soft hover:text-destructive-ink"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </Button>
          )}
        </div>
      </div>

      {/* 3-Column Hub Capacity Card Grid (sorted by highest occupancy first) */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" aria-busy="true">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <Skeleton key={n} className="ios-card h-64" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<MapPin className="h-5 w-5" aria-hidden="true" />}
          title="Tidak ada drop-point pada filter ini"
          description="Ubah tab status atau kata kunci pencarian untuk melihat hub lainnya."
          onReset={
            hubFilter !== 'all' || search.trim().length > 0
              ? () => updateHubParams({ filter: 'all', q: '' })
              : undefined
          }
        />
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {paginatedDropPoints.map((dp) => {
              const isCritical = dp.isActive && dp.occupancyPercent >= 80;
              return (
                <article
                  key={dp.id}
                  className={cn(
                    'ios-card flex h-full flex-col justify-between gap-4 p-5 transition-colors duration-150',
                    isCritical
                      ? 'bg-destructive-soft/50 ring-1 ring-inset ring-destructive/20'
                      : 'bg-surface-low hover:bg-primary-soft/65'
                  )}
                >
                  <div className="space-y-3">
                    {/* Top Row: Status Pills + Utility Icon Actions */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={cn(
                            'inline-flex items-center rounded-full px-3 py-1 text-xs font-medium',
                            dp.isActive
                              ? 'bg-secondary text-tertiary'
                              : 'bg-card text-muted-foreground'
                          )}
                        >
                          {dp.isActive ? 'Aktif' : 'Nonaktif'}
                        </span>
                        {isCritical && (
                          <span className="inline-flex items-center rounded-full bg-destructive-soft px-3 py-1 text-xs font-medium text-destructive-ink">
                            Kritis
                          </span>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <Button
                          type="button"
                          variant="inverse"
                          size="sm"
                          onClick={() => void openHistoryModal(dp)}
                          aria-label={`Riwayat pengosongan ${dp.name}`}
                          title="Riwayat pengosongan"
                        >
                          <History className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                          <span className="tabular-data">{dp.evacuationCount}</span>
                        </Button>
                        <Button
                          type="button"
                          variant="inverse"
                          size="icon-sm"
                          onClick={() => openEditModal(dp)}
                          aria-label={`Edit ${dp.name}`}
                          title="Edit drop-point"
                        >
                          <Pencil className="h-3.5 w-3.5 text-foreground" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>

                    {/* Hub Identity & Operational Meta */}
                    <div>
                      <h2 className="line-clamp-1 font-display text-base font-extrabold text-foreground">
                        {dp.name}
                      </h2>
                      <div className="mt-1.5 space-y-1 text-xs text-muted-foreground">
                        <p className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                          <span className="truncate text-foreground/85">{dp.address}</span>
                        </p>
                        <p className="tabular-data flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">
                            {dp.operatingHours} · {dp.categories.length} kategori limbah
                          </span>
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Bottom Pure-White Capacity & Evacuation Control Box */}
                  <div className="ios-subcard space-y-3 bg-card p-4">
                    <CapacityProgressBar
                      currentLoadKg={dp.currentLoadKg}
                      maxCapacityKg={dp.maxCapacityKg}
                      occupancyPercent={dp.occupancyPercent}
                      capacityStatus={dp.capacityStatus}
                    />
                    <Button
                      type="button"
                      variant={isCritical ? 'default' : 'tonal'}
                      size="sm"
                      className="w-full"
                      disabled={dp.currentLoadKg <= 0}
                      onClick={() => {
                        setEvacTarget(dp);
                        setPartnerName('');
                        setEvacNotes('');
                      }}
                    >
                      <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {dp.currentLoadKg > 0 ? 'Catat Pengosongan' : 'Hub Kosong (0 kg)'}
                      </span>
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex flex-col items-center justify-between gap-3 pt-1 sm:flex-row">
              <p className="tabular-data text-xs font-medium text-muted-foreground">
                Menampilkan {(safePage - 1) * PAGE_SIZE + 1}-
                {Math.min(safePage * PAGE_SIZE, filtered.length)} dari {filtered.length} drop-point
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="tonal"
                  size="sm"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sebelumnya</span>
                </Button>
                <span className="tabular-data px-2 text-xs font-bold text-foreground">
                  {safePage} / {totalPages}
                </span>
                <Button
                  type="button"
                  variant="tonal"
                  size="sm"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  <span>Berikutnya</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modal Tambah / Edit Drop-Point */}
      <Modal
        open={formOpen}
        onClose={() => !savingForm && setFormOpen(false)}
        canClose={!savingForm}
        ariaLabel={editing ? 'Edit Drop-Point' : 'Tambah Drop-Point'}
        className="max-w-2xl"
        header={
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-extrabold text-foreground">
              {editing ? 'Edit Drop-Point' : 'Tambah Drop-Point Baru'}
            </h2>
            <ModalCloseButton
              disabled={savingForm}
              onClick={() => setFormOpen(false)}
              ariaLabel="Tutup modal drop-point"
            />
          </div>
        }
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="tonal"
              onClick={() => setFormOpen(false)}
              disabled={savingForm}
              className="w-full sm:w-auto"
            >
              Batal
            </Button>
            <Button type="submit" form="admin-droppoint-form" disabled={savingForm} className="w-full sm:w-auto">
              {savingForm && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>{editing ? 'Simpan Perubahan' : 'Tambah Drop-Point'}</span>
            </Button>
          </div>
        }
      >
        <form id="admin-droppoint-form" onSubmit={handleSaveDropPoint} className="space-y-4" noValidate>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="dp-name">Nama Drop-Point</Label>
                <Input
                  id="dp-name"
                  value={formState.name}
                  onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                  aria-invalid={Boolean(formErrors.name)}
                />
                {formErrors.name && <p className="text-xs text-destructive-ink">{formErrors.name}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="dp-hours">Jam Operasional</Label>
                <Input
                  id="dp-hours"
                  placeholder="08:00 - 17:00"
                  value={formState.operatingHours}
                  onChange={(e) => setFormState({ ...formState, operatingHours: e.target.value })}
                  aria-invalid={Boolean(formErrors.operatingHours)}
                />
                {formErrors.operatingHours && (
                  <p className="text-xs text-destructive-ink">{formErrors.operatingHours}</p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="dp-address">Alamat Lengkap</Label>
              <Input
                id="dp-address"
                value={formState.address}
                onChange={(e) => setFormState({ ...formState, address: e.target.value })}
                aria-invalid={Boolean(formErrors.address)}
              />
              {formErrors.address && <p className="text-xs text-destructive-ink">{formErrors.address}</p>}
            </div>

            <div className="ios-subcard space-y-2.5 bg-surface-low p-4">
              <p className="text-xs font-bold text-foreground">
                Pin Koordinat Peta (klik peta untuk mengisi lokasi)
              </p>
              <CoordinatePickerMap
                lat={!Number.isNaN(Number(formState.lat)) ? Number(formState.lat) : null}
                lng={!Number.isNaN(Number(formState.lng)) ? Number(formState.lng) : null}
                onChange={(lat, lng) => setFormState((p) => ({ ...p, lat: String(lat), lng: String(lng) }))}
                heightClass="h-48"
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label htmlFor="dp-lat" className="text-xs">Latitude</Label>
                  <Input
                    id="dp-lat"
                    className="tabular-data"
                    value={formState.lat}
                    onChange={(e) => setFormState({ ...formState, lat: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="dp-lng" className="text-xs">Longitude</Label>
                  <Input
                    id="dp-lng"
                    className="tabular-data"
                    value={formState.lng}
                    onChange={(e) => setFormState({ ...formState, lng: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="dp-cap" className="text-xs">Kapasitas Maks (kg)</Label>
                  <Input
                    id="dp-cap"
                    type="number"
                    className="tabular-data"
                    value={formState.maxCapacityKg}
                    onChange={(e) => setFormState({ ...formState, maxCapacityKg: e.target.value })}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Kategori Limbah yang Diterima</Label>
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => {
                  const checked = formState.wasteCategoryIds.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggleCategoryId(cat.id)}
                      aria-pressed={checked}
                      className={cn(
                        'inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors',
                        checked
                          ? 'bg-primary text-white'
                          : 'bg-surface-low text-muted-foreground hover:bg-secondary hover:text-tertiary'
                      )}
                    >
                      {checked && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                      <span>{cat.name}</span>
                    </button>
                  );
                })}
              </div>
              {formErrors.wasteCategoryIds && (
                <p className="text-xs text-destructive-ink">{formErrors.wasteCategoryIds}</p>
              )}
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-foreground">
              <input
                type="checkbox"
                checked={formState.isActive}
                onChange={(e) => setFormState({ ...formState, isActive: e.target.checked })}
                className="h-4 w-4 accent-primary"
              />
              <span>Drop-point aktif dan tampil di peta publik</span>
            </label>
        </form>
      </Modal>

      {/* Modal Catat Pengosongan */}
      <Modal
        open={Boolean(evacTarget)}
        onClose={() => !submittingEvac && setEvacTarget(null)}
        canClose={!submittingEvac}
        ariaLabel="Catat Pengosongan Drop-Point"
        className="max-w-md"
        header={
          evacTarget && (
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-extrabold text-foreground">Catat Pengosongan</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">{evacTarget.name}</p>
              </div>
              <ModalCloseButton
                disabled={submittingEvac}
                onClick={() => setEvacTarget(null)}
                ariaLabel="Tutup catat pengosongan"
              />
            </div>
          )
        }
        footer={
          evacTarget && (
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="tonal"
                onClick={() => setEvacTarget(null)}
                disabled={submittingEvac}
                className="w-full sm:w-auto"
              >
                Batal
              </Button>
              <Button type="submit" form="admin-evac-form" disabled={submittingEvac} className="w-full sm:w-auto">
                {submittingEvac && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>Konfirmasi Pengosongan</span>
              </Button>
            </div>
          )
        }
      >
        {evacTarget && (
          <>
            <div className="ios-subcard bg-primary-soft p-4">
              <p className="text-xs font-medium text-tertiary/80">
                Volume yang akan diangkut dan direset ke 0 kg:
              </p>
              <p className="tabular-data mt-1 font-display text-2xl font-extrabold text-primary">
                {formatKg(evacTarget.currentLoadKg, 2)}
              </p>
            </div>

            <form id="admin-evac-form" onSubmit={handleEvacuateSubmit} className="mt-4 space-y-3.5">
              <div className="space-y-1.5">
                <Label htmlFor="evac-partner">Nama Mitra / Armada Truk (Opsional)</Label>
                <Input
                  id="evac-partner"
                  placeholder="Contoh: PT Mitra Daur Ulang Nusantara"
                  value={partnerName}
                  onChange={(e) => setPartnerName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="evac-notes">Catatan Pengangkutan (Opsional)</Label>
                <Input
                  id="evac-notes"
                  placeholder="Nomor surat jalan atau catatan kondisi"
                  value={evacNotes}
                  onChange={(e) => setEvacNotes(e.target.value)}
                />
              </div>
            </form>
          </>
        )}
      </Modal>

      {/* Modal Riwayat Pengosongan */}
      <Modal
        open={Boolean(historyTarget)}
        onClose={() => setHistoryTarget(null)}
        ariaLabel="Riwayat Pengosongan"
        className="max-w-md"
        header={
          historyTarget && (
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-extrabold text-foreground">Riwayat Pengosongan</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">{historyTarget.name}</p>
              </div>
              <ModalCloseButton onClick={() => setHistoryTarget(null)} ariaLabel="Tutup riwayat" />
            </div>
          )
        }
        footer={
          historyTarget && (
            <div className="flex justify-end">
              <Button type="button" variant="tonal" onClick={() => setHistoryTarget(null)} className="w-full sm:w-auto">
                Tutup
              </Button>
            </div>
          )
        }
      >
        {historyTarget && (
          <div className="space-y-2.5">
            {loadingHistory ? (
              <div className="space-y-2.5">
                <Skeleton className="ios-subcard h-20" />
                <Skeleton className="ios-subcard h-20" />
              </div>
            ) : historyLogs.length === 0 ? (
              <div className="ios-subcard bg-surface-low p-6 text-center text-sm text-muted-foreground">
                Belum ada catatan pengosongan pada drop-point ini.
              </div>
            ) : (
              historyLogs.map((log) => (
                <div key={log.id} className="ios-subcard bg-surface-low p-4 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="tabular-data font-display text-sm font-extrabold text-primary">
                      {formatKg(log.evacuatedWeightKg, 2)}
                    </span>
                    <span className="tabular-data text-muted-foreground">
                      {formatDateTime(log.evacuatedAt)}
                    </span>
                  </div>
                  <p className="mt-1 font-semibold text-foreground">
                    Dicatat oleh: {log.performedBy.fullName}
                  </p>
                  {log.notes && <p className="mt-1 text-muted-foreground">{log.notes}</p>}
                </div>
              ))
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
