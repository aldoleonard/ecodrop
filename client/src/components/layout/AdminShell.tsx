import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Banknote,
  BarChart3,
  Gift,
  Layers,
  LogOut,
  MapPin,
  Menu,
  Route,
  X,
} from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { EcoDropLogo } from '@/components/shared/EcoDropLogo';
import { NotificationBell } from '@/components/shared/NotificationBell';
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
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const initials = (user?.fullName ?? 'A')
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setMobileOpen(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen]);

  async function handleLogout() {
    await logout();
    toast.success('Sesi admin ditutup');
    navigate('/login', { replace: true });
  }

  return (
    <div className="min-h-[100dvh] bg-background pb-12">
      {/* Clean Sticky Header aligned 100% with UserShell & CollectorShell */}
      <header className="sticky top-0 z-30 shrink-0 border-b border-border/80 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-4 px-4 lg:px-8">
          {/* Left: Brand + Mobile Trigger */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi admin"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-muted lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <Link to="/admin/analytics" className="inline-flex items-center gap-2">
              <EcoDropLogo size="md" />
              <span className="hidden rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground xl:inline">
                Admin
              </span>
            </Link>
          </div>

          {/* Center: Clean Underline Navigation */}
          <nav aria-label="Navigasi Admin" className="hidden h-full items-center gap-1 lg:flex">
            {ADMIN_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'relative inline-flex h-full items-center px-3.5 text-sm transition-colors duration-150',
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

          {/* Right: Notification + Profile Chip + Logout */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <NotificationBell />

            <NavLink
              to="/admin/profile"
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
              onClick={() => void handleLogout()}
              aria-label="Keluar dari akun admin"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Portaled Mobile Navigation Drawer */}
      {mobileOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Menu Admin"
          >
            <div
              className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <div className="relative z-10 flex w-72 flex-col rounded-r-[30px] border-r border-border bg-card p-5 shadow-xl">
              <div className="flex items-center justify-between border-b border-border/80 pb-4">
                <EcoDropLogo size="sm" />
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Tutup menu"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="mt-4 flex-1 space-y-1">
                {ADMIN_NAV.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        cn(
                          'flex min-h-[44px] items-center gap-3 rounded-full px-4 text-sm font-medium transition-colors',
                          isActive
                            ? 'bg-primary font-semibold text-primary-foreground'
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
          </div>,
          document.body
        )}

      <main className="mx-auto max-w-[1360px] px-4 pt-6 lg:px-8">
        <div key={location.pathname} className="animate-page-enter">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
