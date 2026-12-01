import { Suspense, useEffect, useRef, useState } from 'react';
import {
  Banknote,
  BarChart3,
  ChevronDown,
  Gift,
  Layers,
  LogOut,
  MapPin,
  Route,
  User,
  Users,
} from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { EcoDropLogo } from '@/components/shared/EcoDropLogo';
import { NotificationBell } from '@/components/shared/NotificationBell';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';

const ADMIN_NAV = [
  { to: '/admin/analytics', label: 'Analitik', mobileLabel: 'Analitik', icon: BarChart3 },
  { to: '/admin/dispatch', label: 'Dispatch', mobileLabel: 'Dispatch', icon: Route },
  { to: '/admin/drop-points', label: 'Drop-Point', mobileLabel: 'Hub', icon: MapPin },
  { to: '/admin/waste-categories', label: 'Kategori', mobileLabel: 'Kategori', icon: Layers },
  { to: '/admin/rewards', label: 'Reward', mobileLabel: 'Reward', icon: Gift },
  { to: '/admin/payouts', label: 'Payout', mobileLabel: 'Payout', icon: Banknote },
  { to: '/admin/users', label: 'Pengguna', mobileLabel: 'Akun', icon: Users },
];

export function AdminShell() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const initials = (user?.fullName ?? 'A')
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  async function handleLogout() {
    setMenuOpen(false);
    await logout();
    toast.success('Sesi admin ditutup');
    navigate('/login', { replace: true });
  }

  return (
    <div className="min-h-[100dvh] bg-background pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] pt-[calc(4rem+env(safe-area-inset-top,0px))] lg:pb-8">
      {/* Fixed Pure White Header aligned 100% with UserShell */}
      <header
        style={{ paddingRight: 'var(--modal-scrollbar-comp, 0px)' }}
        className={cn(
          'fixed inset-x-0 top-0 z-30 border-b bg-card pt-[env(safe-area-inset-top,0px)] transition-[border-color] duration-200',
          scrolled ? 'border-border/70' : 'border-transparent'
        )}
      >
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-4 px-4 lg:px-8">
          {/* Brand */}
          <Link to="/admin/analytics" className="inline-flex items-center gap-2">
            <EcoDropLogo size="md" />
            <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-bold text-tertiary">
              Admin
            </span>
          </Link>

          {/* Center: Material You Floating Segmented Nav Rail (Zero shadow on active pill) */}
          <nav
            aria-label="Navigasi Admin"
            className="hidden items-center gap-1 rounded-full bg-surface-low p-1 lg:flex"
          >
            {ADMIN_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'inline-flex h-9 select-none touch-manipulation items-center rounded-full px-3.5 text-sm transition-colors duration-150',
                    isActive
                      ? 'bg-card font-bold text-primary'
                      : 'font-medium text-muted-foreground hover:text-foreground'
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Right: Notification + Avatar Dropdown */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <NotificationBell />

            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-label="Menu akun admin"
                className={cn(
                  'inline-flex h-9 items-center gap-2 rounded-full pl-1 pr-2.5 text-sm font-semibold text-foreground transition-colors',
                  menuOpen ? 'bg-surface-low' : 'hover:bg-surface-low'
                )}
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                  {initials}
                </span>
                <span className="hidden max-w-[120px] truncate sm:inline">{user?.fullName}</span>
                <ChevronDown
                  className={cn(
                    'hidden h-3.5 w-3.5 text-muted-foreground transition-transform duration-150 sm:inline',
                    menuOpen && 'rotate-180'
                  )}
                  aria-hidden="true"
                />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="animate-popover-in ios-subcard absolute right-0 mt-2 w-60 border border-border bg-card p-1.5 shadow-[0_14px_36px_rgba(16,26,21,0.12)]"
                >
                  <div className="border-b border-border/70 px-3 py-2.5">
                    <p className="truncate text-sm font-bold text-foreground">{user?.fullName}</p>
                    <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
                  </div>
                  <div className="mt-1 space-y-0.5">
                    <Link
                      to="/admin/profile"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-[12px] px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-surface-low"
                    >
                      <User className="h-4 w-4 text-primary" aria-hidden="true" />
                      <span>Pengaturan Akun</span>
                    </Link>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => void handleLogout()}
                      className="flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2 text-sm font-medium text-destructive-ink transition-colors hover:bg-destructive-soft"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      <span>Keluar</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1360px] px-4 pt-5 lg:px-8 lg:pt-6">
        <div key={location.pathname} className="animate-page-enter">
          <Suspense
            fallback={
              <div className="space-y-6" aria-busy="true">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                  <div className="space-y-2">
                    <div className="h-3.5 w-36 animate-pulse rounded-full bg-surface-low" />
                    <div className="h-8 w-64 animate-pulse rounded-full bg-surface-low" />
                  </div>
                  <div className="h-10 w-40 animate-pulse rounded-full bg-surface-low" />
                </div>
                <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
                  <div className="h-10 w-full animate-pulse rounded-full bg-surface-low lg:w-96" />
                  <div className="h-10 w-full animate-pulse rounded-full bg-surface-low lg:w-72" />
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <div key={n} className="ios-card h-56 animate-pulse bg-surface-low" />
                  ))}
                </div>
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </div>
      </main>

      {/* Sleek Mobile Bottom Navigation Bar (Pixel-matched with UserShell) */}
      <nav
        aria-label="Navigasi Bawah Admin"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border/80 bg-card pb-[env(safe-area-inset-bottom,0px)] lg:hidden"
      >
        <div className="flex h-16 items-center overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'relative flex min-h-[44px] min-w-[54px] flex-1 select-none touch-manipulation flex-col items-center justify-center gap-1 text-[10px] transition-colors active:scale-95',
                    isActive ? 'font-bold text-primary' : 'font-medium text-muted-foreground hover:text-foreground'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      aria-hidden="true"
                      className={cn(
                        'absolute top-0 h-[3px] w-7 rounded-b-full transition-all duration-200',
                        isActive ? 'bg-primary opacity-100' : 'bg-transparent opacity-0'
                      )}
                    />
                    <Icon
                      className="h-5 w-5 transition-transform duration-150"
                      strokeWidth={isActive ? 2.3 : 1.8}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.mobileLabel}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
