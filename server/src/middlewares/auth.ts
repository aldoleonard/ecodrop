import { NextFunction, Request, Response } from 'express';
import { Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/appError';
import { verifyAccessToken } from '../utils/jwt';

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        role: Role;
        email: string;
      };
    }
  }
}

export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(new AppError(401, 'UNAUTHORIZED', 'Autentikasi diperlukan untuk mengakses rute ini'));
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    next(new AppError(401, 'UNAUTHORIZED', 'Token akses tidak ditemukan'));
    return;
  }

  try {
    const payload = verifyAccessToken(token);
    const account = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { isActive: true, suspendReason: true },
    });
    if (!account) {
      next(new AppError(401, 'UNAUTHORIZED', 'Akun tidak ditemukan'));
      return;
    }
    if (!account.isActive) {
      next(
        new AppError(
          403,
          'ACCOUNT_SUSPENDED',
          account.suspendReason
            ? `Akun dinonaktifkan: ${account.suspendReason}`
            : 'Akun Anda sedang dinonaktifkan oleh admin'
        )
      );
      return;
    }
    req.user = { id: payload.sub, role: payload.role, email: payload.email };
    next();
  } catch (err) {
    next(err);
  }
}

export function optionalAuthenticate(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next();
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    next();
    return;
  }

  try {
    const payload = verifyAccessToken(token);
    req.user = { id: payload.sub, role: payload.role, email: payload.email };
  } catch {
    // Public route continues as guest when optional token is expired or invalid.
  }
  next();
}

export function authorize(...allowedRoles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'UNAUTHORIZED', 'Autentikasi diperlukan'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(new AppError(403, 'FORBIDDEN', 'Anda tidak memiliki izin untuk mengakses sumber daya ini'));
      return;
    }

    next();
  };
}
