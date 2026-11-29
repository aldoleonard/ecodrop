import { BadgeCheck, Clock, Truck, UserCheck, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { OrderStatus } from '@/types/order';

// Smooth iOS borderless soft-tinted status pills (harmonizes with rounded-full buttons)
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
    className: 'bg-[#FBF3E4] text-[#8A5A12]',
    icon: Clock,
  },
  ASSIGNED: {
    label: 'Kurir Ditugaskan',
    className: 'bg-[#EDF1F6] text-[#243B53]',
    icon: UserCheck,
  },
  ON_THE_WAY: {
    label: 'Menuju Lokasi',
    className: 'bg-[#EDF1F6] text-[#1B2D40]',
    icon: Truck,
  },
  COMPLETED: {
    label: 'Selesai',
    className: 'bg-primary-soft text-primary',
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
        'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium',
        meta.className,
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}
