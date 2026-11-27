import { z } from 'zod';

export const updateProfileSchema = z.object({
  body: z
    .object({
      fullName: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter').max(100).optional(),
      phone: z.string().trim().min(9, 'Nomor telepon minimal 9 digit').max(20).optional(),
      defaultAddress: z.string().trim().max(255).nullable().optional(),
      defaultLat: z.number().min(-90, 'Latitude minimal -90').max(90, 'Latitude maksimal 90').nullable().optional(),
      defaultLng: z.number().min(-180, 'Longitude minimal -180').max(180, 'Longitude maksimal 180').nullable().optional(),
      showPublicBadges: z.boolean().optional(),
      featuredBadgeIds: z.array(z.string().trim().min(1).max(40)).max(3, 'Maksimal 3 lencana unggulan').optional(),
    })
    .refine(
      (data) => {
        const hasLat = data.defaultLat !== undefined && data.defaultLat !== null;
        const hasLng = data.defaultLng !== undefined && data.defaultLng !== null;
        return hasLat === hasLng;
      },
      { message: 'Koordinat latitude dan longitude harus diisi bersamaan', path: ['defaultLat'] }
    ),
});

export const updatePasswordSchema = z.object({
  body: z
    .object({
      currentPassword: z.string().min(1, 'Password saat ini wajib diisi'),
      newPassword: z.string().min(8, 'Password baru minimal 8 karakter').max(100),
    })
    .refine((data) => data.currentPassword !== data.newPassword, {
      message: 'Password baru harus berbeda dari password saat ini',
      path: ['newPassword'],
    }),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>['body'];
export type UpdatePasswordInput = z.infer<typeof updatePasswordSchema>['body'];
