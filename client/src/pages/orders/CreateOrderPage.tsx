import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  Loader2,
  MapPin,
  Plus,
  QrCode,
  Trash2,
  Truck,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { CoordinatePickerMap } from '@/components/shared/CoordinatePickerMap';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api, getApiErrorMessage } from '@/lib/api';
import { cn, formatKg, formatPoints } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { ApiSuccessResponse } from '@/types/auth';
import { OrderDto, OrderMode, TIME_SLOT_LABELS, TimeSlot } from '@/types/order';
import { DropPoint, WasteCategory } from '@/types/spatial';

interface DraftItem {
  wasteCategoryId: string;
  estimatedWeightKg: string;
}

export function CreateOrderPage() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedDropPointId = searchParams.get('dropPointId') ?? '';

  const [mode, setMode] = useState<OrderMode>(preselectedDropPointId ? 'SELF_DROPOFF' : 'PICKUP');
  const [categories, setCategories] = useState<WasteCategory[]>([]);
  const [dropPoints, setDropPoints] = useState<DropPoint[]>([]);
  const [loadingMaster, setLoadingMaster] = useState(true);

  const [dropPointId, setDropPointId] = useState(preselectedDropPointId);
  const [scheduledDate, setScheduledDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [timeSlot, setTimeSlot] = useState<TimeSlot>('MORNING');
  const [pickupAddress, setPickupAddress] = useState(user?.defaultAddress ?? '');
  const [pickupLat, setPickupLat] = useState<number | null>(user?.defaultLat ?? -6.2542);
  const [pickupLng, setPickupLng] = useState<number | null>(user?.defaultLng ?? 106.8178);
  const [userNotes, setUserNotes] = useState('');
  const [items, setItems] = useState<DraftItem[]>([{ wasteCategoryId: '', estimatedWeightKg: '2' }]);

  const [submitting, setSubmitting] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<OrderDto | null>(null);

  useEffect(() => {
    Promise.all([
      api.get<ApiSuccessResponse<WasteCategory[]>>('/waste-categories', {
        params: { activeOnly: 'true' },
      }),
      api.get<ApiSuccessResponse<DropPoint[]>>('/drop-points', {
        params: { openOnly: 'true' },
      }),
    ])
      .then(([catRes, dpRes]) => {
        setCategories(catRes.data.data);
        const availableDps = dpRes.data.data.filter((d) => d.capacityStatus !== 'FULL');
        setDropPoints(availableDps);
        if (catRes.data.data.length > 0) {
          setItems([{ wasteCategoryId: catRes.data.data[0].id, estimatedWeightKg: '2' }]);
        }
        if (preselectedDropPointId) {
          setDropPointId(preselectedDropPointId);
        } else if (availableDps.length > 0) {
          setDropPointId(availableDps[0].id);
        }
      })
      .catch(() => toast.error('Gagal memuat data kategori atau drop-point'))
      .finally(() => setLoadingMaster(false));
  }, [preselectedDropPointId]);

  const selectedDropPoint = useMemo(
    () => dropPoints.find((d) => d.id === dropPointId) ?? null,
    [dropPoints, dropPointId]
  );

  const availableCategories = useMemo(() => {
    if (mode === 'SELF_DROPOFF' && selectedDropPoint) {
      const accepted = new Set(selectedDropPoint.categories.map((c) => c.id));
      return categories.filter((c) => accepted.has(c.id));
    }
    return categories;
  }, [mode, selectedDropPoint, categories]);

  const estimate = useMemo(() => {
    const catMap = new Map(categories.map((c) => [c.id, c]));
    let totalKg = 0;
    let totalPts = 0;
    let totalCo2 = 0;

    for (const row of items) {
      const cat = catMap.get(row.wasteCategoryId);
      const w = Number(row.estimatedWeightKg);
      if (!cat || Number.isNaN(w) || w <= 0) continue;
      totalKg += w;
      totalPts += Math.round(w * cat.pointsPerKg);
      totalCo2 += w * cat.co2FactorPerKg;
    }

    return {
      totalKg: Math.round(totalKg * 100) / 100,
      totalPts,
      totalCo2: Math.round(totalCo2 * 100) / 100,
    };
  }, [items, categories]);

  function addItemRow() {
    const usedIds = new Set(items.map((i) => i.wasteCategoryId));
    const nextCat = availableCategories.find((c) => !usedIds.has(c.id));
    if (!nextCat) {
      toast.message('Semua kategori limbah yang tersedia sudah ditambahkan.');
      return;
    }
    setItems((prev) => [...prev, { wasteCategoryId: nextCat.id, estimatedWeightKg: '1' }]);
  }

  function removeItemRow(index: number) {
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    const parsedItems = items
      .map((i) => ({
        wasteCategoryId: i.wasteCategoryId,
        estimatedWeightKg: Number(i.estimatedWeightKg),
      }))
      .filter((i) => i.wasteCategoryId && i.estimatedWeightKg > 0);

    if (parsedItems.length === 0) {
      toast.error('Tambahkan minimal satu kategori limbah dengan berat valid (> 0 kg)');
      return;
    }

    const uniqueCats = new Set(parsedItems.map((i) => i.wasteCategoryId));
    if (uniqueCats.size !== parsedItems.length) {
      toast.error('Kategori limbah yang sama tidak boleh dipilih dua kali');
      return;
    }

    if (mode === 'PICKUP') {
      if (pickupAddress.trim().length < 5) {
        toast.error('Masukkan alamat penjemputan minimal 5 karakter');
        return;
      }
      if (pickupLat === null || pickupLng === null) {
        toast.error('Tentukan pin koordinat lokasi jemput di peta');
        return;
      }
    } else if (!dropPointId) {
      toast.error('Pilih drop-point tujuan setor mandiri');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post<ApiSuccessResponse<OrderDto>>('/orders', {
        mode,
        scheduledDate,
        timeSlot,
        ...(mode === 'PICKUP'
          ? {
              pickupAddress: pickupAddress.trim(),
              pickupLat,
              pickupLng,
              userNotes: userNotes.trim() || undefined,
            }
          : {
              dropPointId,
              userNotes: userNotes.trim() || undefined,
            }),
        items: parsedItems,
      });

      toast.success(`Pesanan ${res.data.data.bookingCode} berhasil dibuat`);
      if (res.data.data.mode === 'SELF_DROPOFF') {
        setCreatedOrder(res.data.data);
      } else {
        navigate(`/orders/${res.data.data.id}`, { replace: true });
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal membuat pesanan'));
    } finally {
      setSubmitting(false);
    }
  }

  if (createdOrder) {
    return (
      <div className="mx-auto max-w-lg space-y-5">
        <Card>
          <CardHeader className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-50 text-[#0E7490]">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <CardTitle className="mt-2 text-xl">Booking Setor Mandiri Siap</CardTitle>
            <CardDescription>
              Tunjukkan kode booking atau QR Code ini kepada petugas di{' '}
              <strong>{createdOrder.dropPoint?.name}</strong>.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center space-y-4">
            <div className="rounded-2xl border border-border bg-white p-4">
              <QRCodeSVG value={createdOrder.bookingCode} size={184} fgColor="#0F172A" />
            </div>

            <div className="rounded-xl border border-border bg-muted px-5 py-2.5 text-center">
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Kode Booking</p>
              <p className="tabular-data text-2xl font-bold tracking-wider text-primary">
                {createdOrder.bookingCode}
              </p>
            </div>

            <div className="flex w-full gap-2 pt-2">
              <Button asChild variant="outline" className="flex-1">
                <Link to="/orders">Daftar Pesanan</Link>
              </Button>
              <Button asChild className="flex-1">
                <Link to={`/orders/${createdOrder.id}`}>
                  <span>Lihat Detail Order</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
          Buat Pesanan Setor Limbah
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Pilih penjemputan kurir ke rumah atau antar langsung ke drop-point pilihan Anda.
        </p>
      </div>

      {/* Mode Switch */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setMode('PICKUP')}
          className={cn(
            'flex items-center gap-3 rounded-2xl border p-4 text-left transition-colors',
            mode === 'PICKUP'
              ? 'border-primary bg-primary-soft/60 ring-1 ring-primary'
              : 'border-border bg-card hover:bg-muted/40'
          )}
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Truck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="font-display text-sm font-bold text-foreground">Jemput di Rumah (PICKUP)</p>
            <p className="text-xs text-muted-foreground">Kurir menjemput dan menimbang langsung di alamat Anda</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMode('SELF_DROPOFF')}
          className={cn(
            'flex items-center gap-3 rounded-2xl border p-4 text-left transition-colors',
            mode === 'SELF_DROPOFF'
              ? 'border-primary bg-primary-soft/60 ring-1 ring-primary'
              : 'border-border bg-card hover:bg-muted/40'
          )}
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
            <QrCode className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="font-display text-sm font-bold text-foreground">Setor Mandiri (SELF_DROPOFF)</p>
            <p className="text-xs text-muted-foreground">Dapat kode booking &amp; QR untuk diverifikasi di drop-point</p>
          </div>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          {/* Location / DropPoint */}
          <Card>
            <CardHeader>
              <CardTitle>{mode === 'PICKUP' ? 'Lokasi & Jadwal Penjemputan' : 'Tujuan Drop-Point & Jadwal'}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {mode === 'SELF_DROPOFF' ? (
                <div className="space-y-1.5">
                  <Label htmlFor="order-dp">Drop-Point Tujuan</Label>
                  <select
                    id="order-dp"
                    value={dropPointId}
                    onChange={(e) => setDropPointId(e.target.value)}
                    disabled={loadingMaster}
                    className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {dropPoints.map((dp) => (
                      <option key={dp.id} value={dp.id}>
                        {dp.name} ({dp.occupancyPercent.toFixed(0)}% terisi) — {dp.operatingHours}
                      </option>
                    ))}
                  </select>
                  {selectedDropPoint && (
                    <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{selectedDropPoint.address}</span>
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="pickup-address">Alamat Penjemputan</Label>
                    <Input
                      id="pickup-address"
                      value={pickupAddress}
                      onChange={(e) => setPickupAddress(e.target.value)}
                      placeholder="Masukkan alamat lengkap penjemputan"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Pin Lokasi Penjemputan (klik peta untuk menggeser)</Label>
                    <CoordinatePickerMap
                      lat={pickupLat}
                      lng={pickupLng}
                      onChange={(lat, lng) => {
                        setPickupLat(lat);
                        setPickupLng(lng);
                      }}
                      heightClass="h-52"
                    />
                    {pickupLat !== null && pickupLng !== null && (
                      <p className="tabular-data text-xs text-muted-foreground">
                        Koordinat pin: {pickupLat.toFixed(5)}, {pickupLng.toFixed(5)}
                      </p>
                    )}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="order-date">Tanggal</Label>
                  <Input
                    id="order-date"
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="tabular-data"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="order-slot">Slot Waktu</Label>
                  <select
                    id="order-slot"
                    value={timeSlot}
                    onChange={(e) => setTimeSlot(e.target.value as TimeSlot)}
                    className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {(['MORNING', 'AFTERNOON', 'EVENING'] as TimeSlot[]).map((slot) => (
                      <option key={slot} value={slot}>
                        {TIME_SLOT_LABELS[slot]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="order-notes">Catatan Tambahan (Opsional)</Label>
                <Input
                  id="order-notes"
                  value={userNotes}
                  onChange={(e) => setUserNotes(e.target.value)}
                  placeholder="Misal: Karung berada di teras depan, hubungi saat tiba"
                />
              </div>
            </CardContent>
          </Card>

          {/* Multi-item waste selector */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Daftar Kategori Limbah</CardTitle>
                <CardDescription>Anda dapat memilih lebih dari satu jenis limbah dalam satu pesanan.</CardDescription>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={addItemRow}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tambah Item</span>
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {items.map((row, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-muted/40 p-3 sm:grid-cols-12 sm:items-end"
                >
                  <div className="space-y-1 sm:col-span-7">
                    <Label htmlFor={`item-cat-${idx}`} className="text-xs">
                      Kategori Limbah
                    </Label>
                    <select
                      id={`item-cat-${idx}`}
                      value={row.wasteCategoryId}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((it, i) => (i === idx ? { ...it, wasteCategoryId: e.target.value } : it))
                        )
                      }
                      className="h-10 w-full rounded-lg border border-input bg-card px-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="">Pilih kategori...</option>
                      {availableCategories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name} ({cat.pointsPerKg} PTS/kg)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1 sm:col-span-4">
                    <Label htmlFor={`item-kg-${idx}`} className="text-xs">
                      Estimasi Berat (kg)
                    </Label>
                    <Input
                      id={`item-kg-${idx}`}
                      type="number"
                      inputMode="decimal"
                      step="0.1"
                      min="0.1"
                      max="500"
                      className="tabular-data"
                      value={row.estimatedWeightKg}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((it, i) => (i === idx ? { ...it, estimatedWeightKg: e.target.value } : it))
                        )
                      }
                    />
                  </div>

                  <div className="flex justify-end sm:col-span-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={items.length <= 1}
                      onClick={() => removeItemRow(idx)}
                      aria-label="Hapus baris limbah"
                    >
                      <Trash2 className="h-4 w-4 text-destructive-ink" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Sticky Bento Instant Estimator */}
        <div className="lg:col-span-4">
          <Card className="lg:sticky lg:top-20">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Kalkulator Estimasi Instan</CardTitle>
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-soft text-accent">
                  <Calculator className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <CardDescription>
                Tarif akan di-snapshot saat pesanan dibuat. Poin final dihitung dari timbangan aktual.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2.5 rounded-xl border border-border bg-muted/50 p-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Estimasi Total Berat</span>
                  <span className="tabular-data font-semibold text-foreground">
                    {formatKg(estimate.totalKg, 2)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Estimasi Eco-Points</span>
                  <span className="tabular-data text-lg font-bold text-accent-ink">
                    {formatPoints(estimate.totalPts)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Estimasi Reduksi Emisi</span>
                  <span className="tabular-data font-semibold text-[#0E7490]">
                    {estimate.totalCo2.toFixed(2)} kg CO₂e
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Mode dipilih</span>
                <Badge variant="primary">{mode === 'PICKUP' ? 'Jemput Rumah' : 'Setor Mandiri'}</Badge>
              </div>

              <Button type="submit" size="lg" className="w-full" disabled={submitting || loadingMaster}>
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Mengirim Pesanan...</span>
                  </>
                ) : (
                  <span>{mode === 'PICKUP' ? 'Pesan Penjemputan' : 'Buat Booking & QR Code'}</span>
                )}
              </Button>
            </CardContent>
          </Card>
        </div>
      </form>
    </div>
  );
}
