import { Response } from 'express';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface SuccessResponseOptions<T> {
  statusCode?: number;
  message: string;
  data: T;
  meta?: PaginationMeta;
}

export function sendSuccess<T>(res: Response, options: SuccessResponseOptions<T>): Response {
  const { statusCode = 200, message, data, meta } = options;
  return res.status(statusCode).json({
    success: true,
    message,
    data,
    ...(meta ? { meta } : {}),
  });
}
