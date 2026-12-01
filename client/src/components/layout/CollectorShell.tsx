import { Suspense, useEffect, useRef, useState } from 'react';
import {
  Award,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Compass,
  LogOut,
  QrCode,
  User,
} from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { CollectorRankEmblem } from '@/components/gamification/GamificationArtwork';
import { PublicProfileModal } from '@/components/gamification/PublicProfileModal';
import { EcoDropLogo } from '@/components/shared/EcoDropLogo';
import { NotificationBell } from '@/components/shared/NotificationBell';
import { api, getApiErrorMessage } from '@/lib/api';
import { COLLECTOR_RANKS, getCollectorShiftProgress } from '@/lib/gamification';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { ApiSuccessResponse } from '@/types/auth';
import { PublicUserProfileDto } from '@/types/order';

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

  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [rankInfo, setRankInfo] = useState<{ name: string; level: number; totalKg: number } | null>(null);
  const [selfProfile, setSelfProfile] = useState<PublicUserProfileDto | null>(null);
  const [selfProfileLoading, setSelfProfileLoading] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;
    api
      .get<ApiSuccessResponse<PublicUserProfileDto>>(`/users/${user.id}/public-profile`)
      .then((res) => {
        if (!active || res.data.data.role !== 'COLLECTOR') return;
        const progress = getCollectorShiftProgress(
          res.data.data.completedOrders,
          res.data.data.totalWeightKg
        );
        const level = Math.max(
          1,
          COLLECTOR_RANKS.findIndex((r) => r.name === progress.rankName) + 1
        );
        setRankInfo({ name: progress.rankName, level, totalKg: res.data.data.totalWeightKg });
      })
      .catch(() => {
        // Non-critical rank badge load
      });
    return () => {
      active = false;
    };
  }, [user]);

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
      toast.error(getApiErrorMessage(err, 'Gagal memuat profil dan radar performa kurir'));
    } finally {
      setSelfProfileLoading(false);
    }
  }

  const initials = (user?.fullName ?? 'K')
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  async function handleLogout() {
    setMenuOpen(false);
    await logout();
    toast.success('Sesi kurir ditutup');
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
      {/* Fixed Pure White Header aligned 100% with UserShell & AdminShell */}
      <header
        style={{ paddingRight: 'var(--modal-scrollbar-comp, 0px)' }}
        className={cn(
          'fixed inset-x-0 top-0 z-30 border-b bg-card pt-[env(safe-area-inset-top,0px)] transition-[border-color] duration-200',
          scrolled ? 'border-border/70' : 'border-transparent'
        )}
      >
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-4 px-4 lg:px-8">
          {/* Brand */}
          <Link to="/collector/manifest" className="inline-flex items-center gap-2">
            <EcoDropLogo size="md" />
            <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-bold text-tertiary">
              Kurir
            </span>
          </Link>

          {/* Material You Floating Segmented Nav Rail (Zero shadow on active pill) */}
          <nav
            aria-label="Navigasi Kurir"
            className="hidden items-center gap-1 rounded-full bg-surface-low p-1 lg:flex"
          >
            {COLLECTOR_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'inline-flex h-9 select-none touch-manipulation items-center rounded-full px-4 text-sm transition-colors duration-150',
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
            <NotificationBell />

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-label="Menu akun kurir"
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
                    'hidden h-3.5 w-3.5 text-muted-foreground transition-transform duration-150 sm:block',
                    menuOpen && 'rotate-180'
                  )}
                  aria-hidden="true"
                />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="ios-subcard animate-popover-in absolute right-0 mt-2 w-72 border border-border bg-card p-2 shadow-[0_14px_36px_rgba(16,26,21,0.12)]"
                >
                  {/* Clickable Self Collector Profile & Radar Preview */}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handleOpenSelfPreview()}
                    className="flex w-full items-center gap-3 rounded-[14px] bg-surface-low p-3 text-left transition-colors hover:bg-primary-soft"
                  >
                    <CollectorRankEmblem totalKg={rankInfo?.totalKg ?? 0} size={40} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-sm font-bold text-foreground">
                        {user?.fullName}
                      </p>
                      <p className="truncate text-xs font-bold text-primary">
                        {rankInfo ? `Lv.${rankInfo.level} · ${rankInfo.name}` : 'Kurir Lapangan'}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        Lihat profil publik
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </button>

                  <div className="mt-1.5 space-y-0.5 border-t border-border/70 pt-1.5">
                    <Link
                      to="/collector/performance"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-[12px] px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-low"
                    >
                      <Award className="h-4 w-4 text-primary" aria-hidden="true" />
                      <span>Pencapaian &amp; Tier</span>
                    </Link>

                    <Link
                      to="/collector/profile"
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
                      className="flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2.5 text-sm font-medium text-destructive-ink transition-colors hover:bg-destructive-soft"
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
                    <div className="h-3.5 w-36 animate-pulse rounded-full bg-surface-low" />
                    <div className="h-8 w-64 animate-pulse rounded-full bg-surface-low" />
                  </div>
                  <div className="h-10 w-40 animate-pulse rounded-full bg-surface-low" />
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
        aria-label="Navigasi Bawah Kurir"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border/80 bg-card pb-[env(safe-area-inset-bottom,0px)] lg:hidden"
      >
        <div className="grid h-16 grid-cols-3 px-1">
          {COLLECTOR_NAV.map((item) => {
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
                    <span>{item.mobileLabel}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>

      {/* Self Collector Profile, Radar & Badges Modal */}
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
