import { Role } from '@/types/auth';

export type OrderMode = 'PICKUP' | 'SELF_DROPOFF';
export type OrderStatus = 'PENDING' | 'ASSIGNED' | 'ON_THE_WAY' | 'COMPLETED' | 'CANCELLED';
export type TimeSlot = 'MORNING' | 'AFTERNOON' | 'EVENING';

export interface OrderItemDto {
  id: string;
  wasteCategoryId: string;
  wasteCategory: {
    id: string;
    name: string;
    slug: string;
  };
  estimatedWeightKg: number;
  actualWeightKg: number | null;
  pointsPerKgSnapshot: number;
  co2FactorSnapshot: number;
  pointsAwarded: number | null;
  co2SavedKg: number | null;
}

export interface OrderStatusHistoryDto {
  id: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  note: string | null;
  createdAt: string;
  changedBy: {
    id: string;
    fullName: string;
    role: Role;
  };
}

export interface OrderReviewDto {
  id: string;
  rating: number;
  tags: string[];
  comment: string | null;
  createdAt: string;
}

export interface CollectorReputationDto {
  averageRating: number | null;
  totalReviews: number;
  onTimeRate: number;
  completionRate: number;
  completedCount: number;
  declinedCount: number;
  topTags: Array<{ tag: string; count: number }>;
  recentReviews: Array<{
    id: string;
    rating: number;
    tags: string[];
    comment: string | null;
    createdAt: string;
    reviewerName: string;
    bookingCode: string;
  }>;
}

export interface LeaderboardCitizenDto {
  rank: number;
  userId: string;
  fullName: string;
  totalKg: number;
  totalCo2Kg: number;
  completedOrders: number;
  isCurrentUser: boolean;
}

export interface CommunityLeaderboardDto {
  communityTotalKg: number;
  communityGoalKg: number;
  communityTotalCo2Kg: number;
  goalProgressPercent: number;
  topCitizens: LeaderboardCitizenDto[];
  myRank: LeaderboardCitizenDto | null;
}

export interface OrderDto {
  id: string;
  bookingCode: string;
  mode: OrderMode;
  status: OrderStatus;
  scheduledDate: string;
  timeSlot: TimeSlot;
  pickupAddress: string | null;
  pickupLat: number | null;
  pickupLng: number | null;
  userNotes: string | null;
  collectorNotes: string | null;
  cancellationReason: string | null;
  proofImageUrl: string | null;
  totalEstimatedWeightKg: number;
  totalActualWeightKg: number | null;
  totalPointsEarned: number | null;
  totalCo2SavedKg: number | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  user: {
    id: string;
    fullName: string;
    email: string;
    phone: string;
  };
  collector: {
    id: string;
    fullName: string;
    email: string;
    phone: string;
  } | null;
  dropPoint: {
    id: string;
    name: string;
    address: string;
    lat: number;
    lng: number;
    operatingHours: string;
  } | null;
  items: OrderItemDto[];
  statusHistories: OrderStatusHistoryDto[];
  review?: OrderReviewDto | null;
}

export interface RecommendedCollectorDto {
  collectorId: string;
  fullName: string;
  email: string;
  phone: string;
  baseDropPoint: {
    id: string;
    name: string;
    lat: number;
    lng: number;
  } | null;
  activeTasksToday: number;
  distanceKm: number | null;
  score: number;
  isRecommended: boolean;
}

export const TIME_SLOT_LABELS: Record<TimeSlot, string> = {
  MORNING: 'Pagi (08:00–12:00)',
  AFTERNOON: 'Siang (13:00–17:00)',
  EVENING: 'Sore (17:00–20:00)',
};
