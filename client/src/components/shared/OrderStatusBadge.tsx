import { BadgeCheck, Clock, Truck, UserCheck, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { OrderStatus } from '@/types/order';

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
    className: 'border-yellow-300 bg-yellow-100 text-[#854D0E]',
    icon: Clock,
  },
  ASSIGNED: {
    label: 'Kurir Ditugaskan',
    className: 'border-blue-200 bg-blue-50 text-[#1D4ED8]',
    icon: UserCheck,
  },
  ON_THE_WAY: {
    label: 'Menuju Lokasi',
    className: 'border-indigo-200 bg-indigo-50 text-[#4338CA]',
    icon: Truck,
  },
  COMPLETED: {
    label: 'Selesai',
    className: 'border-cyan-200 bg-cyan-50 text-[#0E7490]',
    icon: BadgeCheck,
  },
  CANCELLED: {
    label: 'Dibatalkan',
    className: 'border-slate-300 bg-slate-100 text-[#475569]',
    icon: XCircle,
  },
};

export function OrderStatusBadge({ status, className }: { status: OrderStatus; className?: string }) {
  const meta = ORDER_STATUS_META[status];
  const Icon = meta.icon;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium',
        meta.className,
        className
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}
