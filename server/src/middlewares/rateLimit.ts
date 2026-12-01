import rateLimit from 'express-rate-limit';
import { env } from '../config/env';

const isTest = env.NODE_ENV === 'test';

function rateLimitMessage(message: string) {
  return {
    success: false,
    message,
    errors: [{ code: 'RATE_LIMITED', message: 'Batas percobaan tercapai' }],
  };
}

export const globalApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => isTest,
  message: rateLimitMessage('Terlalu banyak permintaan. Silakan coba lagi beberapa saat lagi.'),
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => isTest,
  message: rateLimitMessage('Terlalu banyak percobaan autentikasi. Silakan coba lagi nanti.'),
});

export const sensitiveActionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => isTest,
  message: rateLimitMessage('Terlalu banyak aksi sensitif dalam waktu singkat. Coba lagi nanti.'),
});

