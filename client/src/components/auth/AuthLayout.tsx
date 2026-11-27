import { ReactNode } from 'react';
import { ArrowLeft, Scale, Truck, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EcoDropLogo } from '@/components/shared/EcoDropLogo';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4 py-6 sm:py-8">
      <div className="grid w-full max-w-[1040px] grid-cols-1 items-stretch gap-4 lg:min-h-[600px] lg:grid-cols-12">
        {/* Shared Deep Charcoal Anchor Panel — 100% identical across Login & Register */}
        <aside className="ios-card dark-surface hidden flex-col justify-between gap-8 bg-[#18181B] p-8 text-white lg:col-span-5 lg:flex">
          <div className="space-y-6">
            <Link to="/" className="inline-flex items-center">
              <EcoDropLogo variant="inverted" size="md" />
            </Link>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-[#94D2D6]">Kota Bandung</p>
              <h1 className="font-display text-3xl font-extrabold leading-[1.12] tracking-tight text-white">
                Setor limbah terpilah, pantau setiap kilogram.
              </h1>
              <p className="text-sm leading-relaxed text-zinc-400">
                Satu akun untuk menjadwalkan penjemputan, memantau status kurir, dan mencairkan Eco-Points.
              </p>
            </div>

            <div className="space-y-2.5 pt-1">
              <div className="ios-subcard flex items-start gap-3.5 bg-white/[0.06] p-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-white/10 text-[#94D2D6]">
                  <Truck className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-white">
                    Jemput Rumah &amp; Setor Mandiri
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">
                    Pilih slot kurir atau antar langsung ke Drop-Point aktif.
                  </p>
                </div>
              </div>

              <div className="ios-subcard flex items-start gap-3.5 bg-white/[0.06] p-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-white/10 text-[#94D2D6]">
                  <Scale className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-white">
                    Timbangan Transparan
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">
                    Tarif per kilogram terkunci sejak pesanan dibuat.
                  </p>
                </div>
              </div>

              <div className="ios-subcard flex items-start gap-3.5 bg-white/[0.06] p-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-white/10 text-[#94D2D6]">
                  <Wallet className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-white">
                    Eco-Points &amp; Jejak CO₂e
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">
                    Saldo otomatis tercatat dan siap ditukar reward atau dicairkan.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-medium text-zinc-400 transition-colors hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kembali ke Beranda</span>
          </Link>
        </aside>

        {/* Right Pure White Form Bento Card — animate inner content only so 100dvh outer wrapper never flashes a scrollbar */}
        <main className="ios-card flex flex-col justify-center overflow-hidden border border-border/80 bg-card p-6 sm:p-8 lg:col-span-7">
          <div className="animate-page-enter">
            <div className="mb-6 flex items-center justify-between lg:hidden">
              <Link to="/" className="inline-flex items-center">
                <EcoDropLogo size="sm" />
              </Link>
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Beranda</span>
              </Link>
            </div>

            <div className="space-y-1.5">
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-foreground">
                {title}
              </h2>
              <p className="text-sm text-muted-foreground">{subtitle}</p>
            </div>

            <div className="mt-6">{children}</div>
          </div>
        </main>
      </div>
    </div>
  );
}
