import { NextFunction, Request, Response } from 'express';
import { consumeSseTicket, issueSseTicket, registerSseClient } from '../services/sse.service';
import { sendSuccess } from '../utils/apiResponse';
import { AppError } from '../utils/appError';

export function postSseTicket(req: Request, res: Response, next: NextFunction): void {
  try {
    if (!req.user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Autentikasi diperlukan');
    }
    const result = issueSseTicket(req.user.id);
    sendSuccess(res, {
      message: 'Tiket SSE berhasil dibuat',
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export function getSseStream(req: Request, res: Response, next: NextFunction): void {
  const ticket = typeof req.query.ticket === 'string' ? req.query.ticket : '';
  if (!ticket) {
    next(new AppError(401, 'MISSING_SSE_TICKET', 'Tiket SSE wajib disertakan'));
    return;
  }

  const userId = consumeSseTicket(ticket);
  if (!userId) {
    next(new AppError(401, 'INVALID_SSE_TICKET', 'Tiket SSE tidak valid atau sudah kedaluwarsa'));
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const cleanup = registerSseClient(userId, res);
  req.on('close', cleanup);
}
