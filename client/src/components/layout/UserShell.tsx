import {
  ClipboardList,
  Compass,
  Gift,
  LayoutDashboard,
  LogOut,
  Recycle,
  User,
  Wallet,
} from 'lucide-react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { NotificationBell } from '@/components/shared/NotificationBell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn, formatPoints } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';

const USER_NAV = [
  { to: '/explore', label: 'Peta', icon: Compass },
  { to: '/dashboard', label: 'Beranda', icon: LayoutDashboard },
  { to: '/orders', label: 'Pesanan', icon: ClipboardList },
  { to: '/wallet', label: 'Wallet', icon: Wallet },
  { to: '/rewards', label: 'Reward', icon: Gift },
];

export function UserShell() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    toast.success('Anda telah keluar dari akun');
    navigate('/login', { replace: true });
  }

  return (
    <div className="min-h-screen bg-background pb-20 lg:pb-0">
      <header className="sticky top-0 z-30 border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 lg:px-6">
          <div className="flex items-center gap-6">
            <Link to="/dashboard" className="flex items-center gap-2.5 text-foreground">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Recycle className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="font-display text-base font-bold tracking-tight">EcoDrop</span>
            </Link>

            <nav aria-label="Navigasi Warga" className="hidden items-center gap-1 lg:flex">
              {USER_NAV.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150',
                        isActive
                          ? 'bg-primary-soft font-semibold text-primary'
                          : 'text-slate-700 hover:bg-muted hover:text-foreground'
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
            {user && (
              <Badge variant="points" className="tabular-data hidden px-2.5 py-1 sm:inline-flex">
                {formatPoints(user.pointsBalance)}
              </Badge>
            )}
            <NotificationBell />
            <NavLink
              to="/profile"
              className={({ isActive }) =>
                cn(
                  'inline-flex h-10 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors',
                  isActive
                    ? 'border-primary bg-primary-soft text-primary'
                    : 'border-border bg-card text-foreground hover:bg-muted'
                )
              }
            >
              <User className="h-4 w-4" aria-hidden="true" />
              <span className="hidden max-w-[140px] truncate sm:inline">{user?.fullName}</span>
            </NavLink>
            <Button variant="ghost" size="icon" onClick={handleLogout} aria-label="Keluar dari akun">
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-4 py-5 lg:px-6 lg:py-6">
        <Outlet />
      </main>

      <nav
        aria-label="Navigasi Bawah Warga"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card lg:hidden"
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
