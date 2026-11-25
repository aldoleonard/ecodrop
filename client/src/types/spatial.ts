export type CapacityStatus = 'AVAILABLE' | 'NEAR_FULL' | 'FULL';

export interface WasteCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  pointsPerKg: number;
  co2FactorPerKg: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface EvacuationLogItem {
  id: string;
  dropPointId: string;
  evacuatedWeightKg: number;
  notes: string | null;
  evacuatedAt: string;
  performedBy: {
    id: string;
    fullName: string;
    email: string;
  };
}

export interface DropPoint {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  operatingHours: string;
  maxCapacityKg: number;
  currentLoadKg: number;
  occupancyPercent: number;
  capacityStatus: CapacityStatus;
  distanceKm: number | null;
  isActive: boolean;
  evacuationCount: number;
  categories: Array<{
    id: string;
    name: string;
    slug: string;
    pointsPerKg: number;
    co2FactorPerKg: number;
    isActive: boolean;
  }>;
  recentEvacuations?: EvacuationLogItem[];
  createdAt?: string;
  updatedAt?: string;
}
