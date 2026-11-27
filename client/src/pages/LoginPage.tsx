import { FormEvent, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Loader2, Scale, Truck, Wallet } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { EcoDropLogo } from '@/components/shared/EcoDropLogo';
import { QuickDemoLogin } from '@/components/auth/QuickDemoLogin';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getApiErrorMessage } from '@/lib/api';
import { getHomePathForRole, useAuthStore } from '@/stores/auth.store';
import { Role } from '@/types/auth';

const loginFormSchema = z.object({
  email: z.string().trim().email('Masukkan alamat email yang valid'),
  password: z.string().min(1, 'Password wajib diisi'),
});

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const login = useAuthStore((s) => s.login);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [demoLoadingRole, setDemoLoadingRole] = useState<Role | null>(null);

  function redirectAfterLogin(role: Role) {
    const redirect = searchParams.get('redirect');
    if (redirect && redirect.startsWith('/') && role === 'USER') {
      navigate(redirect, { replace: true });
      return;
    }
    navigate(getHomePathForRole(role), { replace: true });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const parsed = loginFormSchema.safeParse({ email, password });
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      const user = await login(parsed.data);
      toast.success(`Selamat datang, ${user.fullName}`);
      redirectAfterLogin(user.role);
    } catch (err) {
      setFormError(getApiErrorMessage(err, 'Gagal masuk. Periksa kembali email dan password Anda.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDemoLogin(demoEmail: string, demoPassword: string, role: Role) {
    setFormError(null);
    setFieldErrors({});
    setDemoLoadingRole(role);
    try {
      const user = await login({ email: demoEmail, password: demoPassword });
      toast.success(`Masuk sebagai ${user.fullName}`);
      redirectAfterLogin(user.role);
    } catch (err) {
      setFormError(getApiErrorMessage(err, 'Gagal masuk ke akun demo.'));
    } finally {
      setDemoLoadingRole(null);
    }
  }

  const busy = isSubmitting || demoLoadingRole !== null;

  return (
    <div className="animate-page-enter flex min-h-[100dvh] items-center justify-center bg-background px-4 py-8">
      <div className="grid w-full max-w-[1040px] grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
        {/* Left Deep Charcoal Anchor Panel (matches EcoDrop v2.2 60-30-10 system) */}
        <aside className="ios-card dark-surface hidden flex-col justify-between gap-8 bg-[#18181B] p-8 text-white lg:col-span-5 lg:flex">
          <div className="space-y-6">
            <Link to="/" className="inline-flex items-center">
              <EcoDropLogo variant="inverted" size="md" />
            </Link>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-[#94D2D6]">Kota Bandung</p>
              <h1 className="font-display text-3xl font-extrabold leading-[1.12] tracking-tight text-white">
                Setor limbah terpilah, pantau setiap kilogram.
              </h1>
              <p className="text-sm leading-relaxed text-zinc-400">
                Satu akun untuk menjadwalkan penjemputan, memantau status kurir, dan mencairkan Eco-Points.
              </p>
            </div>

            <div className="space-y-2.5 pt-1">
              <div className="ios-subcard flex items-start gap-3.5 bg-white/[0.06] p-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-white/10 text-[#94D2D6]">
                  <Truck className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-white">
                    Jemput Rumah &amp; Setor Mandiri
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">
                    Pilih slot kurir atau antar langsung ke Drop-Point aktif.
                  </p>
                </div>
              </div>

              <div className="ios-subcard flex items-start gap-3.5 bg-white/[0.06] p-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-white/10 text-[#94D2D6]">
                  <Scale className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-white">
                    Timbangan Transparan
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">
                    Tarif per kilogram terkunci sejak pesanan dibuat.
                  </p>
                </div>
              </div>

              <div className="ios-subcard flex items-start gap-3.5 bg-white/[0.06] p-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-white/10 text-[#94D2D6]">
                  <Wallet className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-white">
                    Eco-Points &amp; Jejak CO₂e
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">
                    Saldo otomatis tercatat dan siap ditukar reward atau dicairkan.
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

        {/* Right Pure White Login Bento Card */}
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
              Masuk ke EcoDrop
            </h2>
            <p className="text-sm text-muted-foreground">
              Gunakan akun terdaftar atau pilih akun demo untuk mencoba langsung.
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
                <Label htmlFor="login-email">Email</Label>
                <Input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  placeholder="nama@contoh.id"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
                  disabled={busy}
                />
                {fieldErrors.email && (
                  <p id="login-email-error" className="text-xs text-destructive-ink">
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="login-password">Password</Label>
                <div className="relative">
                  <Input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Masukkan password"
                    className="pr-11"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
                    disabled={busy}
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
                  <p id="login-password-error" className="text-xs text-destructive-ink">
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              <Button type="submit" size="lg" className="w-full" disabled={busy}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Memverifikasi...</span>
                  </>
                ) : (
                  'Masuk'
                )}
              </Button>
            </form>

            <QuickDemoLogin loadingRole={demoLoadingRole} disabled={busy} onSelect={handleDemoLogin} />

            <p className="text-center text-sm text-muted-foreground">
              Belum punya akun warga?{' '}
              <Link to="/register" className="font-semibold text-[#155E63] hover:underline">
                Daftar sekarang
              </Link>
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
