import { ClipboardCheck, Compass, LogOut, QrCode, User } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { EcoDropLogo } from '@/components/shared/EcoDropLogo';
import { NotificationBell } from '@/components/shared/NotificationBell';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';

const COLLECTOR_NAV = [
  { to: '/collector/manifest', label: 'Manifest Jemput', mobileLabel: 'Manifest', icon: ClipboardCheck },
  { to: '/collector/dropoff', label: 'Verifikasi Drop-Off', mobileLabel: 'Drop-Off', icon: QrCode },
  { to: '/collector/drop-points', label: 'Peta Hub', mobileLabel: 'Peta Hub', icon: Compass },
];

export function CollectorShell() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const isMapRoute = location.pathname === '/collector/drop-points';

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
    <div
      className={cn(
        'bg-background',
        isMapRoute
          ? 'flex h-[100dvh] flex-col overflow-hidden'
          : 'min-h-[100dvh] pb-24 lg:pb-12'
      )}
    >
      <header className="sticky top-0 z-30 shrink-0 border-b border-border/80 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-4 px-4 lg:px-8">
          {/* Brand */}
          <Link to="/collector/manifest" className="inline-flex items-center gap-2.5">
            <EcoDropLogo size="md" />
            <span className="hidden rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-semibold text-foreground sm:inline">
              Kurir
            </span>
          </Link>

          {/* Clean Underline Navigation (identical grammar to UserShell) */}
          <nav aria-label="Navigasi Kurir" className="hidden h-full items-center gap-1 lg:flex">
            {COLLECTOR_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'relative inline-flex h-full items-center px-4 text-sm transition-colors duration-150',
                    isActive
                      ? 'font-semibold text-foreground after:absolute after:inset-x-3 after:bottom-0 after:h-[2px] after:rounded-full after:bg-foreground'
                      : 'font-medium text-muted-foreground hover:text-foreground'
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Calm Right Utility Cluster */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <NotificationBell />

            <NavLink
              to="/collector/profile"
              className={({ isActive }) =>
                cn(
                  'inline-flex h-9 items-center gap-2 rounded-full px-2 pr-3 text-sm font-medium transition-colors',
                  isActive ? 'bg-muted text-foreground' : 'text-foreground hover:bg-muted/70'
                )
              }
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                {initials}
              </span>
              <span className="hidden max-w-[120px] truncate sm:inline">{user?.fullName}</span>
            </NavLink>

            <button
              type="button"
              onClick={handleLogout}
              aria-label="Keluar dari akun kurir"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <main
        className={cn(
          'mx-auto w-full max-w-[1360px] px-4 lg:px-8',
          isMapRoute
            ? 'flex min-h-0 flex-1 flex-col overflow-hidden pb-[calc(64px+env(safe-area-inset-bottom,0px)+12px)] pt-3 lg:pb-4 lg:pt-4'
            : 'pt-6 lg:pt-8'
        )}
      >
        <div
          key={location.pathname}
          className={cn('animate-page-enter', isMapRoute && 'flex min-h-0 flex-1 flex-col')}
        >
          <Outlet />
        </div>
      </main>

      {/* Mobile Bottom Dock (min-h-[48px] field-friendly tap targets) */}
      <nav
        aria-label="Navigasi Bawah Kurir"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-md lg:hidden"
      >
        <div className="grid h-16 grid-cols-4">
          {COLLECTOR_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-[48px] flex-col items-center justify-center gap-1 text-[11px] transition-colors',
                    isActive ? 'font-semibold text-foreground' : 'font-medium text-muted-foreground'
                  )
                }
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{item.mobileLabel}</span>
              </NavLink>
            );
          })}
          <NavLink
            to="/collector/profile"
            className={({ isActive }) =>
              cn(
                'flex min-h-[48px] flex-col items-center justify-center gap-1 text-[11px] transition-colors',
                isActive ? 'font-semibold text-foreground' : 'font-medium text-muted-foreground'
              )
            }
          >
            <User className="h-5 w-5" aria-hidden="true" />
            <span>Profil</span>
          </NavLink>
        </div>
      </nav>
    </div>
  );
}
