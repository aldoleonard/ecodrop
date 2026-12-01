import {
  LedgerReferenceType,
  LedgerType,
  NotificationType,
  OrderMode,
  OrderStatus,
  Prisma,
  Role,
  TimeSlot,
} from '@prisma/client';
import { prisma } from '../config/prisma';
import { emitToUser } from './sse.service';
import { AppError } from '../utils/appError';
import { calculateHaversineKm, computeOccupancy } from '../utils/haversine';
import { assertValidOrderTransition, generateBookingCode } from '../utils/orderFsm';
import {
  CreateOrderInput,
  ListAdminOrdersQuery,
  ListMyOrdersQuery,
  VerifyOrderPayload,
} from '../validators/order.validator';

const orderDetailInclude = {
  user: { select: { id: true, fullName: true, email: true, phone: true } },
  collector: { select: { id: true, fullName: true, email: true, phone: true } },
  dropPoint: { select: { id: true, name: true, address: true, lat: true, lng: true, operatingHours: true } },
  items: {
    include: {
      wasteCategory: { select: { id: true, name: true, slug: true } },
    },
  },
  statusHistory: {
    orderBy: { createdAt: 'asc' as const },
    include: {
      changedBy: { select: { id: true, fullName: true, role: true } },
    },
  },
  review: true,
} satisfies Prisma.OrderInclude;

type OrderWithDetail = Prisma.OrderGetPayload<{ include: typeof orderDetailInclude }>;

const MAX_ACTIVE_ORDERS_PER_USER = 3;
const SLA_ASSIGNED_DELAY_MS = 30 * 60 * 1000;

function computeEtaDate(fromLat?: number | null, fromLng?: number | null, toLat?: number | null, toLng?: number | null): { etaDate: Date; etaMinutes: number } {
  let etaMinutes = 20;
  if (fromLat != null && fromLng != null && toLat != null && toLng != null) {
    const distanceKm = calculateHaversineKm(fromLat, fromLng, toLat, toLng);
    // Urban Bandung average speed ~25 km/h + 5 min prep/traffic buffer
    etaMinutes = Math.max(5, Math.min(90, Math.round((distanceKm / 25) * 60 + 5)));
  }
  return {
    etaDate: new Date(Date.now() + etaMinutes * 60 * 1000),
    etaMinutes,
  };
}

function serializeOrder(order: OrderWithDetail) {
  const isSlaDelayed =
    order.status === OrderStatus.ASSIGNED &&
    Date.now() - order.updatedAt.getTime() > SLA_ASSIGNED_DELAY_MS;

  return {
    id: order.id,
    bookingCode: order.bookingCode,
    mode: order.mode,
    status: order.status,
    scheduledDate: order.scheduledDate,
    timeSlot: order.timeSlot,
    pickupAddress: order.pickupAddress,
    pickupLat: order.pickupLat,
    pickupLng: order.pickupLng,
    userNotes: order.userNotes,
    collectorNotes: order.collectorNotes,
    cancellationReason: order.cancellationReason,
    proofImageUrl: order.proofImageUrl,
    totalEstimatedWeightKg: Number(order.totalEstimatedWeightKg),
    totalActualWeightKg: order.totalActualWeightKg !== null ? Number(order.totalActualWeightKg) : null,
    totalPointsEarned: order.totalPointsEarned,
    totalCo2SavedKg: order.totalCo2SavedKg !== null ? Number(order.totalCo2SavedKg) : null,
    estimatedArrivalAt: order.estimatedArrivalAt,
    courierLastLat: order.courierLastLat,
    courierLastLng: order.courierLastLng,
    courierLocationUpdatedAt: order.courierLocationUpdatedAt,
    isSlaDelayed,
    completedAt: order.completedAt,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    user: order.user,
    collector: order.collector,
    dropPoint: order.dropPoint,
    items: order.items.map((item) => ({
      id: item.id,
      wasteCategoryId: item.wasteCategoryId,
      wasteCategory: item.wasteCategory,
      estimatedWeightKg: Number(item.estimatedWeightKg),
      actualWeightKg: item.actualWeightKg !== null ? Number(item.actualWeightKg) : null,
      pointsPerKgSnapshot: item.pointsPerKgSnapshot,
      co2FactorSnapshot: Number(item.co2FactorSnapshot),
      pointsAwarded: item.pointsAwarded,
      co2SavedKg: item.co2SavedKg !== null ? Number(item.co2SavedKg) : null,
    })),
    statusHistories: order.statusHistory.map((h) => ({
      id: h.id,
      fromStatus: h.fromStatus,
      toStatus: h.toStatus,
      note: h.note,
      createdAt: h.createdAt,
      changedBy: h.changedBy,
    })),
    review: order.review
      ? {
          id: order.review.id,
          rating: order.review.rating,
          tags: order.review.tags,
          comment: order.review.comment,
          createdAt: order.review.createdAt,
        }
      : null,
  };
}

async function createUniqueBookingCode(tx: Prisma.TransactionClient): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = generateBookingCode();
    const exists = await tx.order.findUnique({ where: { bookingCode: code }, select: { id: true } });
    if (!exists) return code;
  }
  throw new AppError(500, 'BOOKING_CODE_ERROR', 'Gagal membuat kode booking unik');
}

