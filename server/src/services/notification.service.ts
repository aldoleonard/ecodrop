import { prisma } from '../config/prisma';
import { AppError } from '../utils/appError';

export async function listUserNotifications(userId: string, limit = 30) {
  const [items, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: Math.min(limit, 50),
    }),
    prisma.notification.count({
      where: { userId, isRead: false },
    }),
  ]);

  return { items, unreadCount };
}

export async function markNotificationRead(notificationId: string, userId: string) {
  const existing = await prisma.notification.findUnique({ where: { id: notificationId } });
  if (!existing) {
    throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'Notifikasi tidak ditemukan');
  }
  if (existing.userId !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'Anda tidak memiliki akses ke notifikasi ini');
  }

  return prisma.notification.update({
    where: { id: notificationId },
    data: { isRead: true },
  });
}

export async function markAllNotificationsRead(userId: string) {
  const result = await prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true },
  });
  return { updatedCount: result.count };
}
