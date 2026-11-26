import { FormEvent, useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Award,
  Calendar,
  Loader2,
  MapPin,
  Search,
  Truck,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { OrderStatusBadge } from '@/components/shared/OrderStatusBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { SelectDropdown } from '@/components/ui/select-dropdown';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { cn, formatKg, formatKm } from '@/lib/utils';
import { ApiSuccessResponse } from '@/types/auth';
import {
  OrderDto,
  OrderStatus,
  RecommendedCollectorDto,
  TIME_SLOT_LABELS,
} from '@/types/order';
import { DropPoint } from '@/types/spatial';

const STATUS_TABS: Array<{ key: '' | OrderStatus; label: string }> = [
  { key: 'PENDING', label: 'Menunggu Dispatch' },
  { key: 'ASSIGNED', label: 'Ditugaskan' },
  { key: 'ON_THE_WAY', label: 'Menuju Lokasi' },
  { key: 'COMPLETED', label: 'Selesai' },
  { key: 'CANCELLED', label: 'Dibatalkan' },
  { key: '', label: 'Semua' },
];

export function AdminDispatchPage({ defaultStatus = 'PENDING' }: { defaultStatus?: '' | OrderStatus }) {
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [dropPoints, setDropPoints] = useState<DropPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusTab, setStatusTab] = useState<'' | OrderStatus>(defaultStatus);
  const [search, setSearch] = useState('');

  // Assign modal
  const [assignTarget, setAssignTarget] = useState<OrderDto | null>(null);
  const [recommendations, setRecommendations] = useState<RecommendedCollectorDto[]>([]);
  const [loadingRecs, setLoadingRecs] = useState(false);
  const [selectedCollectorId, setSelectedCollectorId] = useState('');
  const [selectedDropPointId, setSelectedDropPointId] = useState('');
  const [assigning, setAssigning] = useState(false);

  // Cancel modal
  const [cancelTarget, setCancelTarget] = useState<OrderDto | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    api
      .get<ApiSuccessResponse<DropPoint[]>>('/drop-points', { params: { openOnly: 'true' } })
      .then((res) => setDropPoints(res.data.data))
      .catch(() => {});
  }, []);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { limit: '50' };
      if (statusTab) params.status = statusTab;
      if (search.trim()) params.search = search.trim();
      const res = await api.get<ApiSuccessResponse<OrderDto[]>>('/admin/orders', { params });
      setOrders(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat daftar order'));
    } finally {
      setLoading(false);
    }
  }, [statusTab, search]);

  useEffect(() => {
    const t = window.setTimeout(() => void fetchOrders(), 160);
    return () => window.clearTimeout(t);
  }, [fetchOrders]);

  async function openAssignModal(order: OrderDto) {
    setAssignTarget(order);
    setRecommendations([]);
    setSelectedCollectorId('');
    setSelectedDropPointId(order.dropPoint?.id ?? '');
    setLoadingRecs(true);

    try {
      const res = await api.get<ApiSuccessResponse<RecommendedCollectorDto[]>>(
        `/admin/orders/${order.id}/recommended-collectors`
      );
      setRecommendations(res.data.data);
      if (res.data.data.length > 0) {
        const top = res.data.data[0];
        setSelectedCollectorId(top.collectorId);
        if (!order.dropPoint && top.baseDropPoint) {
          setSelectedDropPointId(top.baseDropPoint.id);
        }
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menghitung rekomendasi kurir'));
    } finally {
      setLoadingRecs(false);
    }
  }

  async function handleAssignSubmit(e: FormEvent) {
    e.preventDefault();
    if (!assignTarget || !selectedCollectorId) return;
    setAssigning(true);
    try {
      await api.patch(`/admin/orders/${assignTarget.id}/assign`, {
        collectorId: selectedCollectorId,
        ...(selectedDropPointId ? { dropPointId: selectedDropPointId } : {}),
      });
      toast.success(`Kurir berhasil ditugaskan untuk order ${assignTarget.bookingCode}`);
      setAssignTarget(null);
      await fetchOrders();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menugaskan kurir'));
    } finally {
      setAssigning(false);
    }
  }

  async function handleCancelSubmit(e: FormEvent) {
    e.preventDefault();
    if (!cancelTarget || cancelReason.trim().length < 5) {
      toast.error('Alasan pembatalan wajib minimal 5 karakter');
      return;
    }
    setCancelling(true);
    try {
      await api.patch(`/admin/orders/${cancelTarget.id}/cancel`, {
        reason: cancelReason.trim(),
      });
      toast.success(`Order ${cancelTarget.bookingCode} dibatalkan`);
      setCancelTarget(null);
      setCancelReason('');
      await fetchOrders();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal membatalkan order'));
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-muted-foreground">Operasional · Kota Bandung</p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground sm:text-[32px]">
          Smart Dispatch Board
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Tugaskan kurir optimal berdasarkan skor bobot jarak Haversine (55%) dan beban tugas harian (45%).
        </p>
      </div>

      {/* Concentric Pill Toolbar: Tabs + Search */}
      <div className="flex flex-col gap-2.5 rounded-[26px] border border-border bg-card p-2.5 lg:flex-row lg:items-center lg:justify-between lg:rounded-full">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.label}
              type="button"
              onClick={() => setStatusTab(tab.key)}
              className={cn(
                'rounded-full px-4 py-2 text-xs font-semibold transition-colors',
                statusTab === tab.key
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#67676F]"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode ECO-... atau warga..."
            aria-label="Cari pesanan dispatch"
            className="flex h-10 w-full rounded-full border border-border bg-background/70 pl-10 pr-9 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus-visible:border-[1.5px] focus-visible:border-primary focus-visible:bg-card focus-visible:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Hapus pencarian"
              className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-muted text-muted-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Orders Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2" aria-busy="true">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-52 rounded-[30px]" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center text-sm text-muted-foreground">
            Tidak ada pesanan pada filter status ini.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {orders.map((order) => (
            <Card key={order.id} className="flex flex-col justify-between">
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="code-mono rounded-full bg-muted px-3 py-1 text-xs font-semibold text-foreground">
                      {order.bookingCode}
                    </span>
                    <Badge variant="neutral">
                      {order.mode === 'PICKUP' ? 'Jemput Rumah' : 'Setor Mandiri'}
                    </Badge>
                  </div>
                  <OrderStatusBadge status={order.status} />
                </div>
                <CardTitle className="mt-2 text-base">{order.user.fullName}</CardTitle>
                <CardDescription className="tabular-data">{order.user.phone}</CardDescription>
              </CardHeader>

              <CardContent className="space-y-3.5">
                <div className="space-y-1.5 text-xs text-foreground/85">
                  <p className="flex items-center gap-2 text-muted-foreground">
                    <Calendar className="h-3.5 w-3.5 shrink-0 text-[#67676F]" aria-hidden="true" />
                    <span className="tabular-data">
                      {new Date(order.scheduledDate).toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}{' '}
                      · {TIME_SLOT_LABELS[order.timeSlot]}
                    </span>
                  </p>
                  <p className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#155E63]" aria-hidden="true" />
                    <span>{order.mode === 'PICKUP' ? order.pickupAddress : order.dropPoint?.name}</span>
                  </p>
                  {order.collector && (
                    <p className="flex items-center gap-2">
                      <Truck className="h-3.5 w-3.5 shrink-0 text-[#67676F]" aria-hidden="true" />
                      <span>
                        Kurir: <strong>{order.collector.fullName}</strong>
                      </span>
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {order.items.map((item) => (
                    <span
                      key={item.id}
                      className="rounded-full bg-muted px-3 py-1 text-xs font-medium text-foreground/85"
                    >
                      {item.wasteCategory.name}{' '}
                      <span className="tabular-data text-muted-foreground">
                        {formatKg(item.actualWeightKg ?? item.estimatedWeightKg, 1)}
                      </span>
                    </span>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border/80 pt-3.5">
                  {order.mode === 'PICKUP' && order.status === 'PENDING' && (
                    <Button size="sm" onClick={() => void openAssignModal(order)}>
                      <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Tugaskan Kurir</span>
                    </Button>
                  )}
                  {order.status !== 'COMPLETED' && order.status !== 'CANCELLED' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setCancelTarget(order);
                        setCancelReason('');
                      }}
                    >
                      <XCircle className="h-3.5 w-3.5 text-destructive-ink" aria-hidden="true" />
                      <span>Batalkan</span>
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Portaled Smart Dispatch Modal */}
      {assignTarget &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-label="Smart Collector Dispatch"
          >
            <div className="ios-card animate-popover-in max-h-[90vh] w-full max-w-xl overflow-y-auto border border-border bg-card p-6 shadow-[0_20px_50px_rgba(24,24,27,0.2)]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold text-foreground">
                    Tugaskan Kurir - {assignTarget.bookingCode}
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">{assignTarget.pickupAddress}</p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 rounded-full"
                  onClick={() => setAssignTarget(null)}
                  aria-label="Tutup"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>

              <form onSubmit={handleAssignSubmit} className="mt-4 space-y-4">
                <div className="space-y-2">
                  <Label>Pilih Kurir (Diurutkan Skor Rekomendasi)</Label>
                  {loadingRecs ? (
                    <div className="space-y-2">
                      <Skeleton className="ios-subcard h-16" />
                      <Skeleton className="ios-subcard h-16" />
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {recommendations.map((rec) => {
                        const active = selectedCollectorId === rec.collectorId;
                        return (
                          <button
                            key={rec.collectorId}
                            type="button"
                            onClick={() => {
                              setSelectedCollectorId(rec.collectorId);
                              if (rec.baseDropPoint) setSelectedDropPointId(rec.baseDropPoint.id);
                            }}
                            className={cn(
                              'ios-subcard flex w-full items-center justify-between gap-3 border p-3.5 text-left transition-colors',
                              active
                                ? 'border-[1.5px] border-primary bg-[#E9F4F4]'
                                : 'border-border bg-card hover:bg-muted/50'
                            )}
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-foreground">{rec.fullName}</span>
                                {rec.isRecommended && (
                                  <Badge variant="available">
                                    <Award className="h-3 w-3" aria-hidden="true" />
                                    <span>Rekomendasi Terbaik</span>
                                  </Badge>
                                )}
                              </div>
                              <p className="mt-1 text-xs text-muted-foreground">
                                Basis: {rec.baseDropPoint?.name ?? 'Belum diset'} · Tugas aktif:{' '}
                                <strong className="tabular-data text-foreground">{rec.activeTasksToday}</strong>
                                {rec.distanceKm !== null && (
                                  <>
                                    {' · '}Jarak:{' '}
                                    <strong className="tabular-data text-foreground">
                                      {formatKm(rec.distanceKm)}
                                    </strong>
                                  </>
                                )}
                              </p>
                            </div>
                            <div className="shrink-0 text-right">
                              <p className="tabular-data font-display text-lg font-bold text-[#155E63]">
                                {rec.score}
                              </p>
                              <p className="text-[11px] text-muted-foreground">Skor</p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="assign-dp">Drop-Point Tujuan Penampungan</Label>
                  <SelectDropdown
                    id="assign-dp"
                    value={selectedDropPointId}
                    onChange={setSelectedDropPointId}
                    shape="field"
                    className="w-full"
                    options={[
                      { value: '', label: 'Otomatis (Drop-point basis kurir)' },
                      ...dropPoints.map((dp) => ({
                        value: dp.id,
                        label: `${dp.name} (${dp.occupancyPercent.toFixed(0)}% terisi)`,
                      })),
                    ]}
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setAssignTarget(null)}>
                    Batal
                  </Button>
                  <Button type="submit" disabled={!selectedCollectorId || assigning}>
                    {assigning && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                    <span>Konfirmasi Penugasan</span>
                  </Button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Portaled Admin Cancel Modal */}
      {cancelTarget &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-label="Batalkan Pesanan"
          >
            <div className="ios-card animate-popover-in w-full max-w-md border border-border bg-card p-6 shadow-[0_20px_50px_rgba(24,24,27,0.2)]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-foreground">
                  Batalkan Order {cancelTarget.bookingCode}
                </h2>
                <button
                  type="button"
                  onClick={() => !cancelling && setCancelTarget(null)}
                  aria-label="Tutup"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">
                Masukkan alasan pembatalan yang jelas untuk dicatat pada riwayat dan dikirim ke warga.
              </p>
              <form onSubmit={handleCancelSubmit} className="mt-4 space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="admin-cancel-reason">Alasan Pembatalan (Wajib, min 5 karakter)</Label>
                  <textarea
                    id="admin-cancel-reason"
                    rows={3}
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Contoh: Alamat di luar jangkauan layanan atau warga tidak dapat dihubungi"
                    className="w-full resize-none rounded-[20px] border border-input bg-white px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus:border-[1.5px] focus:border-primary focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <Button type="button" variant="outline" onClick={() => setCancelTarget(null)} disabled={cancelling}>
                    Tutup
                  </Button>
                  <Button type="submit" variant="destructive" disabled={cancelling}>
                    {cancelling && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                    <span>Konfirmasi</span>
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
