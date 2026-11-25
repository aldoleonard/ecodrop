import { FormEvent, useState } from 'react';
import { KeyRound, Loader2, MapPin, Save, UserCheck } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { CoordinatePickerMap } from '@/components/shared/CoordinatePickerMap';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api, getApiErrorMessage } from '@/lib/api';
import { formatPoints } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { ApiSuccessResponse, AuthUser } from '@/types/auth';

const profileSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Nama minimal 2 karakter').max(100),
    phone: z.string().trim().min(9, 'Nomor telepon minimal 9 digit').max(20),
    defaultAddress: z.string().trim().max(255),
    defaultLat: z.string().trim(),
    defaultLng: z.string().trim(),
  })
  .refine(
    (v) => (v.defaultLat === '' && v.defaultLng === '') || (v.defaultLat !== '' && v.defaultLng !== ''),
    { message: 'Isi kedua koordinat latitude dan longitude bersamaan', path: ['defaultLat'] }
  );

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Password saat ini wajib diisi'),
    newPassword: z.string().min(8, 'Password baru minimal 8 karakter'),
    confirmPassword: z.string().min(1, 'Konfirmasi password baru wajib diisi'),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: 'Konfirmasi password baru tidak cocok',
    path: ['confirmPassword'],
  });

export function ProfilePage() {
  const { user, setUser, logout } = useAuthStore();

  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [defaultAddress, setDefaultAddress] = useState(user?.defaultAddress ?? '');
  const [defaultLat, setDefaultLat] = useState(user?.defaultLat != null ? String(user.defaultLat) : '');
  const [defaultLng, setDefaultLng] = useState(user?.defaultLng != null ? String(user.defaultLng) : '');
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});
  const [savingPassword, setSavingPassword] = useState(false);

  async function handleProfileSubmit(e: FormEvent) {
    e.preventDefault();
    setProfileErrors({});

    const parsed = profileSchema.safeParse({ fullName, phone, defaultAddress, defaultLat, defaultLng });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!next[key]) next[key] = issue.message;
      }
      setProfileErrors(next);
      return;
    }

    const latNum = defaultLat !== '' ? Number(defaultLat) : null;
    const lngNum = defaultLng !== '' ? Number(defaultLng) : null;
    if (latNum !== null && (Number.isNaN(latNum) || latNum < -90 || latNum > 90)) {
      setProfileErrors({ defaultLat: 'Latitude harus berupa angka antara -90 hingga 90' });
      return;
    }
    if (lngNum !== null && (Number.isNaN(lngNum) || lngNum < -180 || lngNum > 180)) {
      setProfileErrors({ defaultLng: 'Longitude harus berupa angka antara -180 hingga 180' });
      return;
    }

    setSavingProfile(true);
    try {
      const res = await api.patch<ApiSuccessResponse<AuthUser>>('/users/profile', {
        fullName: parsed.data.fullName,
        phone: parsed.data.phone,
        defaultAddress: parsed.data.defaultAddress || null,
        defaultLat: latNum,
        defaultLng: lngNum,
      });
      setUser(res.data.data);
      toast.success('Profil dan alamat default berhasil disimpan');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memperbarui profil'));
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePasswordSubmit(e: FormEvent) {
    e.preventDefault();
    setPasswordErrors({});

    const parsed = passwordSchema.safeParse({ currentPassword, newPassword, confirmPassword });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!next[key]) next[key] = issue.message;
      }
      setPasswordErrors(next);
      return;
    }

    setSavingPassword(true);
    try {
      await api.patch('/users/password', {
        currentPassword: parsed.data.currentPassword,
        newPassword: parsed.data.newPassword,
      });
      toast.success('Password berhasil diperbarui. Silakan masuk kembali dengan password baru.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      await logout();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memperbarui password'));
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="space-y-5 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Pengaturan Profil & Keamanan
          </h1>
          <p className="text-sm text-muted-foreground">
            Kelola identitas akun, alamat default penjemputan, dan keamanan password Anda.
          </p>
        </div>
        {user && (
          <div className="flex items-center gap-2">
            <Badge variant="primary">{user.role}</Badge>
            {user.role === 'USER' && (
              <Badge variant="points" className="tabular-data">
                {formatPoints(user.pointsBalance)}
              </Badge>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-primary" aria-hidden="true" />
              <CardTitle>Informasi Pribadi & Alamat Default</CardTitle>
            </div>
            <CardDescription>
              Alamat dan koordinat default akan mengisi formulir booking penjemputan secara otomatis.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleProfileSubmit} className="space-y-4" noValidate>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="prof-name">Nama Lengkap</Label>
                  <Input
                    id="prof-name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    aria-invalid={Boolean(profileErrors.fullName)}
                    disabled={savingProfile}
                  />
                  {profileErrors.fullName && (
                    <p className="text-xs text-destructive-ink">{profileErrors.fullName}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="prof-phone">Nomor Telepon</Label>
                  <Input
                    id="prof-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    aria-invalid={Boolean(profileErrors.phone)}
                    disabled={savingProfile}
                  />
                  {profileErrors.phone && (
                    <p className="text-xs text-destructive-ink">{profileErrors.phone}</p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prof-email">Email Akun</Label>
                <Input id="prof-email" value={user?.email ?? ''} disabled />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prof-address">Alamat Default Rumah</Label>
                <Input
                  id="prof-address"
                  placeholder="Contoh: Jl. Bangka Raya No. 18, Jakarta Selatan"
                  value={defaultAddress}
                  onChange={(e) => setDefaultAddress(e.target.value)}
                  disabled={savingProfile}
                />
              </div>

              <div className="space-y-3 rounded-xl border border-border bg-muted/70 p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                  <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>Klik pada peta untuk menaruh pin koordinat rumah Anda</span>
                </div>
                <CoordinatePickerMap
                  lat={defaultLat !== '' && !Number.isNaN(Number(defaultLat)) ? Number(defaultLat) : null}
                  lng={defaultLng !== '' && !Number.isNaN(Number(defaultLng)) ? Number(defaultLng) : null}
                  onChange={(lat, lng) => {
                    setDefaultLat(String(lat));
                    setDefaultLng(String(lng));
                  }}
                  heightClass="h-48"
                />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="prof-lat" className="text-xs">
                      Latitude
                    </Label>
                    <Input
                      id="prof-lat"
                      inputMode="decimal"
                      placeholder="-6.2542"
                      className="tabular-data"
                      value={defaultLat}
                      onChange={(e) => setDefaultLat(e.target.value)}
                      aria-invalid={Boolean(profileErrors.defaultLat)}
                      disabled={savingProfile}
                    />
                    {profileErrors.defaultLat && (
                      <p className="text-xs text-destructive-ink">{profileErrors.defaultLat}</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="prof-lng" className="text-xs">
                      Longitude
                    </Label>
                    <Input
                      id="prof-lng"
                      inputMode="decimal"
                      placeholder="106.8178"
                      className="tabular-data"
                      value={defaultLng}
                      onChange={(e) => setDefaultLng(e.target.value)}
                      aria-invalid={Boolean(profileErrors.defaultLng)}
                      disabled={savingProfile}
                    />
                    {profileErrors.defaultLng && (
                      <p className="text-xs text-destructive-ink">{profileErrors.defaultLng}</p>
                    )}
                  </div>
                </div>
              </div>

              <Button type="submit" disabled={savingProfile}>
                {savingProfile ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" aria-hidden="true" />
                    <span>Simpan Profil</span>
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-primary" aria-hidden="true" />
              <CardTitle>Ganti Password</CardTitle>
            </div>
            <CardDescription>
              Demi keamanan, seluruh sesi aktif akan dicabut setelah password diganti.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePasswordSubmit} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="pw-current">Password Saat Ini</Label>
                <Input
                  id="pw-current"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  aria-invalid={Boolean(passwordErrors.currentPassword)}
                  disabled={savingPassword}
                />
                {passwordErrors.currentPassword && (
                  <p className="text-xs text-destructive-ink">{passwordErrors.currentPassword}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pw-new">Password Baru</Label>
                <Input
                  id="pw-new"
                  type="password"
                  placeholder="Minimal 8 karakter"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  aria-invalid={Boolean(passwordErrors.newPassword)}
                  disabled={savingPassword}
                />
                {passwordErrors.newPassword && (
                  <p className="text-xs text-destructive-ink">{passwordErrors.newPassword}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pw-confirm">Konfirmasi Password Baru</Label>
                <Input
                  id="pw-confirm"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  aria-invalid={Boolean(passwordErrors.confirmPassword)}
                  disabled={savingPassword}
                />
                {passwordErrors.confirmPassword && (
                  <p className="text-xs text-destructive-ink">{passwordErrors.confirmPassword}</p>
                )}
              </div>

              <Button type="submit" variant="secondary" disabled={savingPassword} className="w-full">
                {savingPassword ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Memperbarui...</span>
                  </>
                ) : (
                  'Perbarui Password'
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
