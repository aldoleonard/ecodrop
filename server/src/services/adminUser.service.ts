import bcrypt from 'bcryptjs';
import { OrderStatus, Prisma, Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/appError';

export interface ListAdminUsersQuery {
  role?: Role;
  status?: 'ACTIVE' | 'SUSPENDED';
  search?: string;
  page: number;
  limit: number;
}

export async function listAdminUsers(query: ListAdminUsersQuery) {
  const where: Prisma.UserWhereInput = {
    ...(query.role ? { role: query.role } : { role: { in: [Role.USER, Role.COLLECTOR] } }),
    ...(query.status === 'ACTIVE' ? { isActive: true } : {}),
    ...(query.status === 'SUSPENDED' ? { isActive: false } : {}),
    ...(query.search
      ? {
          OR: [
            { fullName: { contains: query.search, mode: 'insensitive' } },
            { email: { contains: query.search, mode: 'insensitive' } },
            { phone: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.limit;
  const [total, users, counts] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: [{ isActive: 'asc' }, { createdAt: 'desc' }],
      skip,
      take: query.limit,
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        suspendedAt: true,
        suspendReason: true,
        createdAt: true,
        baseDropPoint: { select: { id: true, name: true } },
      },
    }),
    prisma.user.groupBy({
      by: ['role', 'isActive'],
      where: { role: { in: [Role.USER, Role.COLLECTOR] } },
      _count: { _all: true },
    }),
  ]);

  const userIds = users.map((u) => u.id);
  const [citizenOrderStats, collectorOrderStats] =
    userIds.length > 0
      ? await Promise.all([
          prisma.order.groupBy({
            by: ['userId', 'status'],
            where: { userId: { in: userIds } },
            _count: { _all: true },
          }),
          prisma.order.groupBy({
            by: ['collectorId', 'status'],
            where: { collectorId: { in: userIds } },
            _count: { _all: true },
          }),
        ])
      : [[], []];

  const statMap = new Map<string, { completed: number; cancelled: number; active: number }>();
  const recordStat = (id: string | null, status: OrderStatus, count: number) => {
    if (!id) return;
    const entry = statMap.get(id) ?? { completed: 0, cancelled: 0, active: 0 };
    if (status === OrderStatus.COMPLETED) entry.completed += count;
    else if (status === OrderStatus.CANCELLED) entry.cancelled += count;
    else entry.active += count;
    statMap.set(id, entry);
  };
  for (const row of citizenOrderStats) recordStat(row.userId, row.status, row._count._all);
  for (const row of collectorOrderStats) recordStat(row.collectorId, row.status, row._count._all);

  let totalCitizens = 0;
  let totalCollectors = 0;
  let totalSuspended = 0;
  for (const row of counts) {
    if (row.role === Role.USER) totalCitizens += row._count._all;
    if (row.role === Role.COLLECTOR) totalCollectors += row._count._all;
    if (!row.isActive) totalSuspended += row._count._all;
  }

  return {
    items: users.map((u) => {
      const stats = statMap.get(u.id) ?? { completed: 0, cancelled: 0, active: 0 };
      const totalHandled = stats.completed + stats.cancelled;
      const cancelRatePct =
        totalHandled > 0 ? Number(((stats.cancelled / totalHandled) * 100).toFixed(1)) : 0;
      return {
        ...u,
        stats: {
          ...stats,
          cancelRatePct,
          highCancelRisk: u.role === Role.USER && stats.cancelled >= 3 && cancelRatePct >= 40,
        },
      };
    }),
    summary: {
      totalCitizens,
      totalCollectors,
      totalSuspended,
    },
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function updateAdminUserStatus(
  targetUserId: string,
  adminId: string,
  isActive: boolean,
  reason?: string
) {
  if (targetUserId === adminId) {
    throw new AppError(400, 'CANNOT_SUSPEND_SELF', 'Anda tidak dapat menonaktifkan akun Anda sendiri');
  }

  const target = await prisma.user.findUnique({ where: { id: targetUserId } });
  if (!target) {
    throw new AppError(404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan');
  }
  if (target.role === Role.ADMIN) {
    throw new AppError(403, 'CANNOT_SUSPEND_ADMIN', 'Akun admin tidak dapat dinonaktifkan dari panel ini');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id: targetUserId },
      data: {
        isActive,
        suspendedAt: isActive ? null : new Date(),
        suspendReason: isActive ? null : reason?.trim() || 'Dinonaktifkan oleh admin',
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        suspendedAt: true,
        suspendReason: true,
      },
    });

    if (!isActive) {
      await tx.refreshToken.updateMany({
        where: { userId: targetUserId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    return user;
  });

  return updated;
}

export async function createCollectorAccount(input: {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  baseDropPointId?: string;
}) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw new AppError(409, 'EMAIL_EXISTS', 'Email sudah terdaftar');
  }

  if (input.baseDropPointId) {
    const dp = await prisma.dropPoint.findUnique({ where: { id: input.baseDropPointId } });
    if (!dp) {
      throw new AppError(404, 'DROP_POINT_NOT_FOUND', 'Drop-point basis tidak ditemukan');
    }
  }

  const passwordHash = await bcrypt.hash(input.password, 10);
  return prisma.user.create({
    data: {
      fullName: input.fullName,
      email: input.email,
      phone: input.phone,
      passwordHash,
      role: Role.COLLECTOR,
      baseDropPointId: input.baseDropPointId ?? null,
    },
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      role: true,
      isActive: true,
      createdAt: true,
      baseDropPoint: { select: { id: true, name: true } },
    },
  });
}