export async function createOrder(userId: string, input: CreateOrderInput) {
  const activeOrdersCount = await prisma.order.count({
    where: {
      userId,
      status: { in: [OrderStatus.PENDING, OrderStatus.ASSIGNED, OrderStatus.ON_THE_WAY] },
    },
  });
  if (activeOrdersCount >= MAX_ACTIVE_ORDERS_PER_USER) {
    throw new AppError(
      409,
      'ACTIVE_ORDER_LIMIT',
      `Maksimal ${MAX_ACTIVE_ORDERS_PER_USER} pesanan aktif bersamaan. Selesaikan atau batalkan pesanan sebelumnya terlebih dahulu.`
    );
  }

  const categoryIds = input.items.map((i) => i.wasteCategoryId);
  const activeCategories = await prisma.wasteCategory.findMany({
    where: { id: { in: categoryIds }, isActive: true },
  });

  if (activeCategories.length !== categoryIds.length) {
    throw new AppError(400, 'INVALID_WASTE_CATEGORY', 'Satu atau lebih kategori limbah tidak aktif atau tidak ditemukan');
  }
  const catMap = new Map(activeCategories.map((c) => [c.id, c]));

  if (input.mode === OrderMode.SELF_DROPOFF && input.dropPointId) {
    const dp = await prisma.dropPoint.findUnique({
      where: { id: input.dropPointId },
      include: { categories: { select: { wasteCategoryId: true } } },
    });
    if (!dp || !dp.isActive) {
      throw new AppError(400, 'DROP_POINT_UNAVAILABLE', 'Drop-point tujuan tidak aktif atau tidak ditemukan');
    }

    const { capacityStatus } = computeOccupancy(Number(dp.currentLoadKg), Number(dp.maxCapacityKg));
    if (capacityStatus === 'FULL') {
      throw new AppError(409, 'DROP_POINT_FULL', 'Kapasitas drop-point tujuan saat ini sudah penuh (>95%)');
    }

    const acceptedSet = new Set(dp.categories.map((c) => c.wasteCategoryId));
    for (const catId of categoryIds) {
      if (!acceptedSet.has(catId)) {
        const cat = catMap.get(catId);
        throw new AppError(
          400,
          'CATEGORY_NOT_ACCEPTED',
          `Drop-point ${dp.name} tidak menerima kategori ${cat?.name ?? catId}`
        );
      }
    }
  }

  const totalEstimatedWeightKg =
    Math.round(input.items.reduce((sum, i) => sum + i.estimatedWeightKg, 0) * 100) / 100;

  const created = await prisma.$transaction(async (tx) => {
    const bookingCode = await createUniqueBookingCode(tx);

    const order = await tx.order.create({
      data: {
        bookingCode,
        mode: input.mode,
        status: OrderStatus.PENDING,
        userId,
        dropPointId: input.mode === OrderMode.SELF_DROPOFF ? input.dropPointId : null,
        scheduledDate: new Date(input.scheduledDate),
        timeSlot: input.timeSlot,
        pickupAddress: input.mode === OrderMode.PICKUP ? input.pickupAddress : null,
        pickupLat: input.mode === OrderMode.PICKUP ? input.pickupLat : null,
        pickupLng: input.mode === OrderMode.PICKUP ? input.pickupLng : null,
        userNotes: input.userNotes || null,
        totalEstimatedWeightKg,
        items: {
          create: input.items.map((item) => {
            const cat = catMap.get(item.wasteCategoryId)!;
            return {
              wasteCategoryId: item.wasteCategoryId,
              estimatedWeightKg: item.estimatedWeightKg,
              pointsPerKgSnapshot: cat.pointsPerKg,
              co2FactorSnapshot: cat.co2FactorPerKg,
            };
          }),
        },
        statusHistory: {
          create: {
            fromStatus: null,
            toStatus: OrderStatus.PENDING,
            changedById: userId,
            note:
              input.mode === OrderMode.PICKUP
                ? 'Pesanan penjemputan dibuat oleh warga'
                : 'Booking setor mandiri dibuat oleh warga',
          },
        },
      },
      include: orderDetailInclude,
    });

    await tx.notification.create({
      data: {
        userId,
        type: NotificationType.ORDER_CREATED,
        title: `Pesanan ${bookingCode} Berhasil Dibuat`,
        message:
          input.mode === OrderMode.PICKUP
            ? 'Pesanan penjemputan Anda sedang menunggu penugasan kurir.'
            : `Tunjukkan kode ${bookingCode} kepada petugas saat tiba di drop-point.`,
        referenceId: order.id,
      },
    });

    // Notify all active collectors when a new PICKUP order enters the open queue
    let collectorIds: string[] = [];
    if (input.mode === OrderMode.PICKUP) {
      const collectors = await tx.user.findMany({
        where: { role: Role.COLLECTOR, isActive: true },
        select: { id: true },
      });
      collectorIds = collectors.map((c) => c.id);
      if (collectorIds.length > 0) {
        await tx.notification.createMany({
          data: collectorIds.map((collectorId) => ({
            userId: collectorId,
            type: NotificationType.ORDER_CREATED,
            title: `Pesanan Jemput Baru ${bookingCode}`,
            message: `${order.user.fullName} meminta penjemputan (${totalEstimatedWeightKg} kg). Ambil tugas di Manifest Jemput.`,
            referenceId: order.id,
          })),
        });
      }
    }

    return { order, collectorIds };
  });

  if (created.collectorIds.length > 0) {
    const nowIso = new Date().toISOString();
    for (const collectorId of created.collectorIds) {
      emitToUser(collectorId, 'notification:new', {
        type: NotificationType.ORDER_CREATED,
        title: `Pesanan Jemput Baru ${created.order.bookingCode}`,
        message: `${created.order.user.fullName} meminta penjemputan (${totalEstimatedWeightKg} kg). Ambil tugas di Manifest Jemput.`,
        referenceId: created.order.id,
        createdAt: nowIso,
      });
      emitToUser(collectorId, 'order:updated', {
        orderId: created.order.id,
        bookingCode: created.order.bookingCode,
        status: created.order.status,
      });
    }
  }

  return serializeOrder(created.order);
}

export async function listMyOrders(userId: string, query: ListMyOrdersQuery) {
  const where: Prisma.OrderWhereInput = {
    userId,
    ...(query.status ? { status: query.status } : {}),
    ...(query.mode ? { mode: query.mode } : {}),
  };

  const skip = (query.page - 1) * query.limit;
  const [total, rows] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      include: orderDetailInclude,
      orderBy: { createdAt: 'desc' },
      skip,
      take: query.limit,
    }),
  ]);

  return {
    items: rows.map(serializeOrder),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getOrderDetail(orderId: string, requester: { id: string; role: Role }) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: orderDetailInclude,
  });

  if (!order) {
    throw new AppError(404, 'ORDER_NOT_FOUND', 'Pesanan tidak ditemukan');
  }

  if (requester.role === Role.USER && order.userId !== requester.id) {
    throw new AppError(403, 'FORBIDDEN', 'Anda tidak memiliki akses ke pesanan ini');
  }

  if (
    requester.role === Role.COLLECTOR &&
    order.mode === OrderMode.PICKUP &&
    order.collectorId !== requester.id
  ) {
    throw new AppError(403, 'FORBIDDEN', 'Pesanan penjemputan ini bukan tugas Anda');
  }

  return serializeOrder(order);
}

export async function cancelOrderByUser(orderId: string, userId: string) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) {
    throw new AppError(404, 'ORDER_NOT_FOUND', 'Pesanan tidak ditemukan');
  }
  if (order.userId !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'Anda hanya dapat membatalkan pesanan milik sendiri');
  }

  assertValidOrderTransition({
    mode: order.mode,
    from: order.status,
    to: OrderStatus.CANCELLED,
    actorRole: Role.USER,
  });

  const updated = await prisma.$transaction(async (tx) => {
    const next = await tx.order.update({
      where: { id: orderId },
      data: {
        status: OrderStatus.CANCELLED,
        cancellationReason: 'Dibatalkan oleh warga',
        statusHistory: {
          create: {
            fromStatus: order.status,
            toStatus: OrderStatus.CANCELLED,
            changedById: userId,
            note: 'Dibatalkan mandiri oleh warga',
          },
        },
      },
      include: orderDetailInclude,
    });

    await tx.notification.create({
      data: {
        userId,
        type: NotificationType.ORDER_CANCELLED,
        title: `Pesanan ${order.bookingCode} Dibatalkan`,
        message: 'Pesanan Anda telah dibatalkan sesuai permintaan.',
        referenceId: order.id,
      },
    });

    return next;
  });

  return serializeOrder(updated);
}

