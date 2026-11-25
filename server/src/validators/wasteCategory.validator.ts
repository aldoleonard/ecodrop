import { z } from 'zod';

const booleanQuery = z
  .enum(['true', 'false'])
  .transform((v) => v === 'true')
  .optional();

export const listWasteCategoriesSchema = z.object({
  query: z.object({
    activeOnly: booleanQuery,
  }),
});

export const createWasteCategorySchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, 'Nama kategori minimal 2 karakter').max(80),
    description: z.string().trim().max(300).optional().nullable(),
    pointsPerKg: z.coerce.number().int('Poin/kg harus bilangan bulat').positive('Poin/kg harus lebih dari 0'),
    co2FactorPerKg: z.coerce
      .number()
      .positive('Faktor CO2e/kg harus lebih dari 0')
      .max(100, 'Faktor CO2e/kg terlalu besar'),
    isActive: z.boolean().optional().default(true),
  }),
});

export const updateWasteCategorySchema = z.object({
  params: z.object({
    id: z.string().uuid('ID kategori tidak valid'),
  }),
  body: z
    .object({
      name: z.string().trim().min(2, 'Nama kategori minimal 2 karakter').max(80).optional(),
      description: z.string().trim().max(300).nullable().optional(),
      pointsPerKg: z.coerce.number().int().positive('Poin/kg harus lebih dari 0').optional(),
      co2FactorPerKg: z.coerce.number().positive('Faktor CO2e/kg harus lebih dari 0').max(100).optional(),
      isActive: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Minimal satu field harus diubah',
    }),
});

export const wasteCategoryIdParamSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID kategori tidak valid'),
  }),
});

export type CreateWasteCategoryInput = z.infer<typeof createWasteCategorySchema>['body'];
export type UpdateWasteCategoryInput = z.infer<typeof updateWasteCategorySchema>['body'];
