import { NextFunction, Request, Response } from 'express';
import { Role } from '@prisma/client';
import {
  createDropPoint,
  deleteDropPoint,
  evacuateDropPoint,
  getDropPointById,
  listDropPointEvacuations,
  listDropPoints,
  updateDropPoint,
} from '../services/dropPoint.service';
import { sendSuccess } from '../utils/apiResponse';
import { AppError } from '../utils/appError';
import { ListDropPointsQuery } from '../validators/dropPoint.validator';

export async function getDropPoints(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const query = req.query as unknown as ListDropPointsQuery;
    const data = await listDropPoints(query);
    sendSuccess(res, {
      message: 'Daftar drop-point berhasil dimuat',
      data,
    });
  } catch (err) {
    next(err);
  }
}

export async function getDropPointDetail(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const includeAdminHistory = req.user?.role === Role.ADMIN;
    const data = await getDropPointById(String(req.params.id), includeAdminHistory);
    sendSuccess(res, {
      message: 'Detail drop-point berhasil dimuat',
      data,
    });
  } catch (err) {
    next(err);
  }
}

export async function postDropPoint(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await createDropPoint(req.body);
    sendSuccess(res, {
      statusCode: 201,
      message: 'Drop-point berhasil ditambahkan',
      data,
    });
  } catch (err) {
    next(err);
  }
}

export async function patchDropPoint(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await updateDropPoint(String(req.params.id), req.body);
    sendSuccess(res, {
      message: 'Drop-point berhasil diperbarui',
      data,
    });
  } catch (err) {
    next(err);
  }
}

export async function removeDropPoint(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await deleteDropPoint(String(req.params.id));
    sendSuccess(res, {
      message:
        result.mode === 'deactivated'
          ? 'Drop-point dinonaktifkan karena memiliki data historis'
          : 'Drop-point berhasil dihapus',
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function postEvacuateDropPoint(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Autentikasi diperlukan');
    }
    const result = await evacuateDropPoint(String(req.params.id), req.user.id, req.body);
    sendSuccess(res, {
      statusCode: 201,
      message: 'Pengosongan drop-point berhasil dicatat dan kapasitas direset ke 0 kg',
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export async function getDropPointEvacuations(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);
    const result = await listDropPointEvacuations(String(req.params.id), page, limit);
    sendSuccess(res, {
      message: 'Riwayat pengosongan drop-point berhasil dimuat',
      data: result.items,
      meta: result.meta,
    });
  } catch (err) {
    next(err);
  }
}
