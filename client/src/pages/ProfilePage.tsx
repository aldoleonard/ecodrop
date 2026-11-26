import { FormEvent, useState } from 'react';
import { Eye, EyeOff, KeyRound, Loader2, Mail, MapPin, Phone, Save, ShieldCheck, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { CoordinatePickerMap } from '@/components/shared/CoordinatePickerMap';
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
    currentPassword: z.string().min(1, 'Kata sandi saat ini wajib diisi'),
    newPassword: z.string().min(8, 'Kata sandi baru minimal 8 karakter'),
    confirmPassword: z.string().min(1, 'Konfirmasi kata sandi baru wajib diisi'),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: 'Konfirmasi kata sandi baru tidak cocok',
    path: ['confirmPassword'],
  });

const ROLE_LABELS: Record<string, string> = {
  USER: 'Warga Bandung',
  COLLECTOR: 'Kurir Lapangan',
  ADMIN: 'Admin Operasional',
};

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
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});
  const [savingPassword, setSavingPassword] = useState(false);

  const initials = (user?.fullName ?? 'U')
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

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
      toast.success('Kata sandi berhasil diperbarui. Silakan masuk kembali dengan kata sandi baru.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      await logout();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memperbarui kata sandi'));
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <div>
        <p className="text-sm font-medium text-muted-foreground">Pengaturan Akun · EcoDrop</p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground sm:text-[32px]">
          Profil &amp; Keamanan
        </h1>
      </div>

      {/* Asymmetric Bento Layout (7 + 5 cols, flush bottom alignment with zero dead void) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left (7 cols): Personal Info & Default Pickup Location */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Informasi Pribadi &amp; Lokasi Default</CardTitle>
            <CardDescription>
              Alamat dan pin koordinat default otomatis mengisi formulir penjemputan dan mengurutkan peta terdekat.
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
                    className="tabular-data"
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
                <Label htmlFor="prof-address">Alamat Default Rumah</Label>
                <Input
                  id="prof-address"
                  placeholder="Contoh: Jl. Dipatiukur No. 35, Coblong, Bandung"
                  value={defaultAddress}
                  onChange={(e) => setDefaultAddress(e.target.value)}
                  disabled={savingProfile}
                />
              </div>

              {/* Interactive Bandung Map Coordinate Picker */}
              <div className="ios-subcard space-y-3 bg-muted/60 p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#67676F]" aria-hidden="true" />
                  <span>Klik peta untuk menentukan titik koordinat rumah Anda di Bandung</span>
                </div>

                <div className="overflow-hidden rounded-[16px] border border-border">
                  <CoordinatePickerMap
                    lat={defaultLat !== '' && !Number.isNaN(Number(defaultLat)) ? Number(defaultLat) : null}
                    lng={defaultLng !== '' && !Number.isNaN(Number(defaultLng)) ? Number(defaultLng) : null}
                    onChange={(lat, lng) => {
                      setDefaultLat(String(lat));
                      setDefaultLng(String(lng));
                    }}
                    heightClass="h-52"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="prof-lat" className="text-xs text-muted-foreground">
                      Latitude
                    </Label>
                    <Input
                      id="prof-lat"
                      inputMode="decimal"
                      placeholder="-6.9125"
                      className="code-mono text-xs"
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
                    <Label htmlFor="prof-lng" className="text-xs text-muted-foreground">
                      Longitude
                    </Label>
                    <Input
                      id="prof-lng"
                      inputMode="decimal"
                      placeholder="107.6155"
                      className="code-mono text-xs"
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

              <div className="flex justify-end pt-1">
                <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={savingProfile}>
                  {savingProfile ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4" aria-hidden="true" />
                      <span>Simpan Perubahan</span>
                    </>
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Right (5 cols): Deep Charcoal Identity Card + Change Password Card */}
        <div className="flex flex-col gap-4 lg:col-span-5">
          {/* Deep Charcoal Account Identity Anchor Card */}
          {user && (
            <div className="ios-card relative overflow-hidden border border-[#27272A] bg-primary p-6 text-white selection:bg-white selection:text-foreground">
              <svg
                aria-hidden="true"
                viewBox="0 0 420 240"
                fill="none"
                className="pointer-events-none absolute inset-0 h-full w-full"
                preserveAspectRatio="xMaxYMax slice"
              >
                <circle cx="380" cy="220" r="95" stroke="#27272A" strokeWidth="1" />
                <circle cx="380" cy="220" r="155" stroke="#232327" strokeWidth="1" />
                <circle cx="380" cy="220" r="220" stroke="#1F1F23" strokeWidth="1" />
              </svg>

              <div className="relative z-10 flex items-center gap-4">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-[#2E2E33] bg-[#222226] font-display text-lg font-bold text-white">
                  {initials}
                </span>
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#242429] px-3 py-0.5 text-[11px] font-medium text-[#D4D4D8]">
                    <ShieldCheck className="h-3 w-3 shrink-0 text-[#A1A1AA]" aria-hidden="true" />
                    <span>{ROLE_LABELS[user.role] ?? user.role}</span>
                  </span>
                  <h2 className="mt-1 truncate font-display text-lg font-bold text-white">
                    {user.fullName}
                  </h2>
                </div>
              </div>

              <div className="relative z-10 mt-5 space-y-2 text-xs">
                <div className="flex items-center gap-2.5 rounded-full border border-[#27272A] bg-[#202024] px-4 py-2.5 text-[#D4D4D8]">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA]" aria-hidden="true" />
                  <span className="truncate">{user.email}</span>
                </div>
                <div className="flex items-center justify-between gap-2.5 rounded-full border border-[#27272A] bg-[#202024] px-4 py-2.5 text-[#D4D4D8]">
                  <span className="inline-flex items-center gap-2.5">
                    <Phone className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA]" aria-hidden="true" />
                    <span className="tabular-data">{user.phone || 'Belum diatur'}</span>
                  </span>
                  {user.role === 'USER' && (
                    <span className="tabular-data inline-flex items-center gap-1.5 font-semibold text-white">
                      <Wallet className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA]" aria-hidden="true" />
                      {formatPoints(user.pointsBalance)}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Security: Change Kata Sandi (flush bottom alignment with security note above button) */}
          <Card className="flex flex-1 flex-col">
            <CardHeader>
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 shrink-0 text-[#67676F]" aria-hidden="true" />
                <CardTitle>Keamanan Kata Sandi</CardTitle>
              </div>
              <CardDescription>
                Seluruh sesi aktif akan otomatis keluar setelah kata sandi diperbarui.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col">
              <form onSubmit={handlePasswordSubmit} className="flex flex-1 flex-col justify-between gap-4" noValidate>
                <div className="space-y-3.5">
                <div className="space-y-1.5">
                  <Label htmlFor="pw-current">Kata Sandi Saat Ini</Label>
                  <div className="relative">
                    <Input
                      id="pw-current"
                      type={showCurrentPw ? 'text' : 'password'}
                      className="pr-11"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      aria-invalid={Boolean(passwordErrors.currentPassword)}
                      disabled={savingPassword}
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPw((v) => !v)}
                      aria-label={showCurrentPw ? 'Sembunyikan kata sandi saat ini' : 'Tampilkan kata sandi saat ini'}
                      className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-[#67676F] transition-colors hover:bg-muted hover:text-foreground"
                    >
                      {showCurrentPw ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                    </button>
                  </div>
                  {passwordErrors.currentPassword && (
                    <p className="text-xs text-destructive-ink">{passwordErrors.currentPassword}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pw-new">Kata Sandi Baru</Label>
                  <div className="relative">
                    <Input
                      id="pw-new"
                      type={showNewPw ? 'text' : 'password'}
                      placeholder="Minimal 8 karakter"
                      className="pr-11"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      aria-invalid={Boolean(passwordErrors.newPassword)}
                      disabled={savingPassword}
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPw((v) => !v)}
                      aria-label={showNewPw ? 'Sembunyikan kata sandi baru' : 'Tampilkan kata sandi baru'}
                      className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-[#67676F] transition-colors hover:bg-muted hover:text-foreground"
                    >
                      {showNewPw ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                    </button>
                  </div>
                  {passwordErrors.newPassword && (
                    <p className="text-xs text-destructive-ink">{passwordErrors.newPassword}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pw-confirm">Konfirmasi Kata Sandi Baru</Label>
                  <div className="relative">
                    <Input
                      id="pw-confirm"
                      type={showConfirmPw ? 'text' : 'password'}
                      className="pr-11"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      aria-invalid={Boolean(passwordErrors.confirmPassword)}
                      disabled={savingPassword}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPw((v) => !v)}
                      aria-label={showConfirmPw ? 'Sembunyikan konfirmasi kata sandi' : 'Tampilkan konfirmasi kata sandi'}
                      className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-[#67676F] transition-colors hover:bg-muted hover:text-foreground"
                    >
                      {showConfirmPw ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                    </button>
                  </div>
                  {passwordErrors.confirmPassword && (
                    <p className="text-xs text-destructive-ink">{passwordErrors.confirmPassword}</p>
                  )}
                </div>
                </div>

                <div className="space-y-3 pt-1">
                  <div className="ios-subcard flex items-start gap-2.5 bg-muted/60 px-3.5 py-3 text-xs text-muted-foreground">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#67676F]" aria-hidden="true" />
                    <p>
                      Gunakan kombinasi minimal 8 karakter. Anda akan diminta masuk ulang setelah kata sandi diubah.
                    </p>
                  </div>

                  <Button type="submit" variant="outline" size="lg" disabled={savingPassword} className="w-full">
                    {savingPassword ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>Memperbarui...</span>
                      </>
                    ) : (
                      <span>Perbarui Kata Sandi</span>
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
