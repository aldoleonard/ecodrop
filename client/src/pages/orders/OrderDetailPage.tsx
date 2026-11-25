import { useCallback, useEffect, useState } from 'react';
import {
  AlertOctagon,
  ArrowLeft,
  Calendar,
  Camera,
  Loader2,
  MapPin,
  Truck,
  XCircle,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { OrderStatusBadge } from '@/components/shared/OrderStatusBadge';
import { OrderTimelineStepper } from '@/components/shared/OrderTimelineStepper';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { formatKg, formatPoints } from '@/lib/utils';
import { useRealtimeStore } from '@/stores/realtime.store';
import { ApiSuccessResponse } from '@/types/auth';
import { OrderDto, TIME_SLOT_LABELS } from '@/types/order';

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');

export function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<OrderDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const lastOrderEventAt = useRealtimeStore((s) => s.lastOrderEventAt);

  const loadOrder = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await api.get<ApiSuccessResponse<OrderDto>>(`/orders/${id}`);
      setOrder(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat detail pesanan'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadOrder();
  }, [loadOrder, lastOrderEventAt]);

  async function handleCancel() {
    if (!order) return;
    if (!window.confirm(`Batalkan pesanan ${order.bookingCode}?`)) return;
    setCancelling(true);
    try {
      const res = await api.patch<ApiSuccessResponse<OrderDto>>(`/orders/${order.id}/cancel`);
      setOrder(res.data.data);
      toast.success('Pesanan berhasil dibatalkan');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal membatalkan pesanan'));
    } finally {
      setCancelling(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-12 w-64 rounded-xl" />
        <Skeleton className="h-44 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  if (!order) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <p className="text-sm text-muted-foreground">Pesanan tidak ditemukan.</p>
          <Button asChild variant="outline" size="sm" className="mt-4">
            <Link to="/orders">Kembali ke Riwayat</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button asChild variant="outline" size="icon" aria-label="Kembali">
            <Link to="/orders">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="tabular-data font-display text-2xl font-bold text-foreground">
                {order.bookingCode}
              </h1>
              <OrderStatusBadge status={order.status} />
              <Badge variant="neutral">{order.mode === 'PICKUP' ? 'Jemput Rumah' : 'Setor Mandiri'}</Badge>
            </div>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="tabular-data">
                {new Date(order.scheduledDate).toLocaleDateString('id-ID')} • {TIME_SLOT_LABELS[order.timeSlot]}
              </span>
            </p>
          </div>
        </div>

        {order.status === 'PENDING' && (
          <Button variant="destructive" size="sm" onClick={handleCancel} disabled={cancelling}>
            {cancelling ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <XCircle className="h-4 w-4" aria-hidden="true" />
            )}
            <span>Batalkan Pesanan</span>
          </Button>
        )}
      </div>

      {/* Discrepancy / Collector Notes Banner */}
      {order.collectorNotes && (
        <div className="rounded-2xl border border-rose-300 border-l-4 border-l-destructive bg-[#FFF1F2] p-4 text-sm text-destructive-ink">
          <div className="flex items-start gap-2.5">
            <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
            <div>
              <p className="font-semibold">Catatan Verifikasi Timbangan Kurir</p>
              <p className="mt-0.5">{order.collectorNotes}</p>
            </div>
          </div>
        </div>
      )}

      {/* Timeline Stepper */}
      <Card>
        <CardHeader>
          <CardTitle>Timeline Progres Pesanan</CardTitle>
          <CardDescription>Setiap perubahan status tercatat permanen pada OrderStatusHistory.</CardDescription>
        </CardHeader>
        <CardContent>
          <OrderTimelineStepper
            mode={order.mode}
            status={order.status}
            histories={order.statusHistories}
          />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Items comparison */}
        <Card className={order.mode === 'SELF_DROPOFF' ? 'lg:col-span-8' : 'lg:col-span-12'}>
          <CardHeader>
            <CardTitle>Rincian Limbah: Estimasi vs Berat Aktual</CardTitle>
            <CardDescription>
              Perhitungan poin menggunakan tarif snapshot saat pesanan dibuat.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-3.5 py-2.5">Kategori</th>
                    <th className="px-3.5 py-2.5 text-right">Estimasi</th>
                    <th className="px-3.5 py-2.5 text-right">Aktual</th>
                    <th className="px-3.5 py-2.5 text-right">Tarif Snapshot</th>
                    <th className="px-3.5 py-2.5 text-right">Poin Final</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {order.items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-3.5 py-2.5 font-medium text-foreground">
                        {item.wasteCategory.name}
                      </td>
                      <td className="tabular-data px-3.5 py-2.5 text-right text-muted-foreground">
                        {formatKg(item.estimatedWeightKg, 2)}
                      </td>
                      <td className="tabular-data px-3.5 py-2.5 text-right font-semibold text-foreground">
                        {item.actualWeightKg !== null ? formatKg(item.actualWeightKg, 2) : '—'}
                      </td>
                      <td className="tabular-data px-3.5 py-2.5 text-right text-muted-foreground">
                        {item.pointsPerKgSnapshot} PTS/kg
                      </td>
                      <td className="tabular-data px-3.5 py-2.5 text-right font-semibold text-accent-ink">
                        {item.pointsAwarded !== null ? formatPoints(item.pointsAwarded) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-muted/50 p-4 sm:grid-cols-3">
              <div>
                <p className="text-xs text-muted-foreground">Lokasi / Drop-Point</p>
                <p className="mt-0.5 flex items-start gap-1.5 text-sm font-medium text-foreground">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>{order.mode === 'PICKUP' ? order.pickupAddress : order.dropPoint?.name}</span>
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Kurir / Petugas</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-sm font-medium text-foreground">
                  <Truck className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>{order.collector ? order.collector.fullName : 'Belum ditugaskan'}</span>
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Total Insentif &amp; Dampak</p>
                <p className="tabular-data mt-0.5 text-sm font-bold text-accent-ink">
                  {order.totalPointsEarned !== null ? formatPoints(order.totalPointsEarned) : 'Menunggu timbang'}
                  {order.totalCo2SavedKg !== null && (
                    <span className="ml-2 font-medium text-[#0E7490]">
                      ({order.totalCo2SavedKg.toFixed(2)} kg CO₂e)
                    </span>
                  )}
                </p>
              </div>
            </div>

            {order.proofImageUrl && (
              <div className="space-y-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Foto Bukti Timbangan</span>
                </p>
                <img
                  src={`${API_ORIGIN}${order.proofImageUrl}`}
                  alt={`Bukti timbangan ${order.bookingCode}`}
                  className="max-h-72 rounded-xl border border-border object-cover"
                />
              </div>
            )}
          </CardContent>
        </Card>

        {/* QR Code Card for SELF_DROPOFF */}
        {order.mode === 'SELF_DROPOFF' && (
          <Card className="lg:col-span-4">
            <CardHeader>
              <CardTitle>QR Code Setor Mandiri</CardTitle>
              <CardDescription>Tunjukkan ke petugas di {order.dropPoint?.name}.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col items-center space-y-3">
              <div className="rounded-2xl border border-border bg-white p-4">
                <QRCodeSVG value={order.bookingCode} size={172} fgColor="#0F172A" />
              </div>
              <p className="tabular-data text-xl font-bold tracking-wider text-primary">
                {order.bookingCode}
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
