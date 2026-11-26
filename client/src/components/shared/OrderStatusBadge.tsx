import { BadgeCheck, Clock, Truck, UserCheck, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { OrderStatus } from '@/types/order';

// Quiet architectural status micro-tags (calm semantic tint, no heavy borders or loud neon)
export const ORDER_STATUS_META: Record<
  OrderStatus,
  {
    label: string;
    className: string;
    icon: typeof Clock;
  }
> = {
  PENDING: {
    label: 'Menunggu',
    className: 'bg-[#FBF5E9] text-[#8A5A12]',
    icon: Clock,
  },
  ASSIGNED: {
    label: 'Kurir Ditugaskan',
    className: 'bg-[#EEF2F6] text-[#243B53]',
    icon: UserCheck,
  },
  ON_THE_WAY: {
    label: 'Menuju Lokasi',
    className: 'bg-[#EEF2F6] text-[#1B2D40]',
    icon: Truck,
  },
  COMPLETED: {
    label: 'Selesai',
    className: 'bg-[#EEF6F6] text-[#155E63]',
    icon: BadgeCheck,
  },
  CANCELLED: {
    label: 'Dibatalkan',
    className: 'bg-muted text-muted-foreground',
    icon: XCircle,
  },
};

export function OrderStatusBadge({ status, className }: { status: OrderStatus; className?: string }) {
  const meta = ORDER_STATUS_META[status];
  const Icon = meta.icon;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1 text-xs font-medium',
        meta.className,
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}
