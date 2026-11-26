import { FormEvent, useState } from 'react';
import { ArrowLeft, Loader2, MapPin, Recycle, ShieldCheck, Wallet } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { QuickDemoLogin } from '@/components/auth/QuickDemoLogin';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
      toast.success(`Masuk sebagai ${user.fullName} (${user.role})`);
      redirectAfterLogin(user.role);
    } catch (err) {
      setFormError(getApiErrorMessage(err, 'Gagal masuk ke akun demo.'));
    } finally {
      setDemoLoadingRole(null);
    }
  }

  const busy = isSubmitting || demoLoadingRole !== null;

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4 py-8">
      <div className="grid w-full max-w-5xl grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left Obsidian Bento Panel */}
        <div className="hidden flex-col justify-between rounded-[28px] bg-[#14171F] p-8 text-white lg:col-span-5 lg:flex">
          <div className="space-y-6">
            <Link to="/" className="inline-flex items-center gap-2.5 text-white">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary text-white">
                <Recycle className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="font-display text-xl font-extrabold tracking-tight">EcoDrop.</span>
            </Link>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Reverse Logistics • Bandung
              </p>
              <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight">
                Setor limbah terpilah, pantau setiap gram secara transparan.
              </h1>
            </div>

            <div className="space-y-3 pt-2 text-sm text-slate-300">
              <div className="flex items-start gap-3 rounded-2xl bg-white/5 p-3.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" aria-hidden="true" />
                <span>Peta 8 drop-point Bandung dengan pengurutan jarak Haversine &amp; kapasitas live.</span>
              </div>
              <div className="flex items-start gap-3 rounded-2xl bg-white/5 p-3.5">
                <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-[#A78BFA]" aria-hidden="true" />
                <span>Buku besar Eco-Points append-only dengan penukaran reward &amp; payout atomik.</span>
              </div>
              <div className="flex items-start gap-3 rounded-2xl bg-white/5 p-3.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                <span>Pembaruan status order real-time via Server-Sent Events untuk 3 peran.</span>
              </div>
            </div>
          </div>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Kembali ke Peta Publik</span>
          </Link>
        </div>

        {/* Right Crisp White Login Bento */}
        <Card className="rounded-[28px] lg:col-span-7">
          <CardHeader className="p-6 pb-2 sm:p-8 sm:pb-3">
            <div className="mb-3 flex items-center justify-between lg:hidden">
              <Link to="/" className="inline-flex items-center gap-2 text-foreground">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-secondary text-white">
                  <Recycle className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="font-display text-lg font-extrabold">EcoDrop.</span>
              </Link>
              <Link to="/" className="text-xs font-medium text-primary hover:underline">
                Peta Publik
              </Link>
            </div>
            <CardTitle className="text-2xl">Masuk ke Akun</CardTitle>
            <CardDescription>
              Gunakan akun terdaftar Anda atau klik salah satu akun demo di bawah untuk uji langsung.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5 p-6 pt-3 sm:p-8 sm:pt-3">
            {formError && (
              <div
                role="alert"
                className="rounded-2xl border border-rose-300 bg-destructive-soft px-4 py-3 text-sm text-destructive-ink"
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
                <Input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Masukkan password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
                  disabled={busy}
                />
                {fieldErrors.password && (
                  <p id="login-password-error" className="text-xs text-destructive-ink">
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              <Button type="submit" size="lg" className="w-full rounded-full" disabled={busy}>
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
              <Link to="/register" className="font-semibold text-primary hover:underline">
                Daftar sekarang
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
