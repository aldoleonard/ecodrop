import { ArrowLeft, Compass, Recycle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { getHomePathForRole, useAuthStore } from '@/stores/auth.store';

export function NotFoundPage() {
  const user = useAuthStore((s) => s.user);
  const homePath = user ? getHomePathForRole(user.role) : '/';

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-background px-4 py-12">
      <div className="ios-card w-full max-w-md border border-border bg-card p-8 text-center shadow-[0_8px_30px_rgba(24,24,27,0.04)]">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[14px] bg-primary text-primary-foreground">
          <Recycle className="h-6 w-6" aria-hidden="true" />
        </div>

        <p className="tabular-data mt-5 text-xs font-semibold text-muted-foreground">Error 404</p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Halaman tidak ditemukan
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Tautan yang Anda buka mungkin sudah dipindahkan atau tidak tersedia di EcoDrop Suite.
        </p>

        <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <Button asChild variant="default" className="w-full">
            <Link to={homePath}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Ke Beranda</span>
            </Link>
          </Button>
          <Button asChild variant="outline" className="w-full">
            <Link to="/explore">
              <Compass className="h-4 w-4" aria-hidden="true" />
              <span>Peta Drop-Point</span>
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
