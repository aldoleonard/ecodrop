import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Info, Loader2, Pencil, Plus, Power } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal, ModalCloseButton } from '@/components/ui/modal';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { cn, formatPoints } from '@/lib/utils';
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
  const [toggleTarget, setToggleTarget] = useState<WasteCategory | null>(null);
  const [toggling, setToggling] = useState(false);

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

  async function handleConfirmToggle() {
    if (!toggleTarget) return;
    setToggling(true);
    try {
      await api.patch(`/waste-categories/${toggleTarget.id}`, { isActive: !toggleTarget.isActive });
      toast.success(`Kategori "${toggleTarget.name}" ${!toggleTarget.isActive ? 'diaktifkan' : 'dinonaktifkan'}`);
      setToggleTarget(null);
      await loadCategories();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal mengubah status kategori'));
    } finally {
      setToggling(false);
    }
  }

  const activeCategories = categories.filter((c) => c.isActive);
  const avgPointsPerKg =
    activeCategories.length > 0
      ? Math.round(activeCategories.reduce((s, c) => s + c.pointsPerKg, 0) / activeCategories.length)
      : 0;

  return (
    <div className="space-y-6">
      {/* Clean Editorial Header + Inline Rate Summary */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-bold text-primary">Master Data · Kota Bandung</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-[32px]">
            Kategori Limbah &amp; Tarif
          </h1>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between lg:gap-7">
          <div className="flex items-center gap-6 border-t border-border/70 pt-3.5 sm:gap-7 sm:border-t-0 sm:pt-0">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Kategori aktif</p>
              <p className="tabular-data mt-0.5 font-display text-lg font-extrabold text-foreground sm:text-xl">
                {activeCategories.length}/{categories.length}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Rata-rata tarif</p>
              <p className="tabular-data mt-0.5 font-display text-lg font-extrabold text-primary sm:text-xl">
                {formatPoints(avgPointsPerKg)}/kg
              </p>
            </div>
          </div>

          <Button onClick={openCreate} size="default" className="w-full shrink-0 sm:w-auto">
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Tambah Kategori</span>
          </Button>
        </div>
      </div>

      {/* Compact Snapshot Safety Strip */}
      <div className="flex items-start gap-2.5 rounded-[16px] bg-primary-soft px-4 py-3 text-xs text-tertiary sm:items-center sm:px-5 sm:text-sm">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary sm:mt-0" aria-hidden="true" />
        <p className="leading-relaxed">
          <strong>Tarif Snapshot Aman:</strong> Perubahan poin/kg dan faktor CO₂e hanya berlaku untuk
          pesanan baru; transaksi lama tetap memakai tarif terkunci saat pesanan dibuat.
        </p>
      </div>

      {loading ? (
        <div className="space-y-3" aria-busy="true">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="ios-subcard h-16 w-full" />
          ))}
        </div>
      ) : categories.length === 0 ? (
        <div className="ios-card bg-surface-low px-6 py-12 text-center">
          <p className="font-display text-base font-bold text-foreground">Belum ada kategori limbah</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Tambahkan kategori limbah pertama untuk mengaktifkan tarif penyetoran warga.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop / Tablet: Scannable Tariff Rate Sheet (instant vertical rate comparison) */}
          <div className="ios-card hidden overflow-hidden border border-border/70 bg-card md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border/70 bg-secondary/70 text-xs font-bold text-tertiary">
                <tr>
                  <th className="px-5 py-3.5">Kategori Limbah</th>
                  <th className="px-4 py-3.5 text-right">Tarif Insentif</th>
                  <th className="px-4 py-3.5 text-right">Faktor CO₂e</th>
                  <th className="px-4 py-3.5 text-center">Status</th>
                  <th className="px-5 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70 bg-card">
                {categories.map((cat) => (
                  <tr
                    key={cat.id}
                    className={cn(
                      'transition-colors hover:bg-surface-low/65',
                      !cat.isActive && 'opacity-65'
                    )}
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <p className="font-display text-sm font-extrabold text-foreground">{cat.name}</p>
                        <span className="code-mono rounded-full bg-surface-low px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                          {cat.slug}
                        </span>
                      </div>
                      {cat.description && (
                        <p className="mt-0.5 line-clamp-1 max-w-md text-xs text-muted-foreground">
                          {cat.description}
                        </p>
                      )}
                    </td>
                    <td className="tabular-data px-4 py-4 text-right font-display text-base font-extrabold text-primary">
                      {formatPoints(cat.pointsPerKg)}
                      <span className="ml-0.5 font-sans text-xs font-medium text-muted-foreground">/kg</span>
                    </td>
                    <td className="tabular-data px-4 py-4 text-right font-semibold text-foreground">
                      {cat.co2FactorPerKg.toFixed(2)} kg
                      <span className="ml-0.5 text-xs font-normal text-muted-foreground">/kg</span>
                    </td>
                    <td className="px-4 py-4 text-center">
                      <span
                        className={cn(
                          'inline-flex items-center rounded-full px-3 py-1 text-xs font-medium',
                          cat.isActive
                            ? 'bg-secondary text-tertiary'
                            : 'bg-surface-low text-muted-foreground'
                        )}
                      >
                        {cat.isActive ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <Button type="button" variant="tonal" size="sm" onClick={() => openEdit(cat)}>
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </Button>
                        <Button
                          type="button"
                          variant="tonal"
                          size="icon-sm"
                          onClick={() => setToggleTarget(cat)}
                          aria-label={cat.isActive ? `Nonaktifkan ${cat.name}` : `Aktifkan ${cat.name}`}
                          title={cat.isActive ? 'Nonaktifkan kategori' : 'Aktifkan kategori'}
                          className={
                            cat.isActive
                              ? 'text-muted-foreground hover:bg-destructive-soft hover:text-destructive-ink'
                              : 'text-primary hover:bg-secondary hover:text-tertiary'
                          }
                        >
                          <Power className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Portrait: Clean Stacked Tariff Cards */}
          <div className="space-y-3 md:hidden">
            {categories.map((cat) => (
              <article
                key={cat.id}
                className={cn('ios-card space-y-3.5 bg-surface-low p-4', !cat.isActive && 'opacity-70')}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="truncate font-display text-base font-extrabold text-foreground">
                      {cat.name}
                    </h2>
                    <span className="code-mono text-[11px] text-muted-foreground">{cat.slug}</span>
                  </div>
                  <span
                    className={cn(
                      'inline-flex shrink-0 items-center rounded-full px-3 py-1 text-xs font-medium',
                      cat.isActive
                        ? 'bg-secondary text-tertiary'
                        : 'bg-card text-muted-foreground'
                    )}
                  >
                    {cat.isActive ? 'Aktif' : 'Nonaktif'}
                  </span>
                </div>

                {cat.description && (
                  <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                    {cat.description}
                  </p>
                )}

                <div className="ios-subcard space-y-3 bg-card p-3.5">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-[11px] font-medium text-muted-foreground">Tarif insentif</p>
                      <p className="tabular-data mt-0.5 font-display text-base font-extrabold text-primary">
                        {formatPoints(cat.pointsPerKg)}/kg
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-muted-foreground">Reduksi CO₂e</p>
                      <p className="tabular-data mt-0.5 font-display text-base font-extrabold text-foreground">
                        {cat.co2FactorPerKg.toFixed(2)} kg/kg
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button type="button" variant="tonal" size="sm" className="flex-1" onClick={() => openEdit(cat)}>
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit Tarif</span>
                    </Button>
                    <Button
                      type="button"
                      variant="tonal"
                      size="sm"
                      onClick={() => setToggleTarget(cat)}
                      className={
                        cat.isActive
                          ? 'text-destructive-ink hover:bg-destructive-soft hover:text-destructive-ink'
                          : 'text-primary'
                      }
                    >
                      <Power className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{cat.isActive ? 'Nonaktifkan' : 'Aktifkan'}</span>
                    </Button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {/* Modal Tambah / Edit Kategori */}
      <Modal
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        canClose={!saving}
        ariaLabel={editing ? 'Edit Kategori Limbah' : 'Tambah Kategori Limbah'}
        className="max-w-md"
        header={
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-extrabold text-foreground">
              {editing ? 'Edit Kategori Limbah' : 'Tambah Kategori Limbah'}
            </h2>
            <ModalCloseButton
              disabled={saving}
              onClick={() => setModalOpen(false)}
              ariaLabel="Tutup modal kategori"
            />
          </div>
        }
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="tonal"
              onClick={() => setModalOpen(false)}
              disabled={saving}
              className="w-full sm:w-auto"
            >
              Batal
            </Button>
            <Button type="submit" form="admin-category-form" disabled={saving} className="w-full sm:w-auto">
              {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>{editing ? 'Simpan Perubahan' : 'Tambah Kategori'}</span>
            </Button>
          </div>
        }
      >
        <form id="admin-category-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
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

          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-foreground">
            <input
              type="checkbox"
              checked={formState.isActive}
              onChange={(e) => setFormState({ ...formState, isActive: e.target.checked })}
              className="h-4 w-4 accent-primary"
            />
            <span>Kategori aktif untuk penyetoran baru</span>
          </label>
        </form>
      </Modal>

      {/* Confirmation Modal: Toggle Active Category */}
      <Modal
        open={Boolean(toggleTarget)}
        onClose={() => !toggling && setToggleTarget(null)}
        canClose={!toggling}
        ariaLabel="Konfirmasi Status Kategori Limbah"
        className="max-w-md"
        header={
          toggleTarget && (
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold text-foreground">
                {toggleTarget.isActive ? 'Nonaktifkan Kategori?' : 'Aktifkan Kategori?'}
              </h2>
              <ModalCloseButton
                disabled={toggling}
                onClick={() => setToggleTarget(null)}
                ariaLabel="Tutup konfirmasi status kategori"
              />
            </div>
          )
        }
        footer={
          toggleTarget && (
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="tonal"
                disabled={toggling}
                onClick={() => setToggleTarget(null)}
                className="w-full sm:w-auto"
              >
                Batal
              </Button>
              <Button
                type="button"
                variant={toggleTarget.isActive ? 'destructive' : 'default'}
                disabled={toggling}
                onClick={() => void handleConfirmToggle()}
                className="w-full sm:w-auto"
              >
                {toggling && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>{toggleTarget.isActive ? 'Ya, Nonaktifkan' : 'Ya, Aktifkan'}</span>
              </Button>
            </div>
          )
        }
      >
        {toggleTarget && (
          <p className="text-sm leading-relaxed text-muted-foreground">
            Kategori <strong className="text-foreground">{toggleTarget.name}</strong> akan{' '}
            {toggleTarget.isActive
              ? 'dinonaktifkan dari formulir setoran baru. Pesanan historis yang sudah tercatat tetap aman.'
              : 'diaktifkan kembali agar dapat dipilih warga saat membuat pesanan setoran.'}
          </p>
        )}
      </Modal>
    </div>
  );
}
