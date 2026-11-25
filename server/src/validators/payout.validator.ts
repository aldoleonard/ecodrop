import { PayoutStatus } from '@prisma/client';
import { z } from 'zod';
import { env } from '../config/env';

export const createPayoutSchema = z.object({
  body: z.object({
    pointsAmount: z.coerce
      .number()
      .int('Jumlah poin harus bilangan bulat')
      .min(env.MIN_PAYOUT_POINTS, `Penarikan minimal ${env.MIN_PAYOUT_POINTS} PTS`),
    destinationType: z.enum(['BANK', 'EWALLET']),
    providerName: z.string().trim().min(2, 'Nama bank/e-wallet wajib diisi').max(50),
    accountNumber: z.string().trim().min(5, 'Nomor rekening/e-wallet minimal 5 digit').max(40),
    accountHolderName: z.string().trim().min(2, 'Nama pemilik rekening wajib diisi').max(100),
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
