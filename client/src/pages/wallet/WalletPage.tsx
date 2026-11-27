import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Gift,
  History,
  Leaf,
  Loader2,
  Lock,
  RotateCcw,
  Search,
  Wallet,
  X,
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

const PROVIDER_OPTIONS: Record<'EWALLET' | 'BANK', string[]> = {
  EWALLET: ['GoPay', 'OVO', 'DANA', 'ShopeePay', 'LinkAja'],
  BANK: ['BCA', 'BRI', 'BNI', 'Mandiri', 'BSI', 'CIMB Niaga', 'Bank Permata', 'Bank Jago', 'SeaBank'],
};

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

const LEDGER_PAGE_SIZE = 10;

export function WalletPage({ defaultTab = 'ledger' }: { defaultTab?: 'ledger' | 'payout' }) {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const lastWalletEventAt = useRealtimeStore((s) => s.lastWalletEventAt);
  const tabBarRef = useRef<HTMLDivElement>(null);

  const [tab, setTab] = useState<'ledger' | 'payout'>(defaultTab);
  const [summary, setSummary] = useState<WalletSummary | null>(null);
  const [ledger, setLedger] = useState<PointLedgerItem[]>([]);
  const [payouts, setPayouts] = useState<PayoutRequestDto[]>([]);
  const [ledgerFilter, setLedgerFilter] = useState<'' | LedgerType>('');
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [ledgerPage, setLedgerPage] = useState(1);
  const [payoutStatusFilter, setPayoutStatusFilter] = useState<'' | PayoutStatus>('');
  const [copiedRefId, setCopiedRefId] = useState<string | null>(null);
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
          params: { limit: 50, ...(ledgerFilter ? { type: ledgerFilter } : {}) },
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

  const pointsBalance = summary?.pointsBalance ?? 0;
  const minPoints = summary?.minPayoutPoints ?? 500;
  const rateIdr = summary?.pointToIdrRate ?? 10;
  const parsedAmount = Number(payoutForm.pointsAmount || 0);
  const estimatedRupiah = Number.isNaN(parsedAmount) || parsedAmount < 0 ? 0 : parsedAmount * rateIdr;
  const exceedsBalance = parsedAmount > pointsBalance;
  const canAffordMin = pointsBalance >= minPoints;

  const totalEarned = summary?.totalEarned ?? 0;
  const totalOutflow = (summary?.totalSpent ?? 0) + (summary?.pendingHoldPoints ?? 0);
  const retainedRatio =
    totalEarned > 0 ? Math.min(100, Math.round((pointsBalance / totalEarned) * 100)) : 0;
  const equivalentTrees = Math.max(0, (summary?.totalCo2Kg ?? 0) / 21);

  const amountPresets = useMemo(() => {
    const base = [minPoints, minPoints * 2, minPoints * 5];
    return Array.from(new Set(base)).sort((a, b) => a - b);
  }, [minPoints]);

  const latestPayout = payouts[0] ?? null;

  const filteredLedger = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    if (!q) return ledger;
    return ledger.filter(
      (row) =>
        row.description.toLowerCase().includes(q) ||
        LEDGER_BADGE[row.type].label.toLowerCase().includes(q)
    );
  }, [ledger, ledgerSearch]);

  useEffect(() => {
    setLedgerPage(1);
  }, [ledgerSearch, ledgerFilter]);

  const totalLedgerPages = Math.max(1, Math.ceil(filteredLedger.length / LEDGER_PAGE_SIZE));
  const safeLedgerPage = Math.min(ledgerPage, totalLedgerPages);
  const paginatedLedger = useMemo(() => {
    const start = (safeLedgerPage - 1) * LEDGER_PAGE_SIZE;
    return filteredLedger.slice(start, start + LEDGER_PAGE_SIZE);
  }, [filteredLedger, safeLedgerPage]);

  const filteredPayouts = useMemo(() => {
    if (!payoutStatusFilter) return payouts;
    return payouts.filter((p) => p.status === payoutStatusFilter);
  }, [payouts, payoutStatusFilter]);

  function openPayoutTab() {
    setTab('payout');
    window.requestAnimationFrame(() => {
      tabBarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  function applyLatestAccount() {
    if (!latestPayout) return;
    const allowed = PROVIDER_OPTIONS[latestPayout.destinationType];
    setPayoutForm((prev) => ({
      ...prev,
      destinationType: latestPayout.destinationType,
      providerName: allowed.includes(latestPayout.providerName)
        ? latestPayout.providerName
        : allowed[0],
      accountNumber: latestPayout.accountNumber.replace(/\D/g, ''),
      accountHolderName: latestPayout.accountHolderName,
    }));
    setPayoutErrors({});
    toast.success(`Akun ${latestPayout.providerName} diisi otomatis`);
  }

  function handleDestinationTypeChange(nextType: 'BANK' | 'EWALLET') {
    setPayoutForm((prev) => ({
      ...prev,
      destinationType: nextType,
      providerName: PROVIDER_OPTIONS[nextType][0],
      accountNumber: '',
    }));
    setPayoutErrors((prev) => ({ ...prev, providerName: '', accountNumber: '' }));
  }

  function handleExportLedgerCsv() {
    if (filteredLedger.length === 0) {
      toast.info('Tidak ada mutasi untuk diunduh');
      return;
    }
    const headers = ['Waktu', 'Tipe', 'Keterangan', 'Jumlah (PTS)', 'Saldo Akhir (PTS)'];
    const rows = filteredLedger.map((row) => [
      formatDateTime(row.createdAt),
      LEDGER_BADGE[row.type].label,
      row.description,
      row.amount,
      row.balanceAfter,
    ]);
    const csv = [headers, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ecodrop-mutasi-poin-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success(`${filteredLedger.length} baris mutasi diunduh sebagai CSV`);
  }

  async function copyTransferRef(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedRefId(id);
      toast.success('Referensi transfer disalin');
      window.setTimeout(() => setCopiedRefId((curr) => (curr === id ? null : curr)), 1800);
    } catch {
      toast.error('Gagal menyalin referensi');
    }
  }

  async function handlePayoutSubmit(e: FormEvent) {
    e.preventDefault();
    setPayoutErrors({});

    const schema = z
      .object({
        pointsAmount: z.coerce
          .number()
          .int('Harus bilangan bulat')
          .min(minPoints, `Penarikan minimal ${minPoints} PTS`)
          .max(Math.max(minPoints, pointsBalance), `Saldo aktif Anda saat ini ${formatPoints(pointsBalance)}`),
        destinationType: z.enum(['BANK', 'EWALLET']),
        providerName: z.string().trim().min(2, 'Pilih bank atau e-wallet tujuan'),
        accountNumber: z
          .string()
          .trim()
          .regex(/^\d+$/, 'Nomor rekening atau e-wallet hanya boleh berisi angka'),
        accountHolderName: z
          .string()
          .trim()
          .min(3, 'Nama pemilik akun minimal 3 karakter')
          .max(100, 'Nama pemilik akun maksimal 100 karakter')
          .regex(/^[a-zA-Z\s.'-]+$/, 'Nama pemilik akun hanya boleh berisi huruf'),
      })
      .superRefine((data, ctx) => {
        if (!PROVIDER_OPTIONS[data.destinationType].includes(data.providerName)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['providerName'],
            message: 'Pilih bank atau e-wallet dari daftar yang tersedia',
          });
        }
        if (data.destinationType === 'EWALLET') {
          if (!/^08\d{8,13}$/.test(data.accountNumber)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['accountNumber'],
              message: 'Nomor e-wallet wajib berupa nomor HP valid (diawali 08, 10-15 digit)',
            });
          }
        } else if (!/^\d{8,16}$/.test(data.accountNumber)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['accountNumber'],
            message: 'Nomor rekening bank wajib terdiri dari 8-16 digit angka',
          });
        }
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

    if (parsed.data.pointsAmount > pointsBalance) {
      setPayoutErrors({
        pointsAmount: `Saldo aktif Anda tidak cukup (${formatPoints(pointsBalance)})`,
      });
      return;
    }

    setSubmittingPayout(true);
    try {
      await api.post('/payouts', parsed.data);
      toast.success('Pengajuan tarik poin dikirim. Poin dikunci sementara menunggu verifikasi admin.');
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
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <div>
          <p className="text-sm font-medium text-muted-foreground">Eco-Wallet · Kota Bandung</p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground sm:text-[32px]">
            Saldo &amp; Dampak Lingkungan
          </h1>
        </div>

        <div className="grid w-full grid-cols-3 gap-4 border-t border-border/80 pt-4 sm:flex sm:w-auto sm:items-center sm:gap-8 lg:border-t-0 lg:pt-0">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Total limbah</p>
            <p className="tabular-data mt-1 font-display text-xl font-bold text-foreground sm:text-2xl">
              {formatKg(summary?.totalWeightKg ?? 0, 1)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">CO₂e dicegah</p>
            <p className="tabular-data mt-1 font-display text-xl font-bold text-[#155E63] sm:text-2xl">
              {(summary?.totalCo2Kg ?? 0).toFixed(1)} kg
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Setoran selesai</p>
            <p className="tabular-data mt-1 font-display text-xl font-bold text-foreground sm:text-2xl">
              {summary?.completedOrdersCount ?? 0}
            </p>
          </div>
        </div>
      </div>

      {/* Top Asymmetric Bento Row (5 + 7 cols) */}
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
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Skeleton className="ios-subcard h-16" />
                <Skeleton className="ios-subcard h-16" />
              </div>
              <Skeleton className="ios-subcard h-12 w-full" />
            </div>
            <div className="grid grid-cols-2 gap-3">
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
          {/* Left (5 cols): Matte Deep Charcoal Wallet Anchor Card */}
          <div className="ios-card flex flex-col justify-between gap-6 border border-[#27272A] bg-primary p-6 text-white selection:bg-white selection:text-foreground lg:col-span-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#A1A1AA]">Saldo Eco-Points aktif</p>
                <p className="tabular-data mt-2 font-display text-[38px] font-bold leading-none tracking-tight text-white">
                  {formatPoints(pointsBalance)}
                </p>
                <p className="tabular-data mt-2 text-xs text-[#A1A1AA]">
                  Estimasi nilai simulasi ≈{' '}
                  <span className="font-medium text-[#94D2D6]">{formatRupiah(pointsBalance * rateIdr)}</span>
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#2E2E33] bg-[#222226] text-[#E4E4E7]">
                <Wallet className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="ios-subcard border border-[#27272A] bg-[#202024] p-4">
                  <p className="text-xs text-[#A1A1AA]">Total poin masuk</p>
                  <p className="tabular-data mt-1 font-display text-base font-bold text-white">
                    {formatPoints(totalEarned)}
                  </p>
                </div>
                <div className="ios-subcard border border-[#27272A] bg-[#202024] p-4">
                  <p className="text-xs text-[#A1A1AA]">Total poin terpakai</p>
                  <p className="tabular-data mt-1 font-display text-base font-bold text-white">
                    {formatPoints(summary?.totalSpent ?? 0)}
                  </p>
                </div>
              </div>

              <div className="ios-subcard flex items-center justify-between gap-3 border border-[#27272A] bg-[#202024] px-4 py-3 text-xs">
                <span className="inline-flex items-center gap-2 text-[#D4D4D8]">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA]" aria-hidden="true" />
                  <span>Poin tertahan (verifikasi payout)</span>
                </span>
                <span className="tabular-data shrink-0 font-semibold text-white">
                  {formatPoints(summary?.pendingHoldPoints ?? 0)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Button type="button" variant="inverse" onClick={openPayoutTab} className="w-full">
                <Banknote className="h-4 w-4" aria-hidden="true" />
                <span>Tarik Poin</span>
              </Button>
              <Button
                asChild
                variant="ghost"
                className="w-full border border-[#323238] bg-[#222226] text-white hover:bg-[#2C2C32] hover:text-white"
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
                Ringkasan akumulasi poin dari setoran terverifikasi dan dampak pengurangan emisi Anda.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Point Retention Bar */}
              <div className="ios-subcard bg-muted/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-foreground">Rasio saldo aktif terhadap total masuk</span>
                  <span className="tabular-data font-bold text-[#155E63]">{retainedRatio}% tersisa</span>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-border/80">
                  <div
                    className="h-full rounded-full bg-[#155E63] transition-[width] duration-300"
                    style={{ width: `${retainedRatio}%` }}
                  />
                </div>
                <div className="mt-4 grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground">Total poin masuk</p>
                    <p className="tabular-data mt-0.5 font-display text-base font-bold text-[#155E63]">
                      +{formatPoints(totalEarned)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">Terpakai &amp; tertahan</p>
                    <p className="tabular-data mt-0.5 font-display text-base font-bold text-foreground">
                      {formatPoints(totalOutflow)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Impact & Conversion Strip */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="ios-subcard flex items-center gap-3 border border-border bg-card p-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E9F4F4] text-[#155E63]">
                    <Leaf className="h-[18px] w-[18px]" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">Setara serapan karbon</p>
                    <p className="tabular-data mt-0.5 font-display text-sm font-bold text-foreground">
                      ≈ {equivalentTrees.toFixed(1)} pohon dewasa / thn
                    </p>
                  </div>
                </div>

                <div className="ios-subcard flex items-center gap-3 border border-border bg-card p-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-foreground">
                    <Banknote className="h-[18px] w-[18px]" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">Kurs penarikan simulasi</p>
                    <p className="tabular-data mt-0.5 font-display text-sm font-bold text-foreground">
                      1 PTS = {formatRupiah(rateIdr)} · Min. {minPoints}
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Concentric Pill Tab Bar + Contextual Controls */}
      <div
        ref={tabBarRef}
        className="relative z-20 flex scroll-mt-20 flex-col gap-3 rounded-[26px] border border-border bg-card p-2 lg:flex-row lg:items-center lg:justify-between lg:rounded-full"
      >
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
            Mutasi Poin ({ledger.length})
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
            Tarik Poin ({payouts.length})
          </button>
        </div>

        {tab === 'ledger' ? (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1 sm:w-56 sm:flex-initial">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                type="text"
                value={ledgerSearch}
                onChange={(e) => setLedgerSearch(e.target.value)}
                placeholder="Cari keterangan mutasi..."
                aria-label="Cari keterangan mutasi"
                className="flex h-10 w-full rounded-full border border-border bg-background/70 pl-10 pr-8 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus-visible:border-[1.5px] focus-visible:border-primary focus-visible:bg-card focus-visible:outline-none"
              />
              {ledgerSearch && (
                <button
                  type="button"
                  onClick={() => setLedgerSearch('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-muted text-muted-foreground hover:bg-primary hover:text-primary-foreground"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <SelectDropdown
              value={ledgerFilter}
              onChange={(v) => setLedgerFilter(v as '' | LedgerType)}
              ariaLabel="Filter tipe mutasi"
              shape="pill"
              menuAlign="right"
              className="w-full sm:w-48"
              options={[
                { value: '', label: 'Semua Mutasi' },
                { value: 'CREDIT', label: 'Poin Masuk' },
                { value: 'DEBIT', label: 'Tukar Reward' },
                { value: 'HOLD', label: 'Penarikan Tertahan' },
                { value: 'REFUND', label: 'Pengembalian Poin' },
              ]}
            />

            {(ledgerSearch.trim() || ledgerFilter) && (
              <Button
                type="button"
                variant="outline"
                size="default"
                onClick={() => {
                  setLedgerSearch('');
                  setLedgerFilter('');
                }}
                className="shrink-0 text-muted-foreground hover:border-destructive/35 hover:bg-destructive-soft hover:text-destructive-ink"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset</span>
              </Button>
            )}

            <Button
              type="button"
              variant="outline"
              size="default"
              onClick={handleExportLedgerCsv}
              disabled={filteredLedger.length === 0}
              className="shrink-0"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Unduh CSV</span>
            </Button>
          </div>
        ) : (
          <SelectDropdown
            value={payoutStatusFilter}
            onChange={(v) => setPayoutStatusFilter(v as '' | PayoutStatus)}
            ariaLabel="Filter status pengajuan"
            shape="pill"
            menuAlign="right"
            className="w-full sm:w-52"
            options={[
              { value: '', label: 'Semua Status Payout' },
              { value: 'PENDING', label: 'Menunggu Verifikasi' },
              { value: 'PROCESSED', label: 'Selesai Diproses' },
              { value: 'REJECTED', label: 'Ditolak (Direfund)' },
            ]}
          />
        )}
      </div>

      {tab === 'ledger' ? (
        <Card>
          <CardHeader>
            <CardTitle>Riwayat Mutasi Poin</CardTitle>
            <CardDescription>
              Setiap transaksi masuk, penukaran, dan penarikan tercatat permanen untuk transparansi saldo Anda.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {filteredLedger.length === 0 ? (
              <div className="ios-subcard border border-dashed border-border p-10 text-center">
                <p className="text-sm font-medium text-foreground">Tidak ada mutasi yang sesuai.</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {ledgerSearch || ledgerFilter
                    ? 'Coba ubah kata kunci pencarian atau filter tipe mutasi.'
                    : 'Setor limbah terpilah pertama Anda untuk mulai mengumpulkan Eco-Points.'}
                </p>
                {(ledgerSearch || ledgerFilter) && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-4"
                    onClick={() => {
                      setLedgerSearch('');
                      setLedgerFilter('');
                    }}
                  >
                    Reset Filter
                  </Button>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {paginatedLedger.map((row) => {
                  const meta = LEDGER_BADGE[row.type];
                  const Icon = meta.icon;
                  const isPositive = row.amount > 0;
                  return (
                    <div
                      key={row.id}
                      className="ios-subcard flex flex-col gap-3 bg-muted/45 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={meta.variant} className="shrink-0 whitespace-nowrap">
                            <Icon className="h-3 w-3" aria-hidden="true" />
                            <span>{meta.label}</span>
                          </Badge>
                          <span className="tabular-data text-xs text-muted-foreground">
                            {formatDateTime(row.createdAt)}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-foreground">{row.description}</p>
                      </div>
                      <div className="flex items-baseline justify-between border-t border-border/60 pt-3 sm:block sm:shrink-0 sm:border-t-0 sm:pt-0 sm:text-right">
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

                {totalLedgerPages > 1 && (
                  <div className="flex flex-col items-center justify-between gap-3 border-t border-border/80 pt-4 sm:flex-row">
                    <p className="tabular-data text-xs text-muted-foreground">
                      Menampilkan {(safeLedgerPage - 1) * LEDGER_PAGE_SIZE + 1}–
                      {Math.min(safeLedgerPage * LEDGER_PAGE_SIZE, filteredLedger.length)} dari{' '}
                      {filteredLedger.length} mutasi
                    </p>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={safeLedgerPage <= 1}
                        onClick={() => setLedgerPage((p) => Math.max(1, p - 1))}
                      >
                        <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Sebelumnya</span>
                      </Button>
                      <span className="tabular-data px-2 text-xs font-semibold text-foreground">
                        {safeLedgerPage} / {totalLedgerPages}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={safeLedgerPage >= totalLedgerPages}
                        onClick={() => setLedgerPage((p) => Math.min(totalLedgerPages, p + 1))}
                      >
                        <span>Berikutnya</span>
                        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Payout Form */}
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Ajukan Tarik Poin</CardTitle>
              <CardDescription>
                Kurs simulasi:{' '}
                <strong className="tabular-data text-foreground">1 PTS = {formatRupiah(rateIdr)}</strong> · Min.{' '}
                <strong className="tabular-data text-foreground">{minPoints} PTS</strong>
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="ios-subcard flex items-start gap-3 bg-[#FBF3E4] p-4 text-xs leading-relaxed text-[#8A5A12]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#8A5A12]" aria-hidden="true" />
                <p>
                  Poin yang diajukan dikunci sementara hingga admin memproses. Jika ditolak, poin kembali utuh ke saldo
                  aktif Anda.
                </p>
              </div>

              <form onSubmit={handlePayoutSubmit} className="space-y-4" noValidate>
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="pay-amount">Jumlah Poin (PTS)</Label>
                    <span className="tabular-data text-xs text-muted-foreground">
                      Saldo: <strong className="text-foreground">{formatPoints(pointsBalance)}</strong>
                    </span>
                  </div>

                  {/* Quick Amount Presets */}
                  <div className="flex flex-wrap gap-1.5">
                    {amountPresets.map((preset) => {
                      const active = Number(payoutForm.pointsAmount) === preset;
                      const disabled = pointsBalance < preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          disabled={disabled}
                          onClick={() => {
                            setPayoutForm((prev) => ({ ...prev, pointsAmount: String(preset) }));
                            setPayoutErrors((prev) => ({ ...prev, pointsAmount: '' }));
                          }}
                          className={cn(
                            'tabular-data rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
                            active
                              ? 'border-[#155E63] bg-[#E9F4F4] text-[#155E63]'
                              : 'border-border bg-card text-foreground hover:bg-background',
                            disabled && 'cursor-not-allowed opacity-45 hover:bg-card'
                          )}
                        >
                          {preset.toLocaleString('id-ID')}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      disabled={!canAffordMin}
                      onClick={() => {
                        setPayoutForm((prev) => ({ ...prev, pointsAmount: String(pointsBalance) }));
                        setPayoutErrors((prev) => ({ ...prev, pointsAmount: '' }));
                      }}
                      className={cn(
                        'rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
                        canAffordMin && Number(payoutForm.pointsAmount) === pointsBalance
                          ? 'border-[#155E63] bg-[#E9F4F4] text-[#155E63]'
                          : 'border-border bg-card text-foreground hover:bg-background',
                        !canAffordMin && 'cursor-not-allowed opacity-45 hover:bg-card'
                      )}
                    >
                      Semua
                    </button>
                  </div>

                  <Input
                    id="pay-amount"
                    type="number"
                    min={minPoints}
                    max={Math.max(minPoints, pointsBalance)}
                    className="tabular-data"
                    value={payoutForm.pointsAmount}
                    onChange={(e) => setPayoutForm({ ...payoutForm, pointsAmount: e.target.value })}
                    aria-invalid={Boolean(payoutErrors.pointsAmount || exceedsBalance)}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="tabular-data text-muted-foreground">
                      Estimasi pencairan:{' '}
                      <strong className="text-[#155E63]">{formatRupiah(estimatedRupiah)}</strong>
                    </span>
                    {exceedsBalance && (
                      <span className="font-medium text-destructive-ink">Melebihi saldo aktif</span>
                    )}
                  </div>
                  {payoutErrors.pointsAmount && (
                    <p className="text-xs text-destructive-ink">{payoutErrors.pointsAmount}</p>
                  )}
                </div>

                {latestPayout && (
                  <Button
                    type="button"
                    variant="outline"
                    size="default"
                    onClick={applyLatestAccount}
                    className="w-full justify-between px-4 text-xs sm:text-sm"
                  >
                    <span className="inline-flex min-w-0 items-center gap-2">
                      <History className="h-4 w-4 shrink-0 text-[#155E63]" aria-hidden="true" />
                      <span className="truncate">
                        Pakai akun terakhir ({latestPayout.providerName} ·{' '}
                        {latestPayout.accountNumber.slice(-4).padStart(latestPayout.accountNumber.length, '•').slice(-8)})
                      </span>
                    </span>
                    <span className="shrink-0 text-xs font-semibold text-[#155E63]">Isi</span>
                  </Button>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="pay-type">Jenis Tujuan</Label>
                    <SelectDropdown
                      id="pay-type"
                      value={payoutForm.destinationType}
                      onChange={(v) => handleDestinationTypeChange(v as 'BANK' | 'EWALLET')}
                      shape="field"
                      className="w-full"
                      options={[
                        { value: 'EWALLET', label: 'E-Wallet' },
                        { value: 'BANK', label: 'Transfer Bank' },
                      ]}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="pay-provider">
                      {payoutForm.destinationType === 'EWALLET' ? 'Provider E-Wallet' : 'Nama Bank'}
                    </Label>
                    <SelectDropdown
                      id="pay-provider"
                      value={payoutForm.providerName}
                      onChange={(v) => {
                        setPayoutForm((prev) => ({ ...prev, providerName: v }));
                        setPayoutErrors((prev) => ({ ...prev, providerName: '' }));
                      }}
                      shape="field"
                      className="w-full"
                      options={PROVIDER_OPTIONS[payoutForm.destinationType].map((p) => ({
                        value: p,
                        label: p,
                      }))}
                    />
                    {payoutErrors.providerName && (
                      <p className="text-xs text-destructive-ink">{payoutErrors.providerName}</p>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pay-number">
                    {payoutForm.destinationType === 'EWALLET' ? 'Nomor HP E-Wallet' : 'Nomor Rekening Bank'}
                  </Label>
                  <Input
                    id="pay-number"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={payoutForm.destinationType === 'EWALLET' ? 15 : 16}
                    className="tabular-data"
                    placeholder={
                      payoutForm.destinationType === 'EWALLET' ? '0812xxxxxxxx' : 'Masukkan 8-16 digit nomor rekening'
                    }
                    value={payoutForm.accountNumber}
                    onChange={(e) => {
                      const digitsOnly = e.target.value.replace(/\D/g, '');
                      setPayoutForm((prev) => ({ ...prev, accountNumber: digitsOnly }));
                      if (payoutErrors.accountNumber) {
                        setPayoutErrors((prev) => ({ ...prev, accountNumber: '' }));
                      }
                    }}
                    aria-invalid={Boolean(payoutErrors.accountNumber)}
                  />
                  <p className="text-xs text-muted-foreground">
                    {payoutForm.destinationType === 'EWALLET'
                      ? 'Hanya angka, diawali 08 (10-15 digit nomor HP terdaftar).'
                      : 'Hanya angka, 8-16 digit sesuai nomor rekening bank.'}
                  </p>
                  {payoutErrors.accountNumber && (
                    <p className="text-xs text-destructive-ink">{payoutErrors.accountNumber}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pay-holder">Nama Pemilik Akun</Label>
                  <Input
                    id="pay-holder"
                    placeholder="Sesuai nama akun tujuan"
                    value={payoutForm.accountHolderName}
                    onChange={(e) => {
                      setPayoutForm((prev) => ({ ...prev, accountHolderName: e.target.value }));
                      if (payoutErrors.accountHolderName) {
                        setPayoutErrors((prev) => ({ ...prev, accountHolderName: '' }));
                      }
                    }}
                    aria-invalid={Boolean(payoutErrors.accountHolderName)}
                  />
                  {payoutErrors.accountHolderName && (
                    <p className="text-xs text-destructive-ink">{payoutErrors.accountHolderName}</p>
                  )}
                </div>

                <Button
                  type="submit"
                  size="default"
                  className="w-full"
                  disabled={submittingPayout || !canAffordMin || exceedsBalance}
                >
                  {submittingPayout && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  <span>
                    {!canAffordMin
                      ? `Saldo minimal ${minPoints} PTS`
                      : exceedsBalance
                        ? 'Saldo tidak mencukupi'
                        : 'Ajukan Penarikan Poin'}
                  </span>
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Payout History (locks to Payout Form height on lg+ and scrolls internally) */}
          <Card className="overflow-hidden lg:relative lg:col-span-7">
            <div className="flex flex-col lg:absolute lg:inset-0">
              <CardHeader className="shrink-0">
                <CardTitle>Riwayat Pengajuan Payout</CardTitle>
                <CardDescription>Status pembaruan langsung sinkron saat admin memproses.</CardDescription>
              </CardHeader>
              <CardContent className="min-h-0 flex-1 lg:overflow-y-auto lg:overscroll-contain">
                {filteredPayouts.length === 0 ? (
                  <div className="ios-subcard border border-dashed border-border p-10 text-center">
                    <p className="text-sm font-medium text-foreground">
                      {payoutStatusFilter
                        ? 'Tidak ada pengajuan untuk status ini.'
                        : 'Belum ada pengajuan penarikan poin.'}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {payoutStatusFilter
                        ? 'Ubah filter status di atas untuk melihat pengajuan lainnya.'
                        : `Kumpulkan minimal ${minPoints} PTS untuk mulai mencairkan ke e-wallet atau rekening bank.`}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredPayouts.map((p) => {
                      const st = PAYOUT_STATUS_BADGE[p.status];
                      return (
                        <div key={p.id} className="ios-subcard space-y-2.5 bg-muted/45 p-4 text-sm">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-baseline gap-2">
                              <span className="tabular-data font-display text-base font-bold text-foreground">
                                {formatRupiah(p.rupiahEquivalent)}
                              </span>
                              <span className="tabular-data text-xs text-muted-foreground">
                                ({formatPoints(p.pointsAmount)})
                              </span>
                            </div>
                            <Badge variant={st.variant} className="shrink-0 whitespace-nowrap">
                              {st.label}
                            </Badge>
                          </div>
                          <p className="text-xs text-foreground/85">
                            {p.providerName} ({p.destinationType === 'EWALLET' ? 'E-Wallet' : 'Bank'}) ·{' '}
                            <span className="tabular-data font-medium">{p.accountNumber}</span> a.n.{' '}
                            {p.accountHolderName}
                          </p>
                          <p className="tabular-data text-xs text-muted-foreground">
                            Diajukan {formatDateTime(p.createdAt)}
                          </p>
                          {p.adminNotes && (
                            <div
                              className={cn(
                                'ios-subcard flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs',
                                p.status === 'REJECTED'
                                  ? 'bg-destructive-soft text-destructive-ink'
                                  : 'bg-[#E9F4F4] text-[#155E63]'
                              )}
                            >
                              <p className="min-w-0">
                                <span className="font-semibold">
                                  {p.status === 'REJECTED' ? 'Alasan penolakan: ' : 'Referensi transfer: '}
                                </span>
                                <span>{p.adminNotes}</span>
                              </p>
                              {p.status === 'PROCESSED' && (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => void copyTransferRef(p.id, p.adminNotes!)}
                                  className="shrink-0"
                                >
                                  {copiedRefId === p.id ? (
                                    <>
                                      <Check className="h-3.5 w-3.5 text-[#155E63]" aria-hidden="true" />
                                      <span>Tersalin</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                      <span>Salin</span>
                                    </>
                                  )}
                                </Button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
