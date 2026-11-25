import { Check, Clock, XCircle } from 'lucide-react';
import { ORDER_STATUS_META } from '@/components/shared/OrderStatusBadge';
import { cn, formatDateTime } from '@/lib/utils';
import { OrderMode, OrderStatus, OrderStatusHistoryDto } from '@/types/order';

interface OrderTimelineStepperProps {
  mode: OrderMode;
  status: OrderStatus;
  histories: OrderStatusHistoryDto[];
}

export function OrderTimelineStepper({ mode, status, histories }: OrderTimelineStepperProps) {
  const flowSteps: OrderStatus[] =
    mode === 'PICKUP'
      ? ['PENDING', 'ASSIGNED', 'ON_THE_WAY', 'COMPLETED']
      : ['PENDING', 'COMPLETED'];

  const currentIdx = flowSteps.indexOf(status);

  return (
    <div className="space-y-5">
      {/* Stepper Bar */}
      <ol className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        {flowSteps.map((step, index) => {
          const reached = status !== 'CANCELLED' && currentIdx >= index;
          const isCurrent = status === step;
          const meta = ORDER_STATUS_META[step];
          return (
            <li
              key={step}
              className={cn(
                'flex items-center gap-2.5 rounded-xl border p-3 text-xs',
                reached
                  ? 'border-primary/40 bg-primary-soft/50 text-foreground'
                  : 'border-border bg-muted/40 text-muted-foreground'
              )}
            >
              <span
                className={cn(
                  'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white',
                  isCurrent
                    ? 'bg-primary'
                    : reached
                      ? 'bg-[#0E7490]'
                      : 'border-2 border-slate-300 bg-card text-muted-foreground'
                )}
              >
                {reached ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Clock className="h-3 w-3" aria-hidden="true" />
                )}
              </span>
              <span className={cn('font-medium', isCurrent && 'font-semibold text-primary')}>
                {meta.label}
              </span>
            </li>
          );
        })}

        {status === 'CANCELLED' && (
          <li className="flex items-center gap-2.5 rounded-xl border border-slate-300 bg-slate-100 p-3 text-xs text-slate-700">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-600 text-white">
              <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="font-semibold">Dibatalkan</span>
          </li>
        )}
      </ol>

      {/* Audit History List */}
      <div className="space-y-2.5">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Riwayat Status ({histories.length})
        </p>
        <div className="divide-y divide-border rounded-xl border border-border">
          {histories.map((h) => (
            <div key={h.id} className="flex flex-col gap-1 p-3 text-xs sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5">
                <p className="font-medium text-foreground">
                  {ORDER_STATUS_META[h.toStatus].label}
                  <span className="ml-2 font-normal text-muted-foreground">
                    oleh {h.changedBy.fullName} ({h.changedBy.role})
                  </span>
                </p>
                {h.note && <p className="text-muted-foreground">{h.note}</p>}
              </div>
              <span className="tabular-data shrink-0 text-muted-foreground">
                {formatDateTime(h.createdAt)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
