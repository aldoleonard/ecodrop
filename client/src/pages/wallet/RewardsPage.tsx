import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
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
    iconBg: string;
    steps: string[];
    claimHintPending: string;
    claimHintFulfilled: string;
  }
> = {
  VOUCHER: {
    label: 'Voucher',
    icon: Ticket,
    bannerBg: 'bg-[#E9F4F4]',
    iconBg: 'bg-card text-[#155E63]',
    steps: [
      'Tentukan jumlah voucher lalu klik Tukar Poin untuk mendapatkan kode klaim (RWD-XXXX).',
      'Tunggu verifikasi admin hingga status klaim berubah menjadi Terpenuhi.',
      'Tunjukkan atau masukkan kode klaim di kasir maupun aplikasi mitra resmi.',
    ],
    claimHintPending: 'Menunggu verifikasi admin sebelum kode voucher aktif digunakan.',
    claimHintFulfilled: 'Kode voucher aktif. Tunjukkan ke mitra resmi saat bertransaksi.',
  },
  DONATION: {
    label: 'Donasi',
    icon: Sprout,
    bannerBg: 'bg-[#EFECE7]',
    iconBg: 'bg-card text-[#155E63]',
    steps: [
      'Tentukan jumlah paket donasi yang ingin Anda salurkan dari saldo Eco-Points.',
      'Admin meneruskan alokasi donasi ke komunitas lingkungan mitra atas nama Anda.',
      'Status berubah menjadi Terpenuhi setelah penyaluran atau penanaman tercatat.',
    ],
    claimHintPending: 'Alokasi donasi Anda sedang diproses bersama komunitas mitra.',
    claimHintFulfilled: 'Donasi telah disalurkan atas nama Anda. Terima kasih atas kontribusinya.',
  },
  MERCHANDISE: {
    label: 'Merchandise',
    icon: Package,
    bannerBg: 'bg-[#18181B]',
    iconBg: 'bg-white/10 text-[#94D2D6]',
    steps: [
      'Tukar poin untuk memesan merchandise dan simpan kode klaim (RWD-XXXX).',
      'Admin memverifikasi ketersediaan barang dan menyiapkan paket Anda.',
      'Ambil merchandise di Drop-Point Bandung dengan menunjukkan kode klaim.',
    ],
    claimHintPending: 'Menunggu konfirmasi ketersediaan barang dari admin EcoDrop.',
    claimHintFulfilled: 'Siap diambil. Tunjukkan kode klaim saat pengambilan di Drop-Point.',
  },
};

