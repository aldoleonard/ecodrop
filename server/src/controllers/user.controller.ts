import { NextFunction, Request, Response } from 'express';
import { getPublicUserProfile, updateUserPassword, updateUserProfile } from '../services/user.service';
import { sendSuccess } from '../utils/apiResponse';
import { AppError } from '../utils/appError';

export async function getPublicProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Autentikasi diperlukan');
    }
    const profile = await getPublicUserProfile(String(req.params.id), req.user.id);
    sendSuccess(res, {
      message: 'Profil publik berhasil dimuat',
      data: profile,
    });
  } catch (err) {
    next(err);
  }
}

export async function patchProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Autentikasi diperlukan');
    }
    const updatedUser = await updateUserProfile(req.user.id, req.body);
    sendSuccess(res, {
      message: 'Profil berhasil diperbarui',
      data: updatedUser,
    });
  } catch (err) {
    next(err);
  }
}

export async function patchPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Autentikasi diperlukan');
    }
    await updateUserPassword(req.user.id, req.body);
    res.clearCookie('ecodrop_refresh_token', { path: '/api/auth' });
    sendSuccess(res, {
      message: 'Password berhasil diperbarui. Silakan login ulang di perangkat lain.',
      data: null,
    });
  } catch (err) {
    next(err);
  }
}
