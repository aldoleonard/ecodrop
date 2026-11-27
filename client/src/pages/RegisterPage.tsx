import { FormEvent, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Leaf, Loader2, QrCode, Wallet } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { EcoDropLogo } from '@/components/shared/EcoDropLogo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getApiErrorMessage } from '@/lib/api';
import { getHomePathForRole, useAuthStore } from '@/stores/auth.store';

const registerFormSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter').max(100),
    email: z.string().trim().email('Masukkan alamat email yang valid'),
    phone: z.string().trim().min(9, 'Nomor telepon minimal 9 digit').max(20),
    password: z.string().min(8, 'Password minimal 8 karakter'),
    confirmPassword: z.string().min(1, 'Konfirmasi password wajib diisi'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Konfirmasi password tidak cocok',
    path: ['confirmPassword'],
  });

export function RegisterPage() {
  const navigate = useNavigate();
  const register = useAuthStore((s) => s.register);

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const parsed = registerFormSchema.safeParse(form);
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      const user = await register({
        fullName: parsed.data.fullName,
        email: parsed.data.email,
        phone: parsed.data.phone,
        password: parsed.data.password,
      });
      toast.success('Akun warga berhasil dibuat');
      navigate(getHomePathForRole(user.role), { replace: true });
    } catch (err) {
      setFormError(getApiErrorMessage(err, 'Registrasi gagal. Periksa kembali data Anda.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="animate-page-enter flex min-h-[100dvh] items-center justify-center bg-background px-4 py-8">
      <div className="grid w-full max-w-[1040px] grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
        {/* Left Deep Charcoal Anchor Panel — unified 1:1 with LoginPage */}
        <aside className="ios-card dark-surface hidden flex-col justify-between gap-8 bg-[#18181B] p-8 text-white lg:col-span-5 lg:flex">
          <div className="space-y-6">
            <Link to="/" className="inline-flex items-center">
              <EcoDropLogo variant="inverted" size="md" />
            </Link>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-[#94D2D6]">Akun Warga · Bandung</p>
              <h1 className="font-display text-3xl font-extrabold leading-[1.12] tracking-tight text-white">
                Mulai kumpulkan Eco-Points dari rumah.
              </h1>
              <p className="text-sm leading-relaxed text-zinc-400">
                Daftar gratis dalam satu menit dan langsung jadwalkan setoran limbah terpilah pertama Anda.
              </p>
            </div>

            <div className="space-y-2.5 pt-1">
              <div className="ios-subcard flex items-start gap-3.5 bg-white/[0.06] p-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-white/10 text-[#94D2D6]">
                  <QrCode className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-white">
                    Booking Cepat &amp; Tiket QR
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">
                    Bisa jemput kurir ke rumah atau antar mandiri ke Drop-Point.
                  </p>
                </div>
              </div>

              <div className="ios-subcard flex items-start gap-3.5 bg-white/[0.06] p-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-white/10 text-[#94D2D6]">
                  <Wallet className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-white">
                    Tukar Reward atau Cairkan
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">
                    Saldo poin bisa ditukar katalog reward maupun e-wallet &amp; bank.
                  </p>
                </div>
              </div>

              <div className="ios-subcard flex items-start gap-3.5 bg-white/[0.06] p-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-white/10 text-[#94D2D6]">
                  <Leaf className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-white">
                    Catatan Jejak CO₂e Pribadi
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">
                    Kontribusi pengurangan emisi karbon tercatat otomatis tiap setoran.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-medium text-zinc-400 transition-colors hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kembali ke Beranda</span>
          </Link>
        </aside>

        {/* Right Pure White Register Bento Card */}
        <main className="ios-card flex flex-col justify-center border border-border/80 bg-card p-6 sm:p-8 lg:col-span-7">
          <div className="mb-6 flex items-center justify-between lg:hidden">
            <Link to="/" className="inline-flex items-center">
              <EcoDropLogo size="sm" />
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Beranda</span>
            </Link>
          </div>

          <div className="space-y-1.5">
            <h2 className="font-display text-2xl font-extrabold tracking-tight text-foreground">
              Daftar Akun Warga
            </h2>
            <p className="text-sm text-muted-foreground">
              Lengkapi data singkat di bawah untuk membuat akun EcoDrop baru.
            </p>
          </div>

          <div className="mt-6 space-y-5">
            {formError && (
              <div
                role="alert"
                className="ios-subcard border border-[#9B2242]/25 bg-destructive-soft px-4 py-3 text-sm text-destructive-ink"
              >
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="reg-name">Nama Lengkap</Label>
                <Input
                  id="reg-name"
                  autoComplete="name"
                  placeholder="Nama lengkap Anda"
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  aria-invalid={Boolean(fieldErrors.fullName)}
                  disabled={isSubmitting}
                />
                {fieldErrors.fullName && (
                  <p className="text-xs text-destructive-ink">{fieldErrors.fullName}</p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="reg-email">Email</Label>
                  <Input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    placeholder="nama@contoh.id"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    aria-invalid={Boolean(fieldErrors.email)}
                    disabled={isSubmitting}
                  />
                  {fieldErrors.email && (
                    <p className="text-xs text-destructive-ink">{fieldErrors.email}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reg-phone">Nomor Telepon</Label>
                  <Input
                    id="reg-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="0812xxxxxxxx"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    aria-invalid={Boolean(fieldErrors.phone)}
                    disabled={isSubmitting}
                  />
                  {fieldErrors.phone && (
                    <p className="text-xs text-destructive-ink">{fieldErrors.phone}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="reg-password">Password</Label>
                  <div className="relative">
                    <Input
                      id="reg-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Minimal 8 karakter"
                      className="pr-11"
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      aria-invalid={Boolean(fieldErrors.password)}
                      disabled={isSubmitting}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                      className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <p className="text-xs text-destructive-ink">{fieldErrors.password}</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reg-confirm">Konfirmasi Password</Label>
                  <div className="relative">
                    <Input
                      id="reg-confirm"
                      type={showConfirm ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Ulangi password"
                      className="pr-11"
                      value={form.confirmPassword}
                      onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                      aria-invalid={Boolean(fieldErrors.confirmPassword)}
                      disabled={isSubmitting}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((prev) => !prev)}
                      aria-label={
                        showConfirm
                          ? 'Sembunyikan konfirmasi password'
                          : 'Tampilkan konfirmasi password'
                      }
                      className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    >
                      {showConfirm ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {fieldErrors.confirmPassword && (
                    <p className="text-xs text-destructive-ink">{fieldErrors.confirmPassword}</p>
                  )}
                </div>
              </div>

              <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Mendaftarkan...</span>
                  </>
                ) : (
                  'Buat Akun'
                )}
              </Button>
            </form>

            <p className="text-center text-sm text-muted-foreground">
              Sudah memiliki akun?{' '}
              <Link to="/login" className="font-semibold text-[#155E63] hover:underline">
                Masuk di sini
              </Link>
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
