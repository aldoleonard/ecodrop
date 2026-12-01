import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Gift,
  Info,
  Loader2,
  Minus,
  Package,
  PackageCheck,
  Plus,
  RotateCcw,
  Search,
  Sprout,
  Ticket,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Modal } from '@/components/ui/modal';
import { SelectDropdown } from '@/components/ui/select-dropdown';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { cn, formatDateTime, formatPoints } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { useRealtimeStore } from '@/stores/realtime.store';
import { ApiSuccessResponse } from '@/types/auth';
import { RewardDto, RewardRedemptionDto } from '@/types/wallet';

const CATEGORY_META: Record<
  string,
  {
    label: string;
    icon: typeof Ticket;
    bannerBg: string;
    arcFill: string;
    pillBg: string;
    pillIcon: string;
    iconBg: string;
    steps: string[];
    claimHintPending: string;
    claimHintFulfilled: string;
  }
> = {
  VOUCHER: {
    label: 'Voucher',
    icon: Ticket,
    bannerBg: 'bg-card',
    arcFill: '#EAF7F0',
    pillBg: 'bg-primary-soft text-tertiary',
    pillIcon: 'text-primary',
    iconBg: 'bg-primary-soft text-primary',
    steps: [
      'Pilih jumlah voucher lalu klik Tukar Poin untuk menerbitkan kode klaim (RWD-XXXX).',
      'Tunggu verifikasi admin hingga status berubah menjadi Terpenuhi.',
      'Tunjukkan kode klaim di kasir atau aplikasi mitra resmi.',
    ],
    claimHintPending: 'Menunggu verifikasi admin sebelum kode voucher aktif.',
    claimHintFulfilled: 'Voucher aktif. Tunjukkan kode di mitra resmi saat transaksi.',
  },
  DONATION: {
    label: 'Donasi',
    icon: Sprout,
    bannerBg: 'bg-secondary',
    arcFill: '#BBE5D0',
    pillBg: 'bg-card text-foreground',
    pillIcon: 'text-primary',
    iconBg: 'bg-card text-primary',
    steps: [
      'Pilih jumlah paket donasi yang ingin disalurkan dari Eco-Points.',
      'Admin meneruskan donasi ke komunitas lingkungan mitra atas nama Anda.',
      'Status berubah menjadi Terpenuhi setelah penyaluran tercatat.',
    ],
    claimHintPending: 'Donasi sedang diproses bersama komunitas mitra.',
    claimHintFulfilled: 'Donasi telah disalurkan atas nama Anda. Terima kasih.',
  },
  MERCHANDISE: {
    label: 'Merchandise',
    icon: Package,
    bannerBg: 'bg-primary',
    arcFill: '#0F5E43',
    pillBg: 'bg-secondary text-tertiary',
    pillIcon: 'text-tertiary',
    iconBg: 'bg-secondary text-tertiary',
    steps: [
      'Tukar poin untuk memesan merchandise dan simpan kode klaim (RWD-XXXX).',
      'Admin mengecek stok dan menyiapkan paket Anda.',
      'Ambil paket di Drop-Point Bandung dengan menunjukkan kode klaim.',
    ],
    claimHintPending: 'Menunggu konfirmasi stok dari admin EcoDrop.',
    claimHintFulfilled: 'Siap diambil di Drop-Point dengan menunjukkan kode klaim.',
  },
};

function getCategoryMeta(category: string) {
  return (
    CATEGORY_META[category] ?? {
      label: category,
      icon: Gift,
      bannerBg: 'bg-card',
      arcFill: '#EAF7F0',
      pillBg: 'bg-primary-soft text-tertiary',
      pillIcon: 'text-primary',
      iconBg: 'bg-primary-soft text-primary',
      steps: [
        'Pilih jumlah hadiah lalu klik Tukar Poin untuk membuat kode klaim.',
        'Tunggu konfirmasi pemenuhan dari admin EcoDrop.',
        'Gunakan kode klaim sesuai instruksi hadiah.',
      ],
      claimHintPending: 'Menunggu verifikasi dari admin EcoDrop.',
      claimHintFulfilled: 'Hadiah terpenuhi dan siap digunakan.',
    }
  );
}

