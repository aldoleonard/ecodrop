import { FormEvent, useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Phone,
  Save,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { BadgeIllustration, CourierBadgeIllustration } from '@/components/gamification/GamificationArtwork';
import { CoordinatePickerMap } from '@/components/shared/CoordinatePickerMap';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api, getApiErrorMessage } from '@/lib/api';
import { cn, formatPoints } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { ApiSuccessResponse, AuthUser } from '@/types/auth';
import { CourierBadgeDto, PublicUserProfileDto } from '@/types/order';
import { WalletAchievementsDto } from '@/types/wallet';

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

  // Public badge showcase & privacy (shared by Citizen & Collector)
  const [showPublicBadges, setShowPublicBadges] = useState(user?.showPublicBadges ?? true);
  const [featuredBadgeIds, setFeaturedBadgeIds] = useState<string[]>(user?.featuredBadgeIds ?? []);
  const [achievements, setAchievements] = useState<WalletAchievementsDto | null>(null);
  const [courierBadges, setCourierBadges] = useState<CourierBadgeDto[]>([]);
  const [savingShowcase, setSavingShowcase] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (!user) return;
    if (user.role === 'USER') {
      void api
        .get<ApiSuccessResponse<WalletAchievementsDto>>('/wallet/achievements')
        .then((res) => setAchievements(res.data.data))
        .catch(() => {});
    } else if (user.role === 'COLLECTOR') {
      void api
        .get<ApiSuccessResponse<PublicUserProfileDto>>(`/users/${user.id}/public-profile`)
        .then((res) => {
          if (res.data.data.role === 'COLLECTOR' && res.data.data.allBadges) {
            setCourierBadges(res.data.data.allBadges);
          }
        })
        .catch(() => {});
    }
  }, [user]);

  const initials = (user?.fullName ?? 'U')
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  function toggleFeaturedBadge(badgeId: string) {
    setFeaturedBadgeIds((prev) => {
      if (prev.includes(badgeId)) return prev.filter((id) => id !== badgeId);
      if (prev.length >= 3) {
        toast.info('Maksimal 3 lencana unggulan dapat dipajang sekaligus');
        return prev;
      }
      return [...prev, badgeId];
    });
  }

  async function handleSaveShowcase() {
    setSavingShowcase(true);
    try {
      const res = await api.patch<ApiSuccessResponse<AuthUser>>('/users/profile', {
        showPublicBadges,
        featuredBadgeIds,
      });
      setUser(res.data.data);
      toast.success('Pengaturan tampilan profil publik disimpan');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal menyimpan pengaturan privasi lencana'));
    } finally {
      setSavingShowcase(false);
    }
  }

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

  const isCollector = user?.role === 'COLLECTOR';
  const allBadges = isCollector ? courierBadges : (achievements?.badges ?? []);
  const badgesRoute = isCollector ? '/collector/performance?tab=badges' : '/achievements?tab=badges';

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <div>
        <p className="text-sm font-medium text-muted-foreground">Pengaturan Akun · EcoDrop</p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground sm:text-[32px]">
          Profil &amp; Keamanan
        </h1>
      </div>

      {/* Asymmetric Bento Layout (7 + 5 cols) */}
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
                <Button type="submit" size="default" className="w-full sm:w-auto" disabled={savingProfile}>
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

        {/* Right (5 cols): Matte Deep Charcoal Identity Card + Change Password Card */}
        <div className="flex flex-col gap-4 lg:col-span-5">
          {user && (
            <div className="ios-card border border-[#27272A] bg-primary p-6 text-white selection:bg-white selection:text-foreground">
              <div className="flex items-center gap-4">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-[#2E2E33] bg-[#222226] font-display text-lg font-bold text-white">
                  {initials}
                </span>
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#242429] px-3 py-0.5 text-[11px] font-medium text-[#94D2D6]">
                    <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{ROLE_LABELS[user.role] ?? user.role}</span>
                  </span>
                  <h2 className="mt-1 truncate font-display text-lg font-bold text-white">
                    {user.fullName}
                  </h2>
                </div>
              </div>

              <div className="mt-5 space-y-2.5 text-xs">
                <div className="ios-subcard flex items-center gap-2.5 border border-[#27272A] bg-[#202024] px-4 py-3 text-[#D4D4D8]">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA]" aria-hidden="true" />
                  <span className="truncate">{user.email}</span>
                </div>
                <div className="ios-subcard flex items-center justify-between gap-2.5 border border-[#27272A] bg-[#202024] px-4 py-3 text-[#D4D4D8]">
                  <span className="inline-flex items-center gap-2.5">
                    <Phone className="h-3.5 w-3.5 shrink-0 text-[#A1A1AA]" aria-hidden="true" />
                    <span className="tabular-data">{user.phone || 'Belum diatur'}</span>
                  </span>
                  {user.role === 'USER' && (
                    <span className="tabular-data inline-flex items-center gap-1.5 font-semibold text-[#94D2D6]">
                      <Wallet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {formatPoints(user.pointsBalance)}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Security: Change Kata Sandi */}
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
                  <div className="ios-subcard flex items-start gap-2.5 bg-muted/60 px-4 py-3 text-xs text-muted-foreground">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#67676F]" aria-hidden="true" />
                    <p>
                      Gunakan kombinasi minimal 8 karakter. Anda akan diminta masuk ulang setelah kata sandi diubah.
                    </p>
                  </div>

                  <Button type="submit" variant="outline" size="default" disabled={savingPassword} className="w-full">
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

      {/* Citizen & Collector: Public Profile Badge Showcase & Privacy Controls */}
      {(user?.role === 'USER' || user?.role === 'COLLECTOR') && (
        <Card>
          <CardHeader>
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#155E63]" aria-hidden="true" />
                  <CardTitle>Tampilan &amp; Privasi Profil Publik</CardTitle>
                </div>
                <CardDescription className="mt-1">
                  {isCollector
                    ? 'Atur apakah lencana kurir Anda terlihat saat warga melihat profil Anda di Papan Peringkat atau Detail Pesanan.'
                    : 'Atur apakah lencana Anda terlihat saat warga lain membuka profil Anda di Papan Peringkat Bandung.'}
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="default"
                size="default"
                onClick={() => void handleSaveShowcase()}
                disabled={savingShowcase}
                className="w-full shrink-0 sm:w-auto"
              >
                {savingShowcase ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="h-4 w-4" aria-hidden="true" />
                )}
                <span>Simpan Tampilan</span>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Visibility Toggle (always 2 columns: left text, right switch) */}
            <div className="ios-subcard flex items-center justify-between gap-4 bg-background p-4">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground">Tampilkan lencana di profil publik</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  Email, nomor telepon, dan alamat pribadi Anda selalu dirahasiakan dari publik.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={showPublicBadges}
                aria-label="Tampilkan lencana di profil publik"
                onClick={() => setShowPublicBadges((v) => !v)}
                className={cn(
                  'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors',
                  showPublicBadges ? 'bg-[#155E63]' : 'bg-border'
                )}
              >
                <span
                  className={cn(
                    'inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform',
                    showPublicBadges ? 'translate-x-6' : 'translate-x-1'
                  )}
                />
              </button>
            </div>

            {/* Featured Badges Picker (all 9 slots: unlocked selectable + locked clickable to badges tab) */}
            <div className={cn('space-y-3', !showPublicBadges && 'opacity-50')}>
              <div className="flex flex-col gap-1 text-xs sm:flex-row sm:items-center sm:justify-between">
                <p className="font-semibold text-foreground">
                  Pilih Lencana Unggulan ({featuredBadgeIds.length}/3)
                </p>
                <p className="text-muted-foreground">
                  Lencana terkunci bisa diklik untuk melihat syarat membukanya.
                </p>
              </div>

              {allBadges.length === 0 ? (
                <p className="ios-subcard border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                  Memuat daftar lencana pencapaian...
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {allBadges.map((badge) => {
                    if (!badge.unlocked) {
                      return (
                        <Link
                          key={badge.id}
                          to={badgesRoute}
                          className="ios-subcard group flex items-center gap-3 border border-dashed border-border bg-background/60 p-3.5 text-left transition-colors hover:border-[#155E63]/40 hover:bg-background"
                        >
                          {isCollector ? (
                            <CourierBadgeIllustration badgeId={badge.id} unlocked={false} size={42} />
                          ) : (
                            <BadgeIllustration badgeId={badge.id} unlocked={false} size={42} />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-display text-xs font-bold text-muted-foreground group-hover:text-foreground">
                              {badge.title}
                            </p>
                            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                              <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span className="truncate">{badge.progressText} · Cek misi</span>
                            </p>
                          </div>
                          <ArrowUpRight
                            className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#155E63]"
                            aria-hidden="true"
                          />
                        </Link>
                      );
                    }

                    const selected = featuredBadgeIds.includes(badge.id);
                    return (
                      <button
                        key={badge.id}
                        type="button"
                        disabled={!showPublicBadges}
                        onClick={() => toggleFeaturedBadge(badge.id)}
                        className={cn(
                          'ios-subcard flex items-center gap-3 p-3.5 text-left transition-colors',
                          selected
                            ? 'bg-[#E9F4F4] ring-1 ring-inset ring-[#155E63]/35'
                            : 'border border-border bg-card hover:bg-background'
                        )}
                      >
                        {isCollector ? (
                          <CourierBadgeIllustration badgeId={badge.id} unlocked size={42} />
                        ) : (
                          <BadgeIllustration badgeId={badge.id} unlocked size={42} />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-display text-xs font-bold text-foreground">
                            {badge.title}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {selected ? 'Dipajang utama' : 'Klik untuk pajang'}
                          </p>
                        </div>
                        <span
                          className={cn(
                            'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border',
                            selected
                              ? 'border-[#155E63] bg-[#155E63] text-white'
                              : 'border-border bg-card text-transparent'
                          )}
                        >
                          <Check className="h-3 w-3" aria-hidden="true" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
