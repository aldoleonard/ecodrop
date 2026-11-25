const EARTH_RADIUS_KM = 6371;

export type CapacityStatus = 'AVAILABLE' | 'NEAR_FULL' | 'FULL';

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function calculateHaversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_KM * c * 100) / 100;
}

export function computeOccupancy(currentLoadKg: number, maxCapacityKg: number): {
  occupancyPercent: number;
  capacityStatus: CapacityStatus;
} {
  if (maxCapacityKg <= 0) {
    return { occupancyPercent: 100, capacityStatus: 'FULL' };
  }
  const rawPercent = (currentLoadKg / maxCapacityKg) * 100;
  const occupancyPercent = Math.round(rawPercent * 10) / 10;

  let capacityStatus: CapacityStatus = 'AVAILABLE';
  if (rawPercent > 95) {
    capacityStatus = 'FULL';
  } else if (rawPercent >= 70) {
    capacityStatus = 'NEAR_FULL';
  }

  return { occupancyPercent, capacityStatus };
}
