import { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { JsonWebTokenError, TokenExpiredError } from 'jsonwebtoken';
import { MulterError } from 'multer';
import { ZodError } from 'zod';
import { env } from '../config/env';
import { AppError } from '../utils/appError';

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): Response {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      errors: err.errors ?? [{ code: err.code, message: err.message }],
    });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: 'Data permintaan tidak valid',
      errors: err.issues.map((issue) => ({
        field: issue.path.join('.'),
        code: 'VALIDATION_ERROR',
        message: issue.message,
      })),
    });
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const target = Array.isArray(err.meta?.target) ? err.meta.target.join(', ') : 'field';
      return res.status(409).json({
        success: false,
        message: `Data duplikat pada ${target}`,
        errors: [{ field: target, code: 'UNIQUE_CONSTRAINT', message: `${target} sudah digunakan` }],
      });
    }
    if (err.code === 'P2025') {
      return res.status(404).json({
        success: false,
        message: 'Data tidak ditemukan',
        errors: [{ code: 'NOT_FOUND', message: 'Resource tidak ditemukan' }],
      });
    }
    if (err.code === 'P2003') {
      return res.status(400).json({
        success: false,
        message: 'Referensi relasi data tidak valid',
        errors: [{ code: 'FOREIGN_KEY_VIOLATION', message: 'Data referensi tidak valid' }],
      });
    }
  }

  if (err instanceof MulterError) {
    const statusCode = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Ukuran file melebihi batas maksimal 2 MB'
        : `Gagal mengunggah file: ${err.message}`;
    return res.status(statusCode).json({
      success: false,
      message,
      errors: [{ code: err.code, message }],
    });
  }

  if (err instanceof TokenExpiredError) {
    return res.status(401).json({
      success: false,
      message: 'Sesi token telah kedaluwarsa',
      errors: [{ code: 'TOKEN_EXPIRED', message: 'Silakan perbarui sesi atau login kembali' }],
    });
  }

  if (err instanceof JsonWebTokenError) {
    return res.status(401).json({
      success: false,
      message: 'Token autentikasi tidak valid',
      errors: [{ code: 'INVALID_TOKEN', message: 'Token tidak valid' }],
    });
  }

  if (env.NODE_ENV !== 'production') {
    console.error('Unhandled error:', err);
  }

  return res.status(500).json({
    success: false,
    message: 'Terjadi kesalahan internal pada server',
    errors: [{ code: 'INTERNAL_SERVER_ERROR', message: 'Silakan coba beberapa saat lagi' }],
  });
}