export function RewardsPage() {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const lastWalletEventAt = useRealtimeStore((s) => s.lastWalletEventAt);

  const [tab, setTab] = useState<'catalog' | 'claims'>('catalog');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [sortBy, setSortBy] = useState<'cheapest' | 'expensive' | 'affordable'>('cheapest');
  const [claimStatusFilter, setClaimStatusFilter] = useState<'ALL' | 'PENDING' | 'FULFILLED'>('ALL');

  const [rewards, setRewards] = useState<RewardDto[]>([]);
  const [claims, setClaims] = useState<RewardRedemptionDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReward, setSelectedReward] = useState<RewardDto | null>(null);
  const [cachedReward, setCachedReward] = useState<RewardDto | null>(null);
  const [modalMode, setModalMode] = useState<'detail' | 'redeem'>('detail');
  const [redeemQty, setRedeemQty] = useState(1);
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

  function openRewardModal(reward: RewardDto, mode: 'detail' | 'redeem') {
    setSelectedReward(reward);
    setCachedReward(reward);
    setModalMode(mode);
    setRedeemQty(1);
  }

  async function handleConfirmRedeem() {
    if (!selectedReward || redeeming) return;
    setRedeeming(true);
    try {
      const res = await api.post<
        ApiSuccessResponse<{
          redemption: RewardRedemptionDto;
          redemptions?: RewardRedemptionDto[];
          quantity?: number;
          newPointsBalance: number;
        }>
      >(`/rewards/${selectedReward.id}/redeem`, { quantity: redeemQty });
      if (user) {
        setUser({ ...user, pointsBalance: res.data.data.newPointsBalance });
      }
      const redeemedCount = res.data.data.quantity ?? redeemQty;
      toast.success(
        redeemedCount > 1
          ? `${redeemedCount}x ${selectedReward.name} berhasil ditukar!`
          : `Berhasil ditukar! Kode klaim: ${res.data.data.redemption.claimCode}`
      );
      setSelectedReward(null);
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

  const visibleRewards = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = rewards.filter((r) => {
      if (categoryFilter && r.category !== categoryFilter) return false;
      if (q && !r.name.toLowerCase().includes(q) && !r.description.toLowerCase().includes(q)) {
        return false;
      }
      if (sortBy === 'affordable' && (r.stock <= 0 || currentBalance < r.pointsCost)) {
        return false;
      }
      return true;
    });

    list = [...list].sort((a, b) => {
      if (sortBy === 'expensive') return b.pointsCost - a.pointsCost;
      return a.pointsCost - b.pointsCost;
    });
    return list;
  }, [rewards, categoryFilter, search, sortBy, currentBalance]);

  const visibleClaims = useMemo(() => {
    if (claimStatusFilter === 'ALL') return claims;
    return claims.filter((c) => c.status === claimStatusFilter);
  }, [claims, claimStatusFilter]);

  const affordableCount = useMemo(
    () => rewards.filter((r) => r.stock > 0 && currentBalance >= r.pointsCost).length,
    [rewards, currentBalance]
  );

  const maxRedeemQty = selectedReward
    ? Math.max(
        1,
        Math.min(
          10,
          selectedReward.stock,
          Math.floor(currentBalance / Math.max(selectedReward.pointsCost, 1))
        )
      )
    : 1;
  const totalModalCost = selectedReward ? selectedReward.pointsCost * redeemQty : 0;
  const modalOutOfStock = selectedReward ? selectedReward.stock <= 0 : false;
  const modalInsufficient = selectedReward ? currentBalance < totalModalCost : true;

  return (
    <div className="space-y-6">
      {/* Editorial Header + Full-Width Mobile 3-Column Metrics (Pixel-matched with Beranda & Wallet) */}
      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-bold text-primary">Katalog Hadiah · Kota Bandung</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-[32px]">
            Tukar Eco-Points
          </h1>
        </div>

        <div className="grid w-full grid-cols-3 gap-4 border-t border-border/70 pt-4 sm:flex sm:w-auto sm:items-center sm:gap-9 lg:border-t-0 lg:pt-0">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Saldo tersedia</p>
            <p className="tabular-data mt-1 font-display text-xl font-extrabold text-foreground sm:text-2xl">
              {formatPoints(currentBalance)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Siap ditukar</p>
            <p className="tabular-data mt-1 font-display text-xl font-extrabold text-primary sm:text-2xl">
              {affordableCount} item
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Klaim saya</p>
            <p className="tabular-data mt-1 font-display text-xl font-extrabold text-foreground sm:text-2xl">
              {claims.length}
            </p>
          </div>
        </div>
      </div>

      {/* Clean Borderless Material You Toolbar (No giant wrapper pill!) */}
      <div className="relative z-20 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label="Menu Reward"
          className="grid h-10 shrink-0 grid-cols-2 gap-1 rounded-full bg-surface-low p-1 sm:inline-flex sm:w-fit sm:self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'catalog'}
            onClick={() => setTab('catalog')}
            className={cn(
              'inline-flex h-8 select-none touch-manipulation items-center justify-center rounded-full px-4 text-xs font-bold transition-colors sm:px-5 sm:text-sm',
              tab === 'catalog'
                ? 'bg-primary text-primary-foreground'
                : 'text-foreground hover:bg-muted'
            )}
          >
            Katalog Hadiah ({rewards.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'claims'}
            onClick={() => setTab('claims')}
            className={cn(
              'inline-flex h-8 select-none touch-manipulation items-center justify-center rounded-full px-4 text-xs font-bold transition-colors sm:px-5 sm:text-sm',
              tab === 'claims'
                ? 'bg-primary text-primary-foreground'
                : 'text-foreground hover:bg-muted'
            )}
          >
            Riwayat Klaim ({claims.length})
          </button>
        </div>

        {tab === 'catalog' ? (
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1 sm:w-52 lg:w-56">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari hadiah..."
                aria-label="Cari hadiah"
                className="flex h-10 w-full rounded-full border border-border bg-card pl-10 pr-8 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus-visible:border-[1.5px] focus-visible:border-primary focus-visible:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-surface-low text-muted-foreground hover:bg-primary hover:text-primary-foreground"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center">
              {categories.length > 0 && (
                <SelectDropdown
                  value={categoryFilter}
                  onChange={setCategoryFilter}
                  ariaLabel="Filter kategori hadiah"
                  shape="pill"
                  menuAlign="right"
                  className="w-full sm:w-44"
                  options={[
                    { value: '', label: 'Semua Kategori' },
                    ...categories.map((cat) => ({
                      value: cat,
                      label: getCategoryMeta(cat).label,
                    })),
                  ]}
                />
              )}

              <SelectDropdown
                value={sortBy}
                onChange={(v) => setSortBy(v as 'cheapest' | 'expensive' | 'affordable')}
                ariaLabel="Urutkan hadiah"
                shape="pill"
                menuAlign="right"
                className="w-full sm:w-44"
                options={[
                  { value: 'cheapest', label: 'Poin Termurah' },
                  { value: 'expensive', label: 'Poin Tertinggi' },
                  { value: 'affordable', label: 'Siap Ditukar' },
                ]}
              />

              {(search.trim() || categoryFilter || sortBy !== 'cheapest') && (
                <Button
                  type="button"
                  variant="tonal"
                  size="default"
                  onClick={() => {
                    setSearch('');
                    setCategoryFilter('');
                    setSortBy('cheapest');
                  }}
                  className="col-span-2 shrink-0 text-muted-foreground hover:bg-destructive-soft hover:text-destructive-ink sm:col-span-1"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </Button>
              )}
            </div>
          </div>
        ) : (
          <SelectDropdown
            value={claimStatusFilter}
            onChange={(v) => setClaimStatusFilter(v as 'ALL' | 'PENDING' | 'FULFILLED')}
            ariaLabel="Filter status klaim"
            shape="pill"
            menuAlign="right"
            className="w-full sm:w-48"
            options={[
              { value: 'ALL', label: 'Semua Status' },
              { value: 'PENDING', label: 'Menunggu Pemenuhan' },
              { value: 'FULFILLED', label: 'Terpenuhi' },
            ]}
          />
        )}
      </div>

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          <span className="sr-only">Memuat katalog reward...</span>
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="ios-card flex flex-col justify-between gap-4 bg-surface-low p-5 sm:p-6">
              <div className="space-y-4">
                <Skeleton className="ios-subcard h-32 w-full" />
                <div className="space-y-2">
                  <Skeleton className="h-5 w-4/5 rounded-full" />
                  <Skeleton className="h-3.5 w-full rounded-full" />
                  <Skeleton className="h-3.5 w-2/3 rounded-full" />
                </div>
              </div>
              <div className="space-y-3">
                <Skeleton className="ios-subcard h-[76px] w-full" />
                <div className="grid grid-cols-12 gap-2">
                  <Skeleton className="col-span-5 h-10 rounded-full" />
                  <Skeleton className="col-span-7 h-10 rounded-full" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : tab === 'catalog' ? (
        visibleRewards.length === 0 ? (
          <div className="ios-card flex flex-col items-center bg-surface-low px-6 py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-card text-primary">
              <Gift className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-display text-lg font-bold text-foreground">
              Tidak ada hadiah yang cocok
            </h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Ubah kata kunci, kategori, atau filter untuk melihat seluruh hadiah yang tersedia.
            </p>
            <Button
              variant="inverse"
              className="mt-5"
              onClick={() => {
                setSearch('');
                setCategoryFilter('');
                setSortBy('cheapest');
              }}
            >
              Reset Filter
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {visibleRewards.map((reward) => {
              const outOfStock = reward.stock <= 0;
              const insufficient = currentBalance < reward.pointsCost;
              const shortfall = Math.max(0, reward.pointsCost - currentBalance);
              const progressPct = Math.min(
                100,
                Math.round((currentBalance / Math.max(reward.pointsCost, 1)) * 100)
              );
              const catMeta = getCategoryMeta(reward.category);
              const CatIcon = catMeta.icon;
              const isDarkBanner = reward.category === 'MERCHANDISE';

              return (
                <article
                  key={reward.id}
                  className="ios-card flex flex-col justify-between gap-5 bg-surface-low p-5 sm:p-6"
                >
                  <div className="space-y-4">
                    {/* Solid Material You Category Thumbnail Banner (High-Contrast AAA/AA) */}
                    <div
                      className={cn(
                        'ios-subcard relative flex h-32 items-center justify-between overflow-hidden px-5',
                        reward.imageUrl ? 'bg-card p-0' : catMeta.bannerBg
                      )}
                    >
                      {reward.imageUrl ? (
                        <img
                          src={reward.imageUrl}
                          alt={reward.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <>
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 180 140"
                            fill="none"
                            className="pointer-events-none absolute -right-8 -top-8 h-36 w-44 select-none"
                          >
                            <circle cx="130" cy="40" r="88" fill={catMeta.arcFill} />
                          </svg>
                          <div className="relative z-10 space-y-2">
                            <span
                              className={cn(
                                'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold',
                                catMeta.pillBg
                              )}
                            >
                              <CatIcon
                                className={cn('h-3.5 w-3.5 shrink-0', catMeta.pillIcon)}
                                aria-hidden="true"
                              />
                              <span>{catMeta.label}</span>
                            </span>
                            <p
                              className={cn(
                                'tabular-data text-xs font-semibold',
                                isDarkBanner ? 'text-white/90' : 'text-muted-foreground'
                              )}
                            >
                              Stok tersisa{' '}
                              <strong className={isDarkBanner ? 'text-white' : 'text-foreground'}>
                                {reward.stock}
                              </strong>
                            </p>
                          </div>
                          <span
                            className={cn(
                              'ios-subcard relative z-10 flex h-14 w-14 shrink-0 items-center justify-center',
                              catMeta.iconBg
                            )}
                          >
                            <CatIcon className="h-7 w-7" aria-hidden="true" />
                          </span>
                        </>
                      )}
                    </div>

                    <div>
                      <h2 className="font-display text-base font-bold leading-snug text-foreground sm:text-lg">
                        {reward.name}
                      </h2>
                      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                        {reward.description}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {/* Crisp Pure White Price Row */}
                    <div className="ios-subcard bg-card p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-muted-foreground">Harga tukar</span>
                        <span className="tabular-data font-display text-base font-extrabold text-primary">
                          {formatPoints(reward.pointsCost)}
                        </span>
                      </div>
                      {insufficient && !outOfStock && (
                        <div className="mt-2.5 space-y-1.5">
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-low">
                            <div
                              className="h-full rounded-full bg-primary transition-[width] duration-300"
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                          <p className="tabular-data text-xs font-medium text-muted-foreground">
                            Terkumpul {progressPct}% · Kurang {formatPoints(shortfall)}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-12 gap-2.5">
                      <Button
                        type="button"
                        variant="inverse"
                        size="default"
                        onClick={() => openRewardModal(reward, 'detail')}
                        aria-label={`Detail dan cara pakai ${reward.name}`}
                        className="col-span-5 px-3"
                      >
                        <Info className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                        <span>Detail</span>
                      </Button>

                      <Button
                        type="button"
                        className="col-span-7 px-3"
                        size="default"
                        variant={outOfStock || insufficient ? 'inverse' : 'default'}
                        disabled={outOfStock || insufficient}
                        onClick={() => openRewardModal(reward, 'redeem')}
                      >
                        <Gift className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          {outOfStock
                            ? 'Stok Habis'
                            : insufficient
                              ? `Kurang ${formatPoints(shortfall)}`
                              : 'Tukar Poin'}
                        </span>
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : visibleClaims.length === 0 ? (
        <div className="ios-card flex flex-col items-center bg-surface-low px-6 py-14 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-card text-primary">
            <Ticket className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="mt-4 font-display text-lg font-bold text-foreground">
            {claims.length === 0 ? 'Belum ada riwayat klaim' : 'Tidak ada klaim dengan status ini'}
          </h2>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            {claims.length === 0
              ? 'Tukarkan Eco-Points Anda dengan voucher mitra, donasi bibit pohon, atau merchandise di Katalog Hadiah.'
              : 'Ubah filter status untuk melihat riwayat klaim hadiah Anda yang lain.'}
          </p>
          <Button
            variant="inverse"
            className="mt-5"
            onClick={() => (claims.length === 0 ? setTab('catalog') : setClaimStatusFilter('ALL'))}
          >
            {claims.length === 0 ? 'Lihat Katalog Hadiah' : 'Tampilkan Semua Status'}
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {visibleClaims.map((claim) => {
            const catMeta = getCategoryMeta(claim.reward.category);
            return (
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
                    <h2 className="font-display text-base font-bold text-foreground">
                      {claim.reward.name}
                    </h2>
                    <p className="tabular-data mt-0.5 text-sm text-muted-foreground">
                      Ditukar dengan{' '}
                      <strong className="text-foreground">{formatPoints(claim.pointsSpent)}</strong>
                    </p>
                  </div>

                  {/* Claim code sub-card (Pure White on Surface-Low) */}
                  <div className="ios-subcard flex items-center justify-between gap-3 bg-card px-4 py-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-muted-foreground">Kode klaim</p>
                      <p className="code-mono mt-0.5 truncate text-sm font-bold tracking-wider text-foreground">
                        {claim.claimCode}
                      </p>
                    </div>
                    <Button
                      variant="tonal"
                      size="sm"
                      className="shrink-0"
                      onClick={() => handleCopy(claim.claimCode)}
                    >
                      {copiedCode === claim.claimCode ? (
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
                  </div>

                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {claim.status === 'FULFILLED'
                      ? catMeta.claimHintFulfilled
                      : catMeta.claimHintPending}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Animated Detail, Cara Penggunaan, & Multi-Quantity Redeem Modal (Sticky Header + Footer) */}
      {(() => {
        const modalReward = selectedReward ?? cachedReward;
        const catMeta = modalReward ? getCategoryMeta(modalReward.category) : null;
        const CatIcon = catMeta?.icon;
        const isDarkBanner = modalReward?.category === 'MERCHANDISE';

        return (
          <Modal
            open={Boolean(selectedReward)}
            onClose={() => !redeeming && setSelectedReward(null)}
            canClose={!redeeming}
            ariaLabel={`Detail hadiah ${cachedReward?.name ?? ''}`}
            header={
              modalReward && catMeta && CatIcon ? (
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={cn(
                        'flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px]',
                        isDarkBanner ? 'bg-primary text-white' : 'bg-primary-soft text-primary'
                      )}
                    >
                      <CatIcon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-primary">
                        {catMeta.label} · Stok {modalReward.stock}
                      </p>
                      <h2 className="truncate font-display text-lg font-bold text-foreground">
                        {modalReward.name}
                      </h2>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => !redeeming && setSelectedReward(null)}
                    aria-label="Tutup"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-low text-muted-foreground transition-colors hover:bg-secondary hover:text-tertiary"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ) : undefined
            }
            footer={
              modalReward ? (
                modalMode === 'detail' ? (
                  <div className="flex items-center justify-end gap-2.5">
                    <Button
                      type="button"
                      variant="tonal"
                      size="default"
                      onClick={() => setSelectedReward(null)}
                    >
                      Tutup
                    </Button>
                    {!modalOutOfStock && currentBalance >= modalReward.pointsCost && (
                      <Button
                        type="button"
                        variant="default"
                        size="default"
                        onClick={() => setModalMode('redeem')}
                      >
                        <Gift className="h-4 w-4" aria-hidden="true" />
                        <span>Lanjut Tukar Poin</span>
                      </Button>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center justify-end gap-2.5">
                    <Button
                      type="button"
                      variant="tonal"
                      size="default"
                      onClick={() => setSelectedReward(null)}
                      disabled={redeeming}
                    >
                      Batal
                    </Button>
                    <Button
                      type="button"
                      variant="default"
                      size="default"
                      onClick={() => void handleConfirmRedeem()}
                      disabled={redeeming || modalOutOfStock || modalInsufficient}
                    >
                      {redeeming && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                      <span>
                        {modalOutOfStock
                          ? 'Stok Habis'
                          : modalInsufficient
                            ? 'Poin Belum Cukup'
                            : redeemQty > 1
                              ? `Konfirmasi Tukar (${redeemQty}x)`
                              : 'Konfirmasi Tukar'}
                      </span>
                    </Button>
                  </div>
                )
              ) : undefined
            }
          >
            {modalReward && catMeta && (
              <>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {modalReward.description}
                </p>

                {modalMode === 'detail' ? (
                  <>
                    <div className="ios-subcard mt-4 space-y-3 bg-surface-low p-4">
                      <p className="font-display text-sm font-bold text-foreground">
                        Cara penggunaan hadiah
                      </p>
                      <ol className="space-y-2.5 text-sm leading-relaxed text-muted-foreground">
                        {catMeta.steps.map((step, idx) => (
                          <li key={step} className="flex items-start gap-2.5">
                            <span className="tabular-data mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-card text-xs font-bold text-primary">
                              {idx + 1}
                            </span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ol>
                    </div>

                    <div className="ios-subcard mt-3 flex items-center justify-between gap-3 bg-surface-low p-4 text-sm">
                      <div>
                        <p className="text-xs font-medium text-muted-foreground">Harga tukar</p>
                        <p className="tabular-data mt-0.5 font-display text-base font-extrabold text-primary">
                          {formatPoints(modalReward.pointsCost)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-medium text-muted-foreground">Saldo Anda</p>
                        <p className="tabular-data mt-0.5 font-display text-base font-extrabold text-foreground">
                          {formatPoints(currentBalance)}
                        </p>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="ios-subcard mt-4 space-y-3.5 bg-surface-low p-4 text-sm">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="font-semibold text-foreground">Jumlah penukaran</p>
                          <p className="tabular-data text-xs text-muted-foreground">
                            {formatPoints(modalReward.pointsCost)} / item (maks. {maxRedeemQty})
                          </p>
                        </div>
                        <div className="flex items-center gap-2 rounded-full bg-card p-1">
                          <button
                            type="button"
                            onClick={() => setRedeemQty((q) => Math.max(1, q - 1))}
                            disabled={redeemQty <= 1 || redeeming}
                            aria-label="Kurangi jumlah"
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-low text-foreground transition-colors hover:bg-secondary hover:text-tertiary disabled:opacity-40"
                          >
                            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <span className="tabular-data min-w-[24px] text-center font-display text-sm font-bold text-foreground">
                            {redeemQty}
                          </span>
                          <button
                            type="button"
                            onClick={() => setRedeemQty((q) => Math.min(maxRedeemQty, q + 1))}
                            disabled={redeemQty >= maxRedeemQty || modalOutOfStock || modalInsufficient || redeeming}
                            aria-label="Tambah jumlah"
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-white transition-colors hover:bg-primary-hover disabled:opacity-40"
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2 border-t border-border/70 pt-3">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Total tukar ({redeemQty} item)</span>
                          <span className="tabular-data font-bold text-primary">
                            {formatPoints(totalModalCost)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Saldo saat ini</span>
                          <span className="tabular-data font-medium text-foreground">
                            {formatPoints(currentBalance)}
                          </span>
                        </div>
                        <div className="flex justify-between border-t border-border/70 pt-2">
                          <span className="text-muted-foreground">Sisa saldo setelah tukar</span>
                          <span
                            className={cn(
                              'tabular-data font-bold',
                              modalInsufficient ? 'text-destructive' : 'text-foreground'
                            )}
                          >
                            {modalInsufficient
                              ? `Kurang ${formatPoints(totalModalCost - currentBalance)}`
                              : formatPoints(currentBalance - totalModalCost)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                      Kode klaim (RWD-XXXX) langsung muncul di tab{' '}
                      <strong className="text-foreground">Riwayat Klaim</strong> setelah konfirmasi.
                    </p>
                  </>
                )}
              </>
            )}
          </Modal>
        );
      })()}
    </div>
  );
}
