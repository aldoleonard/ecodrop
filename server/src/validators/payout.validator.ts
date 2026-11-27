import { PayoutStatus } from '@prisma/client';
import { z } from 'zod';
import { env } from '../config/env';

export const VALID_PAYOUT_PROVIDERS = {
  EWALLET: ['GoPay', 'OVO', 'DANA', 'ShopeePay', 'LinkAja'] as const,
  BANK: ['BCA', 'BRI', 'BNI', 'Mandiri', 'BSI', 'CIMB Niaga', 'Bank Permata', 'Bank Jago', 'SeaBank'] as const,
};

export const createPayoutSchema = z.object({
  body: z
    .object({
      pointsAmount: z.coerce
        .number()
        .int('Jumlah poin harus bilangan bulat')
        .min(env.MIN_PAYOUT_POINTS, `Penarikan minimal ${env.MIN_PAYOUT_POINTS} PTS`),
      destinationType: z.enum(['BANK', 'EWALLET']),
      providerName: z.string().trim().min(2, 'Pilih bank atau e-wallet tujuan').max(50),
      accountNumber: z
        .string()
        .trim()
        .regex(/^\d+$/, 'Nomor rekening atau e-wallet hanya boleh berisi angka'),
      accountHolderName: z
        .string()
        .trim()
        .min(3, 'Nama pemilik akun minimal 3 karakter')
        .max(100, 'Nama pemilik akun maksimal 100 karakter')
        .regex(/^[a-zA-Z\s.'-]+$/, 'Nama pemilik akun hanya boleh berisi huruf dan tanda baca nama'),
    })
    .superRefine((data, ctx) => {
      const allowedProviders: readonly string[] = VALID_PAYOUT_PROVIDERS[data.destinationType];
      if (!allowedProviders.includes(data.providerName)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['providerName'],
          message:
            data.destinationType === 'EWALLET'
              ? 'Pilih e-wallet yang didukung (GoPay, OVO, DANA, ShopeePay, LinkAja)'
              : 'Pilih bank tujuan yang didukung',
        });
      }

      if (data.destinationType === 'EWALLET') {
        if (!/^08\d{8,13}$/.test(data.accountNumber)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['accountNumber'],
            message: 'Nomor e-wallet harus berupa nomor HP valid (diawali 08, 10-15 digit)',
          });
        }
      } else if (!/^\d{8,16}$/.test(data.accountNumber)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['accountNumber'],
          message: 'Nomor rekening bank harus terdiri dari 8-16 digit angka',
        });
      }
    }),
});

export const listAdminPayoutsSchema = z.object({
  query: z.object({
    status: z.nativeEnum(PayoutStatus).optional(),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
  }),
});

export const payoutIdParamSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID pengajuan payout tidak valid'),
  }),
});

export const processPayoutPayloadSchema = z.object({
  transferReference: z.string().trim().min(3, 'Nomor referensi/catatan transfer wajib diisi minimal 3 karakter').max(150).optional(),
  adminNotes: z.string().trim().min(3).max(300).optional(),
}).refine((d) => Boolean(d.transferReference || d.adminNotes), {
  message: 'Referensi transfer atau catatan admin wajib diisi',
  path: ['transferReference'],
});

export const rejectPayoutSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID pengajuan payout tidak valid'),
  }),
  body: z.object({
    rejectionReason: z.string().trim().min(5, 'Alasan penolakan wajib minimal 5 karakter').max(300),
  }),
});

export type CreatePayoutInput = z.infer<typeof createPayoutSchema>['body'];
