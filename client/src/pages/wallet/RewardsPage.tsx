import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Copy,
  Gift,
  Loader2,
  Package,
  PackageCheck,
  Sprout,
  Ticket,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { SelectDropdown } from '@/components/ui/select-dropdown';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { cn, formatDateTime, formatPoints } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { useRealtimeStore } from '@/stores/realtime.store';
import { ApiSuccessResponse } from '@/types/auth';
import { RewardDto, RewardRedemptionDto } from '@/types/wallet';

const CATEGORY_META: Record<string, { label: string; icon: typeof Ticket }> = {
  VOUCHER: { label: 'Voucher', icon: Ticket },
  DONATION: { label: 'Donasi', icon: Sprout },
  MERCHANDISE: { label: 'Merchandise', icon: Package },
};

export function RewardsPage() {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const lastWalletEventAt = useRealtimeStore((s) => s.lastWalletEventAt);

  const [tab, setTab] = useState<'catalog' | 'claims'>('catalog');
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [rewards, setRewards] = useState<RewardDto[]>([]);
  const [claims, setClaims] = useState<RewardRedemptionDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmReward, setConfirmReward] = useState<RewardDto | null>(null);
  const [redeeming, setRedeeming] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [rewRes, claimRes] = await Promise.all([
        api.get<ApiSuccessResponse<RewardDto[]>>('/rewards'),
        api.get<ApiSuccessResponse<RewardRedemptionDto[]>>('/rewards/my-redemptions'),
      ]);
      setRewards(rewRes.data.data);
      setClaims(claimRes.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat katalog reward'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData, lastWalletEventAt]);

  useEffect(() => {
    if (!confirmReward) return;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyPaddingRight = document.body.style.paddingRight;

    document.documentElement.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
      document.documentElement.style.setProperty('--modal-scrollbar-comp', `${scrollbarWidth}px`);
    }

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !redeeming) setConfirmReward(null);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.paddingRight = prevBodyPaddingRight;
      document.documentElement.style.removeProperty('--modal-scrollbar-comp');
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [confirmReward, redeeming]);

  async function handleConfirmRedeem() {
    if (!confirmReward || redeeming) return;
    setRedeeming(true);
    try {
      const res = await api.post<
        ApiSuccessResponse<{ redemption: RewardRedemptionDto; newPointsBalance: number }>
      >(`/rewards/${confirmReward.id}/redeem`);
      if (user) {
        setUser({ ...user, pointsBalance: res.data.data.newPointsBalance });
      }
      toast.success(`Berhasil ditukar! Kode klaim Anda: ${res.data.data.redemption.claimCode}`);
      setConfirmReward(null);
      setTab('claims');
      await loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Penukaran reward gagal'));
    } finally {
      setRedeeming(false);
    }
  }

  function handleCopy(code: string) {
    void navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    toast.success(`Kode ${code} disalin`);
    window.setTimeout(() => setCopiedCode(null), 2000);
  }

  const currentBalance = user?.pointsBalance ?? 0;

  const categories = useMemo(
    () => Array.from(new Set(rewards.map((r) => r.category))),
    [rewards]
  );

  const visibleRewards = useMemo(
    () => (categoryFilter ? rewards.filter((r) => r.category === categoryFilter) : rewards),
    [rewards, categoryFilter]
  );

  const affordableCount = useMemo(
    () => rewards.filter((r) => r.stock > 0 && currentBalance >= r.pointsCost).length,
    [rewards, currentBalance]
  );

  return (
    <div className="space-y-6">
      {/* Editorial Header + Full-Width Mobile 3-Column Metrics */}
      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-sm font-medium text-muted-foreground">Katalog Hadiah · Kota Bandung</p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground sm:text-[32px]">
            Tukar Eco-Points
          </h1>
        </div>

        <div className="grid w-full grid-cols-3 gap-4 border-t border-border/80 pt-4 sm:flex sm:w-auto sm:items-center sm:gap-9 lg:border-t-0 lg:pt-0">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Saldo tersedia</p>
            <p className="tabular-data mt-0.5 font-display text-xl font-bold text-foreground sm:text-2xl">
              {formatPoints(currentBalance)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Siap ditukar</p>
            <p className="tabular-data mt-0.5 font-display text-xl font-bold text-[#155E63] sm:text-2xl">
              {affordableCount} item
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Klaim saya</p>
            <p className="tabular-data mt-0.5 font-display text-xl font-bold text-foreground sm:text-2xl">
              {claims.length}
            </p>
          </div>
        </div>
      </div>

      {/* Concentric Pill Tab + Custom Category Dropdown */}
      <div className="ios-card relative z-20 flex flex-col gap-3 border border-border bg-card p-2.5 sm:flex-row sm:items-center sm:justify-between lg:rounded-full">
        <div className="grid grid-cols-2 gap-1.5 sm:inline-flex">
          <button
            type="button"
            onClick={() => setTab('catalog')}
            className={cn(
              'rounded-full px-5 py-2.5 text-xs font-semibold transition-colors sm:text-sm',
              tab === 'catalog'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            Katalog Hadiah ({rewards.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('claims')}
            className={cn(
              'rounded-full px-5 py-2.5 text-xs font-semibold transition-colors sm:text-sm',
              tab === 'claims'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            Riwayat Klaim ({claims.length})
          </button>
        </div>

        {tab === 'catalog' && categories.length > 0 && (
          <SelectDropdown
            value={categoryFilter}
            onChange={setCategoryFilter}
            ariaLabel="Filter kategori hadiah"
            shape="pill"
            menuAlign="right"
            className="w-full sm:w-52"
            options={[
              { value: '', label: 'Semua Kategori' },
              ...categories.map((cat) => ({
                value: cat,
                label: CATEGORY_META[cat]?.label ?? cat,
              })),
            ]}
          />
        )}
      </div>

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          <span className="sr-only">Memuat katalog reward...</span>
          {[1, 2, 3].map((n) => (
            <div key={n} className="ios-card flex flex-col justify-between gap-5 border border-border bg-card p-5 sm:p-6">
              <div className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-6 w-24 rounded-full" />
                  <Skeleton className="h-4 w-16 rounded-full" />
                </div>
                <div className="space-y-2">
                  <Skeleton className="h-5 w-48 rounded-full" />
                  <Skeleton className="h-3.5 w-full rounded-full" />
                  <Skeleton className="h-3.5 w-4/5 rounded-full" />
                </div>
              </div>
              <div className="space-y-3">
                <Skeleton className="ios-subcard h-12 w-full" />
                <Skeleton className="h-10 w-full rounded-full" />
              </div>
            </div>
          ))}
        </div>
      ) : tab === 'catalog' ? (
        visibleRewards.length === 0 ? (
          <div className="ios-card flex flex-col items-center border border-border bg-card px-6 py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-background text-muted-foreground">
              <Gift className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-display text-lg font-bold text-foreground">
              Tidak ada hadiah di kategori ini
            </h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Pilih kategori lain atau tampilkan semua hadiah yang tersedia saat ini.
            </p>
            {categoryFilter && (
              <Button variant="outline" className="mt-5" onClick={() => setCategoryFilter('')}>
                Tampilkan Semua Kategori
              </Button>
            )}
          </div>
        ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visibleRewards.map((reward) => {
            const outOfStock = reward.stock <= 0;
            const insufficient = currentBalance < reward.pointsCost;
            const shortfall = Math.max(0, reward.pointsCost - currentBalance);
            const progressPct = Math.min(100, Math.round((currentBalance / Math.max(reward.pointsCost, 1)) * 100));
            const catMeta = CATEGORY_META[reward.category] ?? { label: reward.category, icon: Gift };
            const CatIcon = catMeta.icon;

            return (
              <div
                key={reward.id}
                className="ios-card flex flex-col justify-between gap-5 border border-border bg-card p-5 sm:p-6"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-background px-3 py-1 text-xs font-semibold text-foreground">
                      <CatIcon className="h-3.5 w-3.5 shrink-0 text-[#155E63]" aria-hidden="true" />
                      <span>{catMeta.label}</span>
                    </span>
                    <span className="tabular-data whitespace-nowrap text-xs text-muted-foreground">
                      Stok <strong className="font-semibold text-foreground">{reward.stock}</strong>
                    </span>
                  </div>

                  <div>
                    <h2 className="font-display text-base font-bold leading-snug text-foreground sm:text-lg">
                      {reward.name}
                    </h2>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                      {reward.description}
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  {/* Price Row + Progress when insufficient */}
                  <div className="ios-subcard bg-background p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-muted-foreground">Harga tukar</span>
                      <span className="tabular-data font-display text-base font-bold text-[#155E63]">
                        {formatPoints(reward.pointsCost)}
                      </span>
                    </div>
                    {insufficient && !outOfStock && (
                      <div className="mt-2.5 space-y-1.5">
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-border/90">
                          <div
                            className="h-full rounded-full bg-[#155E63] transition-[width] duration-300"
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                        <p className="tabular-data text-[11px] text-muted-foreground">
                          Terkumpul {progressPct}% · Kurang {formatPoints(shortfall)}
                        </p>
                      </div>
                    )}
                  </div>

                  <Button
                    className="w-full"
                    size="lg"
                    variant={outOfStock || insufficient ? 'secondary' : 'default'}
                    disabled={outOfStock || insufficient}
                    onClick={() => setConfirmReward(reward)}
                  >
                    <Gift className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {outOfStock
                        ? 'Stok Habis'
                        : insufficient
                          ? `Kurang ${formatPoints(shortfall)}`
                          : 'Tukar Poin'}
                    </span>
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
        )
      ) : claims.length === 0 ? (
        <div className="ios-card flex flex-col items-center border border-border bg-card px-6 py-14 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-[#67676F]">
            <Ticket className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="mt-4 font-display text-lg font-bold text-foreground">Belum ada riwayat klaim</h2>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Tukarkan Eco-Points Anda dengan voucher mitra, donasi bibit pohon, atau merchandise di Katalog Hadiah.
          </p>
          <Button variant="outline" className="mt-5" onClick={() => setTab('catalog')}>
            Lihat Katalog Hadiah
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {claims.map((claim) => (
            <Card key={claim.id}>
              <CardContent className="space-y-4 p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant={claim.status === 'FULFILLED' ? 'available' : 'warning'}>
                    {claim.status === 'FULFILLED' ? (
                      <>
                        <PackageCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Terpenuhi</span>
                      </>
                    ) : (
                      <>
                        <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Menunggu Pemenuhan</span>
                      </>
                    )}
                  </Badge>
                  <span className="tabular-data text-xs text-muted-foreground">
                    {formatDateTime(claim.createdAt)}
                  </span>
                </div>

                <div>
                  <h2 className="font-display text-base font-bold text-foreground">{claim.reward.name}</h2>
                  <p className="tabular-data mt-0.5 text-xs text-muted-foreground">
                    Ditukar dengan <strong className="text-foreground">{formatPoints(claim.pointsSpent)}</strong>
                  </p>
                </div>

                {/* Claim code sub-card (non-interactive container -> .ios-subcard) */}
                <div className="ios-subcard flex items-center justify-between gap-3 bg-background px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-[11px] text-muted-foreground">Kode klaim</p>
                    <p className="code-mono mt-0.5 truncate text-sm font-bold tracking-wider text-foreground">
                      {claim.claimCode}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="shrink-0"
                    onClick={() => handleCopy(claim.claimCode)}
                  >
                    {copiedCode === claim.claimCode ? (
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
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Confirm Redemption Modal (portaled to document.body -> edge-to-edge overlay, zero top gap, scroll-locked) */}
      {confirmReward &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-label="Konfirmasi Penukaran Reward"
          >
            <div className="ios-card animate-popover-in w-full max-w-md overflow-x-hidden border border-border bg-card p-5 shadow-[0_20px_50px_rgba(24,24,27,0.2)] sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-foreground">Konfirmasi Penukaran</h2>
                <button
                  type="button"
                  onClick={() => !redeeming && setConfirmReward(null)}
                  aria-label="Tutup"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                Anda akan menukar{' '}
                <strong className="tabular-data text-[#155E63]">{formatPoints(confirmReward.pointsCost)}</strong>{' '}
                untuk <strong className="text-foreground">{confirmReward.name}</strong>.
              </p>
              <div className="ios-subcard mt-4 space-y-2 bg-background p-4 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Saldo saat ini</span>
                  <span className="tabular-data font-medium text-foreground">{formatPoints(currentBalance)}</span>
                </div>
                <div className="flex justify-between border-t border-border/70 pt-2">
                  <span className="text-muted-foreground">Sisa saldo setelah tukar</span>
                  <span className="tabular-data font-bold text-[#155E63]">
                    {formatPoints(currentBalance - confirmReward.pointsCost)}
                  </span>
                </div>
              </div>
              <div className="mt-5 grid grid-cols-2 gap-3">
                <Button variant="outline" size="lg" onClick={() => setConfirmReward(null)} disabled={redeeming}>
                  Batal
                </Button>
                <Button variant="default" size="lg" onClick={() => void handleConfirmRedeem()} disabled={redeeming}>
                  {redeeming && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  <span>Ya, Tukar</span>
                </Button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
