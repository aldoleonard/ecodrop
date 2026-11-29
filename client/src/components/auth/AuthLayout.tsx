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
      <div className="grid w-full max-w-[1060px] grid-cols-1 items-stretch gap-5 lg:min-h-[620px] lg:grid-cols-12">
        {/* Shared Botanical Emerald Anchor Panel — matches Material You Pure Botanical Mint system */}
        <aside className="ios-card relative hidden flex-col justify-between gap-8 overflow-hidden bg-primary p-8 text-white lg:col-span-5 lg:flex">
          {/* Corner-pinned Material You botanical arcs */}
          <svg
            aria-hidden="true"
            viewBox="0 0 280 280"
            fill="none"
            className="pointer-events-none absolute -right-14 -top-14 h-56 w-56 select-none"
          >
            <circle cx="200" cy="80" r="165" fill="#13694A" />
            <circle cx="200" cy="80" r="110" stroke="#1E8A63" strokeWidth="14" />
          </svg>
          <svg
            aria-hidden="true"
            viewBox="0 0 280 280"
            fill="none"
            className="pointer-events-none absolute -bottom-16 -left-16 h-52 w-52 select-none"
          >
            <circle cx="80" cy="200" r="155" fill="#13694A" />
            <circle cx="80" cy="200" r="102" stroke="#1E8A63" strokeWidth="12" />
          </svg>

          <div className="relative z-10 space-y-6">
            <Link to="/" className="inline-flex items-center">
              <EcoDropLogo variant="inverted" size="md" />
            </Link>

            <div className="space-y-2.5">
              <p className="text-xs font-bold text-white">Kota Bandung</p>
              <h1 className="font-display text-3xl font-extrabold leading-[1.1] tracking-tight text-white">
                Setor limbah terpilah, pantau setiap kilogram.
              </h1>
              <p className="text-sm leading-relaxed text-white/85">
                Satu akun untuk menjadwalkan penjemputan, memantau kurir, dan mencairkan
                Eco-Points.
              </p>
            </div>

            {/* Clean Solid Material You Feature List (Zero translucent dark glass) */}
            <div className="ios-subcard space-y-3.5 bg-card p-5 text-foreground">
              <div className="flex items-start gap-3">
                <span className="ios-chip flex h-9 w-9 shrink-0 items-center justify-center bg-primary-soft text-primary">
                  <Truck className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-foreground">
                    Jemput Rumah &amp; Setor QR
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                    Pilih slot kurir gratis atau antar ke Drop-Point aktif.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="ios-chip flex h-9 w-9 shrink-0 items-center justify-center bg-secondary text-tertiary">
                  <Scale className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-foreground">
                    Timbangan Digital Transparan
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                    Tarif per kilogram terkunci sejak pesanan dibuat.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="ios-chip flex h-9 w-9 shrink-0 items-center justify-center bg-primary-soft text-primary">
                  <Wallet className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-foreground">
                    Eco-Points &amp; Jejak CO₂e
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                    Saldo otomatis masuk dan siap ditarik ke e-wallet atau bank.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <Link
            to="/"
            className="relative z-10 inline-flex w-fit items-center gap-2 text-xs font-semibold text-white/85 transition-colors hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kembali ke Beranda</span>
          </Link>
        </aside>

        {/* Right Borderless Material You Tonal Form Card */}
        <main className="ios-card flex flex-col justify-center overflow-hidden bg-surface-low p-6 sm:p-9 lg:col-span-7">
          <div className="animate-page-enter">
            <div className="mb-6 flex items-center justify-between lg:hidden">
              <Link to="/" className="inline-flex items-center">
                <EcoDropLogo size="sm" />
              </Link>
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 rounded-full bg-card px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>Beranda</span>
              </Link>
            </div>

            <div className="space-y-1.5">
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-[28px]">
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