export async function listAdminOrders(query: ListAdminOrdersQuery) {
  const where: Prisma.OrderWhereInput = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.mode ? { mode: query.mode } : {}),
    ...(query.dropPointId ? { dropPointId: query.dropPointId } : {}),
    ...(query.search
      ? {
          OR: [
            { bookingCode: { contains: query.search, mode: 'insensitive' } },
            { user: { fullName: { contains: query.search, mode: 'insensitive' } } },
            { pickupAddress: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const skip = (query.page - 1) * query.limit;
  const [total, rows] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      include: orderDetailInclude,
      orderBy: [{ createdAt: 'desc' }],
      skip,
      take: query.limit,
    }),
  ]);

  return {
    items: rows.map(serializeOrder),
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getRecommendedCollectors(orderId: string) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) {
    throw new AppError(404, 'ORDER_NOT_FOUND', 'Pesanan tidak ditemukan');
  }

  const dayStart = new Date(order.scheduledDate);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(order.scheduledDate);
  dayEnd.setHours(23, 59, 59, 999);

  const collectors = await prisma.user.findMany({
    where: { role: Role.COLLECTOR },
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      defaultLat: true,
      defaultLng: true,
      baseDropPointId: true,
      baseDropPoint: { select: { id: true, name: true, lat: true, lng: true } },
    },
  });

  const activeCounts = await prisma.order.groupBy({
    by: ['collectorId'],
    where: {
      collectorId: { in: collectors.map((c) => c.id) },
      status: { in: [OrderStatus.ASSIGNED, OrderStatus.ON_THE_WAY] },
      scheduledDate: { gte: dayStart, lte: dayEnd },
    },
    _count: { _all: true },
  });
  const loadMap = new Map(activeCounts.map((row) => [row.collectorId, row._count._all]));

  const D_MAX = 20;
  const L_MAX = 8;

  const scored = collectors.map((c) => {
    const activeTasksToday = loadMap.get(c.id) ?? 0;
    const baseLat = c.baseDropPoint?.lat ?? c.defaultLat;
    const baseLng = c.baseDropPoint?.lng ?? c.defaultLng;

    let distanceKm: number | null = null;
    let distScore = 50;
    if (
      baseLat !== null &&
      baseLng !== null &&
      order.pickupLat !== null &&
      order.pickupLng !== null
    ) {
      distanceKm = calculateHaversineKm(baseLat, baseLng, order.pickupLat, order.pickupLng);
      distScore = Math.max(0, 100 * (1 - distanceKm / D_MAX));
    }

    const loadScore = Math.max(0, 100 * (1 - activeTasksToday / L_MAX));
    const score = Math.round((0.55 * distScore + 0.45 * loadScore) * 10) / 10;

    return {
      collectorId: c.id,
      fullName: c.fullName,
      email: c.email,
      phone: c.phone,
      baseDropPoint: c.baseDropPoint,
      activeTasksToday,
      distanceKm,
      score,
      isRecommended: false,
    };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.activeTasksToday !== b.activeTasksToday) return a.activeTasksToday - b.activeTasksToday;
    const distA = a.distanceKm ?? Number.MAX_SAFE_INTEGER;
    const distB = b.distanceKm ?? Number.MAX_SAFE_INTEGER;
    if (distA !== distB) return distA - distB;
    return a.fullName.localeCompare(b.fullName);
  });

  if (scored.length > 0) {
    scored[0].isRecommended = true;
  }

  return scored;
}

export async function assignOrderToCollector(
  orderId: string,
  adminId: string,
  payload: { collectorId: string; dropPointId?: string }
) {
  const [order, collector] = await Promise.all([
    prisma.order.findUnique({ where: { id: orderId } }),
    prisma.user.findUnique({
      where: { id: payload.collectorId },
      select: { id: true, fullName: true, role: true, isActive: true, baseDropPointId: true },
    }),
  ]);

  if (!order) {
    throw new AppError(404, 'ORDER_NOT_FOUND', 'Pesanan tidak ditemukan');
  }
  if (!collector || collector.role !== Role.COLLECTOR || !collector.isActive) {
    throw new AppError(400, 'INVALID_COLLECTOR', 'Kurir yang dipilih tidak valid atau sedang nonaktif');
  }

  const isReassign = order.status === OrderStatus.ASSIGNED;
  if (isReassign && order.collectorId === collector.id) {
    throw new AppError(400, 'SAME_COLLECTOR', 'Pesanan sudah ditugaskan ke kurir tersebut');
  }

  assertValidOrderTransition({
    mode: order.mode,
    from: order.status,
    to: OrderStatus.ASSIGNED,
    actorRole: Role.ADMIN,
  });

  const targetDropPointId = payload.dropPointId ?? order.dropPointId ?? collector.baseDropPointId;
  if (!targetDropPointId) {
    throw new AppError(
      400,
      'DROP_POINT_REQUIRED',
      'Drop-point tujuan penampungan wajib dipilih karena kurir belum memiliki drop-point basis'
    );
  }

  const dp = await prisma.dropPoint.findUnique({ where: { id: targetDropPointId } });
  if (!dp || !dp.isActive) {
    throw new AppError(400, 'INVALID_DROP_POINT', 'Drop-point tujuan tidak aktif atau tidak ditemukan');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const next = await tx.order.update({
      where: { id: orderId },
      data: {
        status: OrderStatus.ASSIGNED,
        collectorId: collector.id,
        dropPointId: targetDropPointId,
        statusHistory: {
          create: {
            fromStatus: order.status,
            toStatus: OrderStatus.ASSIGNED,
            changedById: adminId,
            note: isReassign
              ? `Dialihkan ke kurir ${collector.fullName} (tujuan ${dp.name})`
              : `Ditugaskan ke kurir ${collector.fullName} (tujuan ${dp.name})`,
          },
        },
      },
      include: orderDetailInclude,
    });

    await tx.notification.createMany({
      data: [
        {
          userId: order.userId,
          type: NotificationType.ORDER_ASSIGNED,
          title: `Kurir Ditugaskan untuk ${order.bookingCode}`,
          message: `Kurir ${collector.fullName} akan menjemput pesanan Anda sesuai jadwal.`,
          referenceId: order.id,
        },
        {
          userId: collector.id,
          type: NotificationType.ORDER_ASSIGNED,
          title: `Tugas Baru: ${order.bookingCode}`,
          message: `Penjemputan baru dijadwalkan di ${order.pickupAddress ?? 'lokasi warga'}.`,
          referenceId: order.id,
        },
      ],
    });

    return next;
  });

  const serialized = serializeOrder(updated);
  const nowIso = new Date().toISOString();
  emitToUser(order.userId, 'order:updated', {
    orderId: order.id,
    bookingCode: order.bookingCode,
    status: OrderStatus.ASSIGNED,
    updatedAt: nowIso,
  });
  emitToUser(order.userId, 'notification:new', {
    type: NotificationType.ORDER_ASSIGNED,
    title: `Kurir Ditugaskan untuk ${order.bookingCode}`,
    message: `Kurir ${collector.fullName} akan menjemput pesanan Anda sesuai jadwal.`,
    referenceId: order.id,
    createdAt: nowIso,
  });
  emitToUser(collector.id, 'order:updated', {
    orderId: order.id,
    bookingCode: order.bookingCode,
    status: OrderStatus.ASSIGNED,
    updatedAt: nowIso,
  });
  emitToUser(collector.id, 'notification:new', {
    type: NotificationType.ORDER_ASSIGNED,
    title: `Tugas Baru: ${order.bookingCode}`,
    message: `Penjemputan baru dijadwalkan di ${order.pickupAddress ?? 'lokasi warga'}.`,
    referenceId: order.id,
    createdAt: nowIso,
  });

  return serialized;
}

export async function cancelOrderByAdmin(orderId: string, adminId: string, reason: string) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) {
    throw new AppError(404, 'ORDER_NOT_FOUND', 'Pesanan tidak ditemukan');
  }

  assertValidOrderTransition({
    mode: order.mode,
    from: order.status,
    to: OrderStatus.CANCELLED,
    actorRole: Role.ADMIN,
  });

  const updated = await prisma.$transaction(async (tx) => {
    const next = await tx.order.update({
      where: { id: orderId },
      data: {
        status: OrderStatus.CANCELLED,
        cancellationReason: reason,
        statusHistory: {
          create: {
            fromStatus: order.status,
            toStatus: OrderStatus.CANCELLED,
            changedById: adminId,
            note: `Dibatalkan oleh admin: ${reason}`,
          },
        },
      },
      include: orderDetailInclude,
    });

    await tx.notification.create({
      data: {
        userId: order.userId,
        type: NotificationType.ORDER_CANCELLED,
        title: `Pesanan ${order.bookingCode} Dibatalkan Admin`,
        message: `Alasan: ${reason}`,
        referenceId: order.id,
      },
    });

    return next;
  });

  const serialized = serializeOrder(updated);
  const nowIso = new Date().toISOString();
  emitToUser(order.userId, 'order:updated', {
    orderId: order.id,
    bookingCode: order.bookingCode,
    status: OrderStatus.CANCELLED,
    updatedAt: nowIso,
  });
  emitToUser(order.userId, 'notification:new', {
    type: NotificationType.ORDER_CANCELLED,
    title: `Pesanan ${order.bookingCode} Dibatalkan Admin`,
    message: `Alasan: ${reason}`,
    referenceId: order.id,
    createdAt: nowIso,
  });

  return serialized;
}

