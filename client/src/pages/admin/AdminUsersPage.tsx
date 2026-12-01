import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Mail,
  MapPin,
  Phone,
  Plus,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Truck,
  User as UserIcon,
  UserX,
} from 'lucide-react';
import { toast } from 'sonner';
import { PublicProfileModal } from '@/components/gamification/PublicProfileModal';
import { EmptyState } from '@/components/shared/EmptyState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal, ModalCloseButton } from '@/components/ui/modal';
import { Pill } from '@/components/ui/pill';
import { SearchInput } from '@/components/ui/search-input';
import { SelectDropdown } from '@/components/ui/select-dropdown';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import { ApiSuccessResponse } from '@/types/auth';
import { PublicUserProfileDto } from '@/types/order';
import { DropPoint } from '@/types/spatial';

interface AdminUserRow {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: 'USER' | 'COLLECTOR';
  isActive: boolean;
  suspendedAt: string | null;
  suspendReason: string | null;
  createdAt: string;
  baseDropPoint: { id: string; name: string } | null;
  stats: {
    completed: number;
    cancelled: number;
    active: number;
    cancelRatePct: number;
    highCancelRisk: boolean;
  };
}

interface UsersResponse {
  items: AdminUserRow[];
  summary: {
    totalCitizens: number;
    totalCollectors: number;
    totalSuspended: number;
  };
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

type FilterTab = 'ALL' | 'USER' | 'COLLECTOR' | 'SUSPENDED';

export function AdminUsersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [rows, setRows] = useState<AdminUserRow[]>([]);
  const [summary, setSummary] = useState({ totalCitizens: 0, totalCollectors: 0, totalSuspended: 0 });
  const [dropPoints, setDropPoints] = useState<DropPoint[]>([]);
  const [loading, setLoading] = useState(true);

  const tabParam = searchParams.get('tab');
  const tab: FilterTab =
    tabParam === 'USER' || tabParam === 'COLLECTOR' || tabParam === 'SUSPENDED' ? tabParam : 'ALL';
  const search = searchParams.get('q') ?? '';

