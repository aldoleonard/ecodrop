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
    <div className="space-y-6">
      {/* Clean Connected Horizontal Progress Track (no boxy bordered rectangles) */}
      {status === 'CANCELLED' ? (
        <div className="ios-subcard flex items-center gap-3 bg-muted/70 px-4 py-3 text-sm text-foreground">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-destructive text-white">
            <XCircle className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="font-semibold">Pesanan Dibatalkan</p>
            <p className="text-xs text-muted-foreground">Proses pesanan ini telah dihentikan.</p>
          </div>
        </div>
      ) : (
        <ol className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-0">
          {flowSteps.map((step, index) => {
            const reached = currentIdx >= index;
            const isCurrent = status === step;
            const isCompleted = reached && !isCurrent;
            const meta = ORDER_STATUS_META[step];
            const isFirst = index === 0;
            const isLast = index === flowSteps.length - 1;
            const nextReached = currentIdx > index;

            return (
              <li
                key={step}
                className={cn(
                  'relative flex items-center gap-3 sm:flex-col sm:gap-2.5',
                  !isLast ? 'sm:flex-1' : 'sm:shrink-0',
                  isFirst ? 'sm:items-start' : isLast ? 'sm:items-end' : 'sm:items-start'
                )}
              >
                <div className={cn('flex items-center', !isLast ? 'sm:w-full' : '')}>
                  <span
                    className={cn(
                      'relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors',
                      isCurrent
                        ? 'bg-primary text-primary-foreground'
                        : isCompleted
                          ? 'bg-[#155E63] text-white'
                          : 'bg-muted text-[#67676F]'
                    )}
                  >
                    {reached ? (
                      <Check className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </span>

                  {/* Full-width connecting track line spanning edge-to-edge */}
                  {!isLast && (
                    <div
                      aria-hidden="true"
                      className={cn(
                        'hidden h-[2px] flex-1 sm:block',
                        nextReached ? 'bg-[#155E63]' : 'bg-border'
                      )}
                    />
                  )}
                </div>

                <div className={cn(isLast ? 'sm:text-right' : 'sm:pr-4')}>
                  <p
                    className={cn(
                      'text-xs font-semibold sm:text-sm',
                      isCurrent
                        ? 'text-foreground'
                        : isCompleted
                          ? 'text-foreground/85'
                          : 'text-muted-foreground'
                    )}
                  >
                    {meta.label}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {isCurrent ? 'Status saat ini' : isCompleted ? 'Selesai' : 'Menunggu'}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {/* Clean Audit History Feed (sentence-case heading, subtle vertical cards) */}
      <div className="space-y-2.5">
        <p className="text-xs font-semibold text-muted-foreground">
          Riwayat status ({histories.length})
        </p>
        <div className="space-y-1.5">
          {histories.map((h) => (
            <div
              key={h.id}
              className="ios-subcard flex flex-col gap-1 bg-muted/45 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-0.5">
                <p className="font-semibold text-foreground">
                  {ORDER_STATUS_META[h.toStatus].label}
                  <span className="font-normal text-muted-foreground">
                    {' · '}oleh {h.changedBy.fullName}
                  </span>
                </p>
                {h.note && <p className="text-muted-foreground">{h.note}</p>}
              </div>
              <span className="tabular-data shrink-0 text-[11px] text-muted-foreground">
                {formatDateTime(h.createdAt)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
