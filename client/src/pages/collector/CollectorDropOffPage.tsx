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
  ShieldCheck,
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

const VERIFICATION_STEPS = [
  {
    number: '01',
    icon: ClipboardCheck,
    title: 'Cocokkan tiket & warga',
    description:
      'Pastikan kode ECO-XXXX dan nama warga sesuai dengan tiket QR yang ditunjukkan di layar ponsel.',
  },
  {
    number: '02',
    icon: Scale,
    title: 'Timbang per kategori',
    description:
      'Masukkan berat aktual tiap kategori. Jika selisih melebihi 20%, catatan lapangan wajib diisi.',
  },
  {
    number: '03',
    icon: CheckCircle2,
    title: 'Poin cair otomatis',
    description:
      'Eco-Points warga, catatan reduksi CO₂e, dan kapasitas terpakai Drop-Point langsung diperbarui.',
  },
] as const;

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

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <div>
        <p className="text-sm font-medium text-muted-foreground">
          Verifikasi lapangan · Kota Bandung
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground sm:text-[32px]">
          Verifikasi Setor Mandiri
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
          Masukkan kode booking dari layar warga atau hasil pindai QR Code untuk menimbang dan menyelesaikan setor mandiri di Drop-Point.
        </p>
      </div>

      {/* Asymmetric 7 + 5 Bento Grid — equal bottom alignment */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Lookup + Found Order */}
        <div className="flex flex-col gap-5 lg:col-span-7">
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
                  placeholder="Masukkan kode ECO-XXXX"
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
          </section>

          {foundOrder ? (
            <section className="ios-card flex flex-1 flex-col justify-between border border-border bg-white p-6">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="code-mono rounded-full bg-muted px-3 py-1 text-xs font-semibold text-foreground">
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
          ) : (
            <section className="ios-card flex flex-1 flex-col items-center justify-center border border-dashed border-border bg-white/70 px-6 py-10 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-muted text-[#67676F]">
                <QrCode className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-3 font-display text-base font-bold text-foreground">
                Menunggu kode booking warga
              </h2>
              <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
                Rincian kategori limbah dan tombol input timbangan aktual akan tampil otomatis di sini setelah kode ditemukan.
              </p>
            </section>
          )}
        </div>

        {/* Right: Deep Charcoal Field SOP Card — stretched flush to bottom */}
        <aside className="ios-card dark-surface relative flex h-full flex-col justify-between overflow-hidden bg-[#18181B] p-6 text-white lg:col-span-5">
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
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#A1A1AA]">Panduan verifikasi lapangan</p>
                <h2 className="mt-1 font-display text-xl font-bold tracking-tight text-white">
                  Alur Timbang Setor Mandiri
                </h2>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#27272A] px-3 py-1 text-[11px] font-medium text-[#E4E4E7]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#E4E4E7]" aria-hidden="true" />
                <span>SOP Kurir</span>
              </span>
            </div>

            <ol className="space-y-3">
              {VERIFICATION_STEPS.map((step) => {
                const Icon = step.icon;
                return (
                  <li
                    key={step.number}
                    className="ios-subcard flex items-start gap-3.5 border border-[#27272A] bg-[#212125] p-4"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#2C2C31]">
                      <Icon className="h-4 w-4 text-[#E4E4E7]" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="code-mono text-[11px] font-semibold text-[#A1A1AA]">
                          {step.number}
                        </span>
                        <p className="text-sm font-semibold text-white">{step.title}</p>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#A1A1AA]">
                        {step.description}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="relative mt-5 border-t border-[#27272A] pt-4">
            <Link
              to="/collector/drop-points"
              className="flex min-h-[48px] items-center justify-between rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-[#18181B] transition-colors hover:bg-[#F4F4F5]"
            >
              <span className="inline-flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#155E63]" aria-hidden="true" />
                <span>Pantau kapasitas Drop-Point Bandung</span>
              </span>
              <ArrowUpRight className="h-4 w-4 text-[#18181B]" aria-hidden="true" />
            </Link>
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
