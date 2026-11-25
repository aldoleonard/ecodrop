import { FormEvent, useState } from 'react';
import { Loader2, Recycle } from 'lucide-react';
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
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-lg space-y-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Recycle className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="font-display text-xl font-bold tracking-tight text-foreground">
              EcoDrop Suite
            </h1>
            <p className="text-xs text-muted-foreground">
              Platform logistik daur ulang & buku besar Eco-Points
            </p>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Masuk ke Akun</CardTitle>
            <CardDescription>
              Gunakan akun terdaftar Anda atau pilih salah satu akun demo di bawah.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {formError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-300 bg-destructive-soft px-3.5 py-2.5 text-sm text-destructive-ink"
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
