import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { getHomePathForRole, useAuthStore } from '@/stores/auth.store';
import { Role } from '@/types/auth';

interface ProtectedRouteProps {
  allowedRoles?: Role[];
}

export function ProtectedRoute({ allowedRoles }: ProtectedRouteProps) {
  const { user, isInitialized } = useAuthStore();
  const location = useLocation();

  if (!isInitialized) {
    return (
      <div className="min-h-[100dvh] bg-background" aria-busy="true">
        <span className="sr-only">Memuat sesi akun...</span>
        {/* Header Bar Skeleton matching UserShell */}
        <div className="border-b border-border/80 bg-background/90">
          <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between px-4 lg:px-8">
            <div className="flex items-center gap-2.5">
              <Skeleton className="h-9 w-9 rounded-[12px]" />
              <Skeleton className="h-5 w-20 rounded-full" />
            </div>
            <div className="hidden items-center gap-6 lg:flex">
              {[1, 2, 3, 4, 5].map((n) => (
                <Skeleton key={n} className="h-4 w-14 rounded-full" />
              ))}
            </div>
            <div className="flex items-center gap-2.5">
              <Skeleton className="hidden h-5 w-20 rounded-full sm:block" />
              <Skeleton className="h-9 w-9 rounded-full" />
              <Skeleton className="h-9 w-28 rounded-full" />
            </div>
          </div>
        </div>

        {/* Main Bento Skeleton matching dashboard shell */}
        <div className="mx-auto max-w-[1360px] space-y-6 px-4 pt-6 lg:px-8 lg:pt-8">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div className="space-y-2">
              <Skeleton className="h-4 w-40 rounded-full" />
              <Skeleton className="h-9 w-64 rounded-full" />
            </div>
            <div className="grid grid-cols-3 gap-6 sm:flex">
              {[1, 2, 3].map((n) => (
                <div key={n} className="space-y-1.5">
                  <Skeleton className="h-3 w-16 rounded-full" />
                  <Skeleton className="h-7 w-20 rounded-full" />
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <Skeleton className="ios-card h-64 lg:col-span-5" />
            <div className="space-y-4 lg:col-span-7">
              <Skeleton className="ios-card h-36" />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Skeleton className="ios-card h-24" />
                <Skeleton className="ios-card h-24" />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    const redirect = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${redirect}`} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getHomePathForRole(user.role)} replace />;
  }

  return <Outlet />;
}
