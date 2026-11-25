import { FormEvent, useState } from 'react';
import { Loader2, MapPin, QrCode, Scale, Search } from 'lucide-react';
import { toast } from 'sonner';
import { OrderStatusBadge } from '@/components/shared/OrderStatusBadge';
import { WeighingVerificationModal } from '@/components/shared/WeighingVerificationModal';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api, getApiErrorMessage } from '@/lib/api';
import { formatKg } from '@/lib/utils';
import { ApiSuccessResponse } from '@/types/auth';
import { OrderDto } from '@/types/order';

export function CollectorDropOffPage() {
  const [bookingCode, setBookingCode] = useState('');
  const [searching, setSearching] = useState(false);
  const [foundOrder, setFoundOrder] = useState<OrderDto | null>(null);
  const [weighOpen, setWeighOpen] = useState(false);

  async function handleLookup(e: FormEvent) {
    e.preventDefault();
    const cleaned = bookingCode.trim().toUpperCase();
    if (cleaned.length < 4) {
      toast.error('Masukkan kode booking seperti ECO-8492');
      return;
    }

    setSearching(true);
    setFoundOrder(null);
    try {
      const res = await api.get<ApiSuccessResponse<OrderDto>>(
        `/collector/dropoff/${encodeURIComponent(cleaned)}`
      );
      setFoundOrder(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, `Kode ${cleaned} tidak ditemukan`));
    } finally {
      setSearching(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
          Verifikasi Setor Mandiri (Self Drop-Off)
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Masukkan kode booking dari layar warga atau hasil pindai QR Code untuk menimbang dan menyelesaikan setor mandiri.
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <QrCode className="h-4 w-4 text-primary" aria-hidden="true" />
            <CardTitle>Cari Kode Booking</CardTitle>
          </div>
          <CardDescription>Contoh akun demo siap uji: ECO-8492</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleLookup} className="flex flex-col gap-3 sm:flex-row">
            <div className="flex-1">
              <Label htmlFor="dropoff-code" className="sr-only">
                Kode Booking
              </Label>
              <Input
                id="dropoff-code"
                value={bookingCode}
                onChange={(e) => setBookingCode(e.target.value.toUpperCase())}
                placeholder="ECO-8492"
                className="tabular-data h-12 text-lg font-semibold uppercase tracking-wider"
              />
            </div>
            <Button type="submit" size="lg" disabled={searching}>
              {searching ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Search className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Cari Order</span>
            </Button>
          </form>
        </CardContent>
      </Card>

      {foundOrder && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <span className="tabular-data text-lg font-bold text-primary">{foundOrder.bookingCode}</span>
              <OrderStatusBadge status={foundOrder.status} />
            </div>
            <CardTitle>{foundOrder.user.fullName}</CardTitle>
            <CardDescription className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{foundOrder.dropPoint?.name}</span>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="divide-y divide-border rounded-xl border border-border">
              {foundOrder.items.map((item) => (
                <div key={item.id} className="flex items-center justify-between px-3.5 py-2.5 text-sm">
                  <span className="font-medium text-foreground">{item.wasteCategory.name}</span>
                  <span className="tabular-data text-muted-foreground">
                    Estimasi {formatKg(item.estimatedWeightKg, 2)}
                  </span>
                </div>
              ))}
            </div>

            {foundOrder.status === 'PENDING' ? (
              <Button size="lg" className="w-full" onClick={() => setWeighOpen(true)}>
                <Scale className="h-4 w-4" aria-hidden="true" />
                <span>Input Timbangan &amp; Selesaikan</span>
              </Button>
            ) : (
              <p className="rounded-xl bg-muted p-3 text-center text-xs text-muted-foreground">
                Order ini berstatus <strong>{foundOrder.status}</strong> dan tidak dapat diverifikasi ulang.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {foundOrder && weighOpen && (
        <WeighingVerificationModal
          order={foundOrder}
          onClose={() => setWeighOpen(false)}
          onCompleted={() => {
            setWeighOpen(false);
            setFoundOrder(null);
            setBookingCode('');
          }}
        />
      )}
    </div>
  );
}
