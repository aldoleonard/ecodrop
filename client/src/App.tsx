import { Suspense, lazy, useEffect } from 'react';
import { AlertTriangle, Check, Info, Loader2, X } from 'lucide-react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Toaster } from 'sonner';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { AdminShell } from '@/components/layout/AdminShell';
import { CollectorShell } from '@/components/layout/CollectorShell';
import { UserShell } from '@/components/layout/UserShell';
import { LandingPage } from '@/pages/LandingPage';
import { LoginPage } from '@/pages/LoginPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { getHomePathForRole, useAuthStore } from '@/stores/auth.store';
import { useRealtimeStore } from '@/stores/realtime.store';

const ExploreDropPointsPage = lazy(() =>
  import('@/pages/ExploreDropPointsPage').then((m) => ({ default: m.ExploreDropPointsPage }))
);
const UserDashboardPage = lazy(() =>
  import('@/pages/UserDashboardPage').then((m) => ({ default: m.UserDashboardPage }))
);
const UserOrdersPage = lazy(() =>
  import('@/pages/orders/UserOrdersPage').then((m) => ({ default: m.UserOrdersPage }))
);
const CreateOrderPage = lazy(() =>
  import('@/pages/orders/CreateOrderPage').then((m) => ({ default: m.CreateOrderPage }))
);
const OrderDetailPage = lazy(() =>
  import('@/pages/orders/OrderDetailPage').then((m) => ({ default: m.OrderDetailPage }))
);
const WalletPage = lazy(() =>
  import('@/pages/wallet/WalletPage').then((m) => ({ default: m.WalletPage }))
);
const RewardsPage = lazy(() =>
  import('@/pages/wallet/RewardsPage').then((m) => ({ default: m.RewardsPage }))
);
const AchievementsPage = lazy(() =>
  import('@/pages/AchievementsPage').then((m) => ({ default: m.AchievementsPage }))
);
const ProfilePage = lazy(() =>
  import('@/pages/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const CollectorTasksPage = lazy(() =>
  import('@/pages/collector/CollectorTasksPage').then((m) => ({ default: m.CollectorTasksPage }))
);
const CollectorDropOffPage = lazy(() =>
  import('@/pages/collector/CollectorDropOffPage').then((m) => ({ default: m.CollectorDropOffPage }))
);
const CollectorPerformancePage = lazy(() =>
  import('@/pages/collector/CollectorPerformancePage').then((m) => ({
    default: m.CollectorPerformancePage,
  }))
);
const AdminAnalyticsPage = lazy(() =>
  import('@/pages/admin/AdminAnalyticsPage').then((m) => ({ default: m.AdminAnalyticsPage }))
);
const AdminDispatchPage = lazy(() =>
  import('@/pages/admin/AdminDispatchPage').then((m) => ({ default: m.AdminDispatchPage }))
);
const AdminDropPointsPage = lazy(() =>
  import('@/pages/admin/AdminDropPointsPage').then((m) => ({ default: m.AdminDropPointsPage }))
);
const AdminWasteCategoriesPage = lazy(() =>
  import('@/pages/admin/AdminWasteCategoriesPage').then((m) => ({
    default: m.AdminWasteCategoriesPage,
  }))
);
const AdminRewardsPage = lazy(() =>
  import('@/pages/admin/AdminRewardsPage').then((m) => ({ default: m.AdminRewardsPage }))
);
const AdminPayoutsPage = lazy(() =>
  import('@/pages/admin/AdminPayoutsPage').then((m) => ({ default: m.AdminPayoutsPage }))
);
const AdminUsersPage = lazy(() =>
  import('@/pages/admin/AdminUsersPage').then((m) => ({ default: m.AdminUsersPage }))
);

function RouteFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center p-8">
      <div className="inline-flex items-center gap-2.5 rounded-full bg-surface-low px-4 py-2 text-xs font-semibold text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
        <span>Memuat halaman...</span>
      </div>
    </div>
  );
}

