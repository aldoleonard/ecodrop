import { OrderMode, OrderStatus, TimeSlot } from '@prisma/client';
import { z } from 'zod';

const orderItemInputSchema = z.object({
  wasteCategoryId: z.string().uuid('ID kategori limbah tidak valid'),
  estimatedWeightKg: z.coerce
    .number()
    .min(0.1, 'Estimasi berat minimal 0.1 kg')
    .max(500, 'Estimasi berat maksimal 500 kg'),
});

export const createOrderSchema = z.object({
  body: z
    .object({
      mode: z.nativeEnum(OrderMode),
      scheduledDate: z.string().min(1, 'Tanggal jadwal wajib diisi'),
      timeSlot: z.nativeEnum(TimeSlot),
      dropPointId: z.string().uuid('ID drop-point tidak valid').optional(),
      pickupAddress: z.string().trim().min(5, 'Alamat penjemputan minimal 5 karakter').max(300).optional(),
      pickupLat: z.coerce.number().min(-90).max(90).optional(),
      pickupLng: z.coerce.number().min(-180).max(180).optional(),
      userNotes: z.string().trim().max(300).optional(),
      items: z
        .array(orderItemInputSchema)
        .min(1, 'Pilih minimal 1 kategori limbah')
        .refine(
          (items) => new Set(items.map((i) => i.wasteCategoryId)).size === items.length,
          'Kategori limbah yang sama tidak boleh duplikat dalam satu pesanan'
        ),
    })
    .superRefine((data, ctx) => {
      const parsedDate = new Date(data.scheduledDate);
      if (Number.isNaN(parsedDate.getTime())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['scheduledDate'],
          message: 'Format tanggal tidak valid',
        });
      }

      if (data.mode === OrderMode.PICKUP) {
        if (!data.pickupAddress) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['pickupAddress'],
            message: 'Alamat penjemputan wajib diisi untuk mode PICKUP',
          });
        }
        if (data.pickupLat === undefined || data.pickupLng === undefined) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['pickupLat'],
            message: 'Koordinat pin jemput wajib ditentukan untuk mode PICKUP',
          });
        }
      } else if (!data.dropPointId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['dropPointId'],
          message: 'Drop-point tujuan wajib dipilih untuk mode SELF_DROPOFF',
        });
      }
    }),
});

export const listMyOrdersSchema = z.object({
  query: z.object({
    status: z.nativeEnum(OrderStatus).optional(),
    mode: z.nativeEnum(OrderMode).optional(),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(50).default(20),
  }),
});

export const orderIdParamSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID order tidak valid'),
  }),
});

export const listAdminOrdersSchema = z.object({
  query: z.object({
    status: z.nativeEnum(OrderStatus).optional(),
    mode: z.nativeEnum(OrderMode).optional(),
    dropPointId: z.string().uuid().optional(),
    search: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
  }),
});

export const assignOrderSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID order tidak valid'),
  }),
  body: z.object({
    collectorId: z.string().uuid('ID kurir tidak valid'),
    dropPointId: z.string().uuid('ID drop-point tidak valid').optional(),
  }),
});

export const adminCancelOrderSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID order tidak valid'),
  }),
  body: z.object({
    reason: z.string().trim().min(5, 'Alasan pembatalan wajib diisi minimal 5 karakter').max(300),
  }),
});

export const listCollectorOrdersSchema = z.object({
  query: z.object({
    status: z.nativeEnum(OrderStatus).optional(),
    date: z.string().trim().optional(),
    mode: z.nativeEnum(OrderMode).optional(),
  }),
});

export const bookingCodeParamSchema = z.object({
  params: z.object({
    bookingCode: z.string().trim().min(4, 'Kode booking tidak valid').max(20),
  }),
});

export const declineOrderSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID order tidak valid'),
  }),
  body: z.object({
    reason: z.string().trim().min(5, 'Alasan penolakan wajib diisi minimal 5 karakter').max(300),
  }),
});

export const updateCourierLocationSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID order tidak valid'),
  }),
  body: z.object({
    lat: z.coerce.number().min(-90).max(90),
    lng: z.coerce.number().min(-180).max(180),
  }),
});

export const collectorCancelOrderSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID order tidak valid'),
  }),
  body: z.object({
    reason: z.string().trim().min(8, 'Alasan pembatalan lapangan wajib diisi minimal 8 karakter').max(300),
  }),
});

export const createReviewSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID order tidak valid'),
  }),
  body: z.object({
    rating: z.coerce.number().int().min(1, 'Rating minimal 1 bintang').max(5, 'Rating maksimal 5 bintang'),
    tags: z.array(z.string().trim().min(2).max(40)).max(4, 'Maksimal 4 tag penilaian').default([]),
    comment: z.string().trim().max(300, 'Komentar maksimal 300 karakter').optional(),
  }),
});

export const rescheduleOrderSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID order tidak valid'),
  }),
  body: z.object({
    scheduledDate: z
      .string()
      .min(1, 'Tanggal jadwal wajib diisi')
      .refine((v) => !Number.isNaN(new Date(v).getTime()), 'Format tanggal tidak valid'),
    timeSlot: z.nativeEnum(TimeSlot),
  }),
});

export const verifyOrderItemSchema = z.object({
  orderItemId: z.string().uuid('orderItemId tidak valid'),
  actualWeightKg: z.coerce.number().min(0, 'Berat aktual tidak boleh negatif').max(500),
});

export const verifyOrderPayloadSchema = z.object({
  items: z.array(verifyOrderItemSchema).min(1, 'Data timbangan item wajib diisi'),
  collectorNotes: z.string().trim().max(500).optional(),
  dropPointId: z.string().uuid('ID drop-point tidak valid').optional(),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>['body'];
export type ListMyOrdersQuery = z.infer<typeof listMyOrdersSchema>['query'];
export type ListAdminOrdersQuery = z.infer<typeof listAdminOrdersSchema>['query'];
export type VerifyOrderPayload = z.infer<typeof verifyOrderPayloadSchema>;
