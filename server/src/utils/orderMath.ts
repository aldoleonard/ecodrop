export function computeCollectorScore(params: {
  distanceKm: number | null;
  activeTasksToday: number;
  maxDistanceKm?: number;
  maxDailyTasks?: number;
}): number {
  const { distanceKm, activeTasksToday, maxDistanceKm = 20, maxDailyTasks = 8 } = params;
  const distScore =
    distanceKm === null ? 50 : Math.max(0, 100 * (1 - distanceKm / maxDistanceKm));
  const loadScore = Math.max(0, 100 * (1 - activeTasksToday / maxDailyTasks));
  return Math.round((0.55 * distScore + 0.45 * loadScore) * 10) / 10;
}

export interface SnapshotWeighingInput {
  estimatedWeightKg: number;
  actualWeightKg: number;
  pointsPerKgSnapshot: number;
  co2FactorSnapshot: number;
}

export function evaluateWeighingSnapshot(items: SnapshotWeighingInput[]) {
  let totalEstimated = 0;
  let totalActual = 0;
  let totalPoints = 0;
  let totalCo2 = 0;
  let requiresDiscrepancyNotes = false;

  const computedItems = items.map((item) => {
    totalEstimated += item.estimatedWeightKg;
    totalActual += item.actualWeightKg;

    if (
      item.estimatedWeightKg > 0 &&
      Math.abs(item.actualWeightKg - item.estimatedWeightKg) / item.estimatedWeightKg > 0.2
    ) {
      requiresDiscrepancyNotes = true;
    }

    const pointsAwarded = Math.round(item.actualWeightKg * item.pointsPerKgSnapshot);
    const co2SavedKg = Math.round(item.actualWeightKg * item.co2FactorSnapshot * 1000) / 1000;
    totalPoints += pointsAwarded;
    totalCo2 += co2SavedKg;

    return { pointsAwarded, co2SavedKg };
  });

  if (totalEstimated > 0 && Math.abs(totalActual - totalEstimated) / totalEstimated > 0.2) {
    requiresDiscrepancyNotes = true;
  }

  return {
    totalEstimatedKg: Math.round(totalEstimated * 100) / 100,
    totalActualKg: Math.round(totalActual * 100) / 100,
    totalPoints,
    totalCo2Kg: Math.round(totalCo2 * 1000) / 1000,
    requiresDiscrepancyNotes,
    items: computedItems,
  };
}
