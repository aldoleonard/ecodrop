import { FormEvent, useState } from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  MapPin,
  QrCode,
  Scale,
  Search,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { OrderStatusBadge } from '@/components/shared/OrderStatusBadge';
import { WeighingVerificationModal } from '@/components/shared/WeighingVerificationModal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api, getApiErrorMessage } from '@/lib/api';
import { formatKg } from '@/lib/utils';
import { ApiSuccessResponse } from '@/types/auth';
import { OrderDto } from '@/types/order';

const DEMO_CODE = 'ECO-8492';

export function CollectorDropOffPage() {
  const [bookingCode, setBookingCode] = useState('');
  const [searching, setSearching] = useState(false);
  const [foundOrder, setFoundOrder] = useState<OrderDto | null>(null);
  const [weighOpen, setWeighOpen] = useState(false);

  async function lookupCode(rawCode: string) {
    const cleaned = rawCode.trim().toUpperCase();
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

  function handleLookup(e: FormEvent) {
    e.preventDefault();
    void lookupCode(bookingCode);
  }

  function handleFillDemo() {
    setBookingCode(DEMO_CODE);
    void lookupCode(DEMO_CODE);
  }

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <div>
        <p className="text-sm font-medium text-muted-foreground">
          Verifikasi lapangan · Kota Bandung
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Verifikasi Setor Mandiri
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
          Masukkan kode booking dari layar warga atau hasil pindai QR Code untuk menimbang dan menyelesaikan setor mandiri di Drop-Point.
        </p>
      </div>

      {/* Asymmetric 7 + 5 Bento Grid */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left: Lookup + Found Order */}
        <div className="space-y-5 lg:col-span-7">
          <section className="ios-card border border-border bg-white p-6">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E9F4F4]">
                <QrCode className="h-5 w-5 text-[#155E63]" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-foreground">
                  Cari Kode Booking
                </h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Ketik kode tiket setor mandiri warga untuk memuat rincian limbah.
                </p>
              </div>
            </div>

            <form onSubmit={handleLookup} className="mt-5 flex flex-col gap-3 sm:flex-row">
              <div className="flex-1">
                <Label htmlFor="dropoff-code" className="sr-only">
                  Kode Booking
                </Label>
                <Input
                  id="dropoff-code"
                  value={bookingCode}
                  onChange={(e) => setBookingCode(e.target.value.toUpperCase())}
                  placeholder="ECO-8492"
                  className="code-mono h-12 rounded-full px-5 text-base font-semibold uppercase tracking-wider"
                />
              </div>
              <Button
                type="submit"
                size="lg"
                disabled={searching}
                className="min-h-[48px] rounded-full bg-[#18181B] px-6 text-white hover:bg-[#27272A]"
              >
                {searching ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Search className="h-4 w-4" aria-hidden="true" />
                )}
                <span>Cari Order</span>
              </Button>
            </form>

            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span>Kode demo siap uji:</span>
              <button
                type="button"
                onClick={handleFillDemo}
                disabled={searching}
                className="code-mono rounded-full border border-border bg-[#F6F5F2] px-3 py-1 font-semibold text-foreground transition-colors hover:border-[#18181B] hover:bg-white disabled:opacity-50"
              >
                {DEMO_CODE}
              </button>
            </div>
          </section>

          {foundOrder && (
            <section className="ios-card border border-border bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="code-mono rounded-full border border-border bg-[#F6F5F2] px-3.5 py-1 text-sm font-bold text-foreground">
                  {foundOrder.bookingCode}
                </span>
                <OrderStatusBadge status={foundOrder.status} />
              </div>

              <div className="mt-4">
                <h2 className="font-display text-xl font-bold text-foreground">
                  {foundOrder.user.fullName}
                </h2>
                {foundOrder.dropPoint && (
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                    <MapPin className="h-4 w-4 shrink-0 text-[#155E63]" aria-hidden="true" />
                    <span>{foundOrder.dropPoint.name}</span>
                  </p>
                )}
              </div>

              <div className="ios-subcard mt-5 divide-y divide-border border border-border bg-[#F6F5F2]/60">
                {foundOrder.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between px-4 py-3 text-sm"
                  >
                    <span className="font-medium text-foreground">{item.wasteCategory.name}</span>
                    <span className="tabular-nums text-muted-foreground">
                      Estimasi {formatKg(item.estimatedWeightKg, 2)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-5">
                {foundOrder.status === 'PENDING' ? (
                  <Button
                    size="lg"
                    className="min-h-[48px] w-full rounded-full bg-[#155E63] text-white hover:bg-[#114C50]"
                    onClick={() => setWeighOpen(true)}
                  >
                    <Scale className="h-4 w-4" aria-hidden="true" />
                    <span>Input Timbangan &amp; Selesaikan</span>
                  </Button>
                ) : (
                  <p className="ios-subcard bg-[#F6F5F2] p-3.5 text-center text-xs text-muted-foreground">
                    Order ini berstatus <strong className="text-foreground">{foundOrder.status}</strong> dan tidak dapat diverifikasi ulang.
                  </p>
                )}
              </div>
            </section>
          )}
        </div>

        {/* Right: Deep Charcoal Field SOP Card */}
        <aside className="ios-card relative overflow-hidden bg-[#18181B] p-6 text-white lg:col-span-5">
          {/* Subtle Concentric Contour Arcs */}
          <svg
            aria-hidden="true"
            viewBox="0 0 280 280"
            className="pointer-events-none absolute -right-16 -top-16 h-56 w-56"
            fill="none"
          >
            <circle cx="140" cy="140" r="64" stroke="#27272A" strokeWidth="1.25" />
            <circle cx="140" cy="140" r="98" stroke="#27272A" strokeWidth="1.25" />
            <circle cx="140" cy="140" r="132" stroke="#27272A" strokeWidth="1.25" />
          </svg>

          <div className="relative space-y-5">
            <div>
              <p className="text-xs font-medium text-[#A1A1AA]">Panduan verifikasi lapangan</p>
              <h2 className="mt-1 font-display text-xl font-bold tracking-tight text-white">
                Alur Timbang Setor Mandiri
              </h2>
            </div>

            <ol className="space-y-4">
              <li className="flex items-start gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#27272A]">
                  <ClipboardCheck className="h-4 w-4 text-[#E4E4E7]" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">1. Cocokkan tiket &amp; warga</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#A1A1AA]">
                    Pastikan kode <span className="code-mono text-[#E4E4E7]">ECO-XXXX</span> dan nama warga sesuai dengan tiket QR di layar ponsel.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#27272A]">
                  <Scale className="h-4 w-4 text-[#E4E4E7]" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">2. Timbang per kategori</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#A1A1AA]">
                    Masukkan berat aktual tiap kategori. Jika selisih melebihi 20%, isi catatan lapangan sebelum konfirmasi.
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#27272A]">
                  <CheckCircle2 className="h-4 w-4 text-[#E4E4E7]" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">3. Poin cair atomik</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#A1A1AA]">
                    Eco-Points warga, catatan reduksi CO₂e, dan kapasitas terpakai Drop-Point langsung diperbarui otomatis.
                  </p>
                </div>
              </li>
            </ol>

            <div className="border-t border-[#27272A] pt-4">
              <Link
                to="/collector/drop-points"
                className="flex min-h-[44px] items-center justify-between rounded-full bg-[#27272A] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#323236]"
              >
                <span className="inline-flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5 text-[#E4E4E7]" aria-hidden="true" />
                  <span>Pantau kapasitas Drop-Point Bandung</span>
                </span>
                <ArrowUpRight className="h-4 w-4 text-[#A1A1AA]" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </aside>
      </div>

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
