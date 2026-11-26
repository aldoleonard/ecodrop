import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  CheckCircle2,
  Loader2,
  MapPin,
  Minus,
  Plus,
  QrCode,
  Trash2,
  Truck,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { CoordinatePickerMap } from '@/components/shared/CoordinatePickerMap';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DatePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SelectDropdown } from '@/components/ui/select-dropdown';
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
  const [pickupLat, setPickupLat] = useState<number | null>(user?.defaultLat ?? -6.8932);
  const [pickupLng, setPickupLng] = useState<number | null>(user?.defaultLng ?? 107.6152);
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
      <div className="mx-auto max-w-lg py-4">
        <Card>
          <CardHeader className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#E9F4F4] text-[#155E63]">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <CardTitle className="mt-3 text-xl">Booking Setor Mandiri Siap</CardTitle>
            <CardDescription>
              Tunjukkan kode booking atau QR Code ini kepada petugas di{' '}
              <strong className="text-foreground">{createdOrder.dropPoint?.name}</strong>.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center space-y-4">
            <div className="ios-subcard border border-border bg-white p-4">
              <QRCodeSVG value={createdOrder.bookingCode} size={184} fgColor="#18181B" />
            </div>

            <div className="flex items-center gap-2.5 rounded-full bg-muted px-4 py-2">
              <span className="text-xs text-muted-foreground">Kode booking</span>
              <span className="code-mono text-sm font-bold tracking-wider text-foreground">
                {createdOrder.bookingCode}
              </span>
            </div>

            <div className="grid w-full grid-cols-2 gap-2.5 pt-2">
              <Button asChild variant="outline" className="w-full">
                <Link to="/orders">Daftar Pesanan</Link>
              </Button>
              <Button asChild className="w-full">
                <Link to={`/orders/${createdOrder.id}`}>
                  <span>Lihat Detail</span>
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
    <div className="space-y-6">
      {/* Editorial Header with Back Button */}
      <div className="flex items-start gap-3.5">
        <Button asChild variant="outline" size="icon" aria-label="Kembali ke Pesanan" className="mt-1 shrink-0">
          <Link to="/orders">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
        <div>
          <p className="text-sm font-medium text-muted-foreground">Pesanan Baru · Kota Bandung</p>
          <h1 className="mt-0.5 font-display text-2xl font-bold tracking-tight text-foreground sm:text-[32px]">
            Buat Pesanan Setor Limbah
          </h1>
        </div>
      </div>

      {/* Mode Switcher (Smooth iOS cards with crisp solid active border, zero glow) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setMode('PICKUP')}
          className={cn(
            'ios-card flex items-center gap-4 bg-card p-5 text-left transition-colors duration-150',
            mode === 'PICKUP'
              ? 'border-[1.5px] border-primary'
              : 'border border-border hover:border-foreground/30'
          )}
        >
          <span
            className={cn(
              'flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors',
              mode === 'PICKUP' ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground'
            )}
          >
            <Truck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="font-display text-sm font-bold text-foreground sm:text-base">Jemput di Rumah</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Kurir menjemput dan menimbang langsung di alamat Anda
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMode('SELF_DROPOFF')}
          className={cn(
            'ios-card flex items-center gap-4 bg-card p-5 text-left transition-colors duration-150',
            mode === 'SELF_DROPOFF'
              ? 'border-[1.5px] border-primary'
              : 'border border-border hover:border-foreground/30'
          )}
        >
          <span
            className={cn(
              'flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors',
              mode === 'SELF_DROPOFF' ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground'
            )}
          >
            <QrCode className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="font-display text-sm font-bold text-foreground sm:text-base">Setor Mandiri</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Dapat kode booking &amp; QR untuk diverifikasi di drop-point
            </p>
          </div>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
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
                  <SelectDropdown
                    id="order-dp"
                    value={dropPointId}
                    onChange={setDropPointId}
                    disabled={loadingMaster}
                    shape="field"
                    className="w-full"
                    placeholder="Pilih drop-point tujuan..."
                    options={dropPoints.map((dp) => ({
                      value: dp.id,
                      label: `${dp.name} (${dp.occupancyPercent.toFixed(0)}% terisi)`,
                      description: dp.operatingHours,
                    }))}
                  />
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
                  <DatePicker
                    id="order-date"
                    value={scheduledDate}
                    onChange={setScheduledDate}
                    minDate={new Date().toISOString().slice(0, 10)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="order-slot">Slot Waktu</Label>
                  <SelectDropdown
                    id="order-slot"
                    value={timeSlot}
                    onChange={(v) => setTimeSlot(v as TimeSlot)}
                    shape="field"
                    className="w-full"
                    options={(['MORNING', 'AFTERNOON', 'EVENING'] as TimeSlot[]).map((slot) => ({
                      value: slot,
                      label: TIME_SLOT_LABELS[slot],
                    }))}
                  />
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
                  className="ios-subcard grid grid-cols-1 gap-3 border border-border bg-muted/45 p-4 sm:grid-cols-12 sm:items-end"
                >
                  <div className="space-y-1 sm:col-span-7">
                    <Label htmlFor={`item-cat-${idx}`} className="text-xs">
                      Kategori Limbah
                    </Label>
                    <SelectDropdown
                      id={`item-cat-${idx}`}
                      value={row.wasteCategoryId}
                      onChange={(val) =>
                        setItems((prev) =>
                          prev.map((it, i) => (i === idx ? { ...it, wasteCategoryId: val } : it))
                        )
                      }
                      shape="field"
                      className="w-full"
                      placeholder="Pilih kategori..."
                      options={[
                        { value: '', label: 'Pilih kategori...' },
                        ...availableCategories.map((cat) => ({
                          value: cat.id,
                          label: `${cat.name} (${cat.pointsPerKg} PTS/kg)`,
                        })),
                      ]}
                    />
                    {(() => {
                      const matched = availableCategories.find((c) => c.id === row.wasteCategoryId);
                      if (!matched) return null;
                      const lower = `${matched.slug} ${matched.name}`.toLowerCase();
                      const tip =
                        matched.description ||
                        (lower.includes('jelantah') || lower.includes('minyak')
                          ? 'Simpan dalam botol atau jerigen tertutup rapat agar tidak tumpah.'
                          : lower.includes('e-waste') || lower.includes('elektronik')
                            ? 'Pastikan dalam kondisi kering dan pisahkan baterai lepas bila ada.'
                            : lower.includes('kardus') || lower.includes('kertas')
                              ? 'Lipat rata, ikat rapi, dan hindari kondisi basah atau berminyak.'
                              : lower.includes('plastik')
                                ? 'Kosongkan isi cairan dan bilas singkat sebelum disetor.'
                                : 'Pastikan limbah sudah terpilah sesuai kategorinya.');
                      return (
                        <p className="pt-1 text-[11px] leading-snug text-muted-foreground">
                          Panduan pilah: {tip}
                        </p>
                      );
                    })()}
                  </div>

                  <div className="space-y-1 sm:col-span-4">
                    <Label htmlFor={`item-kg-${idx}`} className="text-xs">
                      Estimasi Berat (kg)
                    </Label>
                    <div className="flex h-11 items-center justify-between rounded-full border border-border bg-card px-1.5 transition-colors focus-within:border-[1.5px] focus-within:border-primary">
                      <button
                        type="button"
                        aria-label="Kurangi berat 0.5 kg"
                        onClick={() =>
                          setItems((prev) =>
                            prev.map((it, i) => {
                              if (i !== idx) return it;
                              const cur = Number(it.estimatedWeightKg) || 0;
                              const next = Math.max(0.5, Math.round((cur - 0.5) * 10) / 10);
                              return { ...it, estimatedWeightKg: String(next) };
                            })
                          )
                        }
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-foreground transition-colors hover:bg-primary hover:text-primary-foreground active:scale-[0.95]"
                      >
                        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <input
                        id={`item-kg-${idx}`}
                        type="number"
                        inputMode="decimal"
                        step="0.1"
                        min="0.1"
                        max="500"
                        className="tabular-data w-full min-w-0 bg-transparent px-2 text-center text-sm font-semibold text-foreground focus:outline-none"
                        value={row.estimatedWeightKg}
                        onChange={(e) =>
                          setItems((prev) =>
                            prev.map((it, i) => (i === idx ? { ...it, estimatedWeightKg: e.target.value } : it))
                          )
                        }
                      />
                      <button
                        type="button"
                        aria-label="Tambah berat 0.5 kg"
                        onClick={() =>
                          setItems((prev) =>
                            prev.map((it, i) => {
                              if (i !== idx) return it;
                              const cur = Number(it.estimatedWeightKg) || 0;
                              const next = Math.min(500, Math.round((cur + 0.5) * 10) / 10);
                              return { ...it, estimatedWeightKg: String(next) };
                            })
                          )
                        }
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-foreground transition-colors hover:bg-primary hover:text-primary-foreground active:scale-[0.95]"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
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

        {/* Sticky Light Sidecart Summary (Pure White, Apple Checkout style) */}
        <div className="lg:sticky lg:top-20 lg:col-span-4">
          <Card>
            <CardHeader className="flex flex-row items-start justify-between gap-2 pb-4">
              <div>
                <CardTitle>Ringkasan Pesanan</CardTitle>
                <CardDescription>
                  {mode === 'PICKUP' ? 'Layanan Jemput Rumah' : 'Layanan Setor Mandiri'}
                </CardDescription>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-[#67676F]">
                <Calculator className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
            </CardHeader>

            <CardContent className="space-y-4">
              {/* Itemized Sidecart Breakdown */}
              <div className="space-y-2 border-t border-border/80 pt-3.5 text-xs">
                {items.map((row, idx) => {
                  const cat = categories.find((c) => c.id === row.wasteCategoryId);
                  const kg = Number(row.estimatedWeightKg) || 0;
                  const pts = cat ? Math.round(kg * cat.pointsPerKg) : 0;
                  return (
                    <div key={idx} className="flex items-center justify-between gap-2">
                      <span className="truncate text-muted-foreground">
                        {cat ? cat.name : 'Kategori belum dipilih'}{' '}
                        {kg > 0 && <span className="tabular-data">({formatKg(kg, 1)})</span>}
                      </span>
                      <span className="tabular-data shrink-0 font-semibold text-foreground">
                        {cat && kg > 0 ? `+${formatPoints(pts)}` : '-'}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Total Highlight Box */}
              <div className="ios-subcard space-y-3 bg-muted/65 p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground">Estimasi Eco-Points</span>
                  <span className="tabular-data font-display text-2xl font-bold text-foreground">
                    {formatPoints(estimate.totalPts)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 border-t border-border/80 pt-3 text-xs">
                  <div>
                    <p className="text-muted-foreground">Total berat</p>
                    <p className="tabular-data mt-0.5 font-semibold text-foreground">
                      {formatKg(estimate.totalKg, 1)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-muted-foreground">CO₂e dicegah</p>
                    <p className="tabular-data mt-0.5 font-semibold text-[#155E63]">
                      {estimate.totalCo2.toFixed(1)} kg
                    </p>
                  </div>
                </div>
              </div>

              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Tarif poin di-snapshot saat pesanan dibuat. Poin final dihitung dari hasil timbangan aktual kurir.
              </p>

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