const STATUS_PRIORITY: Record<OrderStatus, number> = {
  ON_THE_WAY: 0,
  ASSIGNED: 1,
  PENDING: 2,
  COMPLETED: 3,
  CANCELLED: 4,
};

const SLOT_PRIORITY: Record<TimeSlot, number> = {
  MORNING: 0,
  AFTERNOON: 1,
  EVENING: 2,
};

export async function listCollectorOrders(
  collectorId: string,
  filters: { status?: OrderStatus; date?: string; mode?: OrderMode }
) {
  const targetMode = filters.mode ?? OrderMode.PICKUP;
  const where: Prisma.OrderWhereInput = {
    collectorId,
    mode: targetMode,
    ...(filters.status ? { status: filters.status } : {}),
  };

  if (filters.date) {
    const target = new Date(filters.date);
    if (!Number.isNaN(target.getTime())) {
      const start = new Date(target);
      start.setHours(0, 0, 0, 0);
      const end = new Date(target);
      end.setHours(23, 59, 59, 999);
      where.scheduledDate = { gte: start, lte: end };
    }
  }

  const rows = await prisma.order.findMany({
    where,
    include: orderDetailInclude,
  });

  if (targetMode === OrderMode.SELF_DROPOFF) {
    rows.sort((a, b) => {
      const timeA = (a.completedAt ?? a.updatedAt).getTime();
      const timeB = (b.completedAt ?? b.updatedAt).getTime();
      return timeB - timeA;
    });
    return rows.map(serializeOrder);
  }

  rows.sort((a, b) => {
    const statusDiff = STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
    if (statusDiff !== 0) return statusDiff;
    const dateDiff = a.scheduledDate.getTime() - b.scheduledDate.getTime();
    if (dateDiff !== 0) return dateDiff;
    return SLOT_PRIORITY[a.timeSlot] - SLOT_PRIORITY[b.timeSlot];
  });

  return rows.map(serializeOrder);
}

export async function listAvailablePickupOrders() {
  const rows = await prisma.order.findMany({
    where: {
      mode: OrderMode.PICKUP,
      status: OrderStatus.PENDING,
      collectorId: null,
    },
    include: orderDetailInclude,
  });

  rows.sort((a, b) => {
    const dateDiff = a.scheduledDate.getTime() - b.scheduledDate.getTime();
    if (dateDiff !== 0) return dateDiff;
    return SLOT_PRIORITY[a.timeSlot] - SLOT_PRIORITY[b.timeSlot];
  });

  return rows.map(serializeOrder);
}

export async function claimPickupOrder(orderId: string, collectorId: string) {
  const collector = await prisma.user.findUnique({
    where: { id: collectorId },
    select: { id: true, fullName: true, role: true, baseDropPointId: true },
  });

  if (!collector || collector.role !== Role.COLLECTOR) {
    throw new AppError(403, 'FORBIDDEN', 'Akun kurir tidak valid');
  }

  // Fallback to collector's base drop-point or first active drop-point if order has none yet
  let targetDropPointId = collector.baseDropPointId;
  if (!targetDropPointId) {
    const fallbackDp = await prisma.dropPoint.findFirst({
      where: { isActive: true },
      select: { id: true },
    });
    targetDropPointId = fallbackDp?.id ?? null;
  }

  const updated = await prisma.$transaction(async (tx) => {
    // Atomic claim prevents two collectors from grabbing the same PENDING pickup concurrently
    const claimed = await tx.order.updateMany({
      where: {
        id: orderId,
        mode: OrderMode.PICKUP,
        status: OrderStatus.PENDING,
        collectorId: null,
      },
      data: {
        status: OrderStatus.ASSIGNED,
        collectorId: collector.id,
        ...(targetDropPointId ? { dropPointId: targetDropPointId } : {}),
      },
    });

    if (claimed.count === 0) {
      throw new AppError(
        409,
        'ORDER_ALREADY_CLAIMED',
        'Pesanan ini sudah diambil kurir lain atau tidak lagi tersedia'
      );
    }

    await tx.orderStatusHistory.create({
      data: {
        orderId,
        fromStatus: OrderStatus.PENDING,
        toStatus: OrderStatus.ASSIGNED,
        changedById: collector.id,
        note: `Diambil langsung oleh kurir ${collector.fullName}`,
      },
    });

    const next = await tx.order.findUniqueOrThrow({
      where: { id: orderId },
      include: orderDetailInclude,
    });

    await tx.notification.create({
      data: {
        userId: next.userId,
        type: NotificationType.ORDER_ASSIGNED,
        title: `Kurir Mengambil Pesanan ${next.bookingCode}`,
        message: `Kurir ${collector.fullName} akan menjemput pesanan Anda sesuai jadwal.`,
        referenceId: next.id,
      },
    });

    return next;
  });

  const serialized = serializeOrder(updated);
  const nowIso = new Date().toISOString();
  emitToUser(updated.userId, 'order:updated', {
    orderId: updated.id,
    bookingCode: updated.bookingCode,
    status: OrderStatus.ASSIGNED,
    updatedAt: nowIso,
  });
  emitToUser(updated.userId, 'notification:new', {
    type: NotificationType.ORDER_ASSIGNED,
    title: `Kurir Mengambil Pesanan ${updated.bookingCode}`,
    message: `Kurir ${collector.fullName} akan menjemput pesanan Anda sesuai jadwal.`,
    referenceId: updated.id,
    createdAt: nowIso,
  });

  return serialized;
}

export async function declineAssignedOrder(orderId: string, collectorId: string, reason: string) {
  const [order, collector, admins] = await Promise.all([
    prisma.order.findUnique({ where: { id: orderId } }),
    prisma.user.findUnique({
      where: { id: collectorId },
      select: { id: true, fullName: true },
    }),
    prisma.user.findMany({
      where: { role: Role.ADMIN },
      select: { id: true },
    }),
  ]);

  if (!order) {
    throw new AppError(404, 'ORDER_NOT_FOUND', 'Pesanan tidak ditemukan');
  }
  if (order.collectorId !== collectorId) {
    throw new AppError(403, 'FORBIDDEN', 'Anda tidak ditugaskan pada pesanan ini');
  }
  if (order.status !== OrderStatus.ASSIGNED) {
    throw new AppError(
      400,
      'INVALID_STATUS',
      'Hanya tugas berstatus Ditugaskan (ASSIGNED) yang dapat ditolak'
    );
  }

  const collectorName = collector?.fullName ?? 'Kurir';
  const cleanedReason = reason.trim();

  const updated = await prisma.$transaction(async (tx) => {
    const next = await tx.order.update({
      where: { id: orderId },
      data: {
        status: OrderStatus.PENDING,
        collectorId: null,
        statusHistory: {
          create: {
            fromStatus: OrderStatus.ASSIGNED,
            toStatus: OrderStatus.PENDING,
            changedById: collectorId,
            note: `Dikembalikan ke antrean oleh ${collectorName}: ${cleanedReason}`,
          },
        },
      },
      include: orderDetailInclude,
    });

    if (admins.length > 0) {
      await tx.notification.createMany({
        data: admins.map((admin) => ({
          userId: admin.id,
          type: NotificationType.ORDER_CREATED,
          title: `Tugas ${order.bookingCode} Ditolak Kurir`,
          message: `${collectorName} mengembalikan tugas (${cleanedReason}). Silakan tugaskan kurir lain.`,
          referenceId: order.id,
        })),
      });
    }

    return next;
  });

  const serialized = serializeOrder(updated);
  const nowIso = new Date().toISOString();
  emitToUser(order.userId, 'order:updated', {
    orderId: order.id,
    bookingCode: order.bookingCode,
    status: OrderStatus.PENDING,
    updatedAt: nowIso,
  });
  for (const admin of admins) {
    emitToUser(admin.id, 'order:updated', {
      orderId: order.id,
      bookingCode: order.bookingCode,
      status: OrderStatus.PENDING,
      updatedAt: nowIso,
    });
    emitToUser(admin.id, 'notification:new', {
      type: NotificationType.ORDER_CREATED,
      title: `Tugas ${order.bookingCode} Ditolak Kurir`,
      message: `${collectorName} mengembalikan tugas (${cleanedReason}). Silakan tugaskan kurir lain.`,
      referenceId: order.id,
      createdAt: nowIso,
    });
  }

  return serialized;
}

