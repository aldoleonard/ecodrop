import { FormEvent, useState } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { QuickDemoLogin } from '@/components/auth/QuickDemoLogin';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getApiErrorMessage } from '@/lib/api';
import { getHomePathForRole, useAuthStore } from '@/stores/auth.store';
import { Role } from '@/types/auth';

const loginFormSchema = z.object({
  email: z.string().trim().email('Masukkan alamat email yang valid'),
  password: z.string().min(1, 'Kata sandi wajib diisi'),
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
      setFormError(
        getApiErrorMessage(err, 'Gagal masuk. Periksa kembali email dan kata sandi Anda.')
      );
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
    <AuthLayout
      title="Masuk ke EcoDrop"
      subtitle="Gunakan akun terdaftar atau pilih akun demo untuk mencoba langsung."
    >
      <div className="space-y-5">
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
            <Label htmlFor="login-password">Kata Sandi</Label>
            <div className="relative">
              <Input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Masukkan kata sandi"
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
                aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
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

          <Button type="submit" size="default" className="w-full" disabled={busy}>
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
    </AuthLayout>
  );
}
