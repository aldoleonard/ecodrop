import { useCallback, useEffect, useState } from 'react';
import {
  Calendar,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  QrCode,
  Scale,
  Truck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { OrderStatusBadge } from '@/components/shared/OrderStatusBadge';
import { WeighingVerificationModal } from '@/components/shared/WeighingVerificationModal';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { cn, formatKg } from '@/lib/utils';
import { ApiSuccessResponse } from '@/types/auth';
import { OrderDto, TIME_SLOT_LABELS } from '@/types/order';

export function CollectorTasksPage() {
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [startingId, setStartingId] = useState<string | null>(null);
  const [weighTarget, setWeighTarget] = useState<OrderDto | null>(null);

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

  const activeCount = orders.filter((o) => o.status === 'ASSIGNED' || o.status === 'ON_THE_WAY').length;
  const completedCount = orders.filter((o) => o.status === 'COMPLETED').length;

  return (
    <div className="space-y-6">
      {/* Editorial Shift Header + Inline KPIs + Dark Obsidian CTA */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
            Manifest Lapangan Bandung
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Rute Penjemputan Hari Ini
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-6">
          <div className="flex items-center gap-6">
            <div>
              <p className="text-xs text-muted-foreground">Tugas Aktif</p>
              <p className="tabular-data mt-0.5 font-display text-2xl font-bold text-primary">
                {activeCount}
              </p>
            </div>
            <div className="h-8 w-px bg-border" aria-hidden="true" />
            <div>
              <p className="text-xs text-muted-foreground">Selesai Ditimbang</p>
              <p className="tabular-data mt-0.5 font-display text-2xl font-bold text-[#0B7285]">
                {completedCount}
              </p>
            </div>
          </div>

          <Button
            asChild
            size="lg"
            className="min-h-[48px] rounded-full bg-[#14171F] px-5 text-white hover:bg-[#1E2330]"
          >
            <Link to="/collector/dropoff">
              <QrCode className="h-4 w-4" aria-hidden="true" />
              <span>Verifikasi Self Drop-Off</span>
            </Link>
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3" aria-busy="true">
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-44 rounded-2xl" />
        </div>
      ) : orders.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <Truck className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden="true" />
            <h2 className="mt-3 font-display text-base font-semibold text-foreground">
              Belum ada tugas penjemputan
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Tugas penjemputan yang ditugaskan Admin akan muncul otomatis di manifest ini.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {orders.map((order) => {
            const isOnTheWay = order.status === 'ON_THE_WAY';
            const mapsUrl =
              order.pickupLat !== null && order.pickupLng !== null
                ? `https://www.google.com/maps/search/?api=1&query=${order.pickupLat},${order.pickupLng}`
                : null;

            return (
              <Card
                key={order.id}
                className={cn(
                  isOnTheWay && 'border-2 border-[#4338CA]',
                  order.status === 'COMPLETED' && 'opacity-75'
                )}
              >
                <CardContent className="space-y-3.5 p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="tabular-data rounded-md border border-border bg-muted px-2.5 py-1 text-xs font-bold text-foreground">
                      {order.bookingCode}
                    </span>
                    <OrderStatusBadge status={order.status} />
                  </div>

                  <div>
                    <h2 className="font-display text-base font-bold text-foreground">
                      {order.user.fullName}
                    </h2>
                    <p className="tabular-data text-xs text-muted-foreground">{order.user.phone}</p>
                  </div>

                  <div className="space-y-1.5 text-sm text-slate-700">
                    <p className="flex items-start gap-2">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      <span>{order.pickupAddress}</span>
                    </p>
                    <p className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="tabular-data">
                        {new Date(order.scheduledDate).toLocaleDateString('id-ID')} •{' '}
                        {TIME_SLOT_LABELS[order.timeSlot]}
                      </span>
                    </p>
                    {order.userNotes && (
                      <p className="rounded-lg bg-muted/70 px-3 py-2 text-xs text-foreground">
                        Catatan warga: {order.userNotes}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {order.items.map((item) => (
                      <span
                        key={item.id}
                        className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-slate-700"
                      >
                        {item.wasteCategory.name} ({formatKg(item.actualWeightKg ?? item.estimatedWeightKg, 1)})
                      </span>
                    ))}
                  </div>

                  {/* Field Action Buttons (min 48px height) */}
                  <div className="flex flex-col gap-2 pt-2">
                    {mapsUrl && order.status !== 'COMPLETED' && (
                      <Button asChild variant="outline" size="lg" className="w-full">
                        <a href={mapsUrl} target="_blank" rel="noopener noreferrer">
                          <Navigation className="h-4 w-4 text-primary" aria-hidden="true" />
                          <span>Buka di Google Maps</span>
                          <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                        </a>
                      </Button>
                    )}

                    {order.status === 'ASSIGNED' && (
                      <Button
                        size="lg"
                        className="w-full"
                        disabled={startingId === order.id}
                        onClick={() => void handleStartTrip(order)}
                      >
                        {startingId === order.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Truck className="h-4 w-4" aria-hidden="true" />
                        )}
                        <span>Mulai Jalan (ON_THE_WAY)</span>
                      </Button>
                    )}

                    {order.status === 'ON_THE_WAY' && (
                      <Button
                        size="lg"
                        variant="secondary"
                        className="w-full"
                        onClick={() => setWeighTarget(order)}
                      >
                        <Scale className="h-4 w-4" aria-hidden="true" />
                        <span>Timbang &amp; Selesaikan</span>
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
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
