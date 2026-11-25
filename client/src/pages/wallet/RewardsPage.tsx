import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Gift, Loader2, PackageCheck, Ticket, X } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { cn, formatDateTime, formatPoints } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { useRealtimeStore } from '@/stores/realtime.store';
import { ApiSuccessResponse } from '@/types/auth';
import { RewardDto, RewardRedemptionDto } from '@/types/wallet';

export function RewardsPage() {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const lastWalletEventAt = useRealtimeStore((s) => s.lastWalletEventAt);

  const [tab, setTab] = useState<'catalog' | 'claims'>('catalog');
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Katalog Reward &amp; Klaim
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Tukarkan Eco-Points Anda dengan voucher mitra atau donasi bibit pohon secara atomik.
          </p>
        </div>
        <div className="rounded-xl border border-accent-border bg-accent-soft px-4 py-2 text-right">
          <p className="text-[11px] font-medium text-accent-ink">Saldo Tersedia</p>
          <p className="tabular-data text-lg font-bold text-accent-ink">{formatPoints(currentBalance)}</p>
        </div>
      </div>

      <div className="flex gap-2 rounded-2xl border border-border bg-card p-1.5">
        <button
          type="button"
          onClick={() => setTab('catalog')}
          className={cn(
            'flex-1 rounded-xl py-2.5 text-sm font-semibold transition-colors',
            tab === 'catalog' ? 'bg-primary text-primary-foreground' : 'text-slate-700 hover:bg-muted'
          )}
        >
          Katalog Hadiah ({rewards.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('claims')}
          className={cn(
            'flex-1 rounded-xl py-2.5 text-sm font-semibold transition-colors',
            tab === 'claims' ? 'bg-primary text-primary-foreground' : 'text-slate-700 hover:bg-muted'
          )}
        >
          Riwayat Klaim Saya ({claims.length})
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {[1, 2, 3].map((n) => (
            <Skeleton key={n} className="h-48 rounded-2xl" />
          ))}
        </div>
      ) : tab === 'catalog' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {rewards.map((reward) => {
            const outOfStock = reward.stock <= 0;
            const insufficient = currentBalance < reward.pointsCost;
            return (
              <Card key={reward.id} className="flex flex-col justify-between">
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="primary">{reward.category}</Badge>
                    <span className="tabular-data text-xs text-muted-foreground">
                      Stok: <strong className="text-foreground">{reward.stock}</strong>
                    </span>
                  </div>
                  <CardTitle className="mt-2">{reward.name}</CardTitle>
                  <CardDescription>{reward.description}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center justify-between rounded-xl border border-accent-border bg-accent-soft/50 px-3.5 py-2.5">
                    <span className="text-xs text-muted-foreground">Harga Tukar</span>
                    <span className="tabular-data text-base font-bold text-accent-ink">
                      {formatPoints(reward.pointsCost)}
                    </span>
                  </div>

                  <Button
                    className="w-full"
                    variant="accent"
                    disabled={outOfStock || insufficient}
                    onClick={() => setConfirmReward(reward)}
                  >
                    <Gift className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {outOfStock
                        ? 'Stok Habis'
                        : insufficient
                          ? 'Saldo Belum Cukup'
                          : 'Tukar Poin'}
                    </span>
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : claims.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center text-sm text-muted-foreground">
            Belum ada riwayat penukaran reward. Pilih hadiah di Katalog Hadiah.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {claims.map((claim) => (
            <Card key={claim.id}>
              <CardContent className="space-y-3 p-5">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={claim.status === 'FULFILLED' ? 'available' : 'warning'}>
                    {claim.status === 'FULFILLED' ? (
                      <>
                        <PackageCheck className="h-3 w-3" aria-hidden="true" />
                        <span>Terpenuhi</span>
                      </>
                    ) : (
                      <>
                        <Ticket className="h-3 w-3" aria-hidden="true" />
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
                  <p className="tabular-data text-xs text-accent-ink">
                    Ditukar dengan {formatPoints(claim.pointsSpent)}
                  </p>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-border bg-muted/60 px-3.5 py-2.5">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Kode Klaim</p>
                    <p className="tabular-data text-base font-bold tracking-wider text-primary">
                      {claim.claimCode}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => handleCopy(claim.claimCode)}>
                    {copiedCode === claim.claimCode ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#0E7490]" aria-hidden="true" />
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

      {/* Confirm Redemption Modal */}
      {confirmReward && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi Penukaran Reward"
        >
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-lg">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-foreground">Konfirmasi Penukaran</h2>
              <Button variant="ghost" size="icon" onClick={() => setConfirmReward(null)} aria-label="Tutup">
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            <p className="mt-2 text-sm text-slate-700">
              Anda akan menukar <strong className="tabular-data">{formatPoints(confirmReward.pointsCost)}</strong>{' '}
              untuk <strong>{confirmReward.name}</strong>.
            </p>
            <div className="mt-4 rounded-xl border border-border bg-muted/60 p-3 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Saldo Saat Ini</span>
                <span className="tabular-data font-medium">{formatPoints(currentBalance)}</span>
              </div>
              <div className="mt-1 flex justify-between">
                <span className="text-muted-foreground">Sisa Saldo Setelah Tukar</span>
                <span className="tabular-data font-bold text-accent-ink">
                  {formatPoints(currentBalance - confirmReward.pointsCost)}
                </span>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setConfirmReward(null)} disabled={redeeming}>
                Batal
              </Button>
              <Button variant="accent" onClick={() => void handleConfirmRedeem()} disabled={redeeming}>
                {redeeming && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>Ya, Tukar Sekarang</span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