export async function lookupSelfDropOffByCode(bookingCode: string) {
  const normalized = bookingCode.trim().toUpperCase();
  const order = await prisma.order.findUnique({
    where: { bookingCode: normalized },
    include: orderDetailInclude,
  });

  if (!order || order.mode !== OrderMode.SELF_DROPOFF) {
    throw new AppError(404, 'DROPOFF_NOT_FOUND', `Order setor mandiri dengan kode ${normalized} tidak ditemukan`);
  }

  return serializeOrder(order);
}

export async function markOrderOnTheWay(orderId: string, collectorId: string) {
  const [order, collector] = await Promise.all([
    prisma.order.findUnique({ where: { id: orderId } }),
    prisma.user.findUnique({
      where: { id: collectorId },
      select: {
        id: true,
        fullName: true,
        baseDropPoint: { select: { lat: true, lng: true } },
      },
    }),
  ]);
  if (!order) {
    throw new AppError(404, 'ORDER_NOT_FOUND', 'Pesanan tidak ditemukan');
  }
  if (order.collectorId !== collectorId) {
    throw new AppError(403, 'FORBIDDEN', 'Anda tidak ditugaskan pada pesanan ini');
  }

  assertValidOrderTransition({
    mode: order.mode,
    from: order.status,
    to: OrderStatus.ON_THE_WAY,
    actorRole: Role.COLLECTOR,
  });

  const startLat = collector?.baseDropPoint?.lat ?? null;
  const startLng = collector?.baseDropPoint?.lng ?? null;
  const { etaDate, etaMinutes } = computeEtaDate(startLat, startLng, order.pickupLat, order.pickupLng);

  const updated = await prisma.$transaction(async (tx) => {
    const next = await tx.order.update({
      where: { id: orderId },
      data: {
        status: OrderStatus.ON_THE_WAY,
        estimatedArrivalAt: etaDate,
        ...(startLat != null && startLng != null
          ? {
              courierLastLat: startLat,
              courierLastLng: startLng,
              courierLocationUpdatedAt: new Date(),
            }
          : {}),
        statusHistory: {
          create: {
            fromStatus: order.status,
            toStatus: OrderStatus.ON_THE_WAY,
            changedById: collectorId,
            note: `Kurir sedang menuju lokasi penjemputan (estimasi ±${etaMinutes} menit)`,
          },
        },
      },
      include: orderDetailInclude,
    });

    await tx.notification.create({
      data: {
        userId: order.userId,
        type: NotificationType.ORDER_ON_THE_WAY,
        title: `Kurir Menuju Lokasi (${order.bookingCode})`,
        message: `Kurir sedang dalam perjalanan menuju alamat Anda. Estimasi tiba ±${etaMinutes} menit.`,
        referenceId: order.id,
      },
    });

    return next;
  });

  const serialized = serializeOrder(updated);
  const nowIso = new Date().toISOString();
  emitToUser(order.userId, 'order:updated', {
    orderId: order.id,
    bookingCode: order.bookingCode,
    status: OrderStatus.ON_THE_WAY,
    estimatedArrivalAt: etaDate.toISOString(),
    updatedAt: nowIso,
  });
  emitToUser(order.userId, 'notification:new', {
    type: NotificationType.ORDER_ON_THE_WAY,
    title: `Kurir Menuju Lokasi (${order.bookingCode})`,
    message: `Kurir sedang dalam perjalanan menuju alamat Anda. Estimasi tiba ±${etaMinutes} menit.`,
    referenceId: order.id,
    createdAt: nowIso,
  });

  return serialized;
}

export async function updateCourierOrderLocation(
  orderId: string,
  collectorId: string,
  lat: number,
  lng: number
) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) {
    throw new AppError(404, 'ORDER_NOT_FOUND', 'Pesanan tidak ditemukan');
  }
  if (order.collectorId !== collectorId) {
    throw new AppError(403, 'FORBIDDEN', 'Anda tidak ditugaskan pada pesanan ini');
  }
  if (order.status !== OrderStatus.ON_THE_WAY) {
    throw new AppError(400, 'INVALID_STATUS', 'Lokasi hanya dapat diperbarui saat status Dalam Perjalanan');
  }

  const { etaDate, etaMinutes } = computeEtaDate(lat, lng, order.pickupLat, order.pickupLng);
  const now = new Date();

  await prisma.order.update({
    where: { id: orderId },
    data: {
      courierLastLat: lat,
      courierLastLng: lng,
      courierLocationUpdatedAt: now,
      estimatedArrivalAt: etaDate,
    },
  });

  const payload = {
    orderId: order.id,
    bookingCode: order.bookingCode,
    lat,
    lng,
    etaMinutes,
    estimatedArrivalAt: etaDate.toISOString(),
    updatedAt: now.toISOString(),
  };

  emitToUser(order.userId, 'courier:location', payload);
  return payload;
}

export async function cancelOrderByCollector(orderId: string, collectorId: string, reason: string) {
  const [order, collector, admins] = await Promise.all([
    prisma.order.findUnique({ where: { id: orderId } }),
    prisma.user.findUnique({ where: { id: collectorId }, select: { fullName: true } }),
    prisma.user.findMany({ where: { role: Role.ADMIN, isActive: true }, select: { id: true } }),
  ]);

  if (!order) {
    throw new AppError(404, 'ORDER_NOT_FOUND', 'Pesanan tidak ditemukan');
  }
  if (order.collectorId !== collectorId) {
    throw new AppError(403, 'FORBIDDEN', 'Anda tidak ditugaskan pada pesanan ini');
  }

  assertValidOrderTransition({
    mode: order.mode,
    from: order.status,
    to: OrderStatus.CANCELLED,
    actorRole: Role.COLLECTOR,
  });

  const cleanedReason = reason.trim();
  const collectorName = collector?.fullName ?? 'Kurir';

  const updated = await prisma.$transaction(async (tx) => {
    const next = await tx.order.update({
      where: { id: orderId },
      data: {
        status: OrderStatus.CANCELLED,
        cancellationReason: `Dilaporkan kurir (${collectorName}): ${cleanedReason}`,
        statusHistory: {
          create: {
            fromStatus: order.status,
            toStatus: OrderStatus.CANCELLED,
            changedById: collectorId,
            note: `Dibatalkan kurir di lapangan: ${cleanedReason}`,
          },
        },
      },
      include: orderDetailInclude,
    });

    await tx.notification.create({
      data: {
        userId: order.userId,
        type: NotificationType.ORDER_CANCELLED,
        title: `Pesanan ${order.bookingCode} Dibatalkan Kurir`,
        message: `Alasan: ${cleanedReason}`,
        referenceId: order.id,
      },
    });

    if (admins.length > 0) {
      await tx.notification.createMany({
        data: admins.map((a) => ({
          userId: a.id,
          type: NotificationType.ORDER_CANCELLED,
          title: `Laporan Order Fiktif/Batal (${order.bookingCode})`,
          message: `${collectorName} membatalkan order di lapangan: ${cleanedReason}`,
          referenceId: order.id,
        })),
      });
    }

    return next;
  });

  const serialized = serializeOrder(updated);
  const nowIso = new Date().toISOString();
  emitToUser(order.userId, 'order:updated', {
    orderId: order.id,
    bookingCode: order.bookingCode,
    status: OrderStatus.CANCELLED,
    updatedAt: nowIso,
  });
  emitToUser(order.userId, 'notification:new', {
    type: NotificationType.ORDER_CANCELLED,
    title: `Pesanan ${order.bookingCode} Dibatalkan Kurir`,
    message: `Alasan: ${cleanedReason}`,
    referenceId: order.id,
    createdAt: nowIso,
  });
  for (const admin of admins) {
    emitToUser(admin.id, 'notification:new', {
      type: NotificationType.ORDER_CANCELLED,
      title: `Laporan Order Fiktif/Batal (${order.bookingCode})`,
      message: `${collectorName} membatalkan order di lapangan: ${cleanedReason}`,
      referenceId: order.id,
      createdAt: nowIso,
    });
  }

  return serialized;
}

