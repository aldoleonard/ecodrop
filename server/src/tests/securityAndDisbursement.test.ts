import { describe, expect, it } from 'vitest';
import { OrderMode, OrderStatus, Role } from '@prisma/client';
import {
  signWebhookPayload,
  verifyWebhookSignature,
} from '../services/disbursement.service';
import { assertValidOrderTransition } from '../utils/orderFsm';

describe('Disbursement HMAC-SHA256 webhook verification', () => {
  const secret = 'test-webhook-secret-ecodrop-2026';
  const payload = JSON.stringify({ externalReference: 'SIM-DISB-12345', status: 'COMPLETED' });

  it('accepts a valid HMAC-SHA256 signature', () => {
    const sig = signWebhookPayload(payload, secret);
    expect(verifyWebhookSignature(payload, sig, secret)).toBe(true);
  });

  it('rejects tampered payload, missing header, wrong secret, or malformed length', () => {
    const sig = signWebhookPayload(payload, secret);
    expect(verifyWebhookSignature(payload.replace('COMPLETED', 'FAILED'), sig, secret)).toBe(false);
    expect(verifyWebhookSignature(payload, undefined, secret)).toBe(false);
    expect(verifyWebhookSignature(payload, 'short-invalid', secret)).toBe(false);
    expect(verifyWebhookSignature(payload, sig, 'different-secret-123456')).toBe(false);
  });
});

describe('Order FSM transitions (SLA reassign & collector field cancel)', () => {
  it('allows admin to reassign an ASSIGNED pickup order', () => {
    expect(() =>
      assertValidOrderTransition({
        mode: OrderMode.PICKUP,
        from: OrderStatus.ASSIGNED,
        to: OrderStatus.ASSIGNED,
        actorRole: Role.ADMIN,
      })
    ).not.toThrow();
  });

  it('allows collector to cancel an ON_THE_WAY pickup order (fake/unresponsive)', () => {
    expect(() =>
      assertValidOrderTransition({
        mode: OrderMode.PICKUP,
        from: OrderStatus.ON_THE_WAY,
        to: OrderStatus.CANCELLED,
        actorRole: Role.COLLECTOR,
      })
    ).not.toThrow();
  });

  it('blocks citizen from cancelling an ON_THE_WAY order and blocks terminal transitions', () => {
    expect(() =>
      assertValidOrderTransition({
        mode: OrderMode.PICKUP,
        from: OrderStatus.ON_THE_WAY,
        to: OrderStatus.CANCELLED,
        actorRole: Role.USER,
      })
    ).toThrow(/tidak diizinkan/i);

    expect(() =>
      assertValidOrderTransition({
        mode: OrderMode.PICKUP,
        from: OrderStatus.COMPLETED,
        to: OrderStatus.CANCELLED,
        actorRole: Role.ADMIN,
      })
    ).toThrow(/sudah final/i);
  });
});
