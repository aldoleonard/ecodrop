import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { AdminShell } from '@/components/layout/AdminShell';
import { CollectorShell } from '@/components/layout/CollectorShell';
import { UserShell } from '@/components/layout/UserShell';
import { AdminDispatchPage } from '@/pages/admin/AdminDispatchPage';
import { AdminDropPointsPage } from '@/pages/admin/AdminDropPointsPage';
import { AdminPayoutsPage } from '@/pages/admin/AdminPayoutsPage';
import { AdminRewardsPage } from '@/pages/admin/AdminRewardsPage';
import { AdminWasteCategoriesPage } from '@/pages/admin/AdminWasteCategoriesPage';
import { CollectorDropOffPage } from '@/pages/collector/CollectorDropOffPage';
import { CollectorTasksPage } from '@/pages/collector/CollectorTasksPage';
import { ExploreDropPointsPage } from '@/pages/ExploreDropPointsPage';
import { LoginPage } from '@/pages/LoginPage';
import { CreateOrderPage } from '@/pages/orders/CreateOrderPage';
import { OrderDetailPage } from '@/pages/orders/OrderDetailPage';
import { UserOrdersPage } from '@/pages/orders/UserOrdersPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { RegisterPage } from '@/pages/RegisterPage';
import { RolePlaceholderPage } from '@/pages/RolePlaceholderPage';
import { RewardsPage } from '@/pages/wallet/RewardsPage';
import { WalletPage } from '@/pages/wallet/WalletPage';
import { getHomePathForRole, useAuthStore } from '@/stores/auth.store';
import { useRealtimeStore } from '@/stores/realtime.store';

function PublicHome() {
  const { user, isInitialized } = useAuthStore();
  if (!isInitialized) return null;
  if (user && (user.role === 'ADMIN' || user.role === 'COLLECTOR')) {
    return <Navigate to={getHomePathForRole(user.role)} replace />;
  }
  return <ExploreDropPointsPage />;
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
      <Toaster position="top-right" richColors={false} toastOptions={{ duration: 4500 }} />
      <Routes>
        <Route path="/" element={<PublicHome />} />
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
            <Route path="/dashboard" element={<WalletPage defaultTab="ledger" />} />
            <Route path="/explore" element={<ExploreDropPointsPage embeddedInShell />} />
            <Route path="/orders" element={<UserOrdersPage />} />
            <Route path="/orders/new" element={<CreateOrderPage />} />
            <Route path="/orders/:id" element={<OrderDetailPage />} />
            <Route path="/wallet" element={<WalletPage defaultTab="ledger" />} />
            <Route path="/wallet/payout" element={<WalletPage defaultTab="payout" />} />
            <Route path="/rewards" element={<RewardsPage />} />
            <Route path="/profile" element={<ProfilePage />} />
          </Route>
        </Route>

        {/* COLLECTOR (Kurir / Petugas Lapangan) */}
        <Route element={<ProtectedRoute allowedRoles={['COLLECTOR']} />}>
          <Route element={<CollectorShell />}>
            <Route path="/collector/manifest" element={<CollectorTasksPage />} />
            <Route path="/collector/tasks" element={<Navigate to="/collector/manifest" replace />} />
            <Route path="/collector/dropoff" element={<CollectorDropOffPage />} />
            <Route path="/collector/profile" element={<ProfilePage />} />
          </Route>
        </Route>

        {/* ADMIN (Pengelola / Dispatcher) */}
        <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
          <Route element={<AdminShell />}>
            <Route
              path="/admin/analytics"
              element={
                <RolePlaceholderPage
                  title="Dashboard Analitik & Laporan"
                  description="Pantau tonase bulanan, reduksi CO₂e, okupansi kritis, dan ekspor CSV."
                  targetPhase="Fase 5"
                  highlights={[
                    '4 KPI utama termasuk indikator drop-point kritis > 80%',
                    'Grafik Recharts tren tonase per kategori limbah',
                    'Grafik rasio mode Pickup vs Self Drop-Off',
                    'Ekspor CSV transaksi selesai dengan sanitasi formula',
                  ]}
                />
              }
            />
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

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
