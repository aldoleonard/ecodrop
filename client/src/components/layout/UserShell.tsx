import {
  ClipboardList,
  Compass,
  Gift,
  LayoutDashboard,
  LogOut,
  Recycle,
  Wallet,
} from 'lucide-react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { NotificationBell } from '@/components/shared/NotificationBell';
import { Button } from '@/components/ui/button';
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
    <div className="min-h-[100dvh] bg-background pb-24 lg:pb-10">
      <header className="sticky top-0 z-30 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-20 max-w-[1440px] items-center justify-between gap-4 px-4 lg:px-8">
          {/* Brand */}
          <Link to="/dashboard" className="flex items-center gap-2.5 text-foreground">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
              <Recycle className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="font-display text-lg font-extrabold tracking-tight">EcoDrop.</span>
          </Link>

          {/* Centered Floating Pill Navigation (Threadly / Moveon style) */}
          <nav
            aria-label="Navigasi Warga"
            className="hidden items-center gap-1 rounded-full border border-border bg-card p-1.5 lg:flex"
          >
            {USER_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    cn(
                      'inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors duration-150',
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

          {/* Right Utility Cluster */}
          <div className="flex items-center gap-2">
            {user && (
              <Link
                to="/wallet"
                className="tabular-data hidden items-center rounded-full border border-accent-border bg-accent-soft px-3.5 py-2 text-xs font-semibold text-accent-ink transition-colors hover:bg-[#EAE3FF] sm:inline-flex"
              >
                {formatPoints(user.pointsBalance)}
              </Link>
            )}
            <NotificationBell />
            <NavLink
              to="/profile"
              className={({ isActive }) =>
                cn(
                  'inline-flex h-10 items-center gap-2.5 rounded-full border bg-card pl-1.5 pr-3.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'border-secondary text-foreground'
                    : 'border-border text-foreground hover:bg-muted'
                )
              }
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary">
                {initials}
              </span>
              <span className="hidden max-w-[120px] truncate sm:inline">{user?.fullName}</span>
            </NavLink>
            <Button
              variant="outline"
              size="icon"
              onClick={handleLogout}
              aria-label="Keluar dari akun"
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
                    'flex min-h-[44px] flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors',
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
