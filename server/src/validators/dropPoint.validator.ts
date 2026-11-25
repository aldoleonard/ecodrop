import { z } from 'zod';

const optionalBooleanQuery = z
  .enum(['true', 'false'])
  .transform((v) => v === 'true')
  .optional();

export const listDropPointsSchema = z.object({
  query: z
    .object({
      lat: z.coerce.number().min(-90).max(90).optional(),
      lng: z.coerce.number().min(-180).max(180).optional(),
      radiusKm: z.coerce.number().positive().max(200).optional(),
      categoryId: z.string().uuid('categoryId harus berupa UUID valid').optional(),
      capacityStatus: z.enum(['AVAILABLE', 'NEAR_FULL', 'FULL']).optional(),
      isActive: optionalBooleanQuery,
      openOnly: optionalBooleanQuery,
      search: z.string().trim().max(120).optional(),
    })
    .refine((q) => (q.lat === undefined) === (q.lng === undefined), {
      message: 'Parameter lat dan lng harus dikirim bersamaan',
      path: ['lat'],
    }),
});

export const dropPointIdParamSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID drop-point tidak valid'),
  }),
});

export const createDropPointSchema = z.object({
  body: z.object({
    name: z.string().trim().min(3, 'Nama drop-point minimal 3 karakter').max(120),
    address: z.string().trim().min(5, 'Alamat minimal 5 karakter').max(300),
    lat: z.coerce.number().min(-90, 'Latitude minimal -90').max(90, 'Latitude maksimal 90'),
    lng: z.coerce.number().min(-180, 'Longitude minimal -180').max(180, 'Longitude maksimal 180'),
    operatingHours: z.string().trim().min(3, 'Jam operasional wajib diisi').max(60),
    maxCapacityKg: z.coerce.number().positive('Kapasitas maksimal harus lebih dari 0').max(100000),
    isActive: z.boolean().optional().default(true),
    wasteCategoryIds: z
      .array(z.string().uuid('ID kategori tidak valid'))
      .min(1, 'Pilih minimal satu kategori limbah yang diterima'),
  }),
});

export const updateDropPointSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID drop-point tidak valid'),
  }),
  body: z
    .object({
      name: z.string().trim().min(3).max(120).optional(),
      address: z.string().trim().min(5).max(300).optional(),
      lat: z.coerce.number().min(-90).max(90).optional(),
      lng: z.coerce.number().min(-180).max(180).optional(),
      operatingHours: z.string().trim().min(3).max(60).optional(),
      maxCapacityKg: z.coerce.number().positive().max(100000).optional(),
      isActive: z.boolean().optional(),
      wasteCategoryIds: z.array(z.string().uuid()).min(1, 'Minimal satu kategori limbah harus dipilih').optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Minimal satu field harus diubah',
    }),
});

export const evacuateDropPointSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID drop-point tidak valid'),
  }),
  body: z.object({
    partnerName: z.string().trim().max(100).optional(),
    notes: z.string().trim().max(300).optional(),
  }),
});

export const listEvacuationsSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID drop-point tidak valid'),
  }),
  query: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
  }),
});

export type ListDropPointsQuery = z.infer<typeof listDropPointsSchema>['query'];
export type CreateDropPointInput = z.infer<typeof createDropPointSchema>['body'];
export type UpdateDropPointInput = z.infer<typeof updateDropPointSchema>['body'];
export type EvacuateDropPointInput = z.infer<typeof evacuateDropPointSchema>['body'];
