import bcrypt from 'bcryptjs';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/appError';
import { getUserWithBalance } from './auth.service';
import { UpdatePasswordInput, UpdateProfileInput } from '../validators/user.validator';

export async function updateUserProfile(userId: string, input: UpdateProfileInput) {
  await prisma.user.update({
    where: { id: userId },
    data: {
      ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
      ...(input.phone !== undefined ? { phone: input.phone } : {}),
      ...(input.defaultAddress !== undefined ? { defaultAddress: input.defaultAddress } : {}),
      ...(input.defaultLat !== undefined ? { defaultLat: input.defaultLat } : {}),
      ...(input.defaultLng !== undefined ? { defaultLng: input.defaultLng } : {}),
    },
  });

  return getUserWithBalance(userId);
}

export async function updateUserPassword(userId: string, input: UpdatePasswordInput): Promise<void> {
  const account = await prisma.user.findUnique({ where: { id: userId } });
  if (!account) {
    throw new AppError(404, 'USER_NOT_FOUND', 'Akun pengguna tidak ditemukan');
  }

  const isMatch = await bcrypt.compare(input.currentPassword, account.passwordHash);
  if (!isMatch) {
    throw new AppError(400, 'INVALID_CURRENT_PASSWORD', 'Password saat ini tidak sesuai');
  }

  const newHash = await bcrypt.hash(input.newPassword, 10);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { passwordHash: newHash },
    }),
    prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);
}