export async function verifyAndCompleteOrder(
  orderId: string,
  collectorId: string,
  payload: VerifyOrderPayload,
  proofImageUrl?: string
) {
  return prisma.$transaction(async (tx) => {
    // Lock order row first to prevent duplicate completion races.
    const lockedOrder = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "Order" WHERE "id" = ${orderId} FOR UPDATE
    `;
    if (lockedOrder.length === 0) {
      throw new AppError(404, 'ORDER_NOT_FOUND', 'Pesanan tidak ditemukan');
    }

    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!order) {
      throw new AppError(404, 'ORDER_NOT_FOUND', 'Pesanan tidak ditemukan');
    }

    if (order.mode === OrderMode.PICKUP && order.collectorId !== collectorId) {
      throw new AppError(403, 'FORBIDDEN', 'Anda tidak ditugaskan pada pesanan penjemputan ini');
    }

    assertValidOrderTransition({
      mode: order.mode,
      from: order.status,
      to: OrderStatus.COMPLETED,
      actorRole: Role.COLLECTOR,
    });

    const inputMap = new Map(payload.items.map((i) => [i.orderItemId, i.actualWeightKg]));
    if (inputMap.size !== order.items.length) {
      throw new AppError(400, 'INCOMPLETE_WEIGHING_ITEMS', 'Semua item pesanan wajib dimasukkan berat aktualnya');
    }

    let totalEstimated = 0;
    let totalActual = 0;
    let totalPoints = 0;
    let totalCo2 = 0;
    let hasDiscrepancyOver20 = false;

    const itemUpdates: Array<{
      id: string;
      actualWeightKg: number;
      pointsAwarded: number;
      co2SavedKg: number;
    }> = [];

    for (const item of order.items) {
      const actualWeight = inputMap.get(item.id);
      if (actualWeight === undefined) {
        throw new AppError(400, 'MISSING_ITEM_WEIGHT', `Berat aktual untuk item ${item.id} belum diisi`);
      }

      const estimated = Number(item.estimatedWeightKg);
      totalEstimated += estimated;
      totalActual += actualWeight;

      if (estimated > 0 && Math.abs(actualWeight - estimated) / estimated > 0.2) {
        hasDiscrepancyOver20 = true;
      }

      const pointsAwarded = Math.round(actualWeight * item.pointsPerKgSnapshot);
      const co2SavedKg = Math.round(actualWeight * Number(item.co2FactorSnapshot) * 1000) / 1000;
      totalPoints += pointsAwarded;
      totalCo2 += co2SavedKg;

      itemUpdates.push({ id: item.id, actualWeightKg: actualWeight, pointsAwarded, co2SavedKg });
    }

    if (totalActual <= 0) {
      throw new AppError(
        400,
        'ZERO_TOTAL_WEIGHT',
        'Total berat aktual harus lebih dari 0 kg. Jika tidak ada limbah, minta admin membatalkan order.'
      );
    }

    if (totalEstimated > 0 && Math.abs(totalActual - totalEstimated) / totalEstimated > 0.2) {
      hasDiscrepancyOver20 = true;
    }

    const trimmedNotes = payload.collectorNotes?.trim() ?? '';
    if (hasDiscrepancyOver20 && trimmedNotes.length < 5) {
      throw new AppError(
        400,
        'DISCREPANCY_NOTES_REQUIRED',
        'Selisih berat aktual vs estimasi melebihi 20%. Catatan selisih (collectorNotes) wajib diisi minimal 5 karakter.'
      );
    }

    const targetDropPointId = payload.dropPointId ?? order.dropPointId;
    if (!targetDropPointId) {
      throw new AppError(400, 'DROP_POINT_REQUIRED', 'Drop-point tujuan tidak ditemukan pada pesanan');
    }

    for (const upd of itemUpdates) {
      await tx.orderItem.update({
        where: { id: upd.id },
        data: {
          actualWeightKg: upd.actualWeightKg,
          pointsAwarded: upd.pointsAwarded,
          co2SavedKg: upd.co2SavedKg,
        },
      });
    }

    // Lock user row before reading and appending to PointLedger.
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${order.userId} FOR UPDATE`;
    const [balanceAgg, priorWeightAgg] = await Promise.all([
      tx.pointLedger.aggregate({
        where: { userId: order.userId },
        _sum: { amount: true },
      }),
      tx.order.aggregate({
        where: { userId: order.userId, status: OrderStatus.COMPLETED },
        _sum: { totalActualWeightKg: true },
      }),
    ]);

    const priorKg = Number(priorWeightAgg._sum.totalActualWeightKg ?? 0);
    const tierBonusRate = priorKg >= 75 ? 0.15 : priorKg >= 30 ? 0.1 : priorKg >= 10 ? 0.05 : 0;
    const tierBonusPoints = Math.round(totalPoints * tierBonusRate);
    const finalTotalPoints = totalPoints + tierBonusPoints;
    const nextBalance = (balanceAgg._sum.amount ?? 0) + finalTotalPoints;

    const totalActualRounded = Math.round(totalActual * 100) / 100;
    const totalCo2Rounded = Math.round(totalCo2 * 1000) / 1000;

    const completedOrder = await tx.order.update({
      where: { id: orderId },
      data: {
        status: OrderStatus.COMPLETED,
        collectorId,
        dropPointId: targetDropPointId,
        collectorNotes: trimmedNotes || null,
        proofImageUrl: proofImageUrl ?? order.proofImageUrl,
        totalActualWeightKg: totalActualRounded,
        totalPointsEarned: finalTotalPoints,
        totalCo2SavedKg: totalCo2Rounded,
        completedAt: new Date(),
        statusHistory: {
          create: {
            fromStatus: order.status,
            toStatus: OrderStatus.COMPLETED,
            changedById: collectorId,
            note: trimmedNotes
              ? `Timbangan selesai (${totalActualRounded} kg). Catatan: ${trimmedNotes}`
              : `Timbangan selesai (${totalActualRounded} kg, +${finalTotalPoints} PTS)`,
          },
        },
      },
      include: orderDetailInclude,
    });

    await tx.pointLedger.create({
      data: {
        userId: order.userId,
        type: LedgerType.CREDIT,
        amount: finalTotalPoints,
        balanceAfter: nextBalance,
        referenceType: LedgerReferenceType.ORDER,
        referenceId: order.id,
        description:
          tierBonusPoints > 0
            ? `Poin setoran ${order.bookingCode} (termasuk bonus Eco-Tier +${Math.round(tierBonusRate * 100)}%)`
            : `Poin dari penyelesaian order ${order.bookingCode}`,
      },
    });

    await tx.dropPoint.update({
      where: { id: targetDropPointId },
      data: {
        currentLoadKg: { increment: totalActualRounded },
      },
    });

    await tx.notification.create({
      data: {
        userId: order.userId,
        type: NotificationType.ORDER_COMPLETED,
        title: `Order ${order.bookingCode} Selesai Ditimbang`,
        message:
          tierBonusPoints > 0
            ? `${finalTotalPoints} PTS (termasuk +${tierBonusPoints} PTS bonus Eco-Tier) masuk ke Eco-Wallet Anda (${totalActualRounded} kg).`
            : `${finalTotalPoints} PTS telah masuk ke Eco-Wallet Anda (${totalActualRounded} kg, hemat ${totalCo2Rounded} kg CO₂e).`,
        referenceId: order.id,
      },
    });

    return {
      order: serializeOrder(completedOrder),
      newPointsBalance: nextBalance,
      userId: order.userId,
      bookingCode: order.bookingCode,
      totalPoints: finalTotalPoints,
      totalActualRounded,
      totalCo2Rounded,
    };
  }).then((result) => {
    const nowIso = new Date().toISOString();
    emitToUser(result.userId, 'order:updated', {
      orderId: result.order.id,
      bookingCode: result.bookingCode,
      status: OrderStatus.COMPLETED,
      updatedAt: nowIso,
    });
    emitToUser(result.userId, 'wallet:updated', {
      balance: result.newPointsBalance,
      delta: result.totalPoints,
      ledgerType: LedgerType.CREDIT,
      referenceId: result.order.id,
    });
    emitToUser(result.userId, 'notification:new', {
      type: NotificationType.ORDER_COMPLETED,
      title: `Order ${result.bookingCode} Selesai Ditimbang`,
      message: `${result.totalPoints} PTS telah masuk ke Eco-Wallet Anda (${result.totalActualRounded} kg, hemat ${result.totalCo2Rounded} kg CO₂e).`,
      referenceId: result.order.id,
      createdAt: nowIso,
    });

    return {
      order: result.order,
      newPointsBalance: result.newPointsBalance,
    };
  });
}

