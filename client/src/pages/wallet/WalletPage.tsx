import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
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
import { Modal } from '@/components/ui/modal';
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
const PAYOUT_PAGE_SIZE = 4;

export function WalletPage({ defaultTab = 'ledger' }: { defaultTab?: 'ledger' | 'payout' }) {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const lastWalletEventAt = useRealtimeStore((s) => s.lastWalletEventAt);

  const [tab, setTab] = useState<'ledger' | 'payout'>(defaultTab);
  const [payoutModalOpen, setPayoutModalOpen] = useState(defaultTab === 'payout');
  const [summary, setSummary] = useState<WalletSummary | null>(null);
  const [ledger, setLedger] = useState<PointLedgerItem[]>([]);
  const [payouts, setPayouts] = useState<PayoutRequestDto[]>([]);
  const [ledgerFilter, setLedgerFilter] = useState<'' | LedgerType>('');
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [ledgerPage, setLedgerPage] = useState(1);
  const [payoutPage, setPayoutPage] = useState(1);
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

  useEffect(() => {
    setPayoutPage(1);
  }, [payoutStatusFilter]);

  const pendingPayoutCount = useMemo(
    () => payouts.filter((p) => p.status === 'PENDING').length,
    [payouts]
  );
  const processedPayoutCount = useMemo(
    () => payouts.filter((p) => p.status === 'PROCESSED').length,
    [payouts]
  );

  function openPayoutModal() {
    setPayoutErrors({});
    setPayoutModalOpen(true);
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
      setPayoutModalOpen(false);
      setTab('payout');
      setPayoutPage(1);
      await loadWalletData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal mengajukan penarikan poin'));
    } finally {
      setSubmittingPayout(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Editorial Header + Inline Environmental Impact Strip (Pixel-matched with Beranda & Reward) */}
      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-bold text-primary">Eco-Wallet · Kota Bandung</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-[32px]">
            Saldo &amp; Dampak Lingkungan
          </h1>
        </div>

        <div className="grid w-full grid-cols-3 gap-4 border-t border-border/70 pt-4 sm:flex sm:w-auto sm:items-center sm:gap-9 lg:border-t-0 lg:pt-0">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Total limbah</p>
            <p className="tabular-data mt-1 font-display text-xl font-extrabold text-foreground sm:text-2xl">
              {formatKg(summary?.totalWeightKg ?? 0, 1)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">CO₂e dicegah</p>
            <p className="tabular-data mt-1 font-display text-xl font-extrabold text-primary sm:text-2xl">
              {(summary?.totalCo2Kg ?? 0).toFixed(1)} kg
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Setoran selesai</p>
            <p className="tabular-data mt-1 font-display text-xl font-extrabold text-foreground sm:text-2xl">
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
        <div className="space-y-5">
          {/* Top Hero: Full-Width Soft Mint-Jade Vault Banner with Balanced Dual-Corner Botanical Geometry */}
          <div className="ios-card relative overflow-hidden bg-secondary p-6 text-secondary-foreground sm:p-7">
            {/* Bottom-left concentric rings */}
            <svg
              aria-hidden="true"
              viewBox="0 0 240 240"
              fill="none"
              className="pointer-events-none absolute -bottom-16 -left-14 h-56 w-56 select-none"
            >
              <circle cx="70" cy="170" r="135" fill="#BBE5D0" />
              <circle cx="70" cy="170" r="92" stroke="#DDF6EA" strokeWidth="14" />
              <circle cx="70" cy="170" r="52" stroke="#BBE5D0" strokeWidth="8" />
            </svg>
            {/* Top-right botanical arc & soft pill cluster */}
            <svg
              aria-hidden="true"
              viewBox="0 0 260 220"
              fill="none"
              className="pointer-events-none absolute -right-12 -top-14 h-56 w-64 select-none"
            >
              <circle cx="205" cy="55" r="118" fill="#BBE5D0" fillOpacity="0.55" />
              <circle cx="205" cy="55" r="76" stroke="#DDF6EA" strokeWidth="12" />
              <circle cx="96" cy="48" r="22" fill="#DDF6EA" fillOpacity="0.65" />
              <circle cx="132" cy="112" r="10" fill="#A9DEC3" fillOpacity="0.7" />
            </svg>

            <div className="relative z-10 grid grid-cols-1 items-center gap-5 lg:grid-cols-12 lg:gap-6">
              {/* Left 6 cols: Active Balance + Side-by-Side Actions on Mobile */}
              <div className="space-y-3.5 sm:space-y-4 lg:col-span-6">
                <div className="flex items-center gap-3">
                  <span className="ios-chip flex h-10 w-10 shrink-0 items-center justify-center bg-primary text-white">
                    <Wallet className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-tertiary">Saldo Eco-Points Aktif</p>
                    <p className="tabular-data text-sm font-medium text-tertiary/80">
                      Setara {formatRupiah(pointsBalance * rateIdr)}
                    </p>
                  </div>
                </div>

                <p className="tabular-data font-display text-3xl font-extrabold leading-none tracking-tight text-foreground sm:text-[44px]">
                  {formatPoints(pointsBalance)}
                </p>

                <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center">
                  <Button type="button" onClick={openPayoutModal} className="w-full sm:w-auto">
                    <Banknote className="h-4 w-4" aria-hidden="true" />
                    <span>Tarik Poin</span>
                  </Button>
                  <Button asChild variant="inverse" className="w-full sm:w-auto">
                    <Link to="/rewards">
                      <Gift className="h-4 w-4 text-primary" aria-hidden="true" />
                      <span>Reward</span>
                    </Link>
                  </Button>
                </div>
              </div>

              {/* Right 6 cols: 3 Crisp Pure White Summary Tiles (3-col even on mobile portrait so card fits 100% above the fold) */}
              <div className="grid grid-cols-3 gap-2 sm:gap-3 lg:col-span-6">
                <div className="ios-subcard bg-card p-3 text-foreground sm:p-4">
                  <p className="text-xs font-semibold text-muted-foreground">Poin Masuk</p>
                  <p className="tabular-data mt-1 font-display text-sm font-extrabold text-primary sm:text-lg">
                    +{totalEarned.toLocaleString('id-ID')}
                  </p>
                  <p className="mt-0.5 hidden text-xs font-medium text-muted-foreground sm:block">
                    Terverifikasi
                  </p>
                </div>

                <div className="ios-subcard bg-card p-3 text-foreground sm:p-4">
                  <p className="text-xs font-semibold text-muted-foreground">Terpakai</p>
                  <p className="tabular-data mt-1 font-display text-sm font-extrabold text-foreground sm:text-lg">
                    {(summary?.totalSpent ?? 0).toLocaleString('id-ID')}
                  </p>
                  <p className="mt-0.5 hidden text-xs font-medium text-muted-foreground sm:block">
                    Reward &amp; cair
                  </p>
                </div>

                <div className="ios-subcard bg-card p-3 text-foreground sm:p-4">
                  <p className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                    <Lock className="h-3 w-3 shrink-0 text-warning" aria-hidden="true" />
                    <span>Tertahan</span>
                  </p>
                  <p className="tabular-data mt-1 font-display text-sm font-extrabold text-warning sm:text-lg">
                    {(summary?.pendingHoldPoints ?? 0).toLocaleString('id-ID')}
                  </p>
                  <p className="mt-0.5 hidden text-xs font-medium text-muted-foreground sm:block">
                    Proses payout
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Row 2: Compact 3-Column Bento Insights Strip (Readable 14px body text, zero tiny captions) */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {/* Insight 1: Point Flow Retention */}
            <div className="ios-card flex flex-col justify-between gap-3 bg-surface-low p-5">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="font-bold text-foreground">Arus Saldo Aktif</span>
                <span className="tabular-data font-extrabold text-primary">{retainedRatio}% tersisa</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-card">
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-300"
                  style={{ width: `${retainedRatio}%` }}
                />
              </div>
              <p className="tabular-data text-sm text-muted-foreground">
                Keluar &amp; tertahan: <strong className="text-foreground">{formatPoints(totalOutflow)}</strong>
              </p>
            </div>

            {/* Insight 2: Environmental Carbon Impact */}
            <div className="ios-card flex items-center gap-4 bg-primary-soft p-5 text-tertiary">
              <span className="ios-chip flex h-11 w-11 shrink-0 items-center justify-center bg-card text-primary">
                <Leaf className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-tertiary/80">Setara serapan karbon</p>
                <p className="tabular-data mt-0.5 font-display text-lg font-extrabold text-foreground">
                  ≈ {equivalentTrees.toFixed(1)} pohon / tahun
                </p>
                <p className="tabular-data mt-0.5 text-sm font-medium text-tertiary/85">
                  Dari {(summary?.totalCo2Kg ?? 0).toFixed(1)} kg CO₂e dicegah
                </p>
              </div>
            </div>

            {/* Insight 3: Payout Rate & Rules */}
            <div className="ios-card flex items-center gap-4 bg-surface-low p-5">
              <span className="ios-chip flex h-11 w-11 shrink-0 items-center justify-center bg-card text-primary">
                <Banknote className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-muted-foreground">Kurs &amp; batas penarikan</p>
                <p className="tabular-data mt-0.5 font-display text-lg font-extrabold text-foreground">
                  1 PTS = {formatRupiah(rateIdr)}
                </p>
                <p className="tabular-data mt-0.5 text-sm font-medium text-muted-foreground">
                  Min. {minPoints} PTS · Bank &amp; E-Wallet
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Clean Borderless Material You Toolbar */}
      <div className="relative z-20 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label="Menu Eco-Wallet"
          className="grid h-10 grid-cols-2 gap-1 rounded-full bg-surface-low p-1 sm:inline-flex"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'ledger'}
            onClick={() => setTab('ledger')}
            className={cn(
              'inline-flex h-8 select-none touch-manipulation items-center justify-center rounded-full px-4 text-xs font-bold transition-colors sm:px-5 sm:text-sm',
              tab === 'ledger'
                ? 'bg-primary text-primary-foreground'
                : 'text-foreground hover:bg-muted'
            )}
          >
            Mutasi Poin ({ledger.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'payout'}
            onClick={() => setTab('payout')}
            className={cn(
              'inline-flex h-8 select-none touch-manipulation items-center justify-center rounded-full px-4 text-xs font-bold transition-colors sm:px-5 sm:text-sm',
              tab === 'payout'
                ? 'bg-primary text-primary-foreground'
                : 'text-foreground hover:bg-muted'
            )}
          >
            Penarikan ({payouts.length})
          </button>
        </div>

        {tab === 'ledger' ? (
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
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
                className="flex h-10 w-full rounded-full border border-border bg-card pl-10 pr-8 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus-visible:border-[1.5px] focus-visible:border-primary focus-visible:outline-none"
              />
              {ledgerSearch && (
                <button
                  type="button"
                  onClick={() => setLedgerSearch('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-surface-low text-muted-foreground hover:bg-primary hover:text-primary-foreground"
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
                variant="tonal"
                size="default"
                onClick={() => {
                  setLedgerSearch('');
                  setLedgerFilter('');
                }}
                className="shrink-0 text-muted-foreground hover:bg-destructive-soft hover:text-destructive-ink"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset</span>
              </Button>
            )}

            <Button
              type="button"
              variant="secondary"
              size="default"
              onClick={handleExportLedgerCsv}
              disabled={filteredLedger.length === 0}
              className="shrink-0"
            >
              <Download className="h-4 w-4 text-tertiary" aria-hidden="true" />
              <span>Unduh CSV</span>
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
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
            {payoutStatusFilter && (
              <Button
                type="button"
                variant="tonal"
                size="default"
                onClick={() => setPayoutStatusFilter('')}
                className="shrink-0 text-muted-foreground hover:bg-destructive-soft hover:text-destructive-ink"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset</span>
              </Button>
            )}
            <Button type="button" size="default" onClick={openPayoutModal} className="shrink-0">
              <Banknote className="h-4 w-4" aria-hidden="true" />
              <span>Ajukan Tarik Poin</span>
            </Button>
          </div>
        )}
      </div>

      {tab === 'ledger' ? (
        <Card>
          <CardHeader>
            <CardTitle>Riwayat Mutasi Poin</CardTitle>
            <CardDescription>Catatan lengkap poin masuk, penukaran, dan penarikan.</CardDescription>
          </CardHeader>
          <CardContent>
            {filteredLedger.length === 0 ? (
              <div className="ios-subcard border border-dashed border-border bg-card p-10 text-center">
                <p className="text-sm font-semibold text-foreground">Tidak ada mutasi yang sesuai.</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {ledgerSearch || ledgerFilter
                    ? 'Coba ubah kata kunci pencarian atau filter tipe mutasi.'
                    : 'Setor limbah terpilah pertama Anda untuk mulai mengumpulkan Eco-Points.'}
                </p>
                {(ledgerSearch || ledgerFilter) && (
                  <Button
                    type="button"
                    variant="tonal"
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
                      className="ios-subcard flex flex-col gap-3 bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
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
                        <p className="text-sm font-semibold text-foreground">
                          {row.description.replace(/[—–]/g, '-')}
                        </p>
                      </div>
                      <div className="flex items-baseline justify-between border-t border-border/60 pt-3 sm:block sm:shrink-0 sm:border-t-0 sm:pt-0 sm:text-right">
                        <p
                          className={cn(
                            'tabular-data font-display text-base font-bold',
                            isPositive ? 'text-primary' : 'text-destructive'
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
                      Menampilkan {(safeLedgerPage - 1) * LEDGER_PAGE_SIZE + 1}-
                      {Math.min(safeLedgerPage * LEDGER_PAGE_SIZE, filteredLedger.length)} dari{' '}
                      {filteredLedger.length} mutasi
                    </p>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="inverse"
                        size="sm"
                        disabled={safeLedgerPage <= 1}
                        onClick={() => setLedgerPage((p) => Math.max(1, p - 1))}
                      >
                        <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Sebelumnya</span>
                      </Button>
                      <span className="tabular-data px-2 text-xs font-bold text-foreground">
                        {safeLedgerPage} / {totalLedgerPages}
                      </span>
                      <Button
                        type="button"
                        variant="inverse"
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
        /* Full-Width Symmetric 2-Column Bento Payout History (Zero dead whitespace!) */
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Riwayat Pengajuan Penarikan</CardTitle>
              <CardDescription>Status pencairan diperbarui otomatis saat admin memproses.</CardDescription>
            </div>
            {payouts.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="warning">{pendingPayoutCount} Menunggu</Badge>
                <Badge variant="available">{processedPayoutCount} Selesai</Badge>
              </div>
            )}
          </CardHeader>
          <CardContent className="space-y-4">
            {filteredPayouts.length === 0 ? (
              <div className="ios-subcard border border-dashed border-border bg-card p-10 text-center">
                <p className="text-sm font-semibold text-foreground">
                  {payoutStatusFilter
                    ? 'Tidak ada pengajuan untuk status ini.'
                    : 'Belum ada pengajuan penarikan poin.'}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {payoutStatusFilter
                    ? 'Ubah filter status di atas untuk melihat pengajuan lainnya.'
                    : `Kumpulkan minimal ${minPoints} PTS untuk mencairkan ke e-wallet atau rekening bank.`}
                </p>
                {!payoutStatusFilter && (
                  <Button type="button" size="default" className="mt-4" onClick={openPayoutModal}>
                    <Banknote className="h-4 w-4" aria-hidden="true" />
                    <span>Ajukan Tarik Poin</span>
                  </Button>
                )}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {filteredPayouts
                    .slice(
                      (Math.min(payoutPage, Math.max(1, Math.ceil(filteredPayouts.length / PAYOUT_PAGE_SIZE))) - 1) *
                        PAYOUT_PAGE_SIZE,
                      Math.min(payoutPage, Math.max(1, Math.ceil(filteredPayouts.length / PAYOUT_PAGE_SIZE))) *
                        PAYOUT_PAGE_SIZE
                    )
                    .map((p) => {
                      const st = PAYOUT_STATUS_BADGE[p.status];
                      return (
                        <div key={p.id} className="ios-subcard flex flex-col justify-between gap-3.5 bg-card p-5">
                          <div className="space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex min-w-0 flex-col sm:flex-row sm:items-baseline sm:gap-2">
                                <span className="tabular-data font-display text-lg font-extrabold leading-tight text-foreground">
                                  {formatRupiah(p.rupiahEquivalent)}
                                </span>
                                <span className="tabular-data text-xs text-muted-foreground sm:text-sm">
                                  ({formatPoints(p.pointsAmount)})
                                </span>
                              </div>
                              <Badge variant={st.variant} className="shrink-0 whitespace-nowrap">
                                {st.label}
                              </Badge>
                            </div>
                            <p className="text-sm text-foreground/90">
                              {p.providerName} ({p.destinationType === 'EWALLET' ? 'E-Wallet' : 'Bank'}) ·{' '}
                              <span className="tabular-data font-semibold">{p.accountNumber}</span> a.n.{' '}
                              {p.accountHolderName}
                            </p>
                            <p className="tabular-data text-xs text-muted-foreground">
                              Diajukan {formatDateTime(p.createdAt)}
                            </p>
                          </div>

                          {p.adminNotes ? (
                            <div
                              className={cn(
                                'ios-chip flex min-h-[54px] items-center justify-between gap-3 px-3.5 py-2 text-sm',
                                p.status === 'REJECTED'
                                  ? 'bg-destructive-soft text-destructive-ink'
                                  : 'bg-primary-soft text-tertiary'
                              )}
                            >
                              <p className="min-w-0 truncate">
                                <span className="font-bold">
                                  {p.status === 'REJECTED' ? 'Alasan: ' : 'Ref: '}
                                </span>
                                <span>{p.adminNotes}</span>
                              </p>
                              {p.status === 'PROCESSED' && (
                                <Button
                                  type="button"
                                  variant="inverse"
                                  size="sm"
                                  onClick={() => void copyTransferRef(p.id, p.adminNotes!)}
                                  className="shrink-0"
                                >
                                  {copiedRefId === p.id ? (
                                    <>
                                      <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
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
                          ) : (
                            <div className="ios-chip flex min-h-[54px] items-center gap-2 bg-surface-low px-3.5 py-2 text-xs font-medium text-muted-foreground">
                              <Lock className="h-3.5 w-3.5 shrink-0 text-warning" aria-hidden="true" />
                              <span>Poin dikunci sementara menunggu verifikasi admin.</span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>

                {filteredPayouts.length > PAYOUT_PAGE_SIZE && (() => {
                  const totalPayoutPages = Math.max(1, Math.ceil(filteredPayouts.length / PAYOUT_PAGE_SIZE));
                  const safePayoutPage = Math.min(payoutPage, totalPayoutPages);
                  return (
                    <div className="flex flex-col items-center justify-between gap-3 border-t border-border/70 pt-4 sm:flex-row">
                      <p className="tabular-data text-xs text-muted-foreground">
                        Menampilkan {(safePayoutPage - 1) * PAYOUT_PAGE_SIZE + 1}-
                        {Math.min(safePayoutPage * PAYOUT_PAGE_SIZE, filteredPayouts.length)} dari{' '}
                        {filteredPayouts.length} pengajuan
                      </p>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="inverse"
                          size="sm"
                          disabled={safePayoutPage <= 1}
                          onClick={() => setPayoutPage((p) => Math.max(1, p - 1))}
                        >
                          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Sebelumnya</span>
                        </Button>
                        <span className="tabular-data px-2 text-xs font-bold text-foreground">
                          {safePayoutPage} / {totalPayoutPages}
                        </span>
                        <Button
                          type="button"
                          variant="inverse"
                          size="sm"
                          disabled={safePayoutPage >= totalPayoutPages}
                          onClick={() => setPayoutPage((p) => Math.min(totalPayoutPages, p + 1))}
                        >
                          <span>Berikutnya</span>
                          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  );
                })()}
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* Dedicated Tarik Poin Dialog: Full-Screen Sheet on Mobile Portrait, Zero-Scroll 2-Col Modal on Laptop */}
      <Modal
        open={payoutModalOpen}
        onClose={() => setPayoutModalOpen(false)}
        canClose={!submittingPayout}
        mobileFullScreen
        ariaLabel="Ajukan Tarik Poin"
        className="sm:max-w-2xl"
      >
        <form onSubmit={handlePayoutSubmit} className="flex h-full flex-col sm:block sm:space-y-3.5" noValidate>
          {/* Sticky Header on Mobile */}
          <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border/70 px-5 py-4 sm:border-0 sm:p-0">
            <div className="flex items-center gap-3">
              <span className="ios-chip flex h-10 w-10 shrink-0 items-center justify-center bg-primary-soft text-primary">
                <Banknote className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-lg font-extrabold text-foreground">Ajukan Tarik Poin</h2>
                <p className="tabular-data text-xs text-muted-foreground sm:text-sm">
                  1 PTS = <strong className="text-foreground">{formatRupiah(rateIdr)}</strong> · Min.{' '}
                  <strong className="text-foreground">{minPoints} PTS</strong>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPayoutModalOpen(false)}
              disabled={submittingPayout}
              aria-label="Tutup dialog tarik poin"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-low text-muted-foreground transition-colors hover:bg-secondary hover:text-tertiary disabled:opacity-50"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Scrollable Body on Mobile, Zero-Scroll Compact Grid on Laptop */}
          <div className="flex-1 space-y-3.5 overflow-y-auto px-5 py-4 sm:overflow-visible sm:p-0">
            <div className="ios-chip flex items-center gap-2.5 bg-warning-soft px-3.5 py-2.5 text-xs leading-snug text-warning">
              <AlertTriangle className="h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
              <p>Poin dikunci sementara hingga admin memproses. Jika ditolak, poin kembali utuh ke saldo aktif.</p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="pay-amount">Jumlah Poin (PTS)</Label>
                <span className="tabular-data text-xs text-muted-foreground sm:text-sm">
                  Saldo: <strong className="text-foreground">{formatPoints(pointsBalance)}</strong>
                </span>
              </div>

              {/* Full-Width Equal 4-Col Preset Buttons */}
              <div className="grid w-full grid-cols-4 gap-2">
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
                        'tabular-data inline-flex h-9 w-full select-none touch-manipulation items-center justify-center rounded-full text-xs font-bold transition-colors sm:text-sm',
                        active
                          ? 'bg-primary text-white'
                          : 'bg-surface-low text-foreground hover:bg-secondary',
                        disabled && 'cursor-not-allowed opacity-45 hover:bg-surface-low'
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
                    'inline-flex h-9 w-full select-none touch-manipulation items-center justify-center rounded-full text-xs font-bold transition-colors sm:text-sm',
                    canAffordMin && Number(payoutForm.pointsAmount) === pointsBalance
                      ? 'bg-primary text-white'
                      : 'bg-surface-low text-foreground hover:bg-secondary',
                    !canAffordMin && 'cursor-not-allowed opacity-45 hover:bg-surface-low'
                  )}
                >
                  Semua
                </button>
              </div>

              <div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-12">
                <div className="sm:col-span-7">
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
                </div>
                <div className="ios-chip flex h-10 items-center justify-between bg-primary-soft px-3.5 text-xs sm:col-span-5 sm:text-sm">
                  <span className="text-tertiary/80">Estimasi</span>
                  <strong className="tabular-data font-extrabold text-primary">
                    {formatRupiah(estimatedRupiah)}
                  </strong>
                </div>
              </div>
              {(exceedsBalance || payoutErrors.pointsAmount) && (
                <p className="text-xs font-medium text-destructive-ink">
                  {payoutErrors.pointsAmount || 'Melebihi saldo aktif'}
                </p>
              )}
            </div>

            {latestPayout && (
              <Button
                type="button"
                variant="tonal"
                size="default"
                onClick={applyLatestAccount}
                className="w-full justify-between px-4 text-xs sm:text-sm"
              >
                <span className="inline-flex min-w-0 items-center gap-2">
                  <History className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <span className="truncate">
                    Pakai akun terakhir ({latestPayout.providerName} ·{' '}
                    {latestPayout.accountNumber.slice(-4).padStart(latestPayout.accountNumber.length, '•').slice(-8)})
                  </span>
                </span>
                <span className="shrink-0 text-xs font-bold text-primary">Isi</span>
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

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                    payoutForm.destinationType === 'EWALLET' ? '0812xxxxxxxx' : '8-16 digit nomor rekening'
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
                {payoutErrors.accountNumber ? (
                  <p className="text-xs text-destructive-ink">{payoutErrors.accountNumber}</p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    {payoutForm.destinationType === 'EWALLET'
                      ? 'Diawali 08 (10-15 digit).'
                      : '8-16 digit angka rekening.'}
                  </p>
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
            </div>
          </div>

          {/* Sticky Footer on Mobile Portrait (Always reachable above safe-area) */}
          <div className="flex shrink-0 flex-col-reverse gap-2.5 border-t border-border/70 bg-card px-5 py-3.5 pb-[calc(14px+env(safe-area-inset-bottom,0px))] sm:flex-row sm:justify-end sm:border-0 sm:p-0 sm:pt-1">
            <Button
              type="button"
              variant="tonal"
              size="default"
              onClick={() => setPayoutModalOpen(false)}
              disabled={submittingPayout}
              className="w-full sm:w-auto"
            >
              Batal
            </Button>
            <Button
              type="submit"
              size="default"
              className="w-full sm:w-auto"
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
          </div>
        </form>
      </Modal>
    </div>
  );
}
