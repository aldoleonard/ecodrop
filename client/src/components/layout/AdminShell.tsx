import { useEffect, useState } from 'react';
import {
  Banknote,
  BarChart3,
  Gift,
  Layers,
  LogOut,
  MapPin,
  Menu,
  Recycle,
  Route,
  X,
} from 'lucide-react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { NotificationBell } from '@/components/shared/NotificationBell';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';

const ADMIN_NAV = [
  { to: '/admin/analytics', label: 'Analitik', icon: BarChart3 },
  { to: '/admin/dispatch', label: 'Dispatch', icon: Route },
  { to: '/admin/drop-points', label: 'Drop-Point', icon: MapPin },
  { to: '/admin/waste-categories', label: 'Kategori', icon: Layers },
  { to: '/admin/rewards', label: 'Reward', icon: Gift },
  { to: '/admin/payouts', label: 'Payout', icon: Banknote },
];

export function AdminShell() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const initials = (user?.fullName ?? 'A')
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  useEffect(() => {
    if (!mobileOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setMobileOpen(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  async function handleLogout() {
    await logout();
    toast.success('Sesi admin ditutup');
    navigate('/login', { replace: true });
  }

  return (
    <div className="min-h-[100dvh] bg-background pb-10">
      {/* Sidebar-Free Floating Top Header Bar (Moveon / Threadly style) */}
      <header className="sticky top-0 z-30 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-20 max-w-[1440px] items-center justify-between gap-4 px-4 lg:px-8">
          {/* Left: Brand */}
          <div className="flex items-center gap-2.5">
            <Button
              variant="outline"
              size="icon"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi admin"
              className="rounded-full lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Link to="/admin/analytics" className="flex items-center gap-2.5 text-foreground">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground">
                <Recycle className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="flex items-baseline gap-2">
                <span className="font-display text-lg font-extrabold tracking-tight">EcoDrop.</span>
                <span className="hidden rounded-full border border-border bg-card px-2 py-0.5 text-[11px] font-semibold text-muted-foreground xl:inline">
                  Admin
                </span>
              </div>
            </Link>
          </div>

          {/* Center: Floating Pill Nav */}
          <nav
            aria-label="Navigasi Admin"
            className="hidden items-center gap-1 rounded-full border border-border bg-card p-1.5 lg:flex"
          >
            {ADMIN_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    cn(
                      'inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-medium transition-colors duration-150',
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

          {/* Right: Notification + Profile Chip + Logout */}
          <div className="flex items-center gap-2">
            <NotificationBell />
            <NavLink
              to="/admin/profile"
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
              aria-label="Keluar dari akun admin"
              className="rounded-full"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Sheet */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu Admin"
        >
          <div
            className="fixed inset-0 bg-slate-950/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex w-72 flex-col rounded-r-3xl bg-card p-5 shadow-xl">
            <div className="flex items-center justify-between pb-4">
              <span className="font-display text-lg font-extrabold text-foreground">EcoDrop.</span>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setMobileOpen(false)}
                aria-label="Tutup menu"
                className="rounded-full"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            <div className="flex-1 space-y-1">
              {ADMIN_NAV.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-colors',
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
            </div>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-[1440px] px-4 pt-2 lg:px-8">
        <Outlet />
      </main>
    </div>
  );
}
