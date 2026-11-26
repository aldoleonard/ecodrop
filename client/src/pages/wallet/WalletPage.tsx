import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Gift,
  Leaf,
  Loader2,
  Lock,
  RotateCcw,
  Scale,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router-dom';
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
import { cn, formatDateTime, formatKg, formatPoints, formatRupiah } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { useRealtimeStore } from '@/stores/realtime.store';
import { ApiSuccessResponse } from '@/types/auth';
import {
  LedgerType,
  PayoutRequestDto,
  PayoutStatus,
  PointLedgerItem,
  WalletSummary,
} from '@/types/wallet';

const LEDGER_BADGE: Record<
  LedgerType,
  { label: string; variant: 'available' | 'danger' | 'warning' | 'points'; icon: typeof ArrowDownLeft }
> = {
  CREDIT: { label: 'Poin Masuk', variant: 'available', icon: ArrowDownLeft },
  DEBIT: { label: 'Tukar Reward', variant: 'danger', icon: ArrowUpRight },
  HOLD: { label: 'Penarikan Tertahan', variant: 'warning', icon: Lock },
  REFUND: { label: 'Pengembalian Poin', variant: 'points', icon: RotateCcw },
};

const PAYOUT_STATUS_BADGE: Record<
  PayoutStatus,
  { label: string; variant: 'warning' | 'available' | 'danger' }
> = {
  PENDING: { label: 'Menunggu Verifikasi', variant: 'warning' },
  PROCESSED: { label: 'Selesai Diproses', variant: 'available' },
  REJECTED: { label: 'Ditolak (Direfund)', variant: 'danger' },
};

