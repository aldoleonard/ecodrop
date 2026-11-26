import { FormEvent, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { EcoDropLogo } from '@/components/shared/EcoDropLogo';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-lg space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <Link to="/" className="inline-flex items-center">
              <EcoDropLogo size="md" />
            </Link>
            <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-foreground">
              Daftar Akun Warga
            </h1>
            <p className="text-xs text-muted-foreground">
              Mulai setor limbah terpilah dan kumpulkan Eco-Points terverifikasi
            </p>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Informasi Akun Baru</CardTitle>
            <CardDescription>Akun yang didaftarkan melalui halaman ini berperan sebagai Warga (USER).</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {formError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-300 bg-destructive-soft px-3.5 py-2.5 text-sm text-destructive-ink"
              >
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="reg-name">Nama Lengkap</Label>
                <Input
                  id="reg-name"
                  placeholder="Nama lengkap Anda"
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  aria-invalid={Boolean(fieldErrors.fullName)}
                  disabled={isSubmitting}
                />
                {fieldErrors.fullName && <p className="text-xs text-destructive-ink">{fieldErrors.fullName}</p>}
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="reg-email">Email</Label>
                  <Input
                    id="reg-email"
                    type="email"
                    placeholder="nama@contoh.id"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    aria-invalid={Boolean(fieldErrors.email)}
                    disabled={isSubmitting}
                  />
                  {fieldErrors.email && <p className="text-xs text-destructive-ink">{fieldErrors.email}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reg-phone">Nomor Telepon</Label>
                  <Input
                    id="reg-phone"
                    type="tel"
                    placeholder="0812xxxxxxxx"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    aria-invalid={Boolean(fieldErrors.phone)}
                    disabled={isSubmitting}
                  />
                  {fieldErrors.phone && <p className="text-xs text-destructive-ink">{fieldErrors.phone}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="reg-password">Password</Label>
                  <Input
                    id="reg-password"
                    type="password"
                    placeholder="Minimal 8 karakter"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    aria-invalid={Boolean(fieldErrors.password)}
                    disabled={isSubmitting}
                  />
                  {fieldErrors.password && <p className="text-xs text-destructive-ink">{fieldErrors.password}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reg-confirm">Konfirmasi Password</Label>
                  <Input
                    id="reg-confirm"
                    type="password"
                    placeholder="Ulangi password"
                    value={form.confirmPassword}
                    onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                    aria-invalid={Boolean(fieldErrors.confirmPassword)}
                    disabled={isSubmitting}
                  />
                  {fieldErrors.confirmPassword && (
                    <p className="text-xs text-destructive-ink">{fieldErrors.confirmPassword}</p>
                  )}
                </div>
              </div>

              <Button type="submit" size="lg" className="mt-2 w-full" disabled={isSubmitting}>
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
              <Link to="/login" className="font-semibold text-primary hover:underline">
                Masuk di sini
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
