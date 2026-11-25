import { AlertTriangle, Ban, CheckCircle2 } from 'lucide-react';
import { cn, formatKg } from '@/lib/utils';
import { CapacityStatus } from '@/types/spatial';

export const CAPACITY_META: Record<
  CapacityStatus,
  {
    label: string;
    barClass: string;
    badgeVariant: 'available' | 'warning' | 'danger';
    textClass: string;
    icon: typeof CheckCircle2;
  }
> = {
  AVAILABLE: {
    label: 'Tersedia',
    barClass: 'bg-[#0E7490]',
    badgeVariant: 'available',
    textClass: 'text-[#0E7490]',
    icon: CheckCircle2,
  },
  NEAR_FULL: {
    label: 'Hampir Penuh',
    barClass: 'bg-[#A16207]',
    badgeVariant: 'warning',
    textClass: 'text-[#854D0E]',
    icon: AlertTriangle,
  },
  FULL: {
    label: 'Penuh',
    barClass: 'bg-[#BE123C]',
    badgeVariant: 'danger',
    textClass: 'text-[#9F1239]',
    icon: Ban,
  },
};

interface CapacityProgressBarProps {
  currentLoadKg: number;
  maxCapacityKg: number;
  occupancyPercent: number;
  capacityStatus: CapacityStatus;
  compact?: boolean;
}

export function CapacityProgressBar({
  currentLoadKg,
  maxCapacityKg,
  occupancyPercent,
  capacityStatus,
  compact = false,
}: CapacityProgressBarProps) {
  const meta = CAPACITY_META[capacityStatus];
  const Icon = meta.icon;
  const visualWidth = Math.min(100, Math.max(0, occupancyPercent));

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className={cn('inline-flex items-center gap-1 font-medium', meta.textClass)}>
          <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{meta.label}</span>
          <span className="tabular-data">({occupancyPercent.toFixed(1)}%)</span>
        </span>
        {!compact && (
          <span className="tabular-data text-muted-foreground">
            {formatKg(currentLoadKg, 1)} / {formatKg(maxCapacityKg, 0)}
          </span>
        )}
      </div>
      <div
        role="progressbar"
        aria-label="Okupansi kapasitas drop-point"
        aria-valuenow={Math.round(visualWidth)}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 w-full overflow-hidden rounded-full bg-muted"
      >
        <div
          className={cn('h-full rounded-full transition-[width] duration-200', meta.barClass)}
          style={{ width: `${visualWidth}%` }}
        />
      </div>
    </div>
  );
}
