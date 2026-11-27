import { RedemptionStatus } from '@prisma/client';
import { z } from 'zod';

export const rewardIdParamSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID reward tidak valid'),
  }),
});

export const redeemRewardSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID reward tidak valid'),
  }),
  body: z
    .object({
      quantity: z.coerce.number().int().min(1, 'Jumlah minimal 1').max(10, 'Maksimal 10 item per penukaran').optional().default(1),
    })
    .optional()
    .default({ quantity: 1 }),
});

export const createRewardSchema = z.object({
  body: z.object({
    name: z.string().trim().min(3, 'Nama reward minimal 3 karakter').max(120),
    description: z.string().trim().min(5, 'Deskripsi minimal 5 karakter').max(400),
    category: z.string().trim().min(2, 'Kategori reward wajib diisi').max(40),
    pointsCost: z.coerce.number().int().positive('Harga poin harus lebih dari 0'),
    stock: z.coerce.number().int().min(0, 'Stok tidak boleh negatif'),
    imageUrl: z.string().trim().url().optional().nullable(),
    isActive: z.boolean().optional().default(true),
  }),
});

export const updateRewardSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID reward tidak valid'),
  }),
  body: z
    .object({
      name: z.string().trim().min(3).max(120).optional(),
      description: z.string().trim().min(5).max(400).optional(),
      category: z.string().trim().min(2).max(40).optional(),
      pointsCost: z.coerce.number().int().positive().optional(),
      stock: z.coerce.number().int().min(0).optional(),
      imageUrl: z.string().trim().url().nullable().optional(),
      isActive: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Minimal satu field harus diubah',
    }),
});

export const listAdminRedemptionsSchema = z.object({
  query: z.object({
    status: z.nativeEnum(RedemptionStatus).optional(),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
  }),
});

export const fulfillRedemptionSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID klaim tidak valid'),
  }),
  body: z.object({
    notes: z.string().trim().max(300).optional(),
  }),
});

export type CreateRewardInput = z.infer<typeof createRewardSchema>['body'];
export type UpdateRewardInput = z.infer<typeof updateRewardSchema>['body'];
