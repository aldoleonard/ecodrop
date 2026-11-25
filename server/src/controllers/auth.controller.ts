import { NextFunction, Request, Response } from 'express';
import {
  getUserWithBalance,
  loginUser,
  logoutSession,
  registerUser,
  rotateRefreshToken,
} from '../services/auth.service';
import { sendSuccess } from '../utils/apiResponse';
import { AppError } from '../utils/appError';
import { getRefreshCookieOptions, REFRESH_COOKIE_NAME } from '../utils/jwt';

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await registerUser(req.body);
    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());
    sendSuccess(res, {
      statusCode: 201,
      message: 'Registrasi akun berhasil',
      data: {
        user: result.user,
        accessToken: result.accessToken,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await loginUser(req.body);
    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());
    sendSuccess(res, {
      message: 'Login berhasil',
      data: {
        user: result.user,
        accessToken: result.accessToken,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const token = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    if (!token) {
      throw new AppError(401, 'MISSING_REFRESH_TOKEN', 'Refresh token tidak ditemukan');
    }

    const result = await rotateRefreshToken(token);
    res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions());
    sendSuccess(res, {
      message: 'Token sesi berhasil diperbarui',
      data: {
        user: result.user,
        accessToken: result.accessToken,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const token = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    await logoutSession(token);
    res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/auth' });
    sendSuccess(res, {
      message: 'Logout berhasil',
      data: null,
    });
  } catch (err) {
    next(err);
  }
}

export async function me(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Autentikasi diperlukan');
    }
    const user = await getUserWithBalance(req.user.id);
    sendSuccess(res, {
      message: 'Profil pengguna berhasil dimuat',
      data: user,
    });
  } catch (err) {
    next(err);
  }
}
