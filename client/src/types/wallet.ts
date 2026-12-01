export type LedgerType = 'CREDIT' | 'DEBIT' | 'HOLD' | 'REFUND';
export type RedemptionStatus = 'PENDING' | 'FULFILLED';
export type PayoutStatus = 'PENDING' | 'PROCESSED' | 'REJECTED';

export interface WalletSummary {
  pointsBalance: number;
  totalEarned: number;
  totalSpent: number;
  pendingHoldPoints: number;
  totalWeightKg: number;
  totalCo2Kg: number;
  completedOrdersCount: number;
  minPayoutPoints: number;
  pointToIdrRate: number;
}

export interface PointLedgerItem {
  id: string;
  userId: string;
  type: LedgerType;
  amount: number;
  balanceAfter: number;
  referenceType: 'ORDER' | 'REWARD_REDEMPTION' | 'PAYOUT_REQUEST';
  referenceId: string;
  description: string;
  createdAt: string;
}

export interface RewardDto {
  id: string;
  name: string;
  description: string;
  category: string;
  pointsCost: number;
  stock: number;
  imageUrl: string | null;
  isActive: boolean;
  redemptionCount?: number;
}

export interface RewardRedemptionDto {
  id: string;
  pointsSpent: number;
  claimCode: string;
  status: RedemptionStatus;
  fulfilledAt: string | null;
  createdAt: string;
  reward: {
    id: string;
    name: string;
    category: string;
    description?: string;
  };
  user?: {
    id: string;
    fullName: string;
    email: string;
    phone?: string;
  };
  fulfilledBy?: {
    id: string;
    fullName: string;
  } | null;
}

export interface PayoutRequestDto {
  id: string;
  pointsAmount: number;
  rupiahEquivalent: number;
  destinationType: 'BANK' | 'EWALLET';
  providerName: string;
  accountNumber: string;
  accountHolderName: string;
  status: PayoutStatus;
  adminNotes: string | null;
  disbursementProvider?: string | null;
  externalReference?: string | null;
  gatewayStatus?: string | null;
  processedAt: string | null;
  createdAt: string;
  user?: {
    id: string;
    fullName: string;
    email: string;
    phone?: string;
  };
  processedBy?: {
    id: string;
    fullName: string;
  } | null;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  referenceId: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface MilestoneBadgeDto {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  progressText: string;
}

export interface MonthlyChallengeDto {
  monthKey: string;
  monthLabel: string;
  title: string;
  description: string;
  targetCategories: number;
  unitLabel?: string;
  completedCategories: string[];
  progressCount: number;
  rewardPoints: number;
  canClaim: boolean;
  claimed: boolean;
  claimedAt: string | null;
}

export interface WalletAchievementsDto {
  unlockedCount: number;
  totalBadges: number;
  badges: MilestoneBadgeDto[];
  monthlyChallenge: MonthlyChallengeDto;
}
