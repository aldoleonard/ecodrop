import bcrypt from 'bcryptjs';
import { Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/appError';
import { hashToken, signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/jwt';
import { LoginInput, RegisterInput } from '../validators/auth.validator';

export interface AuthUserDto {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: Role;
  defaultAddress: string | null;
  defaultLat: number | null;
  defaultLng: number | null;
  baseDropPointId: string | null;
  showPublicBadges: boolean;
  featuredBadgeIds: string[];
  pointsBalance: number;
  createdAt: Date;
}

export async function getUserWithBalance(userId: string): Promise<AuthUserDto> {
  const [user, ledgerAgg] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        role: true,
        defaultAddress: true,
        defaultLat: true,
        defaultLng: true,
        baseDropPointId: true,
        showPublicBadges: true,
        featuredBadgeIds: true,
        createdAt: true,
      },
    }),
    prisma.pointLedger.aggregate({
      where: { userId },
      _sum: { amount: true },
    }),
  ]);

  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'Akun pengguna tidak ditemukan');
  }

  return {
    ...user,
    pointsBalance: ledgerAgg._sum.amount ?? 0,
  };
}

export async function registerUser(input: RegisterInput) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw new AppError(409, 'EMAIL_EXISTS', 'Email sudah terdaftar');
  }

  const passwordHash = await bcrypt.hash(input.password, 10);
  const created = await prisma.user.create({
    data: {
      fullName: input.fullName,
      email: input.email,
      phone: input.phone,
      passwordHash,
      role: Role.USER,
    },
  });

  const accessToken = signAccessToken({ sub: created.id, role: created.role, email: created.email });
  const refresh = signRefreshToken(created.id);

  await prisma.refreshToken.create({
    data: {
      tokenHash: refresh.tokenHash,
      userId: created.id,
      expiresAt: refresh.expiresAt,
    },
  });

  const user = await getUserWithBalance(created.id);
  return { user, accessToken, refreshToken: refresh.token };
}

export async function loginUser(input: LoginInput) {
  const account = await prisma.user.findUnique({ where: { email: input.email } });
  if (!account) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email atau password tidak sesuai');
  }

  const isMatch = await bcrypt.compare(input.password, account.passwordHash);
  if (!isMatch) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email atau password tidak sesuai');
  }
  if (!account.isActive) {
    throw new AppError(
      403,
      'ACCOUNT_SUSPENDED',
      account.suspendReason
        ? `Akun dinonaktifkan: ${account.suspendReason}`
        : 'Akun Anda sedang dinonaktifkan oleh admin'
    );
  }

  const accessToken = signAccessToken({ sub: account.id, role: account.role, email: account.email });
  const refresh = signRefreshToken(account.id);

  await prisma.refreshToken.create({
    data: {
      tokenHash: refresh.tokenHash,
      userId: account.id,
      expiresAt: refresh.expiresAt,
    },
  });

  const user = await getUserWithBalance(account.id);
  return { user, accessToken, refreshToken: refresh.token };
}

export async function rotateRefreshToken(rawRefreshToken: string) {
  let payload;
  try {
    payload = verifyRefreshToken(rawRefreshToken);
  } catch {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Sesi refresh token tidak valid atau kedaluwarsa');
  }

  const tokenHash = hashToken(rawRefreshToken);
  const stored = await prisma.refreshToken.findUnique({ where: { tokenHash } });

  if (!stored || stored.expiresAt < new Date()) {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Sesi refresh token tidak ditemukan atau kedaluwarsa');
  }

  // Revoke all active sessions if a previously rotated token is replayed.
  if (stored.revokedAt) {
    await prisma.refreshToken.updateMany({
      where: { userId: stored.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw new AppError(401, 'TOKEN_REUSE_DETECTED', 'Sesi tidak valid. Silakan login kembali');
  }

  const accountState = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { isActive: true, suspendReason: true },
  });
  if (!accountState || !accountState.isActive) {
    throw new AppError(
      403,
      'ACCOUNT_SUSPENDED',
      accountState?.suspendReason
        ? `Akun dinonaktifkan: ${accountState.suspendReason}`
        : 'Akun Anda sedang dinonaktifkan oleh admin'
    );
  }

  const user = await getUserWithBalance(payload.sub);
  const newAccessToken = signAccessToken({ sub: user.id, role: user.role, email: user.email });
  const newRefresh = signRefreshToken(user.id);

  await prisma.$transaction([
    prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    }),
    prisma.refreshToken.create({
      data: {
        tokenHash: newRefresh.tokenHash,
        userId: user.id,
        expiresAt: newRefresh.expiresAt,
      },
    }),
  ]);

  return { user, accessToken: newAccessToken, refreshToken: newRefresh.token };
}

export async function logoutSession(rawRefreshToken?: string): Promise<void> {
  if (!rawRefreshToken) return;
  const tokenHash = hashToken(rawRefreshToken);
  await prisma.refreshToken.updateMany({
    where: { tokenHash, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