const ROUTE_TITLES: Array<{ match: (path: string) => boolean; title: string }> = [
  { match: (p) => p === '/', title: 'EcoDrop - Setor & Kelola Limbah Daur Ulang Bandung' },
  { match: (p) => p === '/peta', title: 'Peta Drop-Point - EcoDrop' },
  { match: (p) => p === '/login', title: 'Masuk - EcoDrop' },
  { match: (p) => p === '/register', title: 'Daftar Akun - EcoDrop' },
  { match: (p) => p === '/dashboard', title: 'Ringkasan Warga - EcoDrop' },
  { match: (p) => p === '/explore', title: 'Peta Drop-Point - EcoDrop' },
  { match: (p) => p === '/orders/new', title: 'Buat Pesanan Setor - EcoDrop' },
  { match: (p) => p.startsWith('/orders/'), title: 'Detail Pesanan - EcoDrop' },
  { match: (p) => p === '/orders', title: 'Pesanan Saya - EcoDrop' },
  { match: (p) => p.startsWith('/wallet'), title: 'Eco-Wallet - EcoDrop' },
  { match: (p) => p === '/rewards', title: 'Katalog Reward - EcoDrop' },
  { match: (p) => p === '/achievements', title: 'Pencapaian & Tier - EcoDrop' },
  { match: (p) => p.endsWith('/profile'), title: 'Profil & Keamanan - EcoDrop' },
  { match: (p) => p.startsWith('/collector/manifest'), title: 'Manifest Jemput - EcoDrop Kurir' },
  { match: (p) => p.startsWith('/collector/dropoff'), title: 'Verifikasi Drop-Off - EcoDrop Kurir' },
  { match: (p) => p.startsWith('/collector/drop-points'), title: 'Peta Hub - EcoDrop Kurir' },
  { match: (p) => p.startsWith('/collector/performance'), title: 'Performa Kurir - EcoDrop Kurir' },
  { match: (p) => p === '/admin/analytics' || p === '/admin/dashboard', title: 'Analitik - EcoDrop Admin' },
  { match: (p) => p === '/admin/dispatch' || p === '/admin/orders', title: 'Dispatch & Order - EcoDrop Admin' },
  { match: (p) => p === '/admin/drop-points', title: 'Kelola Drop-Point - EcoDrop Admin' },
  { match: (p) => p === '/admin/waste-categories', title: 'Kategori Limbah - EcoDrop Admin' },
  { match: (p) => p === '/admin/rewards', title: 'Kelola Reward - EcoDrop Admin' },
  { match: (p) => p === '/admin/payouts', title: 'Payout & Gateway - EcoDrop Admin' },
  { match: (p) => p === '/admin/users', title: 'Kelola Pengguna - EcoDrop Admin' },
];

function RouteTitleSync() {
  const { pathname } = useLocation();
  useEffect(() => {
    const found = ROUTE_TITLES.find((r) => r.match(pathname));
    document.title = found ? found.title : 'Halaman Tidak Ditemukan - EcoDrop';
  }, [pathname]);
  return null;
}

function GuestOnly({ children }: { children: React.ReactNode }) {
  const { user, isInitialized } = useAuthStore();
  if (!isInitialized) return null;
  if (user) return <Navigate to={getHomePathForRole(user.role)} replace />;
  return <>{children}</>;
}

