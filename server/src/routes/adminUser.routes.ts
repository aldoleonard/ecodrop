import { NextFunction, Request, Response, Router } from 'express';
import { Role } from '@prisma/client';
import { z } from 'zod';
import { authenticate, authorize } from '../middlewares/auth';
import { validate } from '../middlewares/validate';
import {
  createCollectorAccount,
  listAdminUsers,
  updateAdminUserStatus,
} from '../services/adminUser.service';
import { sendSuccess } from '../utils/apiResponse';

const listUsersSchema = z.object({
  query: z.object({
    role: z.nativeEnum(Role).optional(),
    status: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
    search: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(50).default(12),
  }),
});

const updateStatusSchema = z.object({
  params: z.object({ id: z.string().uuid('ID pengguna tidak valid') }),
  body: z.object({
    isActive: z.boolean(),
    reason: z.string().trim().max(240).optional(),
  }),
});

const createCollectorSchema = z.object({
  body: z.object({
    fullName: z.string().trim().min(2, 'Nama minimal 2 karakter').max(100),
    email: z.string().trim().toLowerCase().email('Format email tidak valid'),
    phone: z.string().trim().min(9, 'Nomor HP minimal 9 digit').max(20),
    password: z.string().min(8, 'Kata sandi minimal 8 karakter').max(100),
    baseDropPointId: z.string().uuid('ID drop-point tidak valid').optional().or(z.literal('')),
  }),
});

const router = Router();
router.use(authenticate, authorize(Role.ADMIN));

router.get('/', validate(listUsersSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const query = req.query as unknown as z.infer<typeof listUsersSchema>['query'];
    const result = await listAdminUsers(query);
    sendSuccess(res, { message: 'Daftar pengguna berhasil dimuat', data: result });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/:id/status',
  validate(updateStatusSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { isActive, reason } = req.body as { isActive: boolean; reason?: string };
      const updated = await updateAdminUserStatus(String(req.params.id), req.user!.id, isActive, reason);
      sendSuccess(res, {
        message: isActive ? 'Akun berhasil diaktifkan kembali' : 'Akun berhasil dinonaktifkan',
        data: updated,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/collectors',
  validate(createCollectorSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = req.body as z.infer<typeof createCollectorSchema>['body'];
      const created = await createCollectorAccount({
        ...body,
        baseDropPointId: body.baseDropPointId || undefined,
      });
      sendSuccess(res, {
        statusCode: 201,
        message: 'Akun kurir baru berhasil dibuat',
        data: created,
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
