import { OrderStatus, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/appError';
import { calculateHaversineKm, CapacityStatus, computeOccupancy } from '../utils/haversine';
import {
  CreateDropPointInput,
  EvacuateDropPointInput,
  ListDropPointsQuery,
  UpdateDropPointInput,
} from '../validators/dropPoint.validator';

const dropPointInclude = {
  categories: {
    include: {
      wasteCategory: true,
    },
  },
  _count: {
    select: {
      evacuationLogs: true,
    },
  },
} satisfies Prisma.DropPointInclude;

type DropPointWithRelations = Prisma.DropPointGetPayload<{ include: typeof dropPointInclude }>;

function serializeDropPoint(dp: DropPointWithRelations, userCoords?: { lat: number; lng: number }) {
  const maxCapacityKg = Number(dp.maxCapacityKg);
  const currentLoadKg = Number(dp.currentLoadKg);
  const { occupancyPercent, capacityStatus } = computeOccupancy(currentLoadKg, maxCapacityKg);
  const distanceKm = userCoords ? calculateHaversineKm(userCoords.lat, userCoords.lng, dp.lat, dp.lng) : null;

  return {
    id: dp.id,
    name: dp.name,
    address: dp.address,
    lat: dp.lat,
    lng: dp.lng,
    operatingHours: dp.operatingHours,
    maxCapacityKg,
    currentLoadKg,
    occupancyPercent,
    capacityStatus,
    distanceKm,
    isActive: dp.isActive,
    evacuationCount: dp._count.evacuationLogs,
    categories: dp.categories
      .map((c) => ({
        id: c.wasteCategory.id,
        name: c.wasteCategory.name,
        slug: c.wasteCategory.slug,
        pointsPerKg: c.wasteCategory.pointsPerKg,
        co2FactorPerKg: Number(c.wasteCategory.co2FactorPerKg),
        isActive: c.wasteCategory.isActive,
      }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    createdAt: dp.createdAt,
    updatedAt: dp.updatedAt,
  };
}

export async function listDropPoints(query: ListDropPointsQuery) {
  const where: Prisma.DropPointWhereInput = {};

  if (query.openOnly) {
    where.isActive = true;
  } else if (query.isActive !== undefined) {
    where.isActive = query.isActive;
  }

  if (query.categoryId) {
    where.categories = {
      some: { wasteCategoryId: query.categoryId },
    };
  }

  if (query.search) {
    where.OR = [
      { name: { contains: query.search, mode: 'insensitive' } },
      { address: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  const rows = await prisma.dropPoint.findMany({
    where,
    include: dropPointInclude,
    orderBy: { name: 'asc' },
  });

  const userCoords =
    query.lat !== undefined && query.lng !== undefined ? { lat: query.lat, lng: query.lng } : undefined;

  let items = rows.map((row) => serializeDropPoint(row, userCoords));

  if (query.capacityStatus) {
    items = items.filter((item) => item.capacityStatus === (query.capacityStatus as CapacityStatus));
  }

  if (userCoords && query.radiusKm !== undefined) {
    items = items.filter((item) => item.distanceKm !== null && item.distanceKm <= query.radiusKm!);
  }

  if (userCoords) {
    items.sort((a, b) => {
      const distDiff = (a.distanceKm ?? Number.MAX_SAFE_INTEGER) - (b.distanceKm ?? Number.MAX_SAFE_INTEGER);
      if (distDiff !== 0) return distDiff;
      if (a.occupancyPercent !== b.occupancyPercent) return a.occupancyPercent - b.occupancyPercent;
      return a.name.localeCompare(b.name);
    });
  }

  return items;
}

export async function getDropPointById(id: string, includeAdminHistory: boolean) {
  const dp = await prisma.dropPoint.findUnique({
    where: { id },
    include: dropPointInclude,
  });

  if (!dp) {
    throw new AppError(404, 'DROP_POINT_NOT_FOUND', 'Drop-point tidak ditemukan');
  }

  const base = serializeDropPoint(dp);
  if (!includeAdminHistory) {
    return base;
  }

  const recentEvacuations = await prisma.evacuationLog.findMany({
    where: { dropPointId: id },
    orderBy: { evacuatedAt: 'desc' },
    take: 5,
    include: {
      admin: {
        select: { id: true, fullName: true, email: true },
      },
    },
  });

  return {
    ...base,
    recentEvacuations: recentEvacuations.map((log) => ({
      id: log.id,
      dropPointId: log.dropPointId,
      evacuatedWeightKg: Number(log.evacuatedWeightKg),
      notes: log.notes,
      evacuatedAt: log.evacuatedAt,
      performedBy: log.admin,
    })),
  };
}

export async function createDropPoint(input: CreateDropPointInput) {
  const uniqueCategoryIds = [...new Set(input.wasteCategoryIds)];
  const validCategories = await prisma.wasteCategory.count({
    where: { id: { in: uniqueCategoryIds } },
  });
  if (validCategories !== uniqueCategoryIds.length) {
    throw new AppError(400, 'INVALID_CATEGORIES', 'Satu atau lebih kategori limbah tidak ditemukan');
  }

  const created = await prisma.dropPoint.create({
    data: {
      name: input.name,
      address: input.address,
      lat: input.lat,
      lng: input.lng,
      operatingHours: input.operatingHours,
      maxCapacityKg: input.maxCapacityKg,
      isActive: input.isActive,
      categories: {
        create: uniqueCategoryIds.map((wasteCategoryId) => ({ wasteCategoryId })),
      },
    },
    include: dropPointInclude,
  });

  return serializeDropPoint(created);
}

export async function updateDropPoint(id: string, input: UpdateDropPointInput) {
  const existing = await prisma.dropPoint.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'DROP_POINT_NOT_FOUND', 'Drop-point tidak ditemukan');
  }

  const uniqueCategoryIds = input.wasteCategoryIds ? [...new Set(input.wasteCategoryIds)] : undefined;
  if (uniqueCategoryIds) {
    const validCategories = await prisma.wasteCategory.count({
      where: { id: { in: uniqueCategoryIds } },
    });
    if (validCategories !== uniqueCategoryIds.length) {
      throw new AppError(400, 'INVALID_CATEGORIES', 'Satu atau lebih kategori limbah tidak ditemukan');
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (uniqueCategoryIds) {
      await tx.dropPointCategory.deleteMany({ where: { dropPointId: id } });
      await tx.dropPointCategory.createMany({
        data: uniqueCategoryIds.map((wasteCategoryId) => ({ dropPointId: id, wasteCategoryId })),
      });
    }

    return tx.dropPoint.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.address !== undefined ? { address: input.address } : {}),
        ...(input.lat !== undefined ? { lat: input.lat } : {}),
        ...(input.lng !== undefined ? { lng: input.lng } : {}),
        ...(input.operatingHours !== undefined ? { operatingHours: input.operatingHours } : {}),
        ...(input.maxCapacityKg !== undefined ? { maxCapacityKg: input.maxCapacityKg } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
      include: dropPointInclude,
    });
  });

  return serializeDropPoint(updated);
}

export async function deleteDropPoint(id: string) {
  const existing = await prisma.dropPoint.findUnique({
    where: { id },
    include: {
      _count: { select: { orders: true, evacuationLogs: true } },
    },
  });
  if (!existing) {
    throw new AppError(404, 'DROP_POINT_NOT_FOUND', 'Drop-point tidak ditemukan');
  }

  const activeOrderCount = await prisma.order.count({
    where: {
      dropPointId: id,
      status: { in: [OrderStatus.PENDING, OrderStatus.ASSIGNED, OrderStatus.ON_THE_WAY] },
    },
  });
  if (activeOrderCount > 0) {
    throw new AppError(
      409,
      'DROP_POINT_HAS_ACTIVE_ORDERS',
      'Drop-point masih memiliki pesanan aktif. Selesaikan atau pindahkan pesanan terlebih dahulu.'
    );
  }

  if (existing._count.orders > 0 || existing._count.evacuationLogs > 0) {
    const deactivated = await prisma.dropPoint.update({
      where: { id },
      data: { isActive: false },
      include: dropPointInclude,
    });
    return { mode: 'deactivated' as const, dropPoint: serializeDropPoint(deactivated) };
  }

  await prisma.dropPoint.delete({ where: { id } });
  return { mode: 'deleted' as const, dropPoint: null };
}

export async function evacuateDropPoint(dropPointId: string, adminId: string, input: EvacuateDropPointInput) {
  return prisma.$transaction(async (tx) => {
    // Row lock prevents concurrent evacuations from double-logging the same load.
    const lockedRows = await tx.$queryRaw<Array<{ id: string; currentLoadKg: Prisma.Decimal }>>`
      SELECT "id", "currentLoadKg" FROM "DropPoint" WHERE "id" = ${dropPointId} FOR UPDATE
    `;

    const target = lockedRows[0];
    if (!target) {
      throw new AppError(404, 'DROP_POINT_NOT_FOUND', 'Drop-point tidak ditemukan');
    }

    const loadBeforeReset = Number(target.currentLoadKg);
    if (loadBeforeReset <= 0) {
      throw new AppError(
        400,
        'DROP_POINT_ALREADY_EMPTY',
        'Kapasitas drop-point saat ini sudah 0 kg dan tidak perlu pengosongan'
      );
    }

    const composedNotes = [
      input.partnerName ? `Mitra: ${input.partnerName}` : null,
      input.notes || null,
    ]
      .filter(Boolean)
      .join(' | ');

    const evacuation = await tx.evacuationLog.create({
      data: {
        dropPointId,
        adminId,
        evacuatedWeightKg: loadBeforeReset,
        notes: composedNotes || null,
      },
      include: {
        admin: { select: { id: true, fullName: true, email: true } },
      },
    });

    const updatedDropPoint = await tx.dropPoint.update({
      where: { id: dropPointId },
      data: { currentLoadKg: 0 },
      include: dropPointInclude,
    });

    return {
      evacuation: {
        id: evacuation.id,
        dropPointId: evacuation.dropPointId,
        evacuatedWeightKg: Number(evacuation.evacuatedWeightKg),
        notes: evacuation.notes,
        evacuatedAt: evacuation.evacuatedAt,
        performedBy: evacuation.admin,
      },
      dropPoint: serializeDropPoint(updatedDropPoint),
    };
  });
}

export async function listDropPointEvacuations(dropPointId: string, page: number, limit: number) {
  const exists = await prisma.dropPoint.findUnique({ where: { id: dropPointId }, select: { id: true } });
  if (!exists) {
    throw new AppError(404, 'DROP_POINT_NOT_FOUND', 'Drop-point tidak ditemukan');
  }

  const skip = (page - 1) * limit;
  const [total, logs] = await Promise.all([
    prisma.evacuationLog.count({ where: { dropPointId } }),
    prisma.evacuationLog.findMany({
      where: { dropPointId },
      orderBy: { evacuatedAt: 'desc' },
      skip,
      take: limit,
      include: {
        admin: { select: { id: true, fullName: true, email: true } },
      },
    }),
  ]);

  return {
    items: logs.map((log) => ({
      id: log.id,
      dropPointId: log.dropPointId,
      evacuatedWeightKg: Number(log.evacuatedWeightKg),
      notes: log.notes,
      evacuatedAt: log.evacuatedAt,
      performedBy: log.admin,
    })),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}