export async function submitOrderReview(
  orderId: string,
  userId: string,
  payload: { rating: number; tags: string[]; comment?: string }
) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { review: true },
  });

  if (!order) {
    throw new AppError(404, 'ORDER_NOT_FOUND', 'Pesanan tidak ditemukan');
  }
  if (order.userId !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'Anda hanya dapat memberi penilaian pada pesanan Anda sendiri');
  }
  if (order.status !== OrderStatus.COMPLETED) {
    throw new AppError(400, 'INVALID_STATUS', 'Penilaian hanya dapat diberikan setelah pesanan selesai');
  }
  if (!order.collectorId) {
    throw new AppError(400, 'NO_COLLECTOR', 'Pesanan ini tidak memiliki kurir untuk dinilai');
  }
  if (order.review) {
    throw new AppError(409, 'ALREADY_REVIEWED', 'Pesanan ini sudah pernah dinilai');
  }

  const collectorId = order.collectorId;
  const cleanedComment = payload.comment?.trim() || null;

  const review = await prisma.$transaction(async (tx) => {
    const created = await tx.orderReview.create({
      data: {
        orderId: order.id,
        reviewerId: userId,
        collectorId,
        rating: payload.rating,
        tags: payload.tags,
        comment: cleanedComment,
      },
    });

    await tx.notification.create({
      data: {
        userId: collectorId,
        type: NotificationType.ORDER_COMPLETED,
        title: `Penilaian Baru (${payload.rating}/5 ★) untuk ${order.bookingCode}`,
        message: cleanedComment
          ? `"${cleanedComment}"`
          : payload.tags.length > 0
            ? `Warga memberi apresiasi: ${payload.tags.join(', ')}.`
            : 'Warga telah memberikan penilaian atas penjemputan Anda.',
        referenceId: order.id,
      },
    });

    return created;
  });

  const nowIso = new Date().toISOString();
  emitToUser(collectorId, 'notification:new', {
    type: NotificationType.ORDER_COMPLETED,
    title: `Penilaian Baru (${payload.rating}/5 ★) untuk ${order.bookingCode}`,
    message: cleanedComment ?? 'Warga telah memberikan penilaian atas penjemputan Anda.',
    referenceId: order.id,
    createdAt: nowIso,
  });

  return {
    id: review.id,
    rating: review.rating,
    tags: review.tags,
    comment: review.comment,
    createdAt: review.createdAt,
  };
}

export async function getCollectorReputation(collectorId: string) {
  const [reviews, completedOrders, declinedCount] = await Promise.all([
    prisma.orderReview.findMany({
      where: { collectorId },
      orderBy: { createdAt: 'desc' },
      include: {
        reviewer: { select: { id: true, fullName: true } },
        order: { select: { bookingCode: true } },
      },
    }),
    prisma.order.findMany({
      where: { collectorId, status: OrderStatus.COMPLETED },
      select: { scheduledDate: true, completedAt: true },
    }),
    prisma.orderStatusHistory.count({
      where: {
        changedById: collectorId,
        fromStatus: OrderStatus.ASSIGNED,
        toStatus: OrderStatus.PENDING,
      },
    }),
  ]);

  const totalReviews = reviews.length;
  const averageRating =
    totalReviews > 0
      ? Math.round((reviews.reduce((sum, r) => sum + r.rating, 0) / totalReviews) * 10) / 10
      : null;

  // On-time: completed on or before the end of the scheduled date
  let onTimeCount = 0;
  for (const order of completedOrders) {
    if (!order.completedAt) continue;
    const deadline = new Date(order.scheduledDate);
    deadline.setHours(23, 59, 59, 999);
    if (order.completedAt.getTime() <= deadline.getTime()) {
      onTimeCount += 1;
    }
  }
  const onTimeRate =
    completedOrders.length > 0 ? Math.round((onTimeCount / completedOrders.length) * 100) : 100;

  const totalHandled = completedOrders.length + declinedCount;
  const completionRate =
    totalHandled > 0 ? Math.round((completedOrders.length / totalHandled) * 100) : 100;

  const tagCounts = new Map<string, number>();
  for (const rev of reviews) {
    for (const tag of rev.tags) {
      tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
    }
  }
  const topTags = Array.from(tagCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([tag, count]) => ({ tag, count }));

  return {
    averageRating,
    totalReviews,
    onTimeRate,
    completionRate,
    completedCount: completedOrders.length,
    declinedCount,
    topTags,
    recentReviews: reviews.slice(0, 50).map((r) => ({
      id: r.id,
      rating: r.rating,
      tags: r.tags,
      comment: r.comment,
      createdAt: r.createdAt,
      reviewerId: r.reviewer.id,
      reviewerName: r.reviewer.fullName,
      bookingCode: r.order.bookingCode,
    })),
  };
}

const BANDUNG_COLLECTIVE_GOAL_KG = 500;

