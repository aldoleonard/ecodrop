import { ClipboardCheck, LogOut, QrCode, Truck, User } from 'lucide-react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { NotificationBell } from '@/components/shared/NotificationBell';
import { Badge } from '@/components/ui/badge';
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

  async function handleLogout() {
    await logout();
    toast.success('Sesi kurir ditutup');
    navigate('/login', { replace: true });
  }

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0">
      <header className="sticky top-0 z-30 border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 md:px-6">
          <div className="flex items-center gap-4">
            <Link to="/collector/manifest" className="flex items-center gap-2.5 text-foreground">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                <Truck className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <span className="font-display text-base font-bold tracking-tight">EcoDrop</span>
                <span className="ml-2 hidden text-xs font-medium text-muted-foreground sm:inline">
                  Field Ops
                </span>
              </div>
            </Link>

            <nav aria-label="Navigasi Kurir" className="hidden items-center gap-1 md:flex">
              {COLLECTOR_NAV.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      cn(
                        'flex min-h-[44px] items-center gap-2 rounded-lg px-3.5 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-primary-soft font-semibold text-primary'
                          : 'text-slate-700 hover:bg-muted'
                      )
                    }
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <NotificationBell />
            <Badge variant="primary" className="hidden sm:inline-flex">
              COLLECTOR
            </Badge>
            <span className="hidden max-w-[140px] truncate text-sm font-medium text-foreground sm:inline">
              {user?.fullName}
            </span>
            <Button variant="outline" size="sm" onClick={handleLogout} className="min-h-[44px] px-3">
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Keluar</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-4 py-5 md:px-6">
        <Outlet />
      </main>

      <nav
        aria-label="Navigasi Bawah Kurir"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card md:hidden"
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
                    isActive ? 'bg-primary-soft/60 font-semibold text-primary' : 'text-muted-foreground'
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
