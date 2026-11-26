import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  QrCode,
  RotateCcw,
  Scale,
  Search,
  Truck,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { OrderStatusBadge } from '@/components/shared/OrderStatusBadge';
import { WeighingVerificationModal } from '@/components/shared/WeighingVerificationModal';
import { Button } from '@/components/ui/button';
import { SelectDropdown } from '@/components/ui/select-dropdown';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { cn, formatKg, formatPoints } from '@/lib/utils';
import { ApiSuccessResponse } from '@/types/auth';
import { OrderDto, TIME_SLOT_LABELS } from '@/types/order';

const STATUS_FILTER_OPTIONS = [
  { value: 'ALL', label: 'Semua Status' },
  { value: 'ASSIGNED', label: 'Ditugaskan' },
  { value: 'ON_THE_WAY', label: 'Menuju Lokasi' },
  { value: 'COMPLETED', label: 'Selesai' },
];

export function CollectorTasksPage() {
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [startingId, setStartingId] = useState<string | null>(null);
  const [weighTarget, setWeighTarget] = useState<OrderDto | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<ApiSuccessResponse<OrderDto[]>>('/collector/orders');
      setOrders(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat manifest penjemputan'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  async function handleStartTrip(order: OrderDto) {
    setStartingId(order.id);
    try {
      await api.patch(`/collector/orders/${order.id}/on-the-way`);
      toast.success(`Status ${order.bookingCode} diperbarui ke Menuju Lokasi`);
      await loadTasks();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memperbarui status perjalanan'));
    } finally {
      setStartingId(null);
    }
  }

  const metrics = useMemo(() => {
    let activeCount = 0;
    let completedCount = 0;
    let totalWeighedKg = 0;

    for (const order of orders) {
      if (order.status === 'ASSIGNED' || order.status === 'ON_THE_WAY') {
        activeCount += 1;
      } else if (order.status === 'COMPLETED') {
        completedCount += 1;
        totalWeighedKg += order.totalActualWeightKg ?? order.totalEstimatedWeightKg;
      }
    }

    return { activeCount, completedCount, totalWeighedKg };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== 'ALL' && order.status !== statusFilter) return false;
      if (!q) return true;
      return (
        order.bookingCode.toLowerCase().includes(q) ||
        order.user.fullName.toLowerCase().includes(q) ||
        (order.pickupAddress ?? '').toLowerCase().includes(q)
      );
    });
  }, [orders, searchQuery, statusFilter]);

  const activeOrders = useMemo(
    () => filteredOrders.filter((o) => o.status === 'ASSIGNED' || o.status === 'ON_THE_WAY'),
    [filteredOrders]
  );

  const completedOrders = useMemo(
    () => filteredOrders.filter((o) => o.status === 'COMPLETED'),
    [filteredOrders]
  );

  const hasActiveFilter = searchQuery.trim().length > 0 || statusFilter !== 'ALL';

  function resetFilters() {
    setSearchQuery('');
    setStatusFilter('ALL');
  }

  return (
    <div className="space-y-6">
      {/* Editorial Shift Header + Inline KPIs + Drop-Off CTA */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-medium text-muted-foreground">
            Manifest lapangan · Kota Bandung
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Rute Penjemputan Hari Ini
          </h1>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
          <div className="grid grid-cols-3 gap-4 sm:flex sm:items-center sm:gap-6">
            <div>
              <p className="text-xs text-muted-foreground">Tugas Aktif</p>
              <p className="mt-0.5 font-display text-2xl font-bold tabular-nums text-foreground">
                {metrics.activeCount}
              </p>
            </div>
            <div className="hidden h-8 w-px bg-border sm:block" aria-hidden="true" />
            <div>
              <p className="text-xs text-muted-foreground">Selesai</p>
              <p className="mt-0.5 font-display text-2xl font-bold tabular-nums text-[#155E63]">
                {metrics.completedCount}
              </p>
            </div>
            <div className="hidden h-8 w-px bg-border sm:block" aria-hidden="true" />
            <div>
              <p className="text-xs text-muted-foreground">Ditimbang</p>
              <p className="mt-0.5 font-display text-2xl font-bold tabular-nums text-foreground">
                {formatKg(metrics.totalWeighedKg, 1)}
              </p>
            </div>
          </div>

          <Button
            asChild
            size="lg"
            className="min-h-[48px] w-full rounded-full bg-[#18181B] px-5 text-white hover:bg-[#27272A] sm:w-auto"
          >
            <Link to="/collector/dropoff">
              <QrCode className="h-4 w-4" aria-hidden="true" />
              <span>Verifikasi Drop-Off</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* Concentric Pill Filter Toolbar */}
      <div className="flex flex-col gap-2 rounded-[24px] border border-border bg-white p-2 lg:flex-row lg:items-center lg:rounded-full">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari kode ECO-XXXX, nama warga, atau alamat..."
            aria-label="Cari tugas penjemputan"
            className="h-11 w-full rounded-full border border-transparent bg-[#F6F5F2] pl-10 pr-10 text-sm text-foreground placeholder:text-muted-foreground transition-colors focus:border-[#18181B] focus:bg-white focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Hapus pencarian"
              className="absolute right-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-[#E8E6E1] hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="w-full sm:w-48">
            <SelectDropdown
              value={statusFilter}
              onChange={setStatusFilter}
              options={STATUS_FILTER_OPTIONS}
              placeholder="Semua Status"
              shape="pill"
            />
          </div>

          {hasActiveFilter && (
            <Button
              type="button"
              variant="outline"
              onClick={resetFilters}
              className="h-11 shrink-0 rounded-full px-4 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </Button>
          )}
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2" aria-busy="true">
          <Skeleton className="h-64 rounded-[30px]" />
          <Skeleton className="h-64 rounded-[30px]" />
          <Skeleton className="h-52 rounded-[30px]" />
          <Skeleton className="h-52 rounded-[30px]" />
        </div>
      ) : orders.length === 0 ? (
        <div className="ios-card border border-border bg-white p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F6F5F2]">
            <Truck className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-lg font-semibold text-foreground">
            Belum ada tugas penjemputan
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
            Tugas penjemputan yang ditugaskan Admin akan muncul otomatis di manifest ini. Anda tetap bisa memverifikasi setor mandiri warga di Drop-Point.
          </p>
          <div className="mt-5 flex justify-center">
            <Button asChild variant="outline" className="min-h-[44px] rounded-full px-5">
              <Link to="/collector/dropoff">
                <QrCode className="h-4 w-4" aria-hidden="true" />
                <span>Buka Verifikasi Drop-Off</span>
              </Link>
            </Button>
          </div>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="ios-card border border-border bg-white p-10 text-center">
          <h2 className="font-display text-base font-semibold text-foreground">
            Tidak ada tugas yang cocok dengan filter
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Ubah kata kunci pencarian atau reset filter status untuk melihat seluruh manifest.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={resetFilters}
            className="mt-4 min-h-[44px] rounded-full px-5"
          >
            Reset Filter
          </Button>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Active Pickup Queue */}
          {activeOrders.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <h2 className="font-display text-lg font-bold tracking-tight text-foreground">
                    Tugas Aktif
                  </h2>
                  <span className="rounded-full bg-[#18181B] px-2.5 py-0.5 text-xs font-semibold tabular-nums text-white">
                    {activeOrders.length}
                  </span>
                </div>
                <p className="hidden text-xs text-muted-foreground sm:block">
                  Prioritaskan order berstatus Menuju Lokasi
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {activeOrders.map((order) => {
                  const isOnTheWay = order.status === 'ON_THE_WAY';
                  const mapsUrl =
                    order.pickupLat !== null && order.pickupLng !== null
                      ? `https://www.google.com/maps/search/?api=1&query=${order.pickupLat},${order.pickupLng}`
                      : null;

                  return (
                    <article
                      key={order.id}
                      className={cn(
                        'ios-card flex flex-col justify-between border bg-white p-6 transition-colors',
                        isOnTheWay ? 'border-[1.5px] border-[#18181B]' : 'border-border'
                      )}
                    >
                      <div className="space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="code-mono rounded-full border border-border bg-[#F6F5F2] px-3 py-1 text-xs font-semibold text-foreground">
                            {order.bookingCode}
                          </span>
                          <OrderStatusBadge status={order.status} />
                        </div>

                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h3 className="font-display text-lg font-bold text-foreground">
                              {order.user.fullName}
                            </h3>
                            <a
                              href={`tel:${order.user.phone}`}
                              className="mt-0.5 inline-flex items-center gap-1.5 text-xs font-medium tabular-nums text-muted-foreground transition-colors hover:text-foreground"
                            >
                              <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{order.user.phone}</span>
                            </a>
                          </div>
                          <div className="text-right">
                            <p className="text-[11px] text-muted-foreground">Estimasi</p>
                            <p className="font-display text-sm font-bold tabular-nums text-foreground">
                              {formatKg(order.totalEstimatedWeightKg, 1)}
                            </p>
                          </div>
                        </div>

                        <div className="space-y-2 text-sm text-foreground/85">
                          <p className="flex items-start gap-2.5">
                            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#155E63]" aria-hidden="true" />
                            <span className="leading-snug">{order.pickupAddress}</span>
                          </p>
                          <p className="flex items-center gap-2.5 text-xs text-muted-foreground">
                            <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span className="tabular-nums">
                              {new Date(order.scheduledDate).toLocaleDateString('id-ID', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })}{' '}
                              · {TIME_SLOT_LABELS[order.timeSlot]}
                            </span>
                          </p>
                          {order.userNotes && (
                            <p className="ios-subcard bg-[#F6F5F2] px-3.5 py-2.5 text-xs text-foreground">
                              <span className="font-semibold">Catatan warga:</span> {order.userNotes}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {order.items.map((item) => (
                            <span
                              key={item.id}
                              className="rounded-full bg-[#F6F5F2] px-3 py-1 text-xs font-medium text-foreground/85"
                            >
                              {item.wasteCategory.name} ({formatKg(item.actualWeightKg ?? item.estimatedWeightKg, 1)})
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Field Action Buttons (min 48px touch target) */}
                      <div className="mt-5 flex flex-col gap-2 border-t border-border pt-4 sm:flex-row">
                        {mapsUrl && (
                          <Button
                            asChild
                            variant="outline"
                            size="lg"
                            className="min-h-[48px] flex-1 rounded-full"
                          >
                            <a href={mapsUrl} target="_blank" rel="noopener noreferrer">
                              <Navigation className="h-4 w-4 text-[#155E63]" aria-hidden="true" />
                              <span>Google Maps</span>
                              <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                            </a>
                          </Button>
                        )}

                        {order.status === 'ASSIGNED' && (
                          <Button
                            size="lg"
                            className="min-h-[48px] flex-1 rounded-full bg-[#18181B] text-white hover:bg-[#27272A]"
                            disabled={startingId === order.id}
                            onClick={() => void handleStartTrip(order)}
                          >
                            {startingId === order.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            ) : (
                              <Truck className="h-4 w-4" aria-hidden="true" />
                            )}
                            <span>Mulai Jalan</span>
                          </Button>
                        )}

                        {order.status === 'ON_THE_WAY' && (
                          <Button
                            size="lg"
                            className="min-h-[48px] flex-1 rounded-full bg-[#155E63] text-white hover:bg-[#114C50]"
                            onClick={() => setWeighTarget(order)}
                          >
                            <Scale className="h-4 w-4" aria-hidden="true" />
                            <span>Timbang &amp; Selesaikan</span>
                          </Button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {/* Completed Manifest History */}
          {completedOrders.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <h2 className="font-display text-lg font-bold tracking-tight text-foreground">
                    Riwayat Selesai Ditimbang
                  </h2>
                  <span className="rounded-full border border-border bg-white px-2.5 py-0.5 text-xs font-semibold tabular-nums text-muted-foreground">
                    {completedOrders.length}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {completedOrders.map((order) => (
                  <article
                    key={order.id}
                    className="ios-card flex flex-col justify-between border border-border bg-white p-6"
                  >
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="code-mono rounded-full border border-border bg-[#F6F5F2] px-3 py-1 text-xs font-semibold text-foreground">
                          {order.bookingCode}
                        </span>
                        <OrderStatusBadge status={order.status} />
                      </div>

                      <div>
                        <h3 className="font-display text-base font-bold text-foreground">
                          {order.user.fullName}
                        </h3>
                        <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
                          {order.user.phone}
                        </p>
                      </div>

                      <div className="space-y-1.5 text-sm text-foreground/85">
                        <p className="flex items-start gap-2">
                          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                          <span className="leading-snug">{order.pickupAddress}</span>
                        </p>
                        <p className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span className="tabular-nums">
                            {new Date(order.scheduledDate).toLocaleDateString('id-ID', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}{' '}
                            · {TIME_SLOT_LABELS[order.timeSlot]}
                          </span>
                        </p>
                        {order.userNotes && (
                          <p className="ios-subcard bg-[#F6F5F2] px-3.5 py-2 text-xs text-muted-foreground">
                            Catatan warga: {order.userNotes}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {order.items.map((item) => (
                          <span
                            key={item.id}
                            className="rounded-full bg-[#F6F5F2] px-3 py-1 text-xs font-medium text-foreground/80"
                          >
                            {item.wasteCategory.name} ({formatKg(item.actualWeightKg ?? item.estimatedWeightKg, 1)})
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="ios-subcard mt-4 flex items-center justify-between gap-3 bg-[#F6F5F2] px-4 py-3 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-medium text-muted-foreground">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#155E63]" aria-hidden="true" />
                        <span>Berat aktual {formatKg(order.totalActualWeightKg ?? order.totalEstimatedWeightKg, 1)}</span>
                      </span>
                      <span className="font-display font-bold tabular-nums text-[#155E63]">
                        +{formatPoints(order.totalPointsEarned ?? 0)}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {weighTarget && (
        <WeighingVerificationModal
          order={weighTarget}
          onClose={() => setWeighTarget(null)}
          onCompleted={() => {
            setWeighTarget(null);
            void loadTasks();
          }}
        />
      )}
    </div>
  );
}
