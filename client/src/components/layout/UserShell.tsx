import {
  ClipboardList,
  Compass,
  Gift,
  LayoutDashboard,
  LogOut,
  Recycle,
  Wallet,
} from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { NotificationBell } from '@/components/shared/NotificationBell';
import { cn, formatPoints } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';

const USER_NAV = [
  { to: '/dashboard', label: 'Beranda', icon: LayoutDashboard },
  { to: '/explore', label: 'Peta', icon: Compass },
  { to: '/orders', label: 'Pesanan', icon: ClipboardList },
  { to: '/wallet', label: 'Wallet', icon: Wallet },
  { to: '/rewards', label: 'Reward', icon: Gift },
];

export function UserShell() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const isMapRoute = location.pathname === '/explore';

  const initials = (user?.fullName ?? 'U')
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  async function handleLogout() {
    await logout();
    toast.success('Anda telah keluar dari akun');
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
          <Link to="/dashboard" className="flex items-center gap-2.5 text-foreground">
            <span className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-primary text-primary-foreground">
              <Recycle className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <span className="font-display text-[17px] font-bold tracking-tight">EcoDrop</span>
          </Link>

          {/* Clean Underline Navigation (replaces overused floating pill bar) */}
          <nav aria-label="Navigasi Warga" className="hidden h-full items-center gap-1 lg:flex">
            {USER_NAV.map((item) => (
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

          {/* Calm Right Utility Cluster (no competing pills or live dots) */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {user && (
              <Link
                to="/wallet"
                className="tabular-data hidden items-center rounded-full px-3 py-1.5 text-sm font-semibold text-foreground transition-colors hover:bg-muted sm:inline-flex"
                title="Saldo Eco-Points Anda"
              >
                {formatPoints(user.pointsBalance)}
              </Link>
            )}

            <span className="hidden h-4 w-px bg-border sm:inline-block" aria-hidden="true" />

            <NotificationBell />

            <NavLink
              to="/profile"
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
              aria-label="Keluar dari akun"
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

      {/* Mobile Bottom Dock */}
      <nav
        aria-label="Navigasi Bawah Warga"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-md lg:hidden"
      >
        <div className="grid h-16 grid-cols-5">
          {USER_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-[44px] flex-col items-center justify-center gap-1 text-[11px] transition-colors',
                    isActive ? 'font-semibold text-foreground' : 'font-medium text-muted-foreground'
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
