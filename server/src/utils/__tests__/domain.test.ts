import { OrderMode, OrderStatus, Role } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { buildCsvDocument, sanitizeCsvCell } from '../csv';
import { calculateHaversineKm, computeOccupancy } from '../haversine';
import { assertValidOrderTransition } from '../orderFsm';
import { computeCollectorScore, evaluateWeighingSnapshot } from '../orderMath';

describe('Haversine & Occupancy Utilities', () => {
  it('returns 0 km for identical coordinates', () => {
    expect(calculateHaversineKm(-6.2607, 106.8132, -6.2607, 106.8132)).toBe(0);
  });

  it('calculates accurate distance between Kemang and Menteng (~7.4 km)', () => {
    const dist = calculateHaversineKm(-6.2607, 106.8132, -6.1974, 106.8351);
    expect(dist).toBeGreaterThan(7.0);
    expect(dist).toBeLessThan(7.9);
  });

  it('classifies drop-point capacity thresholds accurately', () => {
    expect(computeOccupancy(100, 500).capacityStatus).toBe('AVAILABLE');
    expect(computeOccupancy(350, 500).capacityStatus).toBe('NEAR_FULL');
    expect(computeOccupancy(475, 500).capacityStatus).toBe('NEAR_FULL');
    expect(computeOccupancy(480, 500).capacityStatus).toBe('FULL');
  });
});

describe('Weighted Smart Collector Scoring', () => {
  it('scores closer and less-loaded collectors higher', () => {
    const best = computeCollectorScore({ distanceKm: 1.5, activeTasksToday: 0 });
    const busyFar = computeCollectorScore({ distanceKm: 14, activeTasksToday: 6 });
    expect(best).toBeGreaterThan(busyFar);
    expect(best).toBeGreaterThan(90);
  });

  it('handles missing coordinates gracefully using neutral distance score', () => {
    const score = computeCollectorScore({ distanceKm: null, activeTasksToday: 0 });
    expect(score).toBe(72.5);
  });
});

describe('Order Finite State Machine', () => {
  it('allows all valid PICKUP and SELF_DROPOFF transitions', () => {
    expect(() =>
      assertValidOrderTransition({
        mode: OrderMode.PICKUP,
        from: OrderStatus.PENDING,
        to: OrderStatus.ASSIGNED,
        actorRole: Role.ADMIN,
      })
    ).not.toThrow();

    expect(() =>
      assertValidOrderTransition({
        mode: OrderMode.PICKUP,
        from: OrderStatus.ASSIGNED,
        to: OrderStatus.ON_THE_WAY,
        actorRole: Role.COLLECTOR,
      })
    ).not.toThrow();

    expect(() =>
      assertValidOrderTransition({
        mode: OrderMode.SELF_DROPOFF,
        from: OrderStatus.PENDING,
        to: OrderStatus.COMPLETED,
        actorRole: Role.COLLECTOR,
      })
    ).not.toThrow();
  });

  it('rejects skipping states and exiting terminal states', () => {
    expect(() =>
      assertValidOrderTransition({
        mode: OrderMode.PICKUP,
        from: OrderStatus.PENDING,
        to: OrderStatus.ON_THE_WAY,
        actorRole: Role.COLLECTOR,
      })
    ).toThrow();

    expect(() =>
      assertValidOrderTransition({
        mode: OrderMode.PICKUP,
        from: OrderStatus.COMPLETED,
        to: OrderStatus.CANCELLED,
        actorRole: Role.ADMIN,
      })
    ).toThrow();
  });
});

describe('Discrepancy > 20% & Snapshot Math', () => {
  it('flags discrepancy when weight deviation exceeds 20% and uses snapshot rates', () => {
    const result = evaluateWeighingSnapshot([
      { estimatedWeightKg: 5, actualWeightKg: 7.5, pointsPerKgSnapshot: 120, co2FactorSnapshot: 1.85 },
    ]);
    expect(result.requiresDiscrepancyNotes).toBe(true);
    expect(result.totalPoints).toBe(900);
    expect(result.totalCo2Kg).toBe(13.875);
  });

  it('does not flag discrepancy within <= 20% tolerance', () => {
    const result = evaluateWeighingSnapshot([
      { estimatedWeightKg: 5, actualWeightKg: 6, pointsPerKgSnapshot: 100, co2FactorSnapshot: 1.5 },
    ]);
    expect(result.requiresDiscrepancyNotes).toBe(false);
    expect(result.totalPoints).toBe(600);
  });
});

describe('CSV Formula Injection Sanitization (CWE-1236)', () => {
  it('neutralizes dangerous leading formula characters', () => {
    expect(sanitizeCsvCell('=CMD|\' /C calc\'!A0')).toMatch(/^'=CMD/);
    expect(sanitizeCsvCell('+1+1')).toBe("'+1+1");
    expect(sanitizeCsvCell('-2+3')).toBe("'-2+3");
    expect(sanitizeCsvCell('@SUM(A1:A10)')).toBe("'@SUM(A1:A10)");
  });

  it('quotes cells with commas/newlines and prepends UTF-8 BOM', () => {
    const doc = buildCsvDocument(['Name', 'Notes'], [['Raka, Pratama', '=HYPERLINK("http://evil")']]);
    expect(doc.startsWith('\uFEFF')).toBe(true);
    expect(doc).toContain('"Raka, Pratama"');
    expect(doc).toContain('"\'=HYPERLINK(""http://evil"")"');
  });
});