export async function getCommunityLeaderboard(
  currentUserId: string,
  options?: { categoryId?: string; period?: 'all' | 'month' }
) {
  const period = options?.period === 'month' ? 'month' : 'all';
  const categoryId = options?.categoryId;

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);

  const [allCompletedOrders, categories, collectors, reviews] = await Promise.all([
    prisma.order.findMany({
      where: { status: OrderStatus.COMPLETED },
      select: {
        userId: true,
        collectorId: true,
        completedAt: true,
        updatedAt: true,
        totalActualWeightKg: true,
        totalEstimatedWeightKg: true,
        totalCo2SavedKg: true,
        user: { select: { id: true, fullName: true, showPublicBadges: true } },
        items: {
          select: {
            wasteCategoryId: true,
            actualWeightKg: true,
            estimatedWeightKg: true,
            co2SavedKg: true,
          },
        },
      },
    }),
    prisma.wasteCategory.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    }),
    prisma.user.findMany({
      where: { role: Role.COLLECTOR },
      select: {
        id: true,
        fullName: true,
        baseDropPoint: { select: { name: true } },
      },
    }),
    prisma.orderReview.findMany({
      select: {
        collectorId: true,
        rating: true,
        tags: true,
      },
    }),
  ]);

  // Community collective totals always reflect overall Bandung progress
  let communityTotalKg = 0;
  let communityTotalCo2Kg = 0;

  const byUser = new Map<
    string,
    {
      userId: string;
      fullName: string;
      showPublicBadges: boolean;
      totalKg: number;
      totalCo2Kg: number;
      completedOrders: number;
    }
  >();

  const byCollector = new Map<
    string,
    { completedOrders: number; totalKg: number }
  >();

  for (const o of allCompletedOrders) {
    const orderKg = Number(o.totalActualWeightKg ?? o.totalEstimatedWeightKg);
    const orderCo2 = Number(o.totalCo2SavedKg ?? 0);
    communityTotalKg += orderKg;
    communityTotalCo2Kg += orderCo2;

    const finishedAt = o.completedAt ?? o.updatedAt;
    const inPeriod = period === 'all' || finishedAt >= startOfMonth;

    if (o.collectorId && inPeriod) {
      const currC = byCollector.get(o.collectorId) ?? { completedOrders: 0, totalKg: 0 };
      currC.completedOrders += 1;
      currC.totalKg += orderKg;
      byCollector.set(o.collectorId, currC);
    }

    if (!inPeriod) continue;

    let contribKg = orderKg;
    let contribCo2 = orderCo2;

    if (categoryId) {
      const matchingItems = o.items.filter((it) => it.wasteCategoryId === categoryId);
      if (matchingItems.length === 0) continue;
      contribKg = matchingItems.reduce(
        (sum, it) => sum + Number(it.actualWeightKg ?? it.estimatedWeightKg),
        0
      );
      contribCo2 = matchingItems.reduce((sum, it) => sum + Number(it.co2SavedKg ?? 0), 0);
    }

    const existing = byUser.get(o.userId);
    if (existing) {
      existing.totalKg += contribKg;
      existing.totalCo2Kg += contribCo2;
      existing.completedOrders += 1;
    } else {
      byUser.set(o.userId, {
        userId: o.userId,
        fullName: o.user.fullName,
        showPublicBadges: o.user.showPublicBadges,
        totalKg: contribKg,
        totalCo2Kg: contribCo2,
        completedOrders: 1,
      });
    }
  }

  const ranked = Array.from(byUser.values())
    .sort((a, b) => b.totalKg - a.totalKg || b.completedOrders - a.completedOrders)
    .map((entry, idx) => ({
      rank: idx + 1,
      userId: entry.userId,
      fullName: entry.fullName,
      showPublicBadges: entry.showPublicBadges,
      totalKg: Math.round(entry.totalKg * 10) / 10,
      totalCo2Kg: Math.round(entry.totalCo2Kg * 10) / 10,
      completedOrders: entry.completedOrders,
      isCurrentUser: entry.userId === currentUserId,
    }));

  // Aggregate collector reviews & build Top 10 Kurir Teladan
  const reviewsByCollector = new Map<
    string,
    { sumRating: number; count: number; tagCounts: Map<string, number> }
  >();
  for (const rev of reviews) {
    const entry = reviewsByCollector.get(rev.collectorId) ?? {
      sumRating: 0,
      count: 0,
      tagCounts: new Map<string, number>(),
    };
    entry.sumRating += rev.rating;
    entry.count += 1;
    for (const tag of rev.tags) {
      entry.tagCounts.set(tag, (entry.tagCounts.get(tag) ?? 0) + 1);
    }
    reviewsByCollector.set(rev.collectorId, entry);
  }

  const topCollectors = collectors
    .map((c) => {
      const stats = byCollector.get(c.id) ?? { completedOrders: 0, totalKg: 0 };
      const rev = reviewsByCollector.get(c.id);
      const averageRating =
        rev && rev.count > 0 ? Math.round((rev.sumRating / rev.count) * 10) / 10 : null;
      const topTags = rev
        ? Array.from(rev.tagCounts.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3)
            .map(([tag]) => tag)
        : [];
      return {
        collectorId: c.id,
        fullName: c.fullName,
        baseDropPointName: c.baseDropPoint?.name ?? 'Hub Kota Bandung',
        completedOrders: stats.completedOrders,
        totalKg: Math.round(stats.totalKg * 10) / 10,
        averageRating,
        totalReviews: rev?.count ?? 0,
        topTags,
      };
    })
    .filter((c) => c.completedOrders > 0 || c.totalReviews > 0)
    .sort(
      (a, b) =>
        (b.averageRating ?? 0) - (a.averageRating ?? 0) ||
        b.completedOrders - a.completedOrders ||
        b.totalKg - a.totalKg
    )
    .slice(0, 10)
    .map((c, idx) => ({ rank: idx + 1, ...c }));

  const myEntry = ranked.find((r) => r.isCurrentUser) ?? null;

  return {
    communityTotalKg: Math.round(communityTotalKg * 10) / 10,
    communityGoalKg: BANDUNG_COLLECTIVE_GOAL_KG,
    communityTotalCo2Kg: Math.round(communityTotalCo2Kg * 10) / 10,
    goalProgressPercent: Math.min(
      100,
      Math.round((communityTotalKg / BANDUNG_COLLECTIVE_GOAL_KG) * 100)
    ),
    period,
    categoryId: categoryId ?? null,
    categories,
    topCitizens: ranked.slice(0, 10),
    topCollectors,
    myRank: myEntry,
  };
}

export async function rescheduleMyOrder(
  orderId: string,
  userId: string,
  payload: { scheduledDate: string; timeSlot: TimeSlot }
) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) {
    throw new AppError(404, 'ORDER_NOT_FOUND', 'Pesanan tidak ditemukan');
  }
  if (order.userId !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'Anda tidak memiliki akses untuk mengubah jadwal pesanan ini');
  }
  if (order.status !== OrderStatus.PENDING) {
    throw new AppError(
      400,
      'INVALID_STATUS',
      'Hanya pesanan berstatus Menunggu (PENDING) yang dapat diubah jadwalnya'
    );
  }

  const nextDate = new Date(payload.scheduledDate);
  const formattedDate = nextDate.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const updated = await prisma.order.update({
    where: { id: orderId },
    data: {
      scheduledDate: nextDate,
      timeSlot: payload.timeSlot,
      statusHistory: {
        create: {
          fromStatus: OrderStatus.PENDING,
          toStatus: OrderStatus.PENDING,
          changedById: userId,
          note: `Jadwal diperbarui warga ke ${formattedDate} (${payload.timeSlot})`,
        },
      },
    },
    include: orderDetailInclude,
  });

  emitToUser(userId, 'order:updated', {
    orderId: updated.id,
    bookingCode: updated.bookingCode,
    status: updated.status,
    updatedAt: new Date().toISOString(),
  });

  return serializeOrder(updated);
}
