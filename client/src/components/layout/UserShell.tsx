import { Suspense, useEffect, useRef, useState } from 'react';
import {
  Award,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Compass,
  Gift,
  LayoutDashboard,
  LogOut,
  User,
  Wallet,
} from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { TierEmblem } from '@/components/gamification/GamificationArtwork';
import { PublicProfileModal } from '@/components/gamification/PublicProfileModal';
import { EcoDropLogo } from '@/components/shared/EcoDropLogo';
import { NotificationBell } from '@/components/shared/NotificationBell';
import { api, getApiErrorMessage } from '@/lib/api';
import { getCitizenEcoTier } from '@/lib/gamification';
import { cn, formatPoints } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { ApiSuccessResponse } from '@/types/auth';
import { PublicUserProfileDto } from '@/types/order';
import { WalletSummary } from '@/types/wallet';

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

  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [tierInfo, setTierInfo] = useState<{ name: string; level: number } | null>(null);
  const [selfProfile, setSelfProfile] = useState<PublicUserProfileDto | null>(null);
  const [selfProfileLoading, setSelfProfileLoading] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    api
      .get<ApiSuccessResponse<WalletSummary>>('/wallet/summary')
      .then((res) => {
        if (!active) return;
        const tier = getCitizenEcoTier(res.data.data.totalWeightKg);
        setTierInfo({ name: tier.name, level: tier.level });
      })
      .catch(() => {
        // Ignore non-critical badge load
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleOpenSelfPreview() {
    if (!user) return;
    setMenuOpen(false);
    setSelfProfileLoading(true);
    setSelfProfile(null);
    try {
      const res = await api.get<ApiSuccessResponse<PublicUserProfileDto>>(
        `/users/${user.id}/public-profile`
      );
      setSelfProfile(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat preview profil publik'));
    } finally {
      setSelfProfileLoading(false);
    }
  }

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

  const initials = (user?.fullName ?? 'U')
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  async function handleLogout() {
    setMenuOpen(false);
    await logout();
    toast.success('Anda telah keluar dari akun');
    navigate('/login', { replace: true });
  }

  return (
    <div
      data-map-shell={isMapRoute ? 'true' : undefined}
      className={cn(
        'bg-background pt-[calc(4rem+env(safe-area-inset-top,0px))]',
        isMapRoute
          ? 'flex h-[100dvh] flex-col overflow-hidden'
          : 'min-h-[100dvh] pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] lg:pb-8'
      )}
    >
      <header
        style={{ paddingRight: 'var(--modal-scrollbar-comp, 0px)' }}
        className={cn(
          'fixed inset-x-0 top-0 z-30 border-b bg-card pt-[env(safe-area-inset-top,0px)] transition-[border-color] duration-200',
          scrolled ? 'border-border/70' : 'border-transparent'
        )}
      >
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-4 px-4 lg:px-8">
          {/* Brand */}
          <Link to="/dashboard" className="inline-flex items-center">
            <EcoDropLogo size="md" />
          </Link>

          {/* Material You Floating Segmented Nav Rail (Matches Landing Page) */}
          <nav
            aria-label="Navigasi Warga"
            className="hidden items-center gap-1 rounded-full bg-surface-low p-1 lg:flex"
          >
            {USER_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'inline-flex h-9 select-none touch-manipulation items-center rounded-full px-4 text-sm transition-all duration-150',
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

          {/* Right Utility Cluster with Avatar Dropdown */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {user && (
              <Link
                to="/wallet"
                className="tabular-data hidden h-9 items-center gap-1.5 rounded-full bg-primary-soft px-3.5 text-xs font-bold text-tertiary transition-colors hover:bg-secondary sm:inline-flex"
                title="Saldo Eco-Points Anda"
              >
                <Wallet className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span>{formatPoints(user.pointsBalance)}</span>
              </Link>
            )}

            <NotificationBell />

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-label="Menu akun warga"
                className={cn(
                  'inline-flex h-9 select-none touch-manipulation items-center gap-2 rounded-full px-2 pr-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  menuOpen ? 'bg-surface-low text-foreground' : 'text-foreground hover:bg-surface-low'
                )}
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                  {initials}
                </span>
                <span className="hidden max-w-[120px] truncate sm:inline">{user?.fullName}</span>
                <ChevronDown
                  className={cn(
                    'hidden h-3.5 w-3.5 text-muted-foreground transition-transform duration-150 sm:block',
                    menuOpen && 'rotate-180'
                  )}
                  aria-hidden="true"
                />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="ios-subcard animate-popover-in absolute right-0 mt-2 w-72 border border-border/80 bg-card p-2 shadow-[0_14px_36px_rgba(16,26,21,0.1)]"
                >
                  {/* Clickable Self Public Profile Preview Header */}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handleOpenSelfPreview()}
                    className="flex w-full items-center gap-3 rounded-[14px] bg-surface-low p-3 text-left transition-colors hover:bg-primary-soft"
                  >
                    <TierEmblem level={tierInfo?.level ?? 1} size={40} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-sm font-bold text-foreground">
                        {user?.fullName}
                      </p>
                      <p className="truncate text-xs font-semibold text-primary">
                        {tierInfo ? `Lv.${tierInfo.level} · ${tierInfo.name}` : 'Warga Bandung'}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        Lihat profil publik
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </button>

                  <div className="mt-1.5 space-y-0.5 border-t border-border/70 pt-1.5">
                    <Link
                      to="/achievements"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-[12px] px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-low"
                    >
                      <Award className="h-4 w-4 text-primary" aria-hidden="true" />
                      <span>Pencapaian &amp; Tier</span>
                    </Link>

                    <Link
                      to="/profile"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-[12px] px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-low"
                    >
                      <User className="h-4 w-4 text-primary" aria-hidden="true" />
                      <span>Pengaturan Akun</span>
                    </Link>
                  </div>

                  <div className="mt-1.5 border-t border-border/70 pt-1.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2.5 text-sm font-medium text-destructive transition-colors hover:bg-destructive-soft"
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

      <main
        className={cn(
          'mx-auto w-full max-w-[1360px] px-4 lg:px-8',
          isMapRoute
            ? 'flex min-h-0 flex-1 flex-col overflow-hidden pb-[calc(64px+env(safe-area-inset-bottom,0px)+12px)] pt-3 lg:pb-4 lg:pt-4'
            : 'pt-5 lg:pt-6'
        )}
      >
        <div
          key={location.pathname}
          className={cn('animate-page-enter', isMapRoute && 'flex min-h-0 flex-1 flex-col')}
        >
          <Suspense
            fallback={
              <div className="space-y-6" aria-busy="true">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                  <div className="space-y-2">
                    <div className="h-3.5 w-32 animate-pulse rounded-full bg-surface-low" />
                    <div className="h-8 w-60 animate-pulse rounded-full bg-surface-low" />
                  </div>
                  <div className="h-10 w-36 animate-pulse rounded-full bg-surface-low" />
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

      {/* Sleek Mobile Bottom Navigation Bar (Top-edge active indicator + unified emerald tint) */}
      <nav
        aria-label="Navigasi Bawah Warga"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border/80 bg-card pb-[env(safe-area-inset-bottom,0px)] lg:hidden"
      >
        <div className="grid h-16 grid-cols-5 px-1">
          {USER_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'relative flex min-h-[44px] select-none touch-manipulation flex-col items-center justify-center gap-1 text-[11px] transition-colors active:scale-95',
                    isActive ? 'font-bold text-primary' : 'font-medium text-muted-foreground hover:text-foreground'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      aria-hidden="true"
                      className={cn(
                        'absolute top-0 h-[3px] w-8 rounded-b-full transition-all duration-200',
                        isActive ? 'bg-primary opacity-100' : 'bg-transparent opacity-0'
                      )}
                    />
                    <Icon
                      className="h-5 w-5 transition-transform duration-150"
                      strokeWidth={isActive ? 2.3 : 1.8}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>
      {/* Self Public Profile Preview Modal (accessible from header dropdown anywhere) */}
      <PublicProfileModal
        profile={selfProfile}
        loading={selfProfileLoading}
        onClose={() => {
          setSelfProfile(null);
          setSelfProfileLoading(false);
        }}
      />
    </div>
  );
}
