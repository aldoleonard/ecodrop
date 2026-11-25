import { NextFunction, Request, Response } from 'express';
import {
  listUserNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notification.service';
import { sendSuccess } from '../utils/apiResponse';

export async function getNotifications(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const limit = Number(req.query.limit ?? 30);
    const data = await listUserNotifications(req.user!.id, Number.isNaN(limit) ? 30 : limit);
    sendSuccess(res, {
      message: 'Notifikasi berhasil dimuat',
      data,
    });
  } catch (err) {
    next(err);
  }
}

export async function patchReadNotification(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await markNotificationRead(String(req.params.id), req.user!.id);
    sendSuccess(res, {
      message: 'Notifikasi ditandai sudah dibaca',
      data,
    });
  } catch (err) {
    next(err);
  }
}

export async function patchReadAllNotifications(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await markAllNotificationsRead(req.user!.id);
    sendSuccess(res, {
      message: 'Semua notifikasi ditandai sudah dibaca',
      data,
    });
  } catch (err) {
    next(err);
  }
}
