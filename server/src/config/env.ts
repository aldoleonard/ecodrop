import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(5000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL wajib diisi'),
  CLIENT_URL: z.string().url('CLIENT_URL harus berupa URL valid').default('http://localhost:5173'),
  JWT_ACCESS_SECRET: z.string().min(16, 'JWT_ACCESS_SECRET minimal 16 karakter'),
  JWT_REFRESH_SECRET: z.string().min(16, 'JWT_REFRESH_SECRET minimal 16 karakter'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  MIN_PAYOUT_POINTS: z.coerce.number().int().positive().default(500),
  POINT_TO_IDR_RATE: z.coerce.number().int().positive().default(10),
  DISBURSEMENT_PROVIDER: z.enum(['SIMULATOR', 'XENDIT_SANDBOX']).default('SIMULATOR'),
  DISBURSEMENT_WEBHOOK_SECRET: z.string().min(16).default('ecodrop-dev-webhook-secret-2026'),
  XENDIT_SECRET_KEY: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
