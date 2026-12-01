import crypto from 'crypto';
import { OrderMode, OrderStatus, Role } from '@prisma/client';
import { AppError } from './appError';

const TERMINAL_STATUSES: ReadonlySet<OrderStatus> = new Set([
  OrderStatus.COMPLETED,
  OrderStatus.CANCELLED,
]);

interface TransitionRule {
  from: OrderStatus;
  to: OrderStatus;
  mode: OrderMode;
  allowedRoles: Role[];
}

const VALID_TRANSITIONS: TransitionRule[] = [
  { from: OrderStatus.PENDING, to: OrderStatus.ASSIGNED, mode: OrderMode.PICKUP, allowedRoles: [Role.ADMIN] },
  { from: OrderStatus.ASSIGNED, to: OrderStatus.ASSIGNED, mode: OrderMode.PICKUP, allowedRoles: [Role.ADMIN] },
  { from: OrderStatus.PENDING, to: OrderStatus.CANCELLED, mode: OrderMode.PICKUP, allowedRoles: [Role.USER, Role.ADMIN] },
  { from: OrderStatus.ASSIGNED, to: OrderStatus.ON_THE_WAY, mode: OrderMode.PICKUP, allowedRoles: [Role.COLLECTOR] },
  { from: OrderStatus.ASSIGNED, to: OrderStatus.CANCELLED, mode: OrderMode.PICKUP, allowedRoles: [Role.ADMIN] },
  { from: OrderStatus.ON_THE_WAY, to: OrderStatus.COMPLETED, mode: OrderMode.PICKUP, allowedRoles: [Role.COLLECTOR] },
  { from: OrderStatus.ON_THE_WAY, to: OrderStatus.CANCELLED, mode: OrderMode.PICKUP, allowedRoles: [Role.ADMIN, Role.COLLECTOR] },
  { from: OrderStatus.PENDING, to: OrderStatus.COMPLETED, mode: OrderMode.SELF_DROPOFF, allowedRoles: [Role.COLLECTOR] },
  { from: OrderStatus.PENDING, to: OrderStatus.CANCELLED, mode: OrderMode.SELF_DROPOFF, allowedRoles: [Role.USER, Role.ADMIN] },
];

export function assertValidOrderTransition(params: {
  mode: OrderMode;
  from: OrderStatus;
  to: OrderStatus;
  actorRole: Role;
}): void {
  const { mode, from, to, actorRole } = params;

  if (TERMINAL_STATUSES.has(from)) {
    throw new AppError(
      409,
      'ORDER_TERMINAL_STATE',
      `Pesanan berstatus ${from} sudah final dan tidak dapat diubah ke ${to}`
    );
  }

  const rule = VALID_TRANSITIONS.find((r) => r.mode === mode && r.from === from && r.to === to);
  if (!rule) {
    throw new AppError(
      409,
      'INVALID_STATE_TRANSITION',
      `Transisi status dari ${from} ke ${to} tidak valid untuk mode ${mode}`
    );
  }

  if (!rule.allowedRoles.includes(actorRole)) {
    throw new AppError(
      403,
      'FORBIDDEN_STATE_TRANSITION',
      `Role ${actorRole} tidak diizinkan mengubah status dari ${from} ke ${to}`
    );
  }
}

export function generateBookingCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(4);
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[bytes[i] % chars.length];
  }
  return `ECO-${suffix}`;
}
