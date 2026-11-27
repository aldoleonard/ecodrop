import { useEffect, useRef, useState } from 'react';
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
      className={cn(
        'bg-background pt-[calc(4rem+env(safe-area-inset-top,0px))]',
        isMapRoute
          ? 'flex h-[100dvh] flex-col overflow-hidden'
          : 'min-h-[100dvh] pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] lg:pb-8'
      )}
    >
      <header
        style={{ paddingRight: 'var(--modal-scrollbar-comp, 0px)' }}
        className="fixed inset-x-0 top-0 z-30 border-b border-border/80 bg-background/90 pt-[env(safe-area-inset-top,0px)] backdrop-blur-md"
      >
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-4 px-4 lg:px-8">
          {/* Brand */}
          <Link to="/dashboard" className="inline-flex items-center">
            <EcoDropLogo size="md" />
          </Link>

          {/* Clean Underline Navigation */}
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

          {/* Right Utility Cluster with Avatar Dropdown */}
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

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-label="Menu akun warga"
                className={cn(
                  'inline-flex h-9 items-center gap-2 rounded-full px-2 pr-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  menuOpen ? 'bg-muted text-foreground' : 'text-foreground hover:bg-muted/70'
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
                  className="ios-subcard animate-popover-in absolute right-0 mt-2 w-72 border border-border bg-card p-2 shadow-[0_14px_36px_rgba(24,24,27,0.12)]"
                >
                  {/* Clickable Self Public Profile Preview Header */}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handleOpenSelfPreview()}
                    className="flex w-full items-center gap-3 rounded-[14px] bg-background/80 p-3 text-left transition-colors hover:bg-muted"
                  >
                    <TierEmblem level={tierInfo?.level ?? 1} size={40} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-sm font-bold text-foreground">
                        {user?.fullName}
                      </p>
                      <p className="truncate text-xs font-semibold text-[#155E63]">
                        {tierInfo ? `Lv.${tierInfo.level} · ${tierInfo.name}` : 'Warga Bandung'}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        Lihat preview profil publik
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </button>

                  <div className="mt-1.5 space-y-0.5 border-t border-border/80 pt-1.5">
                    <Link
                      to="/achievements"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-[12px] px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-background"
                    >
                      <Award className="h-4 w-4 text-[#155E63]" aria-hidden="true" />
                      <span>Pencapaian &amp; Tier</span>
                    </Link>

                    <Link
                      to="/profile"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-[12px] px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-background"
                    >
                      <User className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                      <span>Pengaturan Akun</span>
                    </Link>
                  </div>

                  <div className="mt-1.5 border-t border-border/80 pt-1.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2.5 text-sm font-medium text-[#9B2242] transition-colors hover:bg-destructive-soft"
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
