import { useEffect } from 'react';
import { AlertTriangle, Check, Info, Loader2, X } from 'lucide-react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { AdminShell } from '@/components/layout/AdminShell';
import { CollectorShell } from '@/components/layout/CollectorShell';
import { UserShell } from '@/components/layout/UserShell';
import { AchievementsPage } from '@/pages/AchievementsPage';
import { AdminAnalyticsPage } from '@/pages/admin/AdminAnalyticsPage';
import { AdminDispatchPage } from '@/pages/admin/AdminDispatchPage';
import { AdminDropPointsPage } from '@/pages/admin/AdminDropPointsPage';
import { AdminPayoutsPage } from '@/pages/admin/AdminPayoutsPage';
import { AdminRewardsPage } from '@/pages/admin/AdminRewardsPage';
import { AdminWasteCategoriesPage } from '@/pages/admin/AdminWasteCategoriesPage';
import { CollectorDropOffPage } from '@/pages/collector/CollectorDropOffPage';
import { CollectorPerformancePage } from '@/pages/collector/CollectorPerformancePage';
import { CollectorTasksPage } from '@/pages/collector/CollectorTasksPage';
import { ExploreDropPointsPage } from '@/pages/ExploreDropPointsPage';
import { LandingPage } from '@/pages/LandingPage';
import { LoginPage } from '@/pages/LoginPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { CreateOrderPage } from '@/pages/orders/CreateOrderPage';
import { OrderDetailPage } from '@/pages/orders/OrderDetailPage';
import { UserOrdersPage } from '@/pages/orders/UserOrdersPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { RegisterPage } from '@/pages/RegisterPage';
import { UserDashboardPage } from '@/pages/UserDashboardPage';
import { RewardsPage } from '@/pages/wallet/RewardsPage';
import { WalletPage } from '@/pages/wallet/WalletPage';
import { getHomePathForRole, useAuthStore } from '@/stores/auth.store';
import { useRealtimeStore } from '@/stores/realtime.store';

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
            <Route path="/admin/fulfillment" element={<Navigate to="/admin/rewards" replace />} />
            <Route path="/admin/profile" element={<ProfilePage />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
