import { FormEvent, useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Info, Layers, Loader2, Pencil, Plus, Power, X } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { formatPoints } from '@/lib/utils';
import { ApiSuccessResponse } from '@/types/auth';
import { WasteCategory } from '@/types/spatial';

const categoryFormSchema = z.object({
  name: z.string().trim().min(2, 'Nama minimal 2 karakter').max(80),
  description: z.string().trim().max(300).optional(),
  pointsPerKg: z.coerce.number().int('Harus bilangan bulat').positive('Harus lebih dari 0'),
  co2FactorPerKg: z.coerce.number().positive('Harus lebih dari 0').max(100),
  isActive: z.boolean(),
});

export function AdminWasteCategoriesPage() {
  const [categories, setCategories] = useState<WasteCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<WasteCategory | null>(null);
  const [formState, setFormState] = useState({
    name: '',
    description: '',
    pointsPerKg: '100',
    co2FactorPerKg: '1.5',
    isActive: true,
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<ApiSuccessResponse<WasteCategory[]>>('/waste-categories');
      setCategories(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat master kategori limbah'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  function openCreate() {
    setEditing(null);
    setFormErrors({});
    setFormState({
      name: '',
      description: '',
      pointsPerKg: '100',
      co2FactorPerKg: '1.5',
      isActive: true,
    });
    setModalOpen(true);
  }

  function openEdit(cat: WasteCategory) {
    setEditing(cat);
    setFormErrors({});
    setFormState({
      name: cat.name,
      description: cat.description ?? '',
      pointsPerKg: String(cat.pointsPerKg),
      co2FactorPerKg: String(cat.co2FactorPerKg),
      isActive: cat.isActive,
    });
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormErrors({});
    const parsed = categoryFormSchema.safeParse(formState);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!next[key]) next[key] = issue.message;
      }
      setFormErrors(next);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...parsed.data,
        description: parsed.data.description || null,
      };
      if (editing) {
        await api.patch(`/waste-categories/${editing.id}`, payload);
        toast.success(`Tarif kategori "${payload.name}" diperbarui`);
      } else {
        await api.post('/waste-categories', payload);
        toast.success(`Kategori "${payload.name}" ditambahkan`);
      }
      setModalOpen(false);
      await loadCategories();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menyimpan kategori limbah'));
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(cat: WasteCategory) {
    try {
      await api.patch(`/waste-categories/${cat.id}`, { isActive: !cat.isActive });
      toast.success(`Kategori "${cat.name}" ${!cat.isActive ? 'diaktifkan' : 'dinonaktifkan'}`);
      await loadCategories();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal mengubah status kategori'));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-muted-foreground">Master data · Kota Bandung</p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground sm:text-[32px]">
            Master Kategori Limbah &amp; Tarif
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Atur nilai Eco-Points per kilogram dan koefisien reduksi emisi karbon untuk tiap jenis limbah.
          </p>
        </div>
        <Button onClick={openCreate} className="w-full sm:w-auto">
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Tambah Kategori</span>
        </Button>
      </div>

      {/* Snapshot Safety Notice */}
      <div className="ios-subcard flex items-start gap-3 border border-[#155E63]/20 bg-[#E9F4F4] p-4 text-sm text-[#155E63]">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p>
          <strong>Tarif Snapshot Aman:</strong> Perubahan tarif poin/kg atau faktor CO₂e hanya berlaku untuk
          pesanan baru. Seluruh transaksi historis mempertahankan nilai snapshot saat pesanan dibuat.
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {[1, 2, 3].map((n) => (
            <Skeleton key={n} className="h-52 rounded-[30px]" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => (
            <Card key={cat.id} className={!cat.isActive ? 'opacity-75' : undefined}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-foreground">
                      <Layers className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <CardTitle className="text-base">{cat.name}</CardTitle>
                      <span className="code-mono text-[11px] text-muted-foreground">{cat.slug}</span>
                    </div>
                  </div>
                  <Badge variant={cat.isActive ? 'available' : 'neutral'}>
                    {cat.isActive ? 'Aktif' : 'Nonaktif'}
                  </Badge>
                </div>
                {cat.description && <CardDescription className="mt-2">{cat.description}</CardDescription>}
              </CardHeader>

              <CardContent className="space-y-3.5">
                <div className="ios-subcard grid grid-cols-2 gap-2.5 bg-muted/55 p-3.5">
                  <div>
                    <p className="text-[11px] text-muted-foreground">Tarif insentif</p>
                    <p className="tabular-data mt-0.5 font-display text-base font-bold text-[#155E63]">
                      {formatPoints(cat.pointsPerKg)}
                    </p>
                    <p className="text-[11px] text-muted-foreground">per kg</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Reduksi karbon</p>
                    <p className="tabular-data mt-0.5 font-display text-base font-bold text-foreground">
                      {cat.co2FactorPerKg.toFixed(2)} kg
                    </p>
                    <p className="text-[11px] text-muted-foreground">CO₂e per kg</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" className="flex-1" onClick={() => openEdit(cat)}>
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit Tarif</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void handleToggleActive(cat)}
                    aria-label={cat.isActive ? `Nonaktifkan ${cat.name}` : `Aktifkan ${cat.name}`}
                  >
                    <Power className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{cat.isActive ? 'Nonaktifkan' : 'Aktifkan'}</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {modalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-label={editing ? 'Edit Kategori Limbah' : 'Tambah Kategori Limbah'}
          >
            <div className="ios-card animate-popover-in w-full max-w-md border border-border bg-card p-6 shadow-[0_20px_50px_rgba(24,24,27,0.2)]">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-foreground">
                  {editing ? 'Edit Kategori Limbah' : 'Tambah Kategori Limbah'}
                </h2>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 rounded-full"
                  onClick={() => setModalOpen(false)}
                  aria-label="Tutup"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>

              <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
                <div className="space-y-1.5">
                  <Label htmlFor="cat-name">Nama Kategori</Label>
                  <Input
                    id="cat-name"
                    placeholder="Contoh: Kaca & Botol Bening"
                    value={formState.name}
                    onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                    aria-invalid={Boolean(formErrors.name)}
                  />
                  {formErrors.name && <p className="text-xs text-destructive-ink">{formErrors.name}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="cat-desc">Deskripsi / Panduan Pemilahan (Opsional)</Label>
                  <Input
                    id="cat-desc"
                    value={formState.description}
                    onChange={(e) => setFormState({ ...formState, description: e.target.value })}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="cat-pts">Tarif Poin / kg</Label>
                    <Input
                      id="cat-pts"
                      type="number"
                      className="tabular-data"
                      value={formState.pointsPerKg}
                      onChange={(e) => setFormState({ ...formState, pointsPerKg: e.target.value })}
                      aria-invalid={Boolean(formErrors.pointsPerKg)}
                    />
                    {formErrors.pointsPerKg && (
                      <p className="text-xs text-destructive-ink">{formErrors.pointsPerKg}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="cat-co2">Faktor CO₂e / kg</Label>
                    <Input
                      id="cat-co2"
                      type="number"
                      step="0.01"
                      className="tabular-data"
                      value={formState.co2FactorPerKg}
                      onChange={(e) => setFormState({ ...formState, co2FactorPerKg: e.target.value })}
                      aria-invalid={Boolean(formErrors.co2FactorPerKg)}
                    />
                    {formErrors.co2FactorPerKg && (
                      <p className="text-xs text-destructive-ink">{formErrors.co2FactorPerKg}</p>
                    )}
                  </div>
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    checked={formState.isActive}
                    onChange={(e) => setFormState({ ...formState, isActive: e.target.checked })}
                    className="accent-primary"
                  />
                  <span>Kategori aktif untuk penyetoran baru</span>
                </label>

                <div className="grid grid-cols-2 gap-2.5 pt-2">
                  <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                    Batal
                  </Button>
                  <Button type="submit" disabled={saving}>
                    {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                    <span>{editing ? 'Simpan' : 'Tambah'}</span>
                  </Button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
