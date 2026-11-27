export type Role = 'USER' | 'COLLECTOR' | 'ADMIN';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: Role;
  defaultAddress: string | null;
  defaultLat: number | null;
  defaultLng: number | null;
  baseDropPointId: string | null;
  showPublicBadges?: boolean;
  featuredBadgeIds?: string[];
  pointsBalance: number;
  createdAt: string;
}

export interface ApiSuccessResponse<T> {
  success: true;
  message: string;
  data: T;
  meta?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  errors?: Array<{
    field?: string;
    code: string;
    message: string;
  }>;
}
