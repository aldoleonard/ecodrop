import { FormEvent, useMemo, useState } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getApiErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';
import { getHomePathForRole, useAuthStore } from '@/stores/auth.store';

const registerFormSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter').max(100),
    email: z.string().trim().email('Masukkan alamat email yang valid'),
    phone: z.string().trim().min(9, 'Nomor telepon minimal 9 digit').max(20),
    password: z.string().min(8, 'Kata sandi minimal 8 karakter'),
    confirmPassword: z.string().min(1, 'Konfirmasi kata sandi wajib diisi'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Konfirmasi kata sandi tidak cocok',
    path: ['confirmPassword'],
  });

function getPasswordStrength(value: string) {
  if (!value) return { score: 0, label: '', barClass: 'bg-muted', textClass: 'text-muted-foreground' };
  let score = 0;
  if (value.length >= 8) score += 1;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score += 1;
  if (/\d/.test(value)) score += 1;
  if (/[^A-Za-z0-9]/.test(value)) score += 1;

  if (score <= 1) {
    return { score: 1, label: 'Lemah', barClass: 'bg-[#9B2242]', textClass: 'text-[#9B2242]' };
  }
  if (score === 2) {
    return { score: 2, label: 'Cukup', barClass: 'bg-[#8A5A12]', textClass: 'text-[#8A5A12]' };
  }
  if (score === 3) {
    return { score: 3, label: 'Kuat', barClass: 'bg-[#155E63]', textClass: 'text-[#155E63]' };
  }
  return { score: 4, label: 'Sangat kuat', barClass: 'bg-[#155E63]', textClass: 'text-[#155E63]' };
}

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

  const strength = useMemo(() => getPasswordStrength(form.password), [form.password]);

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
    <AuthLayout
      title="Daftar Akun Warga"
      subtitle="Lengkapi data singkat di bawah untuk membuat akun EcoDrop baru."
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
              <Label htmlFor="reg-password">Kata Sandi</Label>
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
                <p className="text-xs text-destructive-ink">{fieldErrors.password}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reg-confirm">Konfirmasi Kata Sandi</Label>
              <div className="relative">
                <Input
                  id="reg-confirm"
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Ulangi kata sandi"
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
                      ? 'Sembunyikan konfirmasi kata sandi'
                      : 'Tampilkan konfirmasi kata sandi'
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

          {/* Live Password Strength Meter — always reserves 1 clean row to prevent layout jump */}
          <div className="space-y-1.5 pt-0.5">
            <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
              {[1, 2, 3, 4].map((step) => (
                <div
                  key={step}
                  className={cn(
                    'h-1.5 rounded-full transition-colors duration-200',
                    strength.score >= step ? strength.barClass : 'bg-muted'
                  )}
                />
              ))}
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-muted-foreground">
                Gunakan minimal 8 karakter, kombinasi huruf &amp; angka
              </span>
              {strength.label && (
                <span className={cn('shrink-0 font-semibold', strength.textClass)}>
                  {strength.label}
                </span>
              )}
            </div>
          </div>

          <Button type="submit" size="default" className="w-full" disabled={isSubmitting}>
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
    </AuthLayout>
  );
}
