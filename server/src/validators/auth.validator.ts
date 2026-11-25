import { z } from 'zod';

export const registerSchema = z.object({
  body: z.object({
    fullName: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter').max(100),
    email: z.string().trim().toLowerCase().email('Format email tidak valid'),
    phone: z
      .string()
      .trim()
      .min(9, 'Nomor telepon minimal 9 digit')
      .max(20, 'Nomor telepon maksimal 20 karakter'),
    password: z
      .string()
      .min(8, 'Password minimal 8 karakter')
      .max(100, 'Password maksimal 100 karakter'),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().toLowerCase().email('Format email tidak valid'),
    password: z.string().min(1, 'Password wajib diisi'),
  }),
});

export type RegisterInput = z.infer<typeof registerSchema>['body'];
export type LoginInput = z.infer<typeof loginSchema>['body'];
