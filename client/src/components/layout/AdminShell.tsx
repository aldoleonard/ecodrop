import { useEffect, useState } from 'react';
import {
  Banknote,
  BarChart3,
  ClipboardList,
  Gift,
  Layers,
  LogOut,
  MapPin,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Recycle,
  Route,
  User,
  X,
} from 'lucide-react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { NotificationBell } from '@/components/shared/NotificationBell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';

const ADMIN_GROUPS = [
  {
    label: 'Operasional',
    items: [
      { to: '/admin/analytics', label: 'Analitik & Laporan', icon: BarChart3 },
      { to: '/admin/dispatch', label: 'Smart Dispatch', icon: Route },
      { to: '/admin/orders', label: 'Semua Order', icon: ClipboardList },
    ],
  },
  {
    label: 'Infrastruktur',
    items: [
      { to: '/admin/drop-points', label: 'Drop-Point & Evakuasi', icon: MapPin },
      { to: '/admin/waste-categories', label: 'Kategori Limbah', icon: Layers },
    ],
  },
  {
    label: 'Insentif & Akun',
    items: [
      { to: '/admin/rewards', label: 'Reward & Klaim', icon: Gift },
      { to: '/admin/payouts', label: 'Verifikasi Payout', icon: Banknote },
      { to: '/admin/profile', label: 'Profil Admin', icon: User },
    ],
  },
];

export function AdminShell() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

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

  function renderNavLinks(isCompact: boolean, onNavigate?: () => void) {
    return (
      <div className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {ADMIN_GROUPS.map((group) => (
          <div key={group.label} className="space-y-1">
            {!isCompact && (
              <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {group.label}
              </p>
            )}
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={onNavigate}
                  title={isCompact ? item.label : undefined}
                  aria-label={item.label}
                  className={({ isActive }) =>
                    cn(
                      'relative flex min-h-[40px] items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors',
                      isCompact && 'justify-center px-0',
                      isActive
                        ? 'bg-primary-soft font-semibold text-primary'
                        : 'text-slate-700 hover:bg-muted hover:text-foreground'
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-y-1.5 left-0 w-[3px] rounded-r bg-primary"
                        />
                      )}
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {!isCompact && <span className="truncate">{item.label}</span>}
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-background">
      <aside
        aria-label="Sidebar Admin"
        className={cn(
          'hidden shrink-0 flex-col border-r border-border bg-card transition-[width] duration-200 lg:flex',
          collapsed ? 'w-16' : 'w-60'
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-border px-3">
          <div className={cn('flex items-center gap-2.5 overflow-hidden', collapsed && 'justify-center w-full')}>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Recycle className="h-5 w-5" aria-hidden="true" />
            </span>
            {!collapsed && (
              <div className="truncate">
                <p className="font-display text-sm font-bold leading-4 text-foreground">EcoDrop</p>
                <p className="text-[11px] text-muted-foreground">Command Center</p>
              </div>
            )}
          </div>
          {!collapsed && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setCollapsed(true)}
              aria-expanded={!collapsed}
              aria-label="Ciutkan sidebar"
              className="h-8 w-8"
            >
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            </Button>
          )}
        </div>

        {collapsed && (
          <div className="flex justify-center border-b border-border py-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setCollapsed(false)}
              aria-expanded={!collapsed}
              aria-label="Perluas sidebar"
              className="h-8 w-8"
            >
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        )}

        {renderNavLinks(collapsed)}

        <div className="border-t border-border p-3">
          <Button
            variant="ghost"
            onClick={handleLogout}
            className={cn('w-full justify-start text-slate-700', collapsed && 'justify-center px-0')}
            aria-label="Keluar dari akun"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span>Keluar</span>}
          </Button>
        </div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Menu Admin">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex w-64 flex-col bg-card shadow-lg">
            <div className="flex h-16 items-center justify-between border-b border-border px-4">
              <span className="font-display text-base font-bold text-foreground">EcoDrop Admin</span>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setMobileOpen(false)}
                aria-label="Tutup menu"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            {renderNavLinks(false, () => setMobileOpen(false))}
            <div className="border-t border-border p-3">
              <Button variant="outline" onClick={handleLogout} className="w-full justify-start">
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Keluar</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-border bg-card px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="icon"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Badge variant="primary">ADMIN</Badge>
            <span className="text-sm font-medium text-foreground">{user?.fullName}</span>
          </div>
          <div className="flex items-center gap-3">
            <NotificationBell />
            <span className="tabular-data hidden text-xs text-muted-foreground sm:inline">
              {user?.email}
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 lg:px-6 lg:py-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
