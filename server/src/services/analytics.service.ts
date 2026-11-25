import { OrderMode, OrderStatus, PayoutStatus, Prisma, RedemptionStatus, Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import { buildCsvDocument } from '../utils/csv';
import { computeOccupancy } from '../utils/haversine';

function formatYearMonth(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export async function getAdminAnalyticsOverview(months = 6) {
  const safeMonths = Math.min(12, Math.max(1, months));
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const rangeStart = new Date(now.getFullYear(), now.getMonth() - (safeMonths - 1), 1);

  const [
    thisMonthCompletedAgg,
    allTimeCompletedAgg,
    activeOrdersCount,
    pendingPayoutsCount,
    pendingRedemptionsCount,
    dropPoints,
    completedOrdersInRange,
    modeGroupRaw,
    collectors,
    categories,
  ] = await Promise.all([
    prisma.order.aggregate({
      where: { status: OrderStatus.COMPLETED, completedAt: { gte: monthStart } },
      _sum: { totalActualWeightKg: true, totalCo2SavedKg: true },
      _count: { _all: true },
    }),
    prisma.order.aggregate({
      where: { status: OrderStatus.COMPLETED },
      _sum: { totalActualWeightKg: true, totalCo2SavedKg: true },
      _count: { _all: true },
    }),
    prisma.order.count({
      where: { status: { in: [OrderStatus.PENDING, OrderStatus.ASSIGNED, OrderStatus.ON_THE_WAY] } },
    }),
    prisma.payoutRequest.count({ where: { status: PayoutStatus.PENDING } }),
    prisma.rewardRedemption.count({ where: { status: RedemptionStatus.PENDING } }),
    prisma.dropPoint.findMany({
      where: { isActive: true },
      include: {
        orders: {
          where: { status: OrderStatus.COMPLETED },
          select: { totalActualWeightKg: true },
        },
      },
    }),
    prisma.order.findMany({
      where: {
        status: OrderStatus.COMPLETED,
        completedAt: { gte: rangeStart },
      },
      select: {
        completedAt: true,
        items: {
          select: {
            actualWeightKg: true,
            wasteCategory: { select: { name: true, slug: true } },
          },
        },
      },
    }),
    prisma.order.groupBy({
      by: ['mode', 'status'],
      _count: { _all: true },
    }),
    prisma.user.findMany({
      where: { role: Role.COLLECTOR },
      select: {
        id: true,
        fullName: true,
        collectorOrders: {
          where: { status: OrderStatus.COMPLETED },
          select: { totalActualWeightKg: true },
        },
      },
    }),
    prisma.wasteCategory.findMany({
      orderBy: { name: 'asc' },
      select: { id: true, name: true, slug: true },
    }),
  ]);

  // 1. Top & Critical Drop-Points
  const topDropPoints = dropPoints
    .map((dp) => {
      const currentLoadKg = Number(dp.currentLoadKg);
      const maxCapacityKg = Number(dp.maxCapacityKg);
      const { occupancyPercent, capacityStatus } = computeOccupancy(currentLoadKg, maxCapacityKg);
      const totalProcessedKg =
        Math.round(dp.orders.reduce((s, o) => s + Number(o.totalActualWeightKg ?? 0), 0) * 100) / 100;
      return {
        id: dp.id,
        name: dp.name,
        address: dp.address,
        currentLoadKg,
        maxCapacityKg,
        occupancyPercent,
        capacityStatus,
        totalProcessedKg,
      };
    })
    .sort((a, b) => b.occupancyPercent - a.occupancyPercent);

  const criticalDropPointsCount = topDropPoints.filter((d) => d.occupancyPercent >= 80).length;

  // 2. Monthly Tonnage Trend per Waste Category
  const monthKeys: string[] = [];
  for (let i = safeMonths - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    monthKeys.push(formatYearMonth(d));
  }

  const trendMap = new Map<string, Record<string, number | string>>();
  for (const key of monthKeys) {
    const entry: Record<string, number | string> = { month: key };
    for (const cat of categories) {
      entry[cat.name] = 0;
    }
    trendMap.set(key, entry);
  }

  for (const order of completedOrdersInRange) {
    if (!order.completedAt) continue;
    const key = formatYearMonth(order.completedAt);
    const bucket = trendMap.get(key);
    if (!bucket) continue;
    for (const item of order.items) {
      const catName = item.wasteCategory.name;
      const prev = Number(bucket[catName] ?? 0);
      bucket[catName] = Math.round((prev + Number(item.actualWeightKg ?? 0)) * 100) / 100;
    }
  }

  // 3. Mode Breakdown
  let pickupTotal = 0;
  let pickupCompleted = 0;
  let pickupCancelled = 0;
  let dropOffTotal = 0;
  let dropOffCompleted = 0;
  let dropOffCancelled = 0;

  for (const row of modeGroupRaw) {
    const count = row._count._all;
    if (row.mode === OrderMode.PICKUP) {
      pickupTotal += count;
      if (row.status === OrderStatus.COMPLETED) pickupCompleted += count;
      if (row.status === OrderStatus.CANCELLED) pickupCancelled += count;
    } else {
      dropOffTotal += count;
      if (row.status === OrderStatus.COMPLETED) dropOffCompleted += count;
      if (row.status === OrderStatus.CANCELLED) dropOffCancelled += count;
    }
  }

  const grandTotal = pickupTotal + dropOffTotal;
  const modeBreakdown = [
    {
      mode: OrderMode.PICKUP,
      label: 'Jemput Rumah (Pickup)',
      total: pickupTotal,
      completed: pickupCompleted,
      cancelled: pickupCancelled,
      percentage: grandTotal > 0 ? Math.round((pickupTotal / grandTotal) * 1000) / 10 : 0,
    },
    {
      mode: OrderMode.SELF_DROPOFF,
      label: 'Setor Mandiri (Drop-Off)',
      total: dropOffTotal,
      completed: dropOffCompleted,
      cancelled: dropOffCancelled,
      percentage: grandTotal > 0 ? Math.round((dropOffTotal / grandTotal) * 1000) / 10 : 0,
    },
  ];

  // 4. Collector Activity Summary
  const collectorActivity = collectors
    .map((c) => ({
      collectorId: c.id,
      fullName: c.fullName,
      completedOrders: c.collectorOrders.length,
      totalWeightKg:
        Math.round(c.collectorOrders.reduce((s, o) => s + Number(o.totalActualWeightKg ?? 0), 0) * 100) /
        100,
    }))
    .sort((a, b) => b.totalWeightKg - a.totalWeightKg);

  return {
    kpi: {
      totalTonnageThisMonthKg: Math.round(Number(thisMonthCompletedAgg._sum.totalActualWeightKg ?? 0) * 100) / 100,
      totalTonnageAllTimeKg: Math.round(Number(allTimeCompletedAgg._sum.totalActualWeightKg ?? 0) * 100) / 100,
      totalCo2PreventedKg: Math.round(Number(allTimeCompletedAgg._sum.totalCo2SavedKg ?? 0) * 100) / 100,
      activeOrdersCount,
      completedOrdersThisMonth: thisMonthCompletedAgg._count._all,
      criticalDropPointsCount,
      pendingPayoutsCount,
      pendingRedemptionsCount,
    },
    categoryNames: categories.map((c) => c.name),
    monthlyTonnageTrend: Array.from(trendMap.values()),
    modeBreakdown,
    topDropPoints,
    collectorActivity,
  };
}

export async function exportOrdersCsv(filters: {
  startDate?: string;
  endDate?: string;
  status?: OrderStatus;
  mode?: OrderMode;
  dropPointId?: string;
}): Promise<string> {
  const where: Prisma.OrderWhereInput = {
    status: filters.status ?? OrderStatus.COMPLETED,
    ...(filters.mode ? { mode: filters.mode } : {}),
    ...(filters.dropPointId ? { dropPointId: filters.dropPointId } : {}),
  };

  if (filters.startDate || filters.endDate) {
    where.createdAt = {
      ...(filters.startDate ? { gte: new Date(filters.startDate) } : {}),
      ...(filters.endDate ? { lte: new Date(`${filters.endDate}T23:59:59.999Z`) } : {}),
    };
  }

  const orders = await prisma.order.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      user: { select: { fullName: true } },
      collector: { select: { fullName: true } },
      dropPoint: { select: { name: true } },
      items: {
        include: {
          wasteCategory: { select: { name: true } },
        },
      },
    },
  });

  const headers = [
    'Order ID',
    'Booking Code',
    'Mode',
    'Status',
    'Tanggal Dibuat',
    'Tanggal Selesai',
    'Nama Warga',
    'Nama Kurir',
    'Drop-Point',
    'Rincian Kategori Limbah',
    'Total Estimasi (kg)',
    'Total Aktual (kg)',
    'Total Eco-Points',
    'Estimasi CO2e (kg)',
    'Catatan Kurir',
  ];

  const rows = orders.map((o) => {
    const itemsText = o.items
      .map((i) => `${i.wasteCategory.name}: ${Number(i.actualWeightKg ?? i.estimatedWeightKg)} kg`)
      .join('; ');
    return [
      o.id,
      o.bookingCode,
      o.mode,
      o.status,
      o.createdAt.toISOString(),
      o.completedAt ? o.completedAt.toISOString() : '',
      o.user.fullName,
      o.collector?.fullName ?? '',
      o.dropPoint?.name ?? '',
      itemsText,
      Number(o.totalEstimatedWeightKg),
      o.totalActualWeightKg !== null ? Number(o.totalActualWeightKg) : '',
      o.totalPointsEarned ?? '',
      o.totalCo2SavedKg !== null ? Number(o.totalCo2SavedKg) : '',
      o.collectorNotes ?? '',
    ];
  });

  return buildCsvDocument(headers, rows);
}