export function WalletPage({ defaultTab = 'ledger' }: { defaultTab?: 'ledger' | 'payout' }) {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const lastWalletEventAt = useRealtimeStore((s) => s.lastWalletEventAt);

  const [tab, setTab] = useState<'ledger' | 'payout'>(defaultTab);
  const [summary, setSummary] = useState<WalletSummary | null>(null);
  const [ledger, setLedger] = useState<PointLedgerItem[]>([]);
  const [payouts, setPayouts] = useState<PayoutRequestDto[]>([]);
  const [ledgerFilter, setLedgerFilter] = useState<'' | LedgerType>('');
  const [loading, setLoading] = useState(true);

  const [payoutForm, setPayoutForm] = useState({
    pointsAmount: '500',
    destinationType: 'EWALLET' as 'BANK' | 'EWALLET',
    providerName: 'GoPay',
    accountNumber: '',
    accountHolderName: user?.fullName ?? '',
  });
  const [payoutErrors, setPayoutErrors] = useState<Record<string, string>>({});
  const [submittingPayout, setSubmittingPayout] = useState(false);

  const loadWalletData = useCallback(async () => {
    setLoading(true);
    try {
      const [sumRes, ledRes, payRes] = await Promise.all([
        api.get<ApiSuccessResponse<WalletSummary>>('/wallet/summary'),
        api.get<ApiSuccessResponse<PointLedgerItem[]>>('/wallet/ledger', {
          params: { limit: 30, ...(ledgerFilter ? { type: ledgerFilter } : {}) },
        }),
        api.get<ApiSuccessResponse<PayoutRequestDto[]>>('/payouts/my'),
      ]);
      setSummary(sumRes.data.data);
      setLedger(ledRes.data.data);
      setPayouts(payRes.data.data);
      const currentUser = useAuthStore.getState().user;
      if (currentUser && currentUser.pointsBalance !== sumRes.data.data.pointsBalance) {
        setUser({ ...currentUser, pointsBalance: sumRes.data.data.pointsBalance });
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat data Eco-Wallet'));
    } finally {
      setLoading(false);
    }
  }, [ledgerFilter, setUser]);

  useEffect(() => {
    void loadWalletData();
  }, [loadWalletData, lastWalletEventAt]);

  const minPoints = summary?.minPayoutPoints ?? 500;
  const rateIdr = summary?.pointToIdrRate ?? 10;
  const parsedAmount = Number(payoutForm.pointsAmount || 0);
  const estimatedRupiah = Number.isNaN(parsedAmount) || parsedAmount < 0 ? 0 : parsedAmount * rateIdr;

  async function handlePayoutSubmit(e: FormEvent) {
    e.preventDefault();
    setPayoutErrors({});

    const schema = z.object({
      pointsAmount: z.coerce
        .number()
        .int('Harus bilangan bulat')
        .min(minPoints, `Penarikan minimal ${minPoints} PTS`),
      destinationType: z.enum(['BANK', 'EWALLET']),
      providerName: z.string().trim().min(2, 'Nama bank/e-wallet wajib diisi'),
      accountNumber: z.string().trim().min(5, 'Nomor akun minimal 5 digit'),
      accountHolderName: z.string().trim().min(2, 'Nama pemilik wajib diisi'),
    });

    const parsed = schema.safeParse(payoutForm);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!next[key]) next[key] = issue.message;
      }
      setPayoutErrors(next);
      return;
    }

    setSubmittingPayout(true);
    try {
      await api.post('/payouts', parsed.data);
      toast.success('Pengajuan tarik poin dikirim. Poin telah dikunci (HOLD) menunggu verifikasi admin.');
      setPayoutForm((prev) => ({ ...prev, accountNumber: '' }));
      await loadWalletData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal mengajukan penarikan poin'));
    } finally {
      setSubmittingPayout(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Eco-Wallet &amp; Dampak Lingkungan
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Buku besar mutasi Eco-Points append-only, estimasi reduksi karbon, dan simulasi penarikan saldo.
          </p>
        </div>
        <Button asChild variant="accent">
          <Link to="/rewards">
            <Gift className="h-4 w-4" aria-hidden="true" />
            <span>Tukar di Katalog Reward</span>
          </Link>
        </Button>
      </div>

      {/* Bento KPI Row */}
      {loading && !summary ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-32 rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="border-accent-border bg-accent-soft/40">
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-accent-ink">Saldo Eco-Points Aktif</span>
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-soft text-accent">
                  <Wallet className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p className="tabular-data mt-2 text-2xl font-bold text-accent-ink">
                {formatPoints(summary?.pointsBalance ?? 0)}
              </p>
              <p className="tabular-data mt-1 text-xs text-muted-foreground">
                ≈ {formatRupiah((summary?.pointsBalance ?? 0) * rateIdr)} simulasi
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">Poin Tertahan (HOLD)</span>
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-yellow-100 text-[#854D0E]">
                  <Lock className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p className="tabular-data mt-2 text-2xl font-semibold text-foreground">
                {formatPoints(summary?.pendingHoldPoints ?? 0)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">menunggu verifikasi payout</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">Total Limbah Terkelola</span>
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-primary">
                  <Scale className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p className="tabular-data mt-2 text-2xl font-semibold text-foreground">
                {formatKg(summary?.totalWeightKg ?? 0, 2)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                dari {summary?.completedOrdersCount ?? 0} order selesai
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">Total Reduksi Emisi</span>
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-50 text-[#0E7490]">
                  <Leaf className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p className="tabular-data mt-2 text-2xl font-semibold text-[#0E7490]">
                {(summary?.totalCo2Kg ?? 0).toFixed(2)} kg
              </p>
              <p className="mt-1 text-xs text-muted-foreground">estimasi CO₂e dicegah</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tab Switcher */}
      <div className="flex gap-2 rounded-2xl border border-border bg-card p-1.5">
        <button
          type="button"
          onClick={() => setTab('ledger')}
          className={cn(
            'flex-1 rounded-xl py-2.5 text-sm font-semibold transition-colors',
            tab === 'ledger' ? 'bg-primary text-primary-foreground' : 'text-slate-700 hover:bg-muted'
          )}
        >
          Mutasi PointLedger ({ledger.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('payout')}
          className={cn(
            'flex-1 rounded-xl py-2.5 text-sm font-semibold transition-colors',
            tab === 'payout' ? 'bg-primary text-primary-foreground' : 'text-slate-700 hover:bg-muted'
          )}
        >
          Tarik Poin / Simulated Payout ({payouts.length})
        </button>
      </div>

      {tab === 'ledger' ? (
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Riwayat Buku Besar (Append-Only Ledger)</CardTitle>
              <CardDescription>
                Setiap transaksi poin dicatat permanen dan tidak pernah dihapus atau diubah.
              </CardDescription>
            </div>
            <SelectDropdown
              value={ledgerFilter}
              onChange={(v) => setLedgerFilter(v as '' | LedgerType)}
              ariaLabel="Filter tipe mutasi ledger"
              shape="pill"
              menuAlign="right"
              className="w-full sm:w-56"
              options={[
                { value: '', label: 'Semua Tipe Mutasi' },
                { value: 'CREDIT', label: 'Poin Masuk (CREDIT)' },
                { value: 'DEBIT', label: 'Tukar Reward (DEBIT)' },
                { value: 'HOLD', label: 'Penarikan Tertahan (HOLD)' },
                { value: 'REFUND', label: 'Pengembalian (REFUND)' },
              ]}
            />
          </CardHeader>
          <CardContent>
            {ledger.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                Belum ada riwayat mutasi poin untuk filter ini.
              </p>
            ) : (
              <div className="divide-y divide-border rounded-xl border border-border">
                {ledger.map((row) => {
                  const meta = LEDGER_BADGE[row.type];
                  const Icon = meta.icon;
                  const isPositive = row.amount > 0;
                  return (
                    <div
                      key={row.id}
                      className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={meta.variant}>
                            <Icon className="h-3 w-3" aria-hidden="true" />
                            <span>{meta.label}</span>
                          </Badge>
                          <span className="tabular-data text-xs text-muted-foreground">
                            {formatDateTime(row.createdAt)}
                          </span>
                        </div>
                        <p className="text-sm font-medium text-foreground">{row.description}</p>
                      </div>
                      <div className="text-left sm:text-right">
                        <p
                          className={cn(
                            'tabular-data text-base font-bold',
                            isPositive ? 'text-[#0E7490]' : 'text-destructive-ink'
                          )}
                        >
                          {isPositive ? `+${formatPoints(row.amount)}` : formatPoints(row.amount)}
                        </p>
                        <p className="tabular-data text-xs text-muted-foreground">
                          Saldo: {formatPoints(row.balanceAfter)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Payout Form */}
          <Card className="lg:col-span-5">
            <CardHeader>
              <div className="flex items-center gap-2">
                <Banknote className="h-4 w-4 text-primary" aria-hidden="true" />
                <CardTitle>Ajukan Tarik Poin Simulasi</CardTitle>
              </div>
              <CardDescription>
                Kurs simulasi: <strong className="tabular-data">1 PTS = {formatRupiah(rateIdr)}</strong>{' '}
                (minimal <strong className="tabular-data">{minPoints} PTS</strong>).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-start gap-2 rounded-xl border border-yellow-300 bg-yellow-50 p-3 text-xs text-[#854D0E]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <p>
                  Poin yang diajukan akan langsung dikunci (<strong>HOLD</strong>) di ledger. Jika ditolak
                  admin, poin otomatis kembali utuh via entri <strong>REFUND</strong>.
                </p>
              </div>

              <form onSubmit={handlePayoutSubmit} className="space-y-3.5" noValidate>
                <div className="space-y-1.5">
                  <Label htmlFor="pay-amount">Jumlah Poin (PTS)</Label>
                  <Input
                    id="pay-amount"
                    type="number"
                    min={minPoints}
                    className="tabular-data"
                    value={payoutForm.pointsAmount}
                    onChange={(e) => setPayoutForm({ ...payoutForm, pointsAmount: e.target.value })}
                    aria-invalid={Boolean(payoutErrors.pointsAmount)}
                  />
                  <p className="tabular-data text-xs text-primary">
                    Estimasi pencairan simulasi: <strong>{formatRupiah(estimatedRupiah)}</strong>
                  </p>
                  {payoutErrors.pointsAmount && (
                    <p className="text-xs text-destructive-ink">{payoutErrors.pointsAmount}</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="pay-type">Jenis Tujuan</Label>
                    <SelectDropdown
                      id="pay-type"
                      value={payoutForm.destinationType}
                      onChange={(v) =>
                        setPayoutForm({
                          ...payoutForm,
                          destinationType: v as 'BANK' | 'EWALLET',
                        })
                      }
                      shape="field"
                      className="w-full"
                      options={[
                        { value: 'EWALLET', label: 'E-Wallet' },
                        { value: 'BANK', label: 'Transfer Bank' },
                      ]}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="pay-provider">Bank / Provider</Label>
                    <Input
                      id="pay-provider"
                      placeholder="GoPay / BCA / OVO"
                      value={payoutForm.providerName}
                      onChange={(e) => setPayoutForm({ ...payoutForm, providerName: e.target.value })}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pay-number">Nomor Rekening / E-Wallet</Label>
                  <Input
                    id="pay-number"
                    className="tabular-data"
                    placeholder="0812xxxxxxxx atau nomor rekening"
                    value={payoutForm.accountNumber}
                    onChange={(e) => setPayoutForm({ ...payoutForm, accountNumber: e.target.value })}
                    aria-invalid={Boolean(payoutErrors.accountNumber)}
                  />
                  {payoutErrors.accountNumber && (
                    <p className="text-xs text-destructive-ink">{payoutErrors.accountNumber}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pay-holder">Nama Pemilik Akun</Label>
                  <Input
                    id="pay-holder"
                    value={payoutForm.accountHolderName}
                    onChange={(e) => setPayoutForm({ ...payoutForm, accountHolderName: e.target.value })}
                    aria-invalid={Boolean(payoutErrors.accountHolderName)}
                  />
                  {payoutErrors.accountHolderName && (
                    <p className="text-xs text-destructive-ink">{payoutErrors.accountHolderName}</p>
                  )}
                </div>

                <Button type="submit" size="lg" className="w-full" disabled={submittingPayout}>
                  {submittingPayout && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  <span>Ajukan Penarikan Poin</span>
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Payout History */}
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Riwayat Pengajuan Payout</CardTitle>
              <CardDescription>Status pembaruan langsung sinkron saat admin memproses.</CardDescription>
            </CardHeader>
            <CardContent>
              {payouts.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                  Belum ada pengajuan penarikan poin.
                </p>
              ) : (
                <div className="divide-y divide-border rounded-xl border border-border">
                  {payouts.map((p) => {
                    const st = PAYOUT_STATUS_BADGE[p.status];
                    return (
                      <div key={p.id} className="space-y-1.5 p-4 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="tabular-data font-bold text-foreground">
                              {formatRupiah(p.rupiahEquivalent)}
                            </span>
                            <span className="tabular-data text-xs text-muted-foreground">
                              ({formatPoints(p.pointsAmount)})
                            </span>
                          </div>
                          <Badge variant={st.variant}>{st.label}</Badge>
                        </div>
                        <p className="text-xs text-slate-700">
                          {p.providerName} ({p.destinationType}) •{' '}
                          <span className="tabular-data">{p.accountNumber}</span> a.n. {p.accountHolderName}
                        </p>
                        <p className="tabular-data text-[11px] text-muted-foreground">
                          Diajukan: {formatDateTime(p.createdAt)}
                        </p>
                        {p.adminNotes && (
                          <p
                            className={cn(
                              'rounded-lg px-2.5 py-1.5 text-xs',
                              p.status === 'REJECTED'
                                ? 'bg-destructive-soft text-destructive-ink'
                                : 'bg-cyan-50 text-[#0E7490]'
                            )}
                          >
                            {p.status === 'REJECTED' ? 'Alasan penolakan (poin direfund): ' : 'Referensi transfer: '}
                            {p.adminNotes}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
