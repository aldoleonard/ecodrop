import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Calendar, ClipboardList, MapPin, Plus, QrCode, Truck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { OrderStatusBadge } from '@/components/shared/OrderStatusBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { SelectDropdown } from '@/components/ui/select-dropdown';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { formatKg, formatPoints } from '@/lib/utils';
import { useRealtimeStore } from '@/stores/realtime.store';
import { ApiSuccessResponse } from '@/types/auth';
import { OrderDto, OrderMode, OrderStatus, TIME_SLOT_LABELS } from '@/types/order';

export function UserOrdersPage() {
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'' | OrderStatus>('');
  const [modeFilter, setModeFilter] = useState<'' | OrderMode>('');
  const lastOrderEventAt = useRealtimeStore((s) => s.lastOrderEventAt);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (statusFilter) params.status = statusFilter;
      if (modeFilter) params.mode = modeFilter;
      const res = await api.get<ApiSuccessResponse<OrderDto[]>>('/orders/my', { params });
      setOrders(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat riwayat pesanan'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, modeFilter]);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders, lastOrderEventAt]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Riwayat Pesanan Saya
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Pantau progres penjemputan, kode QR setor mandiri, dan hasil timbangan aktual Anda.
          </p>
        </div>
        <Button asChild>
          <Link to="/orders/new">
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Buat Booking</span>
          </Link>
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-[24px] border border-border bg-card p-3.5">
        <SelectDropdown
          value={statusFilter}
          onChange={(v) => setStatusFilter(v as '' | OrderStatus)}
          ariaLabel="Filter status pesanan"
          shape="pill"
          className="w-full sm:w-52"
          options={[
            { value: '', label: 'Semua Status' },
            { value: 'PENDING', label: 'Menunggu' },
            { value: 'ASSIGNED', label: 'Kurir Ditugaskan' },
            { value: 'ON_THE_WAY', label: 'Menuju Lokasi' },
            { value: 'COMPLETED', label: 'Selesai' },
            { value: 'CANCELLED', label: 'Dibatalkan' },
          ]}
        />

        <SelectDropdown
          value={modeFilter}
          onChange={(v) => setModeFilter(v as '' | OrderMode)}
          ariaLabel="Filter mode pesanan"
          shape="pill"
          className="w-full sm:w-60"
          options={[
            { value: '', label: 'Semua Mode' },
            { value: 'PICKUP', label: 'Jemput Rumah (PICKUP)' },
            { value: 'SELF_DROPOFF', label: 'Setor Mandiri (SELF_DROPOFF)' },
          ]}
        />
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2" aria-busy="true">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-44 rounded-2xl" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center py-12 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
              <ClipboardList className="h-6 w-6" aria-hidden="true" />
            </span>
            <h2 className="mt-3 font-display text-base font-semibold text-foreground">
              Belum ada pesanan setor limbah
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Buat pesanan jemput rumah atau setor mandiri untuk mulai mengumpulkan Eco-Points.
            </p>
            <Button asChild className="mt-4">
              <Link to="/orders/new">Buat Booking Pertama</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {orders.map((order) => (
            <Card key={order.id} className="transition-colors hover:border-input">
              <CardContent className="flex h-full flex-col justify-between gap-4 p-5">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="tabular-data rounded-md border border-border bg-muted px-2 py-0.5 text-xs font-bold text-foreground">
                        {order.bookingCode}
                      </span>
                      <Badge variant="neutral">
                        {order.mode === 'PICKUP' ? (
                          <>
                            <Truck className="h-3 w-3" aria-hidden="true" />
                            <span>Pickup</span>
                          </>
                        ) : (
                          <>
                            <QrCode className="h-3 w-3" aria-hidden="true" />
                            <span>Self Drop-Off</span>
                          </>
                        )}
                      </Badge>
                    </div>
                    <OrderStatusBadge status={order.status} />
                  </div>

                  <div className="space-y-1 text-xs text-muted-foreground">
                    <p className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="tabular-data">
                        {new Date(order.scheduledDate).toLocaleDateString('id-ID')} •{' '}
                        {TIME_SLOT_LABELS[order.timeSlot]}
                      </span>
                    </p>
                    <p className="flex items-start gap-1.5">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="line-clamp-1">
                        {order.mode === 'PICKUP' ? order.pickupAddress : order.dropPoint?.name}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {order.items.map((item) => (
                      <span
                        key={item.id}
                        className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-slate-700"
                      >
                        {item.wasteCategory.name} ({formatKg(item.actualWeightKg ?? item.estimatedWeightKg, 1)})
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-border pt-3">
                  <div>
                    {order.status === 'COMPLETED' && order.totalPointsEarned !== null ? (
                      <span className="tabular-data text-sm font-bold text-accent-ink">
                        +{formatPoints(order.totalPointsEarned)}
                      </span>
                    ) : (
                      <span className="tabular-data text-xs text-muted-foreground">
                        Estimasi {formatKg(order.totalEstimatedWeightKg, 1)}
                      </span>
                    )}
                  </div>
                  <Button asChild variant="outline" size="sm">
                    <Link to={`/orders/${order.id}`}>
                      <span>Detail &amp; Timeline</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