  const updateUserParams = useCallback(
    (updates: { tab?: FilterTab; q?: string }) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (updates.tab !== undefined) {
            if (updates.tab === 'ALL') next.delete('tab');
            else next.set('tab', updates.tab);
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

  const setTab = (next: FilterTab) => updateUserParams({ tab: next });
  const setSearch = (next: string) => updateUserParams({ q: next });

  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [selectedProfile, setSelectedProfile] = useState<PublicUserProfileDto | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const [toggleTarget, setToggleTarget] = useState<AdminUserRow | null>(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [toggling, setToggling] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [collectorForm, setCollectorForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    baseDropPointId: '',
  });

  const dropPointOptions = useMemo(
    () => [
      { value: '', label: 'Belum ditetapkan' },
      ...dropPoints.map((dp) => ({ value: dp.id, label: dp.name })),
    ],
    [dropPoints]
  );

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = { page, limit: 6 };
      if (tab === 'USER' || tab === 'COLLECTOR') params.role = tab;
      if (tab === 'SUSPENDED') params.status = 'SUSPENDED';
      if (search.trim()) params.search = search.trim();
      const res = await api.get<{ data: UsersResponse }>('/admin/users', { params });
      setRows(res.data.data.items);
      setSummary(res.data.data.summary);
      setTotal(res.data.data.meta.total);
      setTotalPages(res.data.data.meta.totalPages);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, tab, search]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    api
      .get<{ data: DropPoint[] }>('/drop-points')
      .then((res) => setDropPoints(res.data.data))
      .catch(() => {});
  }, []);

  async function openPublicProfile(userId: string) {
    setProfileLoading(true);
    setSelectedProfile(null);
    try {
      const res = await api.get<ApiSuccessResponse<PublicUserProfileDto>>(
        `/users/${userId}/public-profile`
      );
      setSelectedProfile(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setProfileLoading(false);
    }
  }

  async function handleConfirmStatus() {
    if (!toggleTarget) return;
    setToggling(true);
    try {
      const nextActive = !toggleTarget.isActive;
      await api.patch(`/admin/users/${toggleTarget.id}/status`, {
        isActive: nextActive,
        reason: nextActive ? undefined : suspendReason.trim() || undefined,
      });
      toast.success(
        nextActive
          ? `Akun ${toggleTarget.fullName} diaktifkan kembali.`
          : `Akun ${toggleTarget.fullName} dinonaktifkan dan sesi dicabut.`
      );
      setToggleTarget(null);
      setSuspendReason('');
      await loadUsers();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setToggling(false);
    }
  }

  async function handleCreateCollector(e: FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      await api.post('/admin/users/collectors', collectorForm);
      toast.success(`Kurir ${collectorForm.fullName} berhasil ditambahkan.`);
      setCreateOpen(false);
      setCollectorForm({ fullName: '', email: '', phone: '', password: '', baseDropPointId: '' });
      await loadUsers();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setCreating(false);
    }
  }

  const hasFilters = tab !== 'ALL' || search.trim().length > 0;

  return (
    <div className="space-y-6">
      {/* Editorial Header + Inline Metrics Strip (matches AdminDispatchPage & AdminPayoutsPage) */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold text-primary">Kontrol Akses · Kota Bandung</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-[32px]">
            Kelola Pengguna &amp; Kurir
          </h1>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 sm:justify-end sm:gap-6">
          <div className="flex items-center gap-5">
            <div>
              <p className="text-[11px] font-medium text-muted-foreground">Warga</p>
              <p className="tabular-data font-display text-xl font-extrabold text-foreground">
                {summary.totalCitizens}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-muted-foreground">Kurir</p>
              <p className="tabular-data font-display text-xl font-extrabold text-primary">
                {summary.totalCollectors}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-muted-foreground">Nonaktif</p>
              <p
                className={cn(
                  'tabular-data font-display text-xl font-extrabold',
                  summary.totalSuspended > 0 ? 'text-destructive-ink' : 'text-foreground'
                )}
              >
                {summary.totalSuspended}
              </p>
            </div>
          </div>

          <Button type="button" onClick={() => setCreateOpen(true)} className="w-full sm:w-auto">
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Tambah Kurir</span>
          </Button>
        </div>
      </div>

      {/* Unified Filter Bar (matches AdminPayoutsPage & AdminDropPointsPage) */}
      <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
        <div
          role="tablist"
          aria-label="Filter peran pengguna"
          className="grid w-full grid-cols-2 gap-1 rounded-[22px] bg-surface-low p-1 sm:inline-flex sm:h-10 sm:w-fit sm:self-start sm:items-center sm:rounded-full"
        >
          {(
            [
              ['ALL', 'Semua', summary.totalCitizens + summary.totalCollectors],
              ['USER', 'Warga', summary.totalCitizens],
              ['COLLECTOR', 'Kurir', summary.totalCollectors],
              ['SUSPENDED', 'Nonaktif', summary.totalSuspended],
            ] as Array<[FilterTab, string, number]>
          ).map(([key, label, count]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => {
                setTab(key);
                setPage(1);
              }}
              className={cn(
                'inline-flex h-8 select-none touch-manipulation items-center justify-center whitespace-nowrap rounded-full px-2 text-xs font-bold transition-colors sm:px-4 sm:text-sm',
                tab === key
                  ? 'bg-primary text-primary-foreground'
                  : 'text-foreground hover:bg-muted'
              )}
            >
              {label} ({count})
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <SearchInput
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Cari nama, email, atau HP..."
            ariaLabel="Cari pengguna"
            className="flex-1 lg:w-72 lg:flex-none"
          />

          {hasFilters && (
            <Button
              type="button"
              variant="tonal"
              size="sm"
              onClick={() => {
                updateUserParams({ tab: 'ALL', q: '' });
                setPage(1);
              }}
              className="shrink-0 text-destructive-ink hover:bg-destructive-soft hover:text-destructive-ink"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </Button>
          )}
        </div>
      </div>

      {/* 3-Column Uniform Material You User Cards */}
      {loading && rows.length === 0 ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" aria-busy="true">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <Skeleton key={n} className="ios-card h-56" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<UserIcon className="h-5 w-5" aria-hidden="true" />}
          title="Tidak ada pengguna pada filter ini"
          description="Ubah tab peran atau kata kunci pencarian untuk melihat akun lainnya."
          onReset={
            hasFilters
              ? () => {
                  updateUserParams({ tab: 'ALL', q: '' });
                  setPage(1);
                }
              : undefined
          }
        />
      ) : (
        <div className={cn('space-y-5 transition-opacity duration-200', loading && 'opacity-60')}>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {rows.map((u) => {
              const isCollector = u.role === 'COLLECTOR';
              return (
                <article
                  key={u.id}
                  className={cn(
                    'ios-card flex h-full flex-col justify-between gap-4 p-5 transition-colors',
                    u.isActive
                      ? 'bg-surface-low hover:bg-primary-soft/75'
                      : 'bg-destructive-soft/45 hover:bg-destructive-soft/65'
                  )}
                >
                  <div className="space-y-3.5">
                    {/* Row 1: Role + Status Pills (unified Pill primitive) */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Pill variant={isCollector ? 'mint' : 'neutral'}>
                        {isCollector ? (
                          <Truck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <UserIcon className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                        )}
                        <span>{isCollector ? 'Kurir' : 'Warga'}</span>
                      </Pill>

                      <div className="flex items-center gap-1.5">
                        {u.stats.highCancelRisk && (
                          <Pill variant="warning">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>Batal {u.stats.cancelRatePct}%</span>
                          </Pill>
                        )}
                        <Pill variant={u.isActive ? 'mint' : 'destructive'}>
                          {u.isActive ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          ) : (
                            <UserX className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          )}
                          <span>{u.isActive ? 'Aktif' : 'Nonaktif'}</span>
                        </Pill>
                      </div>
                    </div>

                    {/* Row 2: Identity & Compact Meta */}
                    <div>
                      <button
                        type="button"
                        onClick={() => void openPublicProfile(u.id)}
                        className="group/name inline-flex max-w-full items-center gap-0.5 text-left font-display text-base font-extrabold text-foreground transition-colors hover:text-primary"
                        title="Lihat profil publik"
                      >
                        <span className="line-clamp-1">{u.fullName}</span>
                        <ChevronRight
                          className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover/name:translate-x-0.5 group-hover/name:text-primary"
                          aria-hidden="true"
                        />
                      </button>

                      <div className="mt-1.5 space-y-1 text-xs text-muted-foreground">
                        <p className="flex items-center gap-1.5">
                          <Mail className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                          <span className="truncate text-foreground/85">{u.email}</span>
                        </p>
                        <div className="flex items-center gap-3 overflow-hidden">
                          <span className="inline-flex shrink-0 items-center gap-1.5">
                            <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span className="tabular-data">{u.phone}</span>
                          </span>
                          {u.baseDropPoint && (
                            <span className="inline-flex min-w-0 items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                              <span className="truncate">{u.baseDropPoint.name}</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {!u.isActive && u.suspendReason && (
                      <p className="ios-chip bg-card px-3 py-2 text-xs text-destructive-ink">
                        Alasan: {u.suspendReason}
                      </p>
                    )}
                  </div>

                  {/* Row 3: Bottom Pure White Metric & Action Strip */}
                  <div className="ios-chip flex items-center justify-between gap-2 bg-card px-4 py-3">
                    <div className="flex items-center gap-4 text-xs">
                      <div>
                        <p className="text-[11px] font-medium text-muted-foreground">Selesai</p>
                        <p className="tabular-data font-display text-sm font-extrabold text-foreground">
                          {u.stats.completed}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-medium text-muted-foreground">Batal</p>
                        <p
                          className={cn(
                            'tabular-data font-display text-sm font-extrabold',
                            u.stats.cancelled >= 3 ? 'text-destructive-ink' : 'text-foreground'
                          )}
                        >
                          {u.stats.cancelled}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-medium text-muted-foreground">Aktif</p>
                        <p className="tabular-data font-display text-sm font-extrabold text-primary">
                          {u.stats.active}
                        </p>
                      </div>
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      variant="tonal"
                      className={
                        u.isActive
                          ? 'text-destructive-ink hover:bg-destructive-soft hover:text-destructive-ink'
                          : 'bg-secondary text-tertiary hover:bg-primary hover:text-white'
                      }
                      onClick={() => {
                        setToggleTarget(u);
                        setSuspendReason('');
                      }}
                    >
                      {u.isActive ? (
                        <>
                          <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Nonaktifkan</span>
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Aktifkan</span>
                        </>
                      )}
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex flex-col items-center justify-between gap-3 pt-1 sm:flex-row">
              <p className="tabular-data text-xs font-medium text-muted-foreground">
                Menampilkan {(page - 1) * 6 + 1}-{Math.min(page * 6, total)} dari {total} akun
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="tonal"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sebelumnya</span>
                </Button>
                <span className="tabular-data px-2 text-xs font-bold text-foreground">
                  {page} / {totalPages}
                </span>
                <Button
                  type="button"
                  variant="tonal"
                  size="sm"
                  disabled={page >= totalPages}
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

      {/* Toggle Status Confirmation Modal */}
      <Modal
        open={Boolean(toggleTarget)}
        onClose={() => !toggling && setToggleTarget(null)}
        canClose={!toggling}
        ariaLabel="Konfirmasi ubah status akun"
        className="max-w-md"
        header={
          toggleTarget && (
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-extrabold text-foreground">
                  {toggleTarget.isActive ? 'Nonaktifkan Akun?' : 'Aktifkan Kembali Akun?'}
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {toggleTarget.fullName} · {toggleTarget.email}
                </p>
              </div>
              <ModalCloseButton onClick={() => setToggleTarget(null)} disabled={toggling} />
            </div>
          )
        }
        footer={
          toggleTarget && (
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="tonal"
                onClick={() => setToggleTarget(null)}
                disabled={toggling}
              >
                Batal
              </Button>
              <Button
                type="button"
                variant={toggleTarget.isActive ? 'destructive' : 'default'}
                onClick={() => void handleConfirmStatus()}
                disabled={toggling}
              >
                {toggling
                  ? 'Menyimpan...'
                  : toggleTarget.isActive
                    ? 'Ya, Nonaktifkan'
                    : 'Ya, Aktifkan'}
              </Button>
            </div>
          )
        }
      >
        {toggleTarget && (
          toggleTarget.isActive ? (
            <div className="space-y-2">
              <p className="text-xs leading-relaxed text-muted-foreground">
                Seluruh sesi login pengguna akan langsung dicabut dan akun tidak dapat mengakses layanan hingga diaktifkan kembali.
              </p>
              <Input
                value={suspendReason}
                onChange={(e) => setSuspendReason(e.target.value)}
                placeholder="Alasan penonaktifan (mis. Pesanan fiktif berulang)"
              />
            </div>
          ) : (
            <p className="text-xs leading-relaxed text-muted-foreground">
              Akun ini akan dapat masuk dan menggunakan layanan EcoDrop kembali.
            </p>
          )
        )}
      </Modal>

      {/* Create Collector Modal */}
      <Modal
        open={createOpen}
        onClose={() => !creating && setCreateOpen(false)}
        canClose={!creating}
        ariaLabel="Tambah akun kurir baru"
        className="max-w-lg"
        header={
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-extrabold text-foreground">
                Tambah Akun Kurir Baru
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Buat akun petugas lapangan resmi untuk operasional penjemputan EcoDrop.
              </p>
            </div>
            <ModalCloseButton onClick={() => setCreateOpen(false)} disabled={creating} />
          </div>
        }
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="tonal"
              onClick={() => setCreateOpen(false)}
              disabled={creating}
            >
              Batal
            </Button>
            <Button type="submit" form="admin-create-collector-form" disabled={creating}>
              {creating ? 'Menyimpan...' : 'Simpan Kurir'}
            </Button>
          </div>
        }
      >
        <form id="admin-create-collector-form" onSubmit={handleCreateCollector} className="grid gap-3.5 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="collector-name">Nama Lengkap</Label>
            <Input
              id="collector-name"
              required
              value={collectorForm.fullName}
              onChange={(e) => setCollectorForm((f) => ({ ...f, fullName: e.target.value }))}
              placeholder="Budi Pratama"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="collector-email">Email</Label>
            <Input
              id="collector-email"
              required
              type="email"
              value={collectorForm.email}
              onChange={(e) => setCollectorForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="budi.kurir@ecodrop.id"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="collector-phone">Nomor HP</Label>
            <Input
              id="collector-phone"
              required
              value={collectorForm.phone}
              onChange={(e) => setCollectorForm((f) => ({ ...f, phone: e.target.value }))}
              placeholder="081234567890"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="collector-password">Kata Sandi Awal</Label>
            <Input
              id="collector-password"
              required
              type="password"
              minLength={8}
              value={collectorForm.password}
              onChange={(e) => setCollectorForm((f) => ({ ...f, password: e.target.value }))}
              placeholder="Minimal 8 karakter"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Drop-Point Basis</Label>
            <SelectDropdown
              value={collectorForm.baseDropPointId}
              onChange={(v) => setCollectorForm((f) => ({ ...f, baseDropPointId: v }))}
              options={dropPointOptions}
              ariaLabel="Pilih drop-point basis kurir"
            />
          </div>
        </form>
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
