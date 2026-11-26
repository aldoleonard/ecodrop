import { ClipboardCheck, LogOut, QrCode, Truck, User } from 'lucide-react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { NotificationBell } from '@/components/shared/NotificationBell';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';

const COLLECTOR_NAV = [
  { to: '/collector/manifest', label: 'Manifest Jemput', icon: ClipboardCheck },
  { to: '/collector/dropoff', label: 'Verifikasi Drop-Off', icon: QrCode },
  { to: '/collector/profile', label: 'Profil Kurir', icon: User },
];

export function CollectorShell() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();

  const initials = (user?.fullName ?? 'K')
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  async function handleLogout() {
    await logout();
    toast.success('Sesi kurir ditutup');
    navigate('/login', { replace: true });
  }

  return (
    <div className="min-h-[100dvh] bg-background pb-24 md:pb-10">
      <header className="sticky top-0 z-30 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-20 max-w-[1440px] items-center justify-between gap-4 px-4 lg:px-8">
          <Link to="/collector/manifest" className="flex items-center gap-2.5 text-foreground">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
              <Truck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="flex items-baseline gap-2">
              <span className="font-display text-lg font-extrabold tracking-tight">EcoDrop.</span>
              <span className="hidden rounded-full border border-border bg-card px-2 py-0.5 text-[11px] font-semibold text-muted-foreground sm:inline">
                Field Ops
              </span>
            </div>
          </Link>

          <nav
            aria-label="Navigasi Kurir"
            className="hidden items-center gap-1 rounded-full border border-border bg-card p-1.5 md:flex"
          >
            {COLLECTOR_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    cn(
                      'inline-flex min-h-[40px] items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-secondary font-semibold text-secondary-foreground'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                    )
                  }
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <NotificationBell />
            <Link
              to="/collector/profile"
              className="hidden h-10 items-center gap-2.5 rounded-full border border-border bg-card pl-1.5 pr-3.5 text-sm font-medium text-foreground hover:bg-muted sm:inline-flex"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary">
                {initials}
              </span>
              <span className="max-w-[120px] truncate">{user?.fullName}</span>
            </Link>
            <Button
              variant="outline"
              size="icon"
              onClick={handleLogout}
              aria-label="Keluar dari akun kurir"
              className="rounded-full"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-4 pt-2 lg:px-8">
        <Outlet />
      </main>

      <nav
        aria-label="Navigasi Bawah Kurir"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-md md:hidden"
      >
        <div className="grid h-16 grid-cols-3">
          {COLLECTOR_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-[48px] flex-col items-center justify-center gap-1 text-xs font-medium',
                    isActive ? 'font-semibold text-primary' : 'text-muted-foreground'
                  )
                }
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
