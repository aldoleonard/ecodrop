import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Gift,
  HeartHandshake,
  Loader2,
  Pencil,
  Plus,
  Power,
  RotateCcw,
  Search,
  ShoppingBag,
  Ticket,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { PublicProfileModal } from '@/components/gamification/PublicProfileModal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal, ModalCloseButton } from '@/components/ui/modal';
import { SelectDropdown } from '@/components/ui/select-dropdown';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { cn, formatDateTime, formatPoints } from '@/lib/utils';
import { ApiSuccessResponse } from '@/types/auth';
import { PublicUserProfileDto } from '@/types/order';
import { RewardDto, RewardRedemptionDto } from '@/types/wallet';

const PAGE_SIZE = 6;

const CATEGORY_META: Record<string, { label: string; icon: typeof Ticket }> = {
  VOUCHER: { label: 'Voucher', icon: Ticket },
  DONATION: { label: 'Donasi', icon: HeartHandshake },
  MERCHANDISE: { label: 'Merchandise', icon: ShoppingBag },
};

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
  const [search, setSearch] = useState('');
  const [claimFilter, setClaimFilter] = useState<'ALL' | 'PENDING' | 'FULFILLED'>('ALL');
  const [page, setPage] = useState(1);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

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

  const [toggleTarget, setToggleTarget] = useState<RewardDto | null>(null);
  const [toggling, setToggling] = useState(false);

  const [selectedProfile, setSelectedProfile] = useState<PublicUserProfileDto | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [rewRes, redRes] = await Promise.all([
        api.get<ApiSuccessResponse<RewardDto[]>>('/admin/rewards'),
        api.get<ApiSuccessResponse<RewardRedemptionDto[]>>('/admin/redemptions', { params: { limit: 100 } }),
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

  useEffect(() => {
    setPage(1);
  }, [tab, search, claimFilter]);

  async function openPublicProfile(userId: string) {
    setProfileLoading(true);
    setSelectedProfile(null);
    try {
      const res = await api.get<ApiSuccessResponse<PublicUserProfileDto>>(
        `/users/${userId}/public-profile`
      );
      setSelectedProfile(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat profil warga'));
    } finally {
      setProfileLoading(false);
    }
  }

  function handleCopyCode(code: string) {
    void navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    toast.success(`Kode ${code} disalin`);
    window.setTimeout(() => setCopiedCode((prev) => (prev === code ? null : prev)), 1800);
  }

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

  async function handleConfirmToggle() {
    if (!toggleTarget) return;
    setToggling(true);
    try {
      await api.patch(`/admin/rewards/${toggleTarget.id}`, { isActive: !toggleTarget.isActive });
      toast.success(`Reward "${toggleTarget.name}" ${!toggleTarget.isActive ? 'diaktifkan' : 'dinonaktifkan'}`);
      setToggleTarget(null);
      await loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal mengubah status reward'));
    } finally {
      setToggling(false);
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

  const activeRewardsCount = rewards.filter((r) => r.isActive).length;
  const pendingClaimsCount = redemptions.filter((r) => r.status === 'PENDING').length;

  const filteredRewards = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rewards;
    return rewards.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
    );
  }, [rewards, search]);

  const filteredRedemptions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return redemptions.filter((item) => {
      if (claimFilter !== 'ALL' && item.status !== claimFilter) return false;
      if (!q) return true;
      return (
        item.claimCode.toLowerCase().includes(q) ||
        item.reward.name.toLowerCase().includes(q) ||
        (item.user?.fullName ?? '').toLowerCase().includes(q)
      );
    });
  }, [redemptions, claimFilter, search]);

  const activeListLength = tab === 'catalog' ? filteredRewards.length : filteredRedemptions.length;
  const totalPages = Math.max(1, Math.ceil(activeListLength / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const paginatedRewards = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRewards.slice(start, start + PAGE_SIZE);
  }, [filteredRewards, safePage]);

  const paginatedRedemptions = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRedemptions.slice(start, start + PAGE_SIZE);
  }, [filteredRedemptions, safePage]);

  return (
    <div className="space-y-6">
      {/* Editorial Header + Inline Summary + Primary Action */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-bold text-primary">Insentif Warga · Kota Bandung</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-[32px]">
            Manajemen Reward &amp; Klaim
          </h1>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between lg:gap-7">
          <div className="flex items-center gap-6 border-t border-border/70 pt-3.5 sm:gap-7 sm:border-t-0 sm:pt-0">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Katalog aktif</p>
              <p className="tabular-data mt-0.5 font-display text-lg font-extrabold text-foreground sm:text-xl">
                {activeRewardsCount}/{rewards.length}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Klaim menunggu</p>
              <p className="tabular-data mt-0.5 font-display text-lg font-extrabold text-primary sm:text-xl">
                {pendingClaimsCount}
              </p>
            </div>
          </div>

          <Button onClick={openCreate} size="default" className="w-full shrink-0 sm:w-auto">
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Tambah Reward</span>
          </Button>
        </div>
      </div>

      {/* Unified Borderless Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="grid h-10 w-full grid-cols-2 gap-1 rounded-full bg-surface-low p-1 sm:inline-flex sm:w-auto">
          <button
            type="button"
            onClick={() => setTab('catalog')}
            className={cn(
              'tabular-data inline-flex h-8 select-none touch-manipulation items-center justify-center whitespace-nowrap rounded-full px-3 text-xs font-bold transition-colors sm:px-4 sm:text-sm',
              tab === 'catalog'
                ? 'bg-primary text-primary-foreground'
                : 'text-foreground hover:bg-muted'
            )}
          >
            Katalog ({rewards.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('redemptions')}
            className={cn(
              'tabular-data inline-flex h-8 select-none touch-manipulation items-center justify-center whitespace-nowrap rounded-full px-3 text-xs font-bold transition-colors sm:px-4 sm:text-sm',
              tab === 'redemptions'
                ? 'bg-primary text-primary-foreground'
                : 'text-foreground hover:bg-muted'
            )}
          >
            Antrean Klaim ({pendingClaimsCount})
          </button>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          {tab === 'redemptions' && (
            <SelectDropdown
              value={claimFilter}
              onChange={(v) => setClaimFilter(v as 'ALL' | 'PENDING' | 'FULFILLED')}
              ariaLabel="Filter status klaim"
              shape="pill"
              className="w-full sm:w-44"
              options={[
                { value: 'ALL', label: 'Semua Status' },
                { value: 'PENDING', label: 'Menunggu' },
                { value: 'FULFILLED', label: 'Terpenuhi' },
              ]}
            />
          )}

          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={tab === 'catalog' ? 'Cari nama reward...' : 'Cari kode klaim atau warga...'}
              aria-label="Cari reward atau klaim"
              className="flex h-10 w-full rounded-full border border-input bg-card pl-10 pr-9 text-base text-foreground placeholder:text-muted-foreground transition-colors focus-visible:border-[1.5px] focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none sm:text-sm"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Hapus pencarian"
                className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-surface-low text-muted-foreground transition-colors hover:bg-primary hover:text-white"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {(search.trim().length > 0 || (tab === 'redemptions' && claimFilter !== 'ALL')) && (
            <Button
              type="button"
              variant="tonal"
              size="sm"
              onClick={() => {
                setSearch('');
                setClaimFilter('ALL');
              }}
              className="shrink-0 text-destructive-ink hover:bg-destructive-soft hover:text-destructive-ink"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </Button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" aria-busy="true">
          {[1, 2, 3].map((n) => (
            <Skeleton key={n} className="ios-card h-56" />
          ))}
        </div>
      ) : activeListLength === 0 ? (
        <div className="ios-card bg-surface-low px-6 py-12 text-center">
          <p className="font-display text-base font-bold text-foreground">
            {tab === 'catalog' ? 'Tidak ada reward yang cocok' : 'Belum ada klaim reward pada filter ini'}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {tab === 'catalog'
              ? 'Tambahkan item baru atau ubah kata kunci pencarian.'
              : 'Klaim hadiah warga akan muncul otomatis di sini.'}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {tab === 'catalog' ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {paginatedRewards.map((r) => {
                const lowStock = r.isActive && r.stock <= 5;
                const catMeta = CATEGORY_META[r.category] ?? { label: r.category, icon: Gift };
                const CatIcon = catMeta.icon;
                return (
                  <article
                    key={r.id}
                    className={cn(
                      'ios-card flex h-full flex-col justify-between gap-4 bg-surface-low p-5 transition-colors hover:bg-primary-soft/65',
                      !r.isActive && 'opacity-70'
                    )}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-card px-3 py-1 text-xs font-semibold text-foreground">
                          <CatIcon className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                          <span>{catMeta.label}</span>
                        </span>
                        <div className="flex items-center gap-1.5">
                          {lowStock && (
                            <span className="inline-flex items-center rounded-full bg-warning-soft px-3 py-1 text-xs font-medium text-warning">
                              Stok Tipis
                            </span>
                          )}
                          <span
                            className={cn(
                              'inline-flex items-center rounded-full px-3 py-1 text-xs font-medium',
                              r.isActive
                                ? 'bg-secondary text-tertiary'
                                : 'bg-card text-muted-foreground'
                            )}
                          >
                            {r.isActive ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </div>
                      </div>

                      <div>
                        <h2 className="line-clamp-1 font-display text-base font-extrabold text-foreground">
                          {r.name}
                        </h2>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                          {r.description}
                        </p>
                      </div>
                    </div>

                    {/* Bottom Pure-White Price, Stock & Action Strip */}
                    <div className="ios-subcard space-y-3 bg-card p-4">
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div>
                          <p className="text-[11px] font-medium text-muted-foreground">Harga</p>
                          <p className="tabular-data mt-0.5 font-display text-sm font-extrabold text-primary">
                            {formatPoints(r.pointsCost)}
                          </p>
                        </div>
                        <div className="border-x border-border/70">
                          <p className="text-[11px] font-medium text-muted-foreground">Stok</p>
                          <p
                            className={cn(
                              'tabular-data mt-0.5 font-display text-sm font-extrabold',
                              lowStock ? 'text-warning' : 'text-foreground'
                            )}
                          >
                            {r.stock}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] font-medium text-muted-foreground">Diklaim</p>
                          <p className="tabular-data mt-0.5 font-display text-sm font-extrabold text-foreground">
                            {r.redemptionCount ?? 0}x
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Button type="button" variant="tonal" size="sm" className="flex-1" onClick={() => openEdit(r)}>
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </Button>
                        <Button
                          type="button"
                          variant="tonal"
                          size="icon-sm"
                          onClick={() => setToggleTarget(r)}
                          aria-label={r.isActive ? `Nonaktifkan ${r.name}` : `Aktifkan ${r.name}`}
                          title={r.isActive ? 'Nonaktifkan reward' : 'Aktifkan reward'}
                          className={
                            r.isActive
                              ? 'text-muted-foreground hover:bg-destructive-soft hover:text-destructive-ink'
                              : 'text-primary hover:bg-secondary hover:text-tertiary'
                          }
                        >
                          <Power className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {paginatedRedemptions.map((item) => {
                const isPending = item.status === 'PENDING';
                return (
                  <article
                    key={item.id}
                    className={cn(
                      'ios-card flex h-full flex-col justify-between gap-4 p-5 transition-colors',
                      isPending
                        ? 'bg-secondary/55 hover:bg-secondary/80'
                        : 'bg-surface-low hover:bg-primary-soft/65'
                    )}
                  >
                    <div className="space-y-3">
                      <div className="flex h-7 items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span className="code-mono inline-flex h-7 items-center truncate rounded-full bg-card px-3 text-xs font-bold text-foreground">
                            {item.claimCode}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyCode(item.claimCode)}
                            aria-label={`Salin kode ${item.claimCode}`}
                            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-card text-muted-foreground transition-colors hover:bg-primary hover:text-white"
                          >
                            {copiedCode === item.claimCode ? (
                              <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                        <span
                          className={cn(
                            'inline-flex shrink-0 items-center rounded-full px-3 py-1 text-xs font-medium',
                            isPending
                              ? 'bg-warning-soft text-warning'
                              : 'bg-secondary text-tertiary'
                          )}
                        >
                          {isPending ? 'Menunggu' : 'Terpenuhi'}
                        </span>
                      </div>

                      <div>
                        <h2 className="line-clamp-1 font-display text-base font-extrabold text-foreground">
                          {item.reward.name}
                        </h2>
                        {item.user?.id ? (
                          <button
                            type="button"
                            onClick={() => void openPublicProfile(item.user!.id)}
                            className="group/name mt-1 inline-flex max-w-full items-center gap-0.5 text-xs font-semibold text-foreground/85 transition-colors hover:text-primary"
                          >
                            <span className="truncate">{item.user.fullName}</span>
                            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground group-hover/name:text-primary" aria-hidden="true" />
                          </button>
                        ) : (
                          <p className="mt-1 text-xs font-semibold text-foreground/85">
                            {item.user?.fullName ?? '-'}
                          </p>
                        )}
                        <p className="tabular-data mt-0.5 text-xs text-muted-foreground">
                          {formatDateTime(item.createdAt)}
                        </p>
                      </div>
                    </div>

                    <div className="ios-chip flex items-center justify-between gap-2 bg-card px-4 py-3">
                      <div>
                        <p className="text-[11px] font-medium text-muted-foreground">Poin ditukar</p>
                        <p className="tabular-data font-display text-base font-extrabold text-primary">
                          {formatPoints(item.pointsSpent)}
                        </p>
                      </div>

                      {isPending ? (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => {
                            setFulfillTarget(item);
                            setFulfillNotes('');
                          }}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Penuhi</span>
                        </Button>
                      ) : (
                        <span className="text-xs font-semibold text-primary">Selesai</span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex flex-col items-center justify-between gap-3 pt-1 sm:flex-row">
              <p className="tabular-data text-xs font-medium text-muted-foreground">
                Menampilkan {(safePage - 1) * PAGE_SIZE + 1}-
                {Math.min(safePage * PAGE_SIZE, activeListLength)} dari {activeListLength}{' '}
                {tab === 'catalog' ? 'reward' : 'klaim'}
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

      {/* Modal Add/Edit Reward */}
      <Modal
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        canClose={!saving}
        ariaLabel={editing ? 'Edit Reward' : 'Tambah Reward'}
        className="max-w-md"
        header={
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="ios-chip flex h-9 w-9 items-center justify-center bg-primary-soft text-primary">
                <Gift className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="font-display text-lg font-extrabold text-foreground">
                {editing ? 'Edit Reward' : 'Tambah Reward'}
              </h2>
            </div>
            <ModalCloseButton
              disabled={saving}
              onClick={() => setModalOpen(false)}
              ariaLabel="Tutup modal reward"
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
            <Button type="submit" form="admin-reward-form" disabled={saving} className="w-full sm:w-auto">
              {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>Simpan</span>
            </Button>
          </div>
        }
      >
        <form id="admin-reward-form" onSubmit={handleSaveReward} className="space-y-3.5">
          <div className="space-y-1.5">
            <Label htmlFor="rew-name">Nama Reward</Label>
            <Input
              id="rew-name"
              value={formState.name}
              onChange={(e) => setFormState({ ...formState, name: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rew-desc">Deskripsi</Label>
            <Input
              id="rew-desc"
              value={formState.description}
              onChange={(e) => setFormState({ ...formState, description: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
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
            <div className="space-y-1.5">
              <Label htmlFor="rew-pts">Poin</Label>
              <Input
                id="rew-pts"
                type="number"
                className="tabular-data"
                value={formState.pointsCost}
                onChange={(e) => setFormState({ ...formState, pointsCost: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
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
        </form>
      </Modal>

      {/* Modal Fulfill Claim */}
      <Modal
        open={Boolean(fulfillTarget)}
        onClose={() => !fulfilling && setFulfillTarget(null)}
        canClose={!fulfilling}
        ariaLabel="Penuhi Klaim Reward"
        className="max-w-md"
        header={
          fulfillTarget && (
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-extrabold text-foreground">
                  Penuhi Klaim <span className="code-mono">{fulfillTarget.claimCode}</span>
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {fulfillTarget.reward.name} untuk {fulfillTarget.user?.fullName}
                </p>
              </div>
              <ModalCloseButton
                disabled={fulfilling}
                onClick={() => setFulfillTarget(null)}
                ariaLabel="Tutup pemenuhan klaim"
              />
            </div>
          )
        }
        footer={
          fulfillTarget && (
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="tonal"
                onClick={() => setFulfillTarget(null)}
                disabled={fulfilling}
                className="w-full sm:w-auto"
              >
                Batal
              </Button>
              <Button type="submit" form="admin-fulfill-form" disabled={fulfilling} className="w-full sm:w-auto">
                {fulfilling && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>Tandai Terpenuhi</span>
              </Button>
            </div>
          )
        }
      >
        {fulfillTarget && (
          <form id="admin-fulfill-form" onSubmit={handleFulfill} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="fulfill-notes">Catatan Pemenuhan (Opsional)</Label>
              <Input
                id="fulfill-notes"
                placeholder="Contoh: Kode e-voucher dikirim via notifikasi"
                value={fulfillNotes}
                onChange={(e) => setFulfillNotes(e.target.value)}
              />
            </div>
          </form>
        )}
      </Modal>

      {/* Confirmation Modal: Toggle Active Reward */}
      <Modal
        open={Boolean(toggleTarget)}
        onClose={() => !toggling && setToggleTarget(null)}
        canClose={!toggling}
        ariaLabel="Konfirmasi Status Reward"
        className="max-w-md"
        header={
          toggleTarget && (
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold text-foreground">
                {toggleTarget.isActive ? 'Nonaktifkan Reward?' : 'Aktifkan Reward?'}
              </h2>
              <ModalCloseButton
                disabled={toggling}
                onClick={() => setToggleTarget(null)}
                ariaLabel="Tutup konfirmasi status reward"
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
            Reward <strong className="text-foreground">{toggleTarget.name}</strong> akan{' '}
            {toggleTarget.isActive
              ? 'disembunyikan dari katalog warga. Klaim yang sudah dibuat sebelumnya tetap dapat diproses.'
              : 'ditampilkan kembali di katalog penukaran Eco-Points warga.'}
          </p>
        )}
      </Modal>

      <PublicProfileModal
        profile={selectedProfile}
        loading={profileLoading}
        onClose={() => {
          setSelectedProfile(null);
          setProfileLoading(false);
        }}
      />
    </div>
  );
}
