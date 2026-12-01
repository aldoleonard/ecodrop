import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Landmark,
  Loader2,
  RotateCcw,
  Send,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { PublicProfileModal } from '@/components/gamification/PublicProfileModal';
import { EmptyState } from '@/components/shared/EmptyState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal, ModalCloseButton } from '@/components/ui/modal';
import { SearchInput } from '@/components/ui/search-input';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { cn, formatDateTime, formatPoints, formatRupiah } from '@/lib/utils';
import { ApiSuccessResponse } from '@/types/auth';
import { PublicUserProfileDto } from '@/types/order';
import { PayoutRequestDto, PayoutStatus } from '@/types/wallet';

const PAGE_SIZE = 6;

interface AdminPayoutsData {
  items: PayoutRequestDto[];
  pendingSummary: {
    count: number;
    totalPoints: number;
    totalRupiah: number;
  };
}

export function AdminPayoutsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState<AdminPayoutsData | null>(null);

  const statusParam = searchParams.get('status');
  const statusFilter: '' | PayoutStatus =
    statusParam === 'ALL'
      ? ''
      : statusParam === 'PENDING' || statusParam === 'PROCESSED' || statusParam === 'REJECTED'
        ? statusParam
        : 'PENDING';
  const search = searchParams.get('q') ?? '';

  const updatePayoutParams = useCallback(
    (updates: { status?: '' | PayoutStatus; q?: string }) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (updates.status !== undefined) {
            if (updates.status === 'PENDING') next.delete('status');
            else next.set('status', updates.status === '' ? 'ALL' : updates.status);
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

  const setStatusFilter = (next: '' | PayoutStatus) => updatePayoutParams({ status: next });
  const setSearch = (next: string) => updatePayoutParams({ q: next });

  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [processTarget, setProcessTarget] = useState<PayoutRequestDto | null>(null);
  const [transferRef, setTransferRef] = useState('');
  const [processing, setProcessing] = useState(false);
  const [gatewayDispatchingId, setGatewayDispatchingId] = useState<string | null>(null);

  const [rejectTarget, setRejectTarget] = useState<PayoutRequestDto | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejecting, setRejecting] = useState(false);

  const [selectedProfile, setSelectedProfile] = useState<PublicUserProfileDto | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const loadPayouts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<ApiSuccessResponse<AdminPayoutsData>>('/admin/payouts', {
        params: { limit: 100 },
      });
      setData(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat daftar pengajuan payout'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPayouts();
  }, [loadPayouts]);

  useEffect(() => {
    setPage(1);
  }, [statusFilter, search]);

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

  function handleCopyAccount(id: string, accountNumber: string) {
    void navigator.clipboard?.writeText(accountNumber);
    setCopiedId(id);
    toast.success(`Nomor rekening ${accountNumber} disalin`);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  }

  async function handleProcessSubmit(e: FormEvent) {
    e.preventDefault();
    if (!processTarget || transferRef.trim().length < 3) {
      toast.error('Masukkan nomor referensi transfer minimal 3 karakter');
      return;
    }
    setProcessing(true);
    try {
      await api.patch(`/admin/payouts/${processTarget.id}/process`, {
        transferReference: transferRef.trim(),
      });
      toast.success('Payout selesai diproses');
      setProcessTarget(null);
      setTransferRef('');
      await loadPayouts();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memproses payout'));
    } finally {
      setProcessing(false);
    }
  }

  async function handleRejectSubmit(e: FormEvent) {
    e.preventDefault();
    if (!rejectTarget || rejectReason.trim().length < 5) {
      toast.error('Alasan penolakan wajib diisi minimal 5 karakter');
      return;
    }
    setRejecting(true);
    try {
      await api.patch(`/admin/payouts/${rejectTarget.id}/reject`, {
        rejectionReason: rejectReason.trim(),
      });
      toast.success('Payout ditolak dan poin otomatis direfund ke warga');
      setRejectTarget(null);
      setRejectReason('');
      await loadPayouts();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menolak payout'));
    } finally {
      setRejecting(false);
    }
  }

  const statusCounts = useMemo(() => {
    const items = data?.items ?? [];
    const counts: Record<string, number> = {
      '': items.length,
      PENDING: 0,
      PROCESSED: 0,
      REJECTED: 0,
    };
    for (const p of items) {
      counts[p.status] = (counts[p.status] ?? 0) + 1;
    }
    return counts;
  }, [data?.items]);

  const filteredItems = useMemo(() => {
    const items = data?.items ?? [];
    const byStatus = statusFilter ? items.filter((p) => p.status === statusFilter) : items;
    const q = search.trim().toLowerCase();
    if (!q) return byStatus;
    return byStatus.filter(
      (p) =>
        (p.user?.fullName ?? '').toLowerCase().includes(q) ||
        p.providerName.toLowerCase().includes(q) ||
        p.accountNumber.toLowerCase().includes(q) ||
        p.accountHolderName.toLowerCase().includes(q)
    );
  }, [data?.items, statusFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredItems.slice(start, start + PAGE_SIZE);
  }, [filteredItems, safePage]);

  return (
    <div className="space-y-6">
      {/* Editorial Header + Inline Treasury Summary (zero redundant KPI box row) */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-bold text-primary">Keuangan · Kota Bandung</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-[32px]">
            Verifikasi Pencairan Poin
          </h1>
        </div>

        <div className="grid grid-cols-3 gap-4 border-t border-border/70 pt-3.5 sm:flex sm:items-center sm:gap-8 lg:border-t-0 lg:pt-0">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Menunggu</p>
            <p
              className={cn(
                'tabular-data mt-0.5 font-display text-lg font-extrabold sm:text-2xl',
                (data?.pendingSummary.count ?? 0) > 0 ? 'text-warning' : 'text-foreground'
              )}
            >
              {data?.pendingSummary.count ?? 0}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Poin tertahan</p>
            <p className="tabular-data mt-0.5 font-display text-lg font-extrabold text-foreground sm:text-2xl">
              {formatPoints(data?.pendingSummary.totalPoints ?? 0)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Nilai Rupiah</p>
            <p className="tabular-data mt-0.5 font-display text-lg font-extrabold text-primary sm:text-2xl">
              {formatRupiah(data?.pendingSummary.totalRupiah ?? 0)}
            </p>
          </div>
        </div>
      </div>

      {/* Unified Borderless Toolbar: 2x2 grid on mobile (matches CollectorTasksPage), inline pill on sm+ */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="grid w-full grid-cols-2 gap-1 rounded-[22px] bg-surface-low p-1 sm:inline-flex sm:h-10 sm:w-fit sm:self-start sm:items-center sm:rounded-full">
          {(
            [
              ['PENDING', 'Menunggu'],
              ['PROCESSED', 'Diproses'],
              ['REJECTED', 'Ditolak'],
              ['', 'Semua'],
            ] as Array<['' | PayoutStatus, string]>
          ).map(([key, label]) => (
            <button
              key={label}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={cn(
                'inline-flex h-8 select-none touch-manipulation items-center justify-center whitespace-nowrap rounded-full px-2 text-xs font-bold transition-colors sm:px-4 sm:text-sm',
                statusFilter === key
                  ? 'bg-primary text-primary-foreground'
                  : 'text-foreground hover:bg-muted'
              )}
            >
              {label} ({statusCounts[key] ?? 0})
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Cari warga, bank, rekening..."
            ariaLabel="Cari pengajuan payout"
            className="flex-1 lg:w-72 lg:flex-none"
          />

          {(statusFilter !== 'PENDING' || search.trim().length > 0) && (
            <Button
              type="button"
              variant="tonal"
              size="sm"
              onClick={() => updatePayoutParams({ status: 'PENDING', q: '' })}
              className="shrink-0 text-destructive-ink hover:bg-destructive-soft hover:text-destructive-ink"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </Button>
          )}
        </div>
      </div>

      {/* Financial Voucher Cards Grid (2-col, direct without outer wrapper card) */}
      {loading && !data ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2" aria-busy="true">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="ios-card h-56" />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <EmptyState
          icon={<Landmark className="h-5 w-5" aria-hidden="true" />}
          title="Tidak ada pengajuan penarikan pada filter ini"
          description="Ubah status tab atau kata kunci pencarian untuk melihat riwayat lainnya."
          onReset={
            statusFilter !== 'PENDING' || search.trim().length > 0
              ? () => updatePayoutParams({ status: 'PENDING', q: '' })
              : undefined
          }
        />
      ) : (
        <div className={cn('space-y-5 transition-opacity duration-200', loading && 'opacity-60')}>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {paginatedItems.map((p) => {
              const isPending = p.status === 'PENDING';
              const isProcessed = p.status === 'PROCESSED';
              return (
                <article
                  key={p.id}
                  className={cn(
                    'ios-card flex h-full flex-col justify-between gap-4 p-5 transition-colors',
                    isPending
                      ? 'bg-secondary/50 hover:bg-secondary/75'
                      : 'bg-surface-low hover:bg-primary-soft/60'
                  )}
                >
                  <div className="space-y-3.5">
                    {/* Row 1: Rupiah Value + Points Pill + Status Pill */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span className="tabular-data font-display text-xl font-extrabold text-foreground">
                            {formatRupiah(p.rupiahEquivalent)}
                          </span>
                          <span className="tabular-data text-xs font-bold text-primary">
                            {formatPoints(p.pointsAmount)}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          {p.user?.id ? (
                            <button
                              type="button"
                              onClick={() => void openPublicProfile(p.user!.id)}
                              className="group/name inline-flex items-center gap-0.5 font-bold text-foreground transition-colors hover:text-primary"
                            >
                              <span>{p.user.fullName}</span>
                              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground group-hover/name:text-primary" aria-hidden="true" />
                            </button>
                          ) : (
                            <span className="font-bold text-foreground">{p.user?.fullName ?? '-'}</span>
                          )}
                          <span className="tabular-data inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>{formatDateTime(p.createdAt)}</span>
                          </span>
                        </div>
                      </div>

                      <span
                        className={cn(
                          'inline-flex shrink-0 items-center rounded-full px-3 py-1 text-xs font-medium',
                          isProcessed
                            ? 'bg-secondary text-tertiary'
                            : isPending
                              ? 'bg-warning-soft text-warning'
                              : 'bg-destructive-soft text-destructive-ink'
                        )}
                      >
                        {isProcessed ? 'Diproses' : isPending ? 'Menunggu' : 'Ditolak'}
                      </span>
                    </div>

                    {/* Row 2: Pure-White Bank / E-Wallet Destination Box with 1-Tap Copy */}
                    <div className="ios-subcard flex items-center justify-between gap-3 bg-card p-3.5">
                      <div className="flex min-w-0 items-start gap-2.5">
                        <span className="ios-chip flex h-9 w-9 shrink-0 items-center justify-center bg-primary-soft text-primary">
                          <Landmark className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0 text-xs">
                          <p className="font-bold text-foreground">
                            {p.providerName}{' '}
                            <span className="font-medium text-muted-foreground">({p.destinationType})</span>
                          </p>
                          <p className="code-mono mt-0.5 truncate font-bold text-foreground">
                            {p.accountNumber}
                          </p>
                          <p className="truncate text-muted-foreground">a.n. {p.accountHolderName}</p>
                        </div>
                      </div>

                      <Button
                        type="button"
                        variant="tonal"
                        size="icon-sm"
                        onClick={() => handleCopyAccount(p.id, p.accountNumber)}
                        aria-label={`Salin nomor rekening ${p.accountNumber}`}
                        title="Salin nomor rekening"
                      >
                        {copiedId === p.id ? (
                          <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </Button>
                    </div>

                    {p.adminNotes && (
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        Catatan: <span className="text-foreground/85">{p.adminNotes}</span>
                      </p>
                    )}
                  </div>

                  {/* Row 3: Action Bar for Pending Requests */}
                  {isPending && (
                    <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-3">
                      <Button
                        type="button"
                        size="sm"
                        variant="inverse"
                        className="w-full text-destructive-ink hover:bg-destructive-soft hover:text-destructive-ink"
                        onClick={() => {
                          setRejectTarget(p);
                          setRejectReason('');
                        }}
                      >
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Tolak</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="tonal"
                        className="w-full"
                        onClick={() => {
                          setProcessTarget(p);
                          setTransferRef('');
                        }}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Manual</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        className="w-full"
                        disabled={gatewayDispatchingId === p.id || Boolean(p.externalReference)}
                        onClick={async () => {
                          setGatewayDispatchingId(p.id);
                          try {
                            await api.post(`/admin/payouts/${p.id}/dispatch-gateway`);
                            toast.success('Disbursement dikirim ke gateway. Menunggu webhook konfirmasi...');
                            setTimeout(() => void loadPayouts(), 1800);
                            await loadPayouts();
                          } catch (err) {
                            toast.error(getApiErrorMessage(err));
                          } finally {
                            setGatewayDispatchingId(null);
                          }
                        }}
                      >
                        {gatewayDispatchingId === p.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Send className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{p.externalReference ? 'Diproses...' : 'Via Gateway'}</span>
                      </Button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex flex-col items-center justify-between gap-3 pt-1 sm:flex-row">
              <p className="tabular-data text-xs font-medium text-muted-foreground">
                Menampilkan {(safePage - 1) * PAGE_SIZE + 1}-
                {Math.min(safePage * PAGE_SIZE, filteredItems.length)} dari {filteredItems.length} pengajuan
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

      {/* Modal Proses Payout */}
      <Modal
        open={Boolean(processTarget)}
        onClose={() => !processing && setProcessTarget(null)}
        canClose={!processing}
        ariaLabel="Proses Pencairan Poin"
        className="max-w-md"
        header={
          processTarget && (
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-extrabold text-foreground">
                  Proses Pencairan Poin
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {formatRupiah(processTarget.rupiahEquivalent)} ke {processTarget.providerName} (
                  {processTarget.accountNumber})
                </p>
              </div>
              <ModalCloseButton
                disabled={processing}
                onClick={() => setProcessTarget(null)}
                ariaLabel="Tutup proses payout"
              />
            </div>
          )
        }
        footer={
          processTarget && (
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="tonal"
                onClick={() => setProcessTarget(null)}
                disabled={processing}
                className="w-full sm:w-auto"
              >
                Batal
              </Button>
              <Button type="submit" form="admin-payout-process-form" disabled={processing} className="w-full sm:w-auto">
                {processing && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>Konfirmasi</span>
              </Button>
            </div>
          )
        }
      >
        {processTarget && (
          <form id="admin-payout-process-form" onSubmit={handleProcessSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="payout-ref">Nomor Referensi Transfer</Label>
              <Input
                id="payout-ref"
                placeholder="Contoh: TRF-20261201-001"
                value={transferRef}
                onChange={(e) => setTransferRef(e.target.value)}
              />
            </div>
          </form>
        )}
      </Modal>

      {/* Modal Tolak & Refund Payout */}
      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => !rejecting && setRejectTarget(null)}
        canClose={!rejecting}
        ariaLabel="Tolak Pengajuan Payout"
        className="max-w-md"
        header={
          rejectTarget && (
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold text-foreground">
                Tolak Pengajuan Payout
              </h2>
              <ModalCloseButton
                disabled={rejecting}
                onClick={() => setRejectTarget(null)}
                ariaLabel="Tutup penolakan payout"
              />
            </div>
          )
        }
        footer={
          rejectTarget && (
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="tonal"
                onClick={() => setRejectTarget(null)}
                disabled={rejecting}
                className="w-full sm:w-auto"
              >
                Batal
              </Button>
              <Button
                type="submit"
                form="admin-payout-reject-form"
                variant="destructive"
                disabled={rejecting || rejectReason.trim().length < 5}
                className="w-full sm:w-auto"
              >
                {rejecting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>Tolak &amp; Refund</span>
              </Button>
            </div>
          )
        }
      >
        {rejectTarget && (
          <>
            <p className="ios-subcard bg-primary-soft p-3.5 text-xs text-tertiary">
              Penolakan akan secara otomatis mengembalikan{' '}
              <strong className="tabular-data">{formatPoints(rejectTarget.pointsAmount)}</strong> ke saldo
              aktif warga melalui entri <strong>REFUND</strong>.
            </p>
            <form id="admin-payout-reject-form" onSubmit={handleRejectSubmit} className="mt-4 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="payout-reject-reason">Alasan Penolakan (min. 5 karakter)</Label>
                <textarea
                  id="payout-reject-reason"
                  rows={3}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Contoh: Nomor rekening tujuan tidak valid atau nama pemilik tidak sesuai"
                  className="w-full resize-none rounded-[18px] border border-input bg-white px-4 py-3 text-base text-foreground placeholder:text-muted-foreground transition-colors focus:border-[1.5px] focus:border-primary focus:outline-none sm:text-sm"
                />
              </div>
            </form>
          </>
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
