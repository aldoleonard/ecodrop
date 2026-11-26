import { FormEvent, useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  History,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Search,
  Truck,
  Weight,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { CapacityProgressBar } from '@/components/shared/CapacityProgressBar';
import { CoordinatePickerMap } from '@/components/shared/CoordinatePickerMap';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { formatDateTime, formatKg } from '@/lib/utils';
import { ApiSuccessResponse } from '@/types/auth';
import { DropPoint, EvacuationLogItem, WasteCategory } from '@/types/spatial';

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
  const [dropPoints, setDropPoints] = useState<DropPoint[]>([]);
  const [categories, setCategories] = useState<WasteCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [onlyCritical, setOnlyCritical] = useState(false);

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

  // Evacuation History Drawer State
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

  async function openHistoryDrawer(dp: DropPoint) {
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
  const totalLoadKg = dropPoints.reduce((sum, dp) => sum + dp.currentLoadKg, 0);
  const criticalCount = dropPoints.filter((dp) => dp.isActive && dp.occupancyPercent >= 70).length;
  const totalEvacuations = dropPoints.reduce((sum, dp) => sum + dp.evacuationCount, 0);

  const filtered = dropPoints.filter((dp) => {
    if (onlyCritical && dp.occupancyPercent < 70) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return dp.name.toLowerCase().includes(q) || dp.address.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Manajemen Drop-Point & Evakuasi
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Kelola titik setor, okupansi kapasitas real-time, dan catat pengangkutan truk mitra.
          </p>
        </div>
        <Button onClick={openCreateModal}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Tambah Drop-Point</span>
        </Button>
      </div>

      {/* KPI Bento Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Drop-Point Aktif</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-primary">
                <MapPin className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="tabular-data mt-2 text-2xl font-semibold text-foreground">{activeCount}</p>
            <p className="mt-1 text-xs text-muted-foreground">dari {dropPoints.length} total titik terdaftar</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Total Beban Tersimpan</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-primary">
                <Weight className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="tabular-data mt-2 text-2xl font-semibold text-foreground">
              {formatKg(totalLoadKg, 1)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">akumulasi seluruh drop-point</p>
          </CardContent>
        </Card>

        <Card className={criticalCount > 0 ? 'border-rose-300' : undefined}>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Okupansi Kritis (≥70%)</span>
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                  criticalCount > 0 ? 'bg-destructive-soft text-destructive-ink' : 'bg-muted text-primary'
                }`}
              >
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="tabular-data mt-2 text-2xl font-semibold text-foreground">{criticalCount}</p>
            <p className="mt-1 text-xs text-muted-foreground">perlu jadwal pengosongan</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Total Pengosongan</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-primary">
                <Truck className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="tabular-data mt-2 text-2xl font-semibold text-foreground">{totalEvacuations}</p>
            <p className="mt-1 text-xs text-muted-foreground">tercatat pada EvacuationLog</p>
          </CardContent>
        </Card>
      </div>

      {/* Filter & List */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Daftar Titik Setor</CardTitle>
            <CardDescription>Klik Catat Pengosongan untuk mereset beban ke 0 kg secara atomik.</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama atau alamat..."
                className="pl-9"
              />
            </div>
            <Button
              type="button"
              variant={onlyCritical ? 'destructive' : 'outline'}
              size="sm"
              onClick={() => setOnlyCritical((v) => !v)}
            >
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hanya Kritis (≥70%)</span>
            </Button>
          </div>
        </CardHeader>

        <CardContent>
          {loading ? (
            <div className="space-y-3" aria-busy="true">
              {[1, 2, 3].map((n) => (
                <Skeleton key={n} className="h-24 rounded-xl" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              Tidak ada drop-point yang sesuai filter saat ini.
            </div>
          ) : (
            <div className="divide-y divide-border rounded-xl border border-border">
              {filtered.map((dp) => (
                <div
                  key={dp.id}
                  className="flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-sm font-semibold text-foreground">{dp.name}</h3>
                      <Badge variant={dp.isActive ? 'primary' : 'neutral'}>
                        {dp.isActive ? 'Aktif' : 'Nonaktif'}
                      </Badge>
                      {dp.occupancyPercent > 80 && <Badge variant="danger">Kritis &gt;80%</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground">{dp.address}</p>
                    <p className="tabular-data text-xs text-muted-foreground">
                      {dp.operatingHours} · {dp.lat.toFixed(4)}, {dp.lng.toFixed(4)} ·{' '}
                      {dp.categories.length} kategori
                    </p>
                  </div>

                  <div className="w-full lg:w-64">
                    <CapacityProgressBar
                      currentLoadKg={dp.currentLoadKg}
                      maxCapacityKg={dp.maxCapacityKg}
                      occupancyPercent={dp.occupancyPercent}
                      capacityStatus={dp.capacityStatus}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button variant="outline" size="sm" onClick={() => openEditModal(dp)}>
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={dp.currentLoadKg <= 0}
                      onClick={() => {
                        setEvacTarget(dp);
                        setPartnerName('');
                        setEvacNotes('');
                      }}
                    >
                      <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Pengosongan</span>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void openHistoryDrawer(dp)}
                      aria-label={`Riwayat pengosongan ${dp.name}`}
                    >
                      <History className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="tabular-data">{dp.evacuationCount}</span>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modal Tambah / Edit Drop-Point */}
      {formOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-label={editing ? 'Edit Drop-Point' : 'Tambah Drop-Point'}
          >
            <div className="ios-card animate-popover-in max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-border bg-card p-6 shadow-[0_20px_50px_rgba(24,24,27,0.2)]">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-foreground">
                {editing ? 'Edit Drop-Point' : 'Tambah Drop-Point Baru'}
              </h2>
              <Button variant="ghost" size="icon" onClick={() => setFormOpen(false)} aria-label="Tutup modal">
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>

            <form onSubmit={handleSaveDropPoint} className="mt-4 space-y-4" noValidate>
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

              <div className="space-y-2 rounded-xl border border-border bg-muted/50 p-3.5">
                <p className="text-xs font-medium text-foreground">
                  Interactive Map Coordinate Picker (klik peta untuk mengisi koordinat)
                </p>
                <CoordinatePickerMap
                  lat={!Number.isNaN(Number(formState.lat)) ? Number(formState.lat) : null}
                  lng={!Number.isNaN(Number(formState.lng)) ? Number(formState.lng) : null}
                  onChange={(lat, lng) => setFormState((p) => ({ ...p, lat: String(lat), lng: String(lng) }))}
                  heightClass="h-48"
                />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <Label htmlFor="dp-lat" className="text-xs">
                      Latitude
                    </Label>
                    <Input
                      id="dp-lat"
                      className="tabular-data"
                      value={formState.lat}
                      onChange={(e) => setFormState({ ...formState, lat: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="dp-lng" className="text-xs">
                      Longitude
                    </Label>
                    <Input
                      id="dp-lng"
                      className="tabular-data"
                      value={formState.lng}
                      onChange={(e) => setFormState({ ...formState, lng: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="dp-cap" className="text-xs">
                      Kapasitas Maks (kg)
                    </Label>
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
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {categories.map((cat) => {
                    const checked = formState.wasteCategoryIds.includes(cat.id);
                    return (
                      <label
                        key={cat.id}
                        className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                          checked
                            ? 'border-primary bg-primary-soft text-primary'
                            : 'border-border bg-card text-foreground hover:bg-muted'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCategoryId(cat.id)}
                          className="accent-primary"
                        />
                        <span className="truncate">{cat.name}</span>
                      </label>
                    );
                  })}
                </div>
                {formErrors.wasteCategoryIds && (
                  <p className="text-xs text-destructive-ink">{formErrors.wasteCategoryIds}</p>
                )}
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
                <input
                  type="checkbox"
                  checked={formState.isActive}
                  onChange={(e) => setFormState({ ...formState, isActive: e.target.checked })}
                  className="accent-primary"
                />
                <span>Drop-point aktif dan tampil di peta publik</span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
                  Batal
                </Button>
                <Button type="submit" disabled={savingForm}>
                  {savingForm && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  <span>{editing ? 'Simpan Perubahan' : 'Tambah Drop-Point'}</span>
                </Button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Modal Catat Pengosongan (Evacuation Log) */}
      {evacTarget &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-label="Catat Pengosongan Drop-Point"
          >
            <div className="ios-card animate-popover-in w-full max-w-md border border-border bg-card p-6 shadow-[0_20px_50px_rgba(24,24,27,0.2)]">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-foreground">Catat Pengosongan</h2>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 rounded-full"
                  onClick={() => setEvacTarget(null)}
                  aria-label="Tutup"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{evacTarget.name}</p>

              <div className="ios-subcard mt-4 border border-border bg-muted/60 p-3.5">
                <p className="text-xs text-muted-foreground">Volume yang akan diangkut &amp; direset ke 0 kg:</p>
                <p className="tabular-data mt-1 font-display text-2xl font-bold text-[#155E63]">
                  {formatKg(evacTarget.currentLoadKg, 2)}
                </p>
              </div>

              <form onSubmit={handleEvacuateSubmit} className="mt-4 space-y-3.5">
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
                <div className="grid grid-cols-2 gap-2.5 pt-2">
                  <Button type="button" variant="outline" onClick={() => setEvacTarget(null)}>
                    Batal
                  </Button>
                  <Button type="submit" disabled={submittingEvac}>
                    {submittingEvac && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                    <span>Konfirmasi</span>
                  </Button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Drawer Riwayat Pengosongan */}
      {historyTarget &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex justify-end bg-black/50 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-label="Riwayat Pengosongan"
          >
            <div className="flex h-full w-full max-w-md flex-col rounded-l-[30px] border-l border-border bg-card p-6 shadow-2xl">
              <div className="flex items-start justify-between border-b border-border pb-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-foreground">Riwayat Pengosongan</h2>
                  <p className="text-xs text-muted-foreground">{historyTarget.name}</p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 rounded-full"
                  onClick={() => setHistoryTarget(null)}
                  aria-label="Tutup"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>

              <div className="mt-4 flex-1 space-y-3 overflow-y-auto">
                {loadingHistory ? (
                  <div className="space-y-2.5">
                    <Skeleton className="ios-subcard h-20" />
                    <Skeleton className="ios-subcard h-20" />
                  </div>
                ) : historyLogs.length === 0 ? (
                  <p className="ios-subcard border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                    Belum ada catatan pengosongan pada drop-point ini.
                  </p>
                ) : (
                  historyLogs.map((log) => (
                    <div key={log.id} className="ios-subcard border border-border bg-muted/45 p-3.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="tabular-data font-display text-sm font-bold text-[#155E63]">
                          {formatKg(log.evacuatedWeightKg, 2)}
                        </span>
                        <span className="tabular-data text-muted-foreground">
                          {formatDateTime(log.evacuatedAt)}
                        </span>
                      </div>
                      <p className="mt-1 font-medium text-foreground">Dicatat oleh: {log.performedBy.fullName}</p>
                      {log.notes && <p className="mt-1 text-muted-foreground">{log.notes}</p>}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
