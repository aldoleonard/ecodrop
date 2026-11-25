import { prisma } from '../config/prisma';
import { AppError } from '../utils/appError';
import { CreateWasteCategoryInput, UpdateWasteCategoryInput } from '../validators/wasteCategory.validator';

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export async function listWasteCategories(activeOnly?: boolean) {
  const rows = await prisma.wasteCategory.findMany({
    where: activeOnly ? { isActive: true } : undefined,
    orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
  });

  return rows.map((row) => ({
    ...row,
    co2FactorPerKg: Number(row.co2FactorPerKg),
  }));
}

export async function createWasteCategory(input: CreateWasteCategoryInput) {
  const slug = toSlug(input.name);
  const existing = await prisma.wasteCategory.findFirst({
    where: { OR: [{ name: input.name }, { slug }] },
  });
  if (existing) {
    throw new AppError(409, 'CATEGORY_EXISTS', 'Nama atau slug kategori limbah sudah digunakan');
  }

  const created = await prisma.wasteCategory.create({
    data: {
      name: input.name,
      slug,
      description: input.description ?? null,
      pointsPerKg: input.pointsPerKg,
      co2FactorPerKg: input.co2FactorPerKg,
      isActive: input.isActive,
    },
  });

  return {
    ...created,
    co2FactorPerKg: Number(created.co2FactorPerKg),
  };
}

export async function updateWasteCategory(id: string, input: UpdateWasteCategoryInput) {
  const current = await prisma.wasteCategory.findUnique({ where: { id } });
  if (!current) {
    throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Kategori limbah tidak ditemukan');
  }

  const nextSlug = input.name ? toSlug(input.name) : undefined;
  const updated = await prisma.wasteCategory.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name, slug: nextSlug } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.pointsPerKg !== undefined ? { pointsPerKg: input.pointsPerKg } : {}),
      ...(input.co2FactorPerKg !== undefined ? { co2FactorPerKg: input.co2FactorPerKg } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
  });

  return {
    ...updated,
    co2FactorPerKg: Number(updated.co2FactorPerKg),
  };
}

export async function deleteWasteCategory(id: string) {
  const current = await prisma.wasteCategory.findUnique({
    where: { id },
    include: {
      _count: {
        select: {
          orderItems: true,
          dropPoints: true,
        },
      },
    },
  });

  if (!current) {
    throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Kategori limbah tidak ditemukan');
  }

  if (current._count.orderItems > 0 || current._count.dropPoints > 0) {
    throw new AppError(
      409,
      'CATEGORY_IN_USE',
      'Kategori limbah sudah terpakai pada transaksi atau drop-point. Nonaktifkan status kategori alih-alih menghapus permanen.'
    );
  }

  await prisma.wasteCategory.delete({ where: { id } });
}
