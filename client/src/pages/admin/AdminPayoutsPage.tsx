import { FormEvent, useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Banknote, CheckCircle2, Clock, Loader2, RotateCcw, X, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { cn, formatDateTime, formatPoints, formatRupiah } from '@/lib/utils';
import { ApiSuccessResponse } from '@/types/auth';
import { PayoutRequestDto, PayoutStatus } from '@/types/wallet';

interface AdminPayoutsData {
  items: PayoutRequestDto[];
  pendingSummary: {
    count: number;
    totalPoints: number;
    totalRupiah: number;
  };
}

export function AdminPayoutsPage() {
  const [data, setData] = useState<AdminPayoutsData | null>(null);
  const [statusFilter, setStatusFilter] = useState<'' | PayoutStatus>('PENDING');
  const [loading, setLoading] = useState(true);

  const [processTarget, setProcessTarget] = useState<PayoutRequestDto | null>(null);
  const [transferRef, setTransferRef] = useState('');
  const [processing, setProcessing] = useState(false);

  const [rejectTarget, setRejectTarget] = useState<PayoutRequestDto | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejecting, setRejecting] = useState(false);

  const loadPayouts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<ApiSuccessResponse<AdminPayoutsData>>('/admin/payouts', {
        params: { limit: 50, ...(statusFilter ? { status: statusFilter } : {}) },
      });
      setData(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat daftar pengajuan payout'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadPayouts();
  }, [loadPayouts]);

  async function handleProcessSubmit(e: FormEvent) {
    e.preventDefault();
    if (!processTarget || transferRef.trim().length < 3) {
      toast.error('Masukkan nomor referensi transfer simulasi minimal 3 karakter');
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

  const items = data?.items ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
          Verifikasi Simulated Payout
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Proses pencairan saldo warga atau tolak untuk mengembalikan poin secara otomatis melalui PointLedger REFUND.
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Antrean Pending</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-yellow-100 text-[#854D0E]">
                <Clock className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="tabular-data mt-2 text-2xl font-bold text-foreground">
              {data?.pendingSummary.count ?? 0}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Total Poin Tertahan</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-soft text-accent">
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="tabular-data mt-2 text-2xl font-bold text-accent-ink">
              {formatPoints(data?.pendingSummary.totalPoints ?? 0)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Ekuivalen Rupiah Pending</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-primary">
                <Banknote className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="tabular-data mt-2 text-2xl font-bold text-primary">
              {formatRupiah(data?.pendingSummary.totalRupiah ?? 0)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-[26px] border border-border bg-card p-2 lg:rounded-full">
        {(
          [
            ['PENDING', 'Menunggu Verifikasi'],
            ['PROCESSED', 'Diproses'],
            ['REJECTED', 'Ditolak (Refund)'],
            ['', 'Semua'],
          ] as Array<['' | PayoutStatus, string]>
        ).map(([key, label]) => (
          <button
            key={label}
            type="button"
            onClick={() => setStatusFilter(key)}
            className={cn(
              'rounded-full px-4 py-2 text-xs font-semibold transition-colors',
              statusFilter === key
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-28 rounded-[30px]" />
          <Skeleton className="h-28 rounded-[30px]" />
        </div>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center text-sm text-muted-foreground">
            Tidak ada pengajuan penarikan pada status ini.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((p) => (
            <Card key={p.id}>
              <CardContent className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="tabular-data font-display text-base font-bold text-foreground">
                      {formatRupiah(p.rupiahEquivalent)}
                    </span>
                    <span className="tabular-data text-xs font-semibold text-[#155E63]">
                      ({formatPoints(p.pointsAmount)})
                    </span>
                    <Badge
                      variant={
                        p.status === 'PROCESSED'
                          ? 'available'
                          : p.status === 'REJECTED'
                            ? 'danger'
                            : 'warning'
                      }
                    >
                      {p.status === 'PROCESSED'
                        ? 'Diproses'
                        : p.status === 'REJECTED'
                          ? 'Ditolak'
                          : 'Menunggu'}
                    </Badge>
                  </div>
                  <p className="text-sm font-medium text-foreground">
                    {p.user?.fullName} <span className="text-xs text-muted-foreground">({p.user?.email})</span>
                  </p>
                  <p className="text-xs text-foreground/85">
                    Tujuan: <strong>{p.providerName}</strong> ({p.destinationType}) ·{' '}
                    <span className="tabular-data">{p.accountNumber}</span> a.n. {p.accountHolderName}
                  </p>
                  <p className="tabular-data text-[11px] text-muted-foreground">
                    Diajukan: {formatDateTime(p.createdAt)}
                  </p>
                  {p.adminNotes && <p className="text-xs text-muted-foreground">Catatan: {p.adminNotes}</p>}
                </div>

                {p.status === 'PENDING' && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      onClick={() => {
                        setProcessTarget(p);
                        setTransferRef('');
                      }}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Proses Payout</span>
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => {
                        setRejectTarget(p);
                        setRejectReason('');
                      }}
                    >
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Tolak &amp; Refund</span>
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Portaled Modal Proses Payout */}
      {processTarget &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-label="Proses Pencairan Simulasi"
          >
            <div className="ios-card animate-popover-in w-full max-w-md border border-border bg-card p-6 shadow-[0_20px_50px_rgba(24,24,27,0.2)]">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-foreground">Proses Pencairan Simulasi</h2>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 rounded-full"
                  onClick={() => setProcessTarget(null)}
                  aria-label="Tutup"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {formatRupiah(processTarget.rupiahEquivalent)} ke {processTarget.providerName} (
                {processTarget.accountNumber})
              </p>
              <form onSubmit={handleProcessSubmit} className="mt-4 space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="payout-ref">Nomor Referensi / Bukti Transfer Simulasi (Wajib)</Label>
                  <Input
                    id="payout-ref"
                    placeholder="Contoh: SIM-TRF-20261125-001"
                    value={transferRef}
                    onChange={(e) => setTransferRef(e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <Button type="button" variant="outline" onClick={() => setProcessTarget(null)}>
                    Batal
                  </Button>
                  <Button type="submit" disabled={processing}>
                    {processing && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                    <span>Konfirmasi</span>
                  </Button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Portaled Modal Tolak & Refund Payout */}
      {rejectTarget &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-label="Tolak Pengajuan Payout"
          >
            <div className="ios-card animate-popover-in w-full max-w-md border border-border bg-card p-6 shadow-[0_20px_50px_rgba(24,24,27,0.2)]">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-foreground">Tolak Pengajuan Payout</h2>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 rounded-full"
                  onClick={() => setRejectTarget(null)}
                  aria-label="Tutup"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
              <p className="ios-subcard mt-2 border border-[#155E63]/20 bg-[#E9F4F4] p-3 text-xs text-[#155E63]">
                Penolakan akan secara atomik mengembalikan{' '}
                <strong className="tabular-data">{formatPoints(rejectTarget.pointsAmount)}</strong> ke saldo
                aktif warga melalui entri <strong>REFUND</strong> baru di PointLedger.
              </p>
              <form onSubmit={handleRejectSubmit} className="mt-4 space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="payout-reject-reason">Alasan Penolakan (Wajib, min 5 karakter)</Label>
                  <textarea
                    id="payout-reject-reason"
                    rows={3}
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="Contoh: Nomor rekening tujuan tidak valid atau nama pemilik tidak sesuai"
                    className="w-full resize-none rounded-[20px] border border-input bg-white px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus:border-[1.5px] focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <Button type="button" variant="outline" onClick={() => setRejectTarget(null)}>
                    Batal
                  </Button>
                  <Button type="submit" variant="destructive" disabled={rejecting}>
                    {rejecting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                    <span>Tolak &amp; Refund</span>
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