function getCategoryMeta(category: string) {
  return (
    CATEGORY_META[category] ?? {
      label: category,
      icon: Gift,
      bannerBg: 'bg-background',
      iconBg: 'bg-card text-[#155E63]',
      steps: [
        'Tentukan jumlah hadiah lalu klik Tukar Poin untuk membuat kode klaim.',
        'Tunggu konfirmasi pemenuhan dari admin EcoDrop.',
        'Gunakan kode klaim sesuai instruksi hadiah yang dipilih.',
      ],
      claimHintPending: 'Menunggu verifikasi pemenuhan dari admin EcoDrop.',
      claimHintFulfilled: 'Hadiah telah terpenuhi dan siap digunakan.',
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

  useEffect(() => {
    if (!selectedReward) return;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyPaddingRight = document.body.style.paddingRight;

    document.documentElement.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
      document.documentElement.style.setProperty('--modal-scrollbar-comp', `${scrollbarWidth}px`);
    }

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !redeeming) setSelectedReward(null);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.paddingRight = prevBodyPaddingRight;
      document.documentElement.style.removeProperty('--modal-scrollbar-comp');
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selectedReward, redeeming]);

  function openRewardModal(reward: RewardDto, mode: 'detail' | 'redeem') {
    setSelectedReward(reward);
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

      {/* Concentric Pill Tab + Search/Filter Toolbar */}
      <div className="ios-card relative z-20 flex flex-col gap-3 border border-border bg-card p-3 lg:flex-row lg:items-center lg:justify-between lg:rounded-full">
        <div className="grid shrink-0 grid-cols-2 gap-1.5 sm:inline-flex">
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

        {tab === 'catalog' ? (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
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
                className="flex h-10 w-full rounded-full border border-border bg-background/70 pl-10 pr-8 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus-visible:border-[1.5px] focus-visible:border-primary focus-visible:bg-card focus-visible:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-muted text-muted-foreground hover:bg-primary hover:text-primary-foreground"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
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
                  variant="outline"
                  size="default"
                  onClick={() => {
                    setSearch('');
                    setCategoryFilter('');
                    setSortBy('cheapest');
                  }}
                  className="col-span-2 shrink-0 text-muted-foreground hover:border-destructive/35 hover:bg-destructive-soft hover:text-destructive-ink sm:col-span-1"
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
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          <span className="sr-only">Memuat katalog reward...</span>
          {[1, 2, 3].map((n) => (
            <div key={n} className="ios-card flex flex-col justify-between gap-5 border border-border bg-card p-5 sm:p-6">
              <Skeleton className="ios-subcard h-32 w-full" />
              <div className="space-y-2">
                <Skeleton className="h-5 w-48 rounded-full" />
                <Skeleton className="h-3.5 w-full rounded-full" />
              </div>
              <div className="space-y-3">
                <Skeleton className="ios-subcard h-16 w-full" />
                <Skeleton className="h-11 w-full rounded-full" />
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
              Tidak ada hadiah yang cocok
            </h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Ubah kata kunci, kategori, atau filter untuk melihat seluruh hadiah yang tersedia.
            </p>
            <Button
              variant="outline"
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
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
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
                  className="ios-card flex flex-col justify-between gap-5 border border-border bg-card p-5 sm:p-6"
                >
                  <div className="space-y-4">
                    {/* Visual Thumbnail Banner (real imageUrl or clean Swiss category visual) */}
                    <div
                      className={cn(
                        'ios-subcard relative flex h-32 items-center justify-between overflow-hidden px-5',
                        reward.imageUrl ? 'bg-background p-0' : catMeta.bannerBg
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
                          <div className="space-y-1.5">
                            <span
                              className={cn(
                                'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold',
                                isDarkBanner
                                  ? 'bg-white/10 text-white'
                                  : 'bg-card text-foreground'
                              )}
                            >
                              <CatIcon
                                className={cn(
                                  'h-3.5 w-3.5 shrink-0',
                                  isDarkBanner ? 'text-[#94D2D6]' : 'text-[#155E63]'
                                )}
                                aria-hidden="true"
                              />
                              <span>{catMeta.label}</span>
                            </span>
                            <p
                              className={cn(
                                'tabular-data text-xs font-medium',
                                isDarkBanner ? 'text-zinc-400' : 'text-muted-foreground'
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
                              'flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px]',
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

                    <div className="grid grid-cols-12 gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="default"
                        onClick={() => openRewardModal(reward, 'detail')}
                        aria-label={`Detail dan cara pakai ${reward.name}`}
                        className="col-span-5 px-3"
                      >
                        <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Detail</span>
                      </Button>

                      <Button
                        type="button"
                        className="col-span-7 px-3"
                        size="default"
                        variant={outOfStock || insufficient ? 'secondary' : 'default'}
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
        <div className="ios-card flex flex-col items-center border border-border bg-card px-6 py-14 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-background text-muted-foreground">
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
            variant="outline"
            className="mt-5"
            onClick={() => (claims.length === 0 ? setTab('catalog') : setClaimStatusFilter('ALL'))}
          >
            {claims.length === 0 ? 'Lihat Katalog Hadiah' : 'Tampilkan Semua Status'}
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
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
                    <p className="tabular-data mt-0.5 text-xs text-muted-foreground">
                      Ditukar dengan{' '}
                      <strong className="text-foreground">{formatPoints(claim.pointsSpent)}</strong>
                    </p>
                  </div>

                  {/* Claim code sub-card */}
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

                  <p className="text-xs leading-relaxed text-muted-foreground">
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

      {/* Detail, Cara Penggunaan, & Multi-Quantity Redeem Modal */}
      {selectedReward &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-label={`Detail hadiah ${selectedReward.name}`}
          >
            <div className="ios-card animate-popover-in max-h-[90vh] w-full max-w-lg overflow-x-hidden overflow-y-auto border border-border bg-card p-5 shadow-[0_20px_50px_rgba(24,24,27,0.2)] sm:p-6">
              {(() => {
                const catMeta = getCategoryMeta(selectedReward.category);
                const CatIcon = catMeta.icon;
                const isDarkBanner = selectedReward.category === 'MERCHANDISE';

                return (
                  <>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={cn(
                            'flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px]',
                            isDarkBanner
                              ? 'bg-[#18181B] text-[#94D2D6]'
                              : 'bg-[#E9F4F4] text-[#155E63]'
                          )}
                        >
                          <CatIcon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#155E63]">
                            {catMeta.label} · Stok {selectedReward.stock}
                          </p>
                          <h2 className="truncate font-display text-lg font-bold text-foreground">
                            {selectedReward.name}
                          </h2>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => !redeeming && setSelectedReward(null)}
                        aria-label="Tutup"
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                      {selectedReward.description}
                    </p>

                    {modalMode === 'detail' ? (
                      <>
                        {/* Cara Penggunaan (3-step tailored guide) */}
                        <div className="ios-subcard mt-4 space-y-2.5 bg-background p-4">
                          <p className="font-display text-xs font-bold text-foreground">
                            Cara penggunaan hadiah
                          </p>
                          <ol className="space-y-2 text-xs leading-relaxed text-muted-foreground">
                            {catMeta.steps.map((step, idx) => (
                              <li key={step} className="flex items-start gap-2.5">
                                <span className="tabular-data mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-card text-[11px] font-bold text-[#155E63]">
                                  {idx + 1}
                                </span>
                                <span>{step}</span>
                              </li>
                            ))}
                          </ol>
                        </div>

                        <div className="ios-subcard mt-3 flex items-center justify-between gap-3 bg-background p-4 text-xs">
                          <div>
                            <p className="text-muted-foreground">Harga tukar</p>
                            <p className="tabular-data mt-0.5 font-display text-base font-bold text-[#155E63]">
                              {formatPoints(selectedReward.pointsCost)}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-muted-foreground">Saldo Anda</p>
                            <p className="tabular-data mt-0.5 font-display text-base font-bold text-foreground">
                              {formatPoints(currentBalance)}
                            </p>
                          </div>
                        </div>

                        <div className="mt-5 flex items-center justify-end gap-3">
                          <Button
                            type="button"
                            variant="outline"
                            size="default"
                            onClick={() => setSelectedReward(null)}
                          >
                            Tutup
                          </Button>
                          {!modalOutOfStock && currentBalance >= selectedReward.pointsCost && (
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
                      </>
                    ) : (
                      <>
                        {/* Multi-Quantity Stepper + Balance Breakdown */}
                        <div className="ios-subcard mt-4 space-y-3 bg-background p-4 text-xs">
                          <div className="flex items-center justify-between gap-3">
                            <div>
                              <p className="font-semibold text-foreground">Jumlah penukaran</p>
                              <p className="tabular-data text-[11px] text-muted-foreground">
                                {formatPoints(selectedReward.pointsCost)} / item (maks. {maxRedeemQty})
                              </p>
                            </div>
                            <div className="flex items-center gap-2 rounded-full bg-card p-1">
                              <button
                                type="button"
                                onClick={() => setRedeemQty((q) => Math.max(1, q - 1))}
                                disabled={redeemQty <= 1 || redeeming}
                                aria-label="Kurangi jumlah"
                                className="flex h-8 w-8 items-center justify-center rounded-full bg-background text-foreground transition-colors hover:bg-muted disabled:opacity-40"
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
                                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#18181B] text-white transition-colors hover:bg-primary-hover disabled:opacity-40"
                              >
                                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>

                          <div className="space-y-1.5 border-t border-border/70 pt-3">
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Total tukar ({redeemQty} item)</span>
                              <span className="tabular-data font-bold text-[#155E63]">
                                {formatPoints(totalModalCost)}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">Saldo saat ini</span>
                              <span className="tabular-data font-medium text-foreground">
                                {formatPoints(currentBalance)}
                              </span>
                            </div>
                            <div className="flex justify-between border-t border-border/70 pt-1.5">
                              <span className="text-muted-foreground">Sisa saldo setelah tukar</span>
                              <span
                                className={cn(
                                  'tabular-data font-bold',
                                  modalInsufficient ? 'text-[#9B2242]' : 'text-foreground'
                                )}
                              >
                                {modalInsufficient
                                  ? `Kurang ${formatPoints(totalModalCost - currentBalance)}`
                                  : formatPoints(currentBalance - totalModalCost)}
                              </span>
                            </div>
                          </div>
                        </div>

                        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                          Kode klaim (RWD-XXXX) langsung diterbitkan setelah konfirmasi dan bisa dilihat di tab{' '}
                          <strong className="text-foreground">Riwayat Klaim</strong>.
                        </p>

                        <div className="mt-5 flex items-center justify-end gap-3">
                          <Button
                            type="button"
                            variant="outline"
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
                      </>
                    )}
                  </>
                );
              })()}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
