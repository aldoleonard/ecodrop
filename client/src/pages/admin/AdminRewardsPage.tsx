import { FormEvent, useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, Gift, Loader2, Pencil, Plus, Power, X } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SelectDropdown } from '@/components/ui/select-dropdown';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { cn, formatDateTime, formatPoints } from '@/lib/utils';
import { ApiSuccessResponse } from '@/types/auth';
import { RewardDto, RewardRedemptionDto } from '@/types/wallet';

const rewardSchema = z.object({
  name: z.string().trim().min(3, 'Minimal 3 karakter').max(120),
  description: z.string().trim().min(5, 'Minimal 5 karakter').max(400),
  category: z.string().trim().min(2, 'Kategori wajib diisi'),
  pointsCost: z.coerce.number().int().positive('Harga poin harus > 0'),
  stock: z.coerce.number().int().min(0, 'Stok tidak boleh negatif'),
  isActive: z.boolean(),
});

export function AdminRewardsPage() {
  const [tab, setTab] = useState<'catalog' | 'redemptions'>('catalog');
  const [rewards, setRewards] = useState<RewardDto[]>([]);
  const [redemptions, setRedemptions] = useState<RewardRedemptionDto[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RewardDto | null>(null);
  const [formState, setFormState] = useState({
    name: '',
    description: '',
    category: 'VOUCHER',
    pointsCost: '1000',
    stock: '20',
    isActive: true,
  });
  const [saving, setSaving] = useState(false);

  const [fulfillTarget, setFulfillTarget] = useState<RewardRedemptionDto | null>(null);
  const [fulfillNotes, setFulfillNotes] = useState('');
  const [fulfilling, setFulfilling] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [rewRes, redRes] = await Promise.all([
        api.get<ApiSuccessResponse<RewardDto[]>>('/admin/rewards'),
        api.get<ApiSuccessResponse<RewardRedemptionDto[]>>('/admin/redemptions', { params: { limit: 50 } }),
      ]);
      setRewards(rewRes.data.data);
      setRedemptions(redRes.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat data reward admin'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function openCreate() {
    setEditing(null);
    setFormState({
      name: '',
      description: '',
      category: 'VOUCHER',
      pointsCost: '1000',
      stock: '20',
      isActive: true,
    });
    setModalOpen(true);
  }

  function openEdit(r: RewardDto) {
    setEditing(r);
    setFormState({
      name: r.name,
      description: r.description,
      category: r.category,
      pointsCost: String(r.pointsCost),
      stock: String(r.stock),
      isActive: r.isActive,
    });
    setModalOpen(true);
  }

  async function handleSaveReward(e: FormEvent) {
    e.preventDefault();
    const parsed = rewardSchema.safeParse(formState);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? 'Data reward tidak valid');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await api.patch(`/admin/rewards/${editing.id}`, parsed.data);
        toast.success('Reward diperbarui');
      } else {
        await api.post('/admin/rewards', parsed.data);
        toast.success('Reward ditambahkan');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menyimpan reward'));
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(r: RewardDto) {
    try {
      await api.patch(`/admin/rewards/${r.id}`, { isActive: !r.isActive });
      toast.success(`Reward "${r.name}" ${!r.isActive ? 'diaktifkan' : 'dinonaktifkan'}`);
      await loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal mengubah status reward'));
    }
  }

  async function handleFulfill(e: FormEvent) {
    e.preventDefault();
    if (!fulfillTarget) return;
    setFulfilling(true);
    try {
      await api.patch(`/admin/redemptions/${fulfillTarget.id}/fulfill`, {
        notes: fulfillNotes.trim() || undefined,
      });
      toast.success(`Klaim ${fulfillTarget.claimCode} ditandai terpenuhi`);
      setFulfillTarget(null);
      setFulfillNotes('');
      await loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memenuhi klaim reward'));
    } finally {
      setFulfilling(false);
    }
  }

  const pendingClaimsCount = redemptions.filter((r) => r.status === 'PENDING').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-muted-foreground">Insentif warga · Kota Bandung</p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground sm:text-[32px]">
            Manajemen Reward &amp; Klaim
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Kelola stok katalog hadiah dan selesaikan antrean klaim warga.
          </p>
        </div>
        <Button onClick={openCreate} className="w-full sm:w-auto">
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Tambah Reward</span>
        </Button>
      </div>

      <div className="flex gap-1.5 rounded-full border border-border bg-card p-1.5">
        <button
          type="button"
          onClick={() => setTab('catalog')}
          className={cn(
            'flex-1 rounded-full py-2.5 text-sm font-semibold transition-colors',
            tab === 'catalog' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
          )}
        >
          Katalog Reward ({rewards.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('redemptions')}
          className={cn(
            'flex-1 rounded-full py-2.5 text-sm font-semibold transition-colors',
            tab === 'redemptions' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
          )}
        >
          Antrean Klaim ({pendingClaimsCount} Menunggu)
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <Skeleton key={n} className="h-52 rounded-[30px]" />
          ))}
        </div>
      ) : tab === 'catalog' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {rewards.map((r) => (
            <Card key={r.id} className={!r.isActive ? 'opacity-75' : undefined}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="neutral">{r.category}</Badge>
                  <Badge variant={r.isActive ? 'available' : 'neutral'}>
                    {r.isActive ? 'Aktif' : 'Nonaktif'}
                  </Badge>
                </div>
                <CardTitle className="mt-2 text-base">{r.name}</CardTitle>
                <CardDescription>{r.description}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3.5">
                <div className="ios-subcard grid grid-cols-3 gap-2 bg-muted/55 p-3 text-center">
                  <div>
                    <p className="text-[11px] text-muted-foreground">Harga</p>
                    <p className="tabular-data mt-0.5 text-xs font-bold text-[#155E63]">
                      {formatPoints(r.pointsCost)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Stok</p>
                    <p className="tabular-data mt-0.5 text-xs font-bold text-foreground">{r.stock}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Diklaim</p>
                    <p className="tabular-data mt-0.5 text-xs font-bold text-foreground">{r.redemptionCount ?? 0}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" className="flex-1" onClick={() => openEdit(r)}>
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => void handleToggle(r)}>
                    <Power className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{r.isActive ? 'Nonaktifkan' : 'Aktifkan'}</span>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="p-0">
            {redemptions.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted-foreground">Belum ada klaim reward warga.</p>
            ) : (
              <div className="divide-y divide-border">
                {redemptions.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="code-mono rounded-full bg-muted px-3 py-1 text-xs font-semibold text-foreground">
                          {item.claimCode}
                        </span>
                        <Badge variant={item.status === 'FULFILLED' ? 'available' : 'warning'}>
                          {item.status === 'FULFILLED' ? 'Terpenuhi' : 'Menunggu'}
                        </Badge>
                        <span className="tabular-data text-xs text-muted-foreground">
                          {formatDateTime(item.createdAt)}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-foreground">{item.reward.name}</p>
                      <p className="text-xs text-muted-foreground">
                        Warga: {item.user?.fullName} ({item.user?.email}) ·{' '}
                        <span className="tabular-data font-semibold text-[#155E63]">
                          {formatPoints(item.pointsSpent)}
                        </span>
                      </p>
                    </div>
                    {item.status === 'PENDING' && (
                      <Button
                        size="sm"
                        onClick={() => {
                          setFulfillTarget(item);
                          setFulfillNotes('');
                        }}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Tandai Terpenuhi</span>
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Portaled Modal Add/Edit Reward */}
      {modalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-label={editing ? 'Edit Reward' : 'Tambah Reward'}
          >
            <div className="ios-card animate-popover-in w-full max-w-md border border-border bg-card p-6 shadow-[0_20px_50px_rgba(24,24,27,0.2)]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Gift className="h-4 w-4 text-[#155E63]" aria-hidden="true" />
                  <h2 className="font-display text-lg font-bold text-foreground">
                    {editing ? 'Edit Reward' : 'Tambah Reward'}
                  </h2>
                </div>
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
              <form onSubmit={handleSaveReward} className="mt-4 space-y-3.5">
                <div className="space-y-1">
                  <Label htmlFor="rew-name">Nama Reward</Label>
                  <Input
                    id="rew-name"
                    value={formState.name}
                    onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="rew-desc">Deskripsi</Label>
                  <Input
                    id="rew-desc"
                    value={formState.description}
                    onChange={(e) => setFormState({ ...formState, description: e.target.value })}
                  />
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="space-y-1">
                    <Label htmlFor="rew-cat">Kategori</Label>
                    <SelectDropdown
                      id="rew-cat"
                      value={formState.category}
                      onChange={(v) => setFormState({ ...formState, category: v })}
                      shape="field"
                      className="w-full"
                      options={[
                        { value: 'VOUCHER', label: 'Voucher' },
                        { value: 'DONATION', label: 'Donasi' },
                        { value: 'MERCHANDISE', label: 'Merchandise' },
                      ]}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="rew-pts">Poin</Label>
                    <Input
                      id="rew-pts"
                      type="number"
                      className="tabular-data"
                      value={formState.pointsCost}
                      onChange={(e) => setFormState({ ...formState, pointsCost: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="rew-stock">Stok</Label>
                    <Input
                      id="rew-stock"
                      type="number"
                      className="tabular-data"
                      value={formState.stock}
                      onChange={(e) => setFormState({ ...formState, stock: e.target.value })}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5 pt-2">
                  <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                    Batal
                  </Button>
                  <Button type="submit" disabled={saving}>
                    {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                    <span>Simpan</span>
                  </Button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Portaled Modal Fulfill Claim */}
      {fulfillTarget &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-label="Penuhi Klaim Reward"
          >
            <div className="ios-card animate-popover-in w-full max-w-md border border-border bg-card p-6 shadow-[0_20px_50px_rgba(24,24,27,0.2)]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-foreground">
                  Penuhi Klaim {fulfillTarget.claimCode}
                </h2>
                <button
                  type="button"
                  onClick={() => !fulfilling && setFulfillTarget(null)}
                  aria-label="Tutup"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {fulfillTarget.reward.name} untuk {fulfillTarget.user?.fullName}
              </p>
              <form onSubmit={handleFulfill} className="mt-4 space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="fulfill-notes">Catatan Pemenuhan (Opsional)</Label>
                  <Input
                    id="fulfill-notes"
                    placeholder="Contoh: Kode e-voucher dikirim via notifikasi"
                    value={fulfillNotes}
                    onChange={(e) => setFulfillNotes(e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <Button type="button" variant="outline" onClick={() => setFulfillTarget(null)}>
                    Batal
                  </Button>
                  <Button type="submit" disabled={fulfilling}>
                    {fulfilling && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                    <span>Tandai Terpenuhi</span>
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
