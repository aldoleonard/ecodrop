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

  const totalEarned = summary?.totalEarned ?? 0;
  const totalOutflow = (summary?.totalSpent ?? 0) + (summary?.pendingHoldPoints ?? 0);
  const retainedRatio = totalEarned > 0 ? Math.min(100, Math.round(((summary?.pointsBalance ?? 0) / totalEarned) * 100)) : 0;
  const equivalentTrees = Math.max(0, (summary?.totalCo2Kg ?? 0) / 21);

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
    <div className="space-y-6">
      {/* Editorial Header + Inline Environmental Impact Strip */}
      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-sm font-medium text-muted-foreground">Eco-Wallet · Buku Besar Append-Only</p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground sm:text-[32px]">
            Saldo &amp; Dampak Lingkungan
          </h1>
        </div>

        <div className="grid w-full grid-cols-3 gap-4 border-t border-border/80 pt-4 sm:flex sm:w-auto sm:items-center sm:gap-9 lg:border-t-0 lg:pt-0">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Total limbah</p>
            <p className="tabular-data mt-0.5 font-display text-xl font-bold text-foreground sm:text-2xl">
              {formatKg(summary?.totalWeightKg ?? 0, 1)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">CO₂e dicegah</p>
            <p className="tabular-data mt-0.5 font-display text-xl font-bold text-[#155E63] sm:text-2xl">
              {(summary?.totalCo2Kg ?? 0).toFixed(1)} kg
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Order selesai</p>
            <p className="tabular-data mt-0.5 font-display text-xl font-bold text-foreground sm:text-2xl">
              {summary?.completedOrdersCount ?? 0}
            </p>
          </div>
        </div>
      </div>

      {/* Top Asymmetric Bento Row (5 + 7 cols — replaces generic 4-box template) */}
      {loading && !summary ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12" aria-busy="true">
          <span className="sr-only">Memuat data Eco-Wallet...</span>
          <div className="ios-card flex flex-col justify-between gap-5 border border-border bg-card p-6 lg:col-span-5">
            <div className="flex items-start justify-between">
              <div className="space-y-2">
                <Skeleton className="h-3.5 w-32 rounded-full" />
                <Skeleton className="h-10 w-44 rounded-full" />
                <Skeleton className="h-3 w-48 rounded-full" />
              </div>
              <Skeleton className="h-10 w-10 rounded-full" />
            </div>
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                <Skeleton className="ios-subcard h-16" />
                <Skeleton className="ios-subcard h-16" />
              </div>
              <Skeleton className="h-11 w-full rounded-full" />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Skeleton className="h-10 w-full rounded-full" />
              <Skeleton className="h-10 w-full rounded-full" />
            </div>
          </div>
          <div className="ios-card space-y-4 border border-border bg-card p-6 lg:col-span-7">
            <div className="space-y-1.5">
              <Skeleton className="h-5 w-48 rounded-full" />
              <Skeleton className="h-3.5 w-72 rounded-full" />
            </div>
            <Skeleton className="ios-subcard h-28 w-full" />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Skeleton className="ios-subcard h-20" />
              <Skeleton className="ios-subcard h-20" />
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left (5 cols): Deep Charcoal Wallet Anchor Card with architectural contour arcs */}
          <div className="ios-card relative flex flex-col justify-between gap-5 overflow-hidden border border-[#27272A] bg-primary p-6 text-white selection:bg-white selection:text-foreground lg:col-span-5">
            <svg
              aria-hidden="true"
              viewBox="0 0 420 300"
              fill="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
              preserveAspectRatio="xMaxYMax slice"
            >
              <circle cx="380" cy="280" r="110" stroke="#27272A" strokeWidth="1" />
              <circle cx="380" cy="280" r="175" stroke="#232327" strokeWidth="1" />
              <circle cx="380" cy="280" r="245" stroke="#1F1F23" strokeWidth="1" />
            </svg>

            <div className="relative z-10 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#A1A1AA]">Saldo Eco-Points aktif</p>
                <p className="tabular-data mt-1.5 font-display text-[38px] font-bold leading-none tracking-tight text-white">
                  {formatPoints(summary?.pointsBalance ?? 0)}
                </p>
                <p className="tabular-data mt-2 text-xs text-[#A1A1AA]">
                  Estimasi nilai simulasi ≈ {formatRupiah((summary?.pointsBalance ?? 0) * rateIdr)}
                </p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#2E2E33] bg-[#222226] text-[#E4E4E7]">
                <Wallet className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
            </div>

            <div className="relative z-10 space-y-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="ios-subcard border border-[#27272A] bg-[#202024] px-4 py-3">
                  <p className="text-[11px] text-[#A1A1AA]">Total poin masuk</p>
                  <p className="tabular-data mt-1 font-display text-base font-bold text-white">
                    {formatPoints(totalEarned)}
                  </p>
                </div>
                <div className="ios-subcard border border-[#27272A] bg-[#202024] px-4 py-3">
                  <p className="text-[11px] text-[#A1A1AA]">Total poin terpakai</p>
                  <p className="tabular-data mt-1 font-display text-base font-bold text-white">
                    {formatPoints(summary?.totalSpent ?? 0)}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-full border border-[#27272A] bg-[#202024] px-4 py-3 text-xs">
                <span className="inline-flex items-center gap-2 text-[#D4D4D8]">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA]" aria-hidden="true" />
                  <span>Poin tertahan (Payout hold)</span>
                </span>
                <span className="tabular-data font-semibold text-white">
                  {formatPoints(summary?.pendingHoldPoints ?? 0)}
                </span>
              </div>
            </div>

            <div className="relative z-10 grid grid-cols-2 gap-2.5">
              <Button
                type="button"
                onClick={() => setTab('payout')}
                className="w-full bg-white text-foreground hover:bg-white/90"
              >
                <Banknote className="h-4 w-4" aria-hidden="true" />
                <span>Tarik Poin</span>
              </Button>
              <Button
                asChild
                variant="ghost"
                className="w-full border border-white/15 bg-white/[0.06] text-white hover:bg-white/15 hover:text-white"
              >
                <Link to="/rewards">
                  <Gift className="h-4 w-4" aria-hidden="true" />
                  <span>Katalog Reward</span>
                </Link>
              </Button>
            </div>
          </div>

          {/* Right (7 cols): Point Flow & Environmental Impact Bento */}
          <Card className="flex flex-col justify-between lg:col-span-7">
            <CardHeader>
              <CardTitle>Arus Poin &amp; Jejak Karbon</CardTitle>
              <CardDescription>
                Ringkasan akumulasi poin dari penyetoran limbah terverifikasi dan kontribusi reduksi emisi Anda.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Point Retention Bar */}
              <div className="ios-subcard bg-muted/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-foreground">Rasio saldo aktif terhadap total masuk</span>
                  <span className="tabular-data font-bold text-foreground">{retainedRatio}% tersisa</span>
                </div>
                <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-border/80">
                  <div
                    className="h-full rounded-full bg-primary transition-[width] duration-300"
                    style={{ width: `${retainedRatio}%` }}
                  />
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <p className="text-[11px] text-muted-foreground">Total poin masuk</p>
                    <p className="tabular-data font-display text-base font-bold text-[#155E63]">
                      +{formatPoints(totalEarned)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-muted-foreground">Terpakai &amp; tertahan</p>
                    <p className="tabular-data font-display text-base font-bold text-foreground">
                      {formatPoints(totalOutflow)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Impact & Conversion Strip */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="ios-subcard flex items-center gap-3.5 border border-border bg-card p-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E9F4F4] text-[#155E63]">
                    <Leaf className="h-[18px] w-[18px]" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs text-muted-foreground">Setara serapan karbon</p>
                    <p className="tabular-data font-display text-sm font-bold text-foreground">
                      ≈ {equivalentTrees.toFixed(1)} pohon dewasa / thn
                    </p>
                  </div>
                </div>

                <div className="ios-subcard flex items-center gap-3.5 border border-border bg-card p-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-foreground">
                    <Banknote className="h-[18px] w-[18px]" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-xs text-muted-foreground">Kurs penarikan simulasi</p>
                    <p className="tabular-data font-display text-sm font-bold text-foreground">
                      1 PTS = {formatRupiah(rateIdr)} · Min. {minPoints}
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Concentric Pill Tab Bar + Contextual Filter */}
      <div className="relative z-20 flex flex-col gap-3 rounded-[26px] border border-border bg-card p-2 sm:flex-row sm:items-center sm:justify-between lg:rounded-full">
        <div className="grid grid-cols-2 gap-1.5 sm:inline-flex">
          <button
            type="button"
            onClick={() => setTab('ledger')}
            className={cn(
              'rounded-full px-5 py-2.5 text-xs font-semibold transition-colors sm:text-sm',
              tab === 'ledger'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            Mutasi Ledger ({ledger.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('payout')}
            className={cn(
              'rounded-full px-5 py-2.5 text-xs font-semibold transition-colors sm:text-sm',
              tab === 'payout'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            Tarik Poin Simulasi ({payouts.length})
          </button>
        </div>

        {tab === 'ledger' && (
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
        )}
      </div>

      {tab === 'ledger' ? (
        <Card>
          <CardHeader>
            <CardTitle>Riwayat Buku Besar</CardTitle>
            <CardDescription>
              Setiap transaksi poin dicatat permanen secara append-only dan tidak pernah diubah atau dihapus.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {ledger.length === 0 ? (
              <p className="ios-subcard border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                Belum ada riwayat mutasi poin untuk filter ini.
              </p>
            ) : (
              <div className="space-y-2">
                {ledger.map((row) => {
                  const meta = LEDGER_BADGE[row.type];
                  const Icon = meta.icon;
                  const isPositive = row.amount > 0;
                  return (
                    <div
                      key={row.id}
                      className="ios-subcard flex flex-col gap-3 bg-muted/45 p-4 transition-colors hover:bg-muted/80 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={meta.variant}>
                            <Icon className="h-3 w-3" aria-hidden="true" />
                            <span>{meta.label}</span>
                          </Badge>
                          <span className="tabular-data text-xs text-muted-foreground">
                            {formatDateTime(row.createdAt)}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-foreground">{row.description}</p>
                      </div>
                      <div className="flex items-baseline justify-between border-t border-border/60 pt-2 sm:block sm:border-t-0 sm:pt-0 sm:text-right">
                        <p
                          className={cn(
                            'tabular-data font-display text-base font-bold',
                            isPositive ? 'text-[#155E63]' : 'text-[#9B2242]'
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
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Payout Form */}
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Ajukan Tarik Poin Simulasi</CardTitle>
              <CardDescription>
                Kurs simulasi: <strong className="tabular-data text-foreground">1 PTS = {formatRupiah(rateIdr)}</strong>{' '}
                (minimal <strong className="tabular-data text-foreground">{minPoints} PTS</strong>).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="ios-subcard flex items-start gap-2.5 bg-[#FBF3E4] p-3.5 text-xs text-[#8A5A12]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#8A5A12]" aria-hidden="true" />
                <p>
                  Poin yang diajukan langsung dikunci (<strong>HOLD</strong>) di ledger. Jika ditolak admin, poin
                  otomatis kembali utuh via entri <strong>REFUND</strong>.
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
                  <p className="tabular-data text-xs text-muted-foreground">
                    Estimasi pencairan simulasi:{' '}
                    <strong className="text-foreground">{formatRupiah(estimatedRupiah)}</strong>
                  </p>
                  {payoutErrors.pointsAmount && (
                    <p className="text-xs text-destructive-ink">{payoutErrors.pointsAmount}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                <p className="ios-subcard border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                  Belum ada pengajuan penarikan poin.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {payouts.map((p) => {
                    const st = PAYOUT_STATUS_BADGE[p.status];
                    return (
                      <div key={p.id} className="ios-subcard space-y-2 bg-muted/45 p-4 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-baseline gap-2">
                            <span className="tabular-data font-display text-base font-bold text-foreground">
                              {formatRupiah(p.rupiahEquivalent)}
                            </span>
                            <span className="tabular-data text-xs text-muted-foreground">
                              ({formatPoints(p.pointsAmount)})
                            </span>
                          </div>
                          <Badge variant={st.variant}>{st.label}</Badge>
                        </div>
                        <p className="text-xs text-foreground/85">
                          {p.providerName} ({p.destinationType}) ·{' '}
                          <span className="tabular-data font-medium">{p.accountNumber}</span> a.n.{' '}
                          {p.accountHolderName}
                        </p>
                        <p className="tabular-data text-[11px] text-muted-foreground">
                          Diajukan {formatDateTime(p.createdAt)}
                        </p>
                        {p.adminNotes && (
                          <p
                            className={cn(
                              'rounded-xl px-3 py-2 text-xs',
                              p.status === 'REJECTED'
                                ? 'bg-destructive-soft text-destructive-ink'
                                : 'bg-[#E9F4F4] text-[#155E63]'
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
