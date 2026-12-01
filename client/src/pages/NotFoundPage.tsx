import { ArrowLeft, Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EcoDropLogo } from '@/components/shared/EcoDropLogo';
import { Button } from '@/components/ui/button';
import { getHomePathForRole, useAuthStore } from '@/stores/auth.store';

export function NotFoundPage() {
  const user = useAuthStore((s) => s.user);
  const homePath = user ? getHomePathForRole(user.role) : '/';
  const mapPath =
    user?.role === 'USER'
      ? '/explore'
      : user?.role === 'COLLECTOR'
        ? '/collector/drop-points'
        : user?.role === 'ADMIN'
          ? '/admin/drop-points'
          : '/peta';

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-background px-4 py-12">
      <div className="ios-card relative w-full max-w-md overflow-hidden bg-surface-low p-8 text-center sm:p-10">
        <svg
          aria-hidden="true"
          viewBox="0 0 220 180"
          fill="none"
          className="pointer-events-none absolute -right-10 -top-10 h-40 w-48 select-none"
        >
          <circle cx="160" cy="40" r="88" fill="#C8EBD8" fillOpacity="0.55" />
          <circle cx="160" cy="40" r="52" fill="#167956" fillOpacity="0.08" />
        </svg>

        <div className="relative z-10">
          <div className="flex justify-center">
            <EcoDropLogo size="lg" />
          </div>

          <div className="mt-6 inline-flex items-center rounded-full bg-secondary px-3.5 py-1 text-xs font-bold text-tertiary">
            Error 404
          </div>

          <h1 className="mt-3 font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            Halaman tidak ditemukan
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Tautan yang Anda buka mungkin sudah berubah, kedaluwarsa, atau tidak tersedia di EcoDrop.
          </p>

          <div className="mt-7 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Button asChild variant="default" className="w-full">
              <Link to={homePath}>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Ke Beranda</span>
              </Link>
            </Button>
            <Button asChild variant="inverse" className="w-full">
              <Link to={mapPath}>
                <Compass className="h-4 w-4" aria-hidden="true" />
                <span>Peta Drop-Point</span>
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