export default function App() {
  const refreshSession = useAuthStore((s) => s.refreshSession);
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const connectSse = useRealtimeStore((s) => s.connect);
  const disconnectSse = useRealtimeStore((s) => s.disconnect);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  useEffect(() => {
    if (userId) {
      void connectSse();
    } else {
      disconnectSse();
    }
    return () => disconnectSse();
  }, [userId, connectSse, disconnectSse]);

  return (
    <BrowserRouter>
      <RouteTitleSync />
      <Toaster
        position="top-right"
        offset={20}
        mobileOffset={16}
        gap={10}
        visibleToasts={4}
        toastOptions={{
          duration: 4000,
          classNames: {
            toast: 'ecodrop-toast',
            title: 'ecodrop-toast-title',
            description: 'ecodrop-toast-desc',
            icon: 'ecodrop-toast-icon',
            actionButton: 'ecodrop-toast-action',
            cancelButton: 'ecodrop-toast-cancel',
          },
        }}
        icons={{
          success: (
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-secondary text-primary">
              <Check className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
            </span>
          ),
          error: (
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-destructive-soft text-destructive">
              <X className="h-4 w-4 stroke-[2.5]" aria-hidden="true" />
            </span>
          ),
          warning: (
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-warning-soft text-warning">
              <AlertTriangle className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
            </span>
          ),
          info: (
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary-soft text-primary">
              <Info className="h-4 w-4 stroke-[2.2]" aria-hidden="true" />
            </span>
          ),
          loading: (
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-low text-primary">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            </span>
          ),
        }}
      />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/peta" element={<ExploreDropPointsPage />} />
          <Route
            path="/login"
            element={
              <GuestOnly>
                <LoginPage />
              </GuestOnly>
            }
          />
          <Route
            path="/register"
            element={
              <GuestOnly>
                <RegisterPage />
              </GuestOnly>
            }
          />

          {/* USER (Warga / Contributor) */}
          <Route element={<ProtectedRoute allowedRoles={['USER']} />}>
            <Route element={<UserShell />}>
              <Route path="/dashboard" element={<UserDashboardPage />} />
              <Route path="/explore" element={<ExploreDropPointsPage embeddedInShell />} />
              <Route path="/orders" element={<UserOrdersPage />} />
              <Route path="/orders/new" element={<CreateOrderPage />} />
              <Route path="/orders/:id" element={<OrderDetailPage />} />
              <Route path="/wallet" element={<WalletPage defaultTab="ledger" />} />
              <Route path="/wallet/payout" element={<WalletPage defaultTab="payout" />} />
              <Route path="/rewards" element={<RewardsPage />} />
              <Route path="/achievements" element={<AchievementsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
            </Route>
          </Route>

          {/* COLLECTOR (Kurir / Petugas Lapangan) */}
          <Route element={<ProtectedRoute allowedRoles={['COLLECTOR']} />}>
            <Route element={<CollectorShell />}>
              <Route path="/collector" element={<Navigate to="/collector/manifest" replace />} />
              <Route path="/collector/manifest" element={<CollectorTasksPage />} />
              <Route path="/collector/tasks" element={<Navigate to="/collector/manifest" replace />} />
              <Route path="/collector/dropoff" element={<CollectorDropOffPage />} />
              <Route path="/collector/drop-points" element={<ExploreDropPointsPage embeddedInShell />} />
              <Route path="/collector/performance" element={<CollectorPerformancePage />} />
              <Route path="/collector/profile" element={<ProfilePage />} />
            </Route>
          </Route>

          {/* ADMIN (Pengelola / Dispatcher) */}
          <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
            <Route element={<AdminShell />}>
              <Route path="/admin" element={<Navigate to="/admin/analytics" replace />} />
              <Route path="/admin/dashboard" element={<AdminAnalyticsPage />} />
              <Route path="/admin/analytics" element={<AdminAnalyticsPage />} />
              <Route path="/admin/dispatch" element={<AdminDispatchPage defaultStatus="PENDING" />} />
              <Route path="/admin/orders" element={<AdminDispatchPage defaultStatus="" />} />
              <Route path="/admin/drop-points" element={<AdminDropPointsPage />} />
              <Route path="/admin/waste-categories" element={<AdminWasteCategoriesPage />} />
              <Route path="/admin/categories" element={<Navigate to="/admin/waste-categories" replace />} />
              <Route path="/admin/rewards" element={<AdminRewardsPage />} />
              <Route path="/admin/payouts" element={<AdminPayoutsPage />} />
              <Route path="/admin/users" element={<AdminUsersPage />} />
              <Route path="/admin/fulfillment" element={<Navigate to="/admin/rewards" replace />} />
              <Route path="/admin/profile" element={<ProfilePage />} />
            </Route>
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
