import { CalendarClock, Layers, MapPin, ShieldCheck, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatPoints } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';

interface RolePlaceholderPageProps {
  title: string;
  description: string;
  targetPhase: string;
  highlights: string[];
}

export function RolePlaceholderPage({
  title,
  description,
  targetPhase,
  highlights,
}: RolePlaceholderPageProps) {
  const user = useAuthStore((s) => s.user);
  const profilePath =
    user?.role === 'ADMIN'
      ? '/admin/profile'
      : user?.role === 'COLLECTOR'
        ? '/collector/profile'
        : '/profile';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        </div>
        <Badge variant="primary">{targetPhase}</Badge>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Sesi Akun Aktif</CardTitle>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-primary">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <CardDescription>Terautentikasi via JWT Access Token & HttpOnly Refresh Cookie</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="rounded-xl border border-border bg-muted/70 p-3.5 text-sm">
              <p className="font-semibold text-foreground">{user?.fullName}</p>
              <p className="tabular-data text-xs text-muted-foreground">{user?.email}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Badge variant="primary">{user?.role}</Badge>
                {user?.role === 'USER' && (
                  <Badge variant="points" className="tabular-data">
                    <Wallet className="h-3 w-3" aria-hidden="true" />
                    {formatPoints(user.pointsBalance)}
                  </Badge>
                )}
              </div>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link to={profilePath}>Kelola Profil & Alamat Default</Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Cakupan Modul Terjadwal</CardTitle>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-primary">
                <Layers className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <CardDescription>
              App Shell Fase 1 sudah siap. Komponen bisnis berikut akan diisi pada {targetPhase}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {highlights.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/40 p-3 text-sm text-foreground"
                >
                  <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        {user?.defaultAddress && (
          <Card className="lg:col-span-12">
            <CardHeader>
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-primary" aria-hidden="true" />
                <CardTitle>Alamat Default Tersimpan</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-700">
              <span>{user.defaultAddress}</span>
              {user.defaultLat != null && user.defaultLng != null && (
                <span className="tabular-data rounded-md bg-muted px-2.5 py-1 text-xs text-muted-foreground">
                  {user.defaultLat.toFixed(4)}, {user.defaultLng.toFixed(4)}
                </span>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
