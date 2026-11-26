import { Check, Clock, XCircle } from 'lucide-react';
import { ORDER_STATUS_META } from '@/components/shared/OrderStatusBadge';
import { cn, formatDateTime } from '@/lib/utils';
import { OrderMode, OrderStatus, OrderStatusHistoryDto } from '@/types/order';

interface OrderTimelineStepperProps {
  mode: OrderMode;
  status: OrderStatus;
  histories: OrderStatusHistoryDto[];
}

interface TimelineNode {
  key: string;
  label: string;
  subtitle: string;
  state: 'completed' | 'current' | 'upcoming';
}

function buildTimelineNodes(mode: OrderMode, status: OrderStatus): TimelineNode[] {
  if (mode === 'SELF_DROPOFF') {
    const isCompleted = status === 'COMPLETED';
    return [
      {
        key: 'created',
        label: 'Booking Dibuat',
        subtitle: 'Selesai',
        state: 'completed',
      },
      {
        key: 'verify',
        label: 'Verifikasi QR di Drop-Point',
        subtitle: isCompleted ? 'Selesai' : 'Tunjukkan QR ke petugas',
        state: isCompleted ? 'completed' : 'current',
      },
      {
        key: 'done',
        label: 'Selesai & Poin Masuk',
        subtitle: isCompleted ? 'Status saat ini' : 'Menunggu timbang',
        state: isCompleted ? 'current' : 'upcoming',
      },
    ];
  }

  const flowSteps: OrderStatus[] = ['PENDING', 'ASSIGNED', 'ON_THE_WAY', 'COMPLETED'];
  const currentIdx = flowSteps.indexOf(status);

  return flowSteps.map((step, index) => {
    const isCurrent = status === step;
    const isCompleted = currentIdx > index;
    return {
      key: step,
      label: ORDER_STATUS_META[step].label,
      subtitle: isCurrent ? 'Status saat ini' : isCompleted ? 'Selesai' : 'Menunggu',
      state: isCurrent ? 'current' : isCompleted ? 'completed' : 'upcoming',
    };
  });
}

export function OrderTimelineStepper({ mode, status, histories }: OrderTimelineStepperProps) {
  const nodes = buildTimelineNodes(mode, status);

  return (
    <div className="space-y-6">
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
        <div className="relative">
          {/* Continuous full-width track line behind circles on sm+ (mathematically impossible to gap/break) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-4 right-4 top-4 hidden h-[2px] -translate-y-1/2 bg-border sm:block"
          >
            <div
              className="h-full bg-[#155E63] transition-[width] duration-300"
              style={{
                width: `${
                  nodes.length > 1
                    ? (Math.max(0, nodes.findIndex((n) => n.state === 'current')) / (nodes.length - 1)) * 100
                    : 100
                }%`,
              }}
            />
          </div>

          <ol className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-0">
            {nodes.map((node, index) => {
              const isFirst = index === 0;
              const isLast = index === nodes.length - 1;
              const reached = node.state !== 'upcoming';

              return (
                <li
                  key={node.key}
                  className={cn(
                    'relative z-10 flex items-center gap-3 sm:flex-col sm:gap-2.5',
                    isFirst ? 'sm:items-start' : isLast ? 'sm:items-end' : 'sm:items-center'
                  )}
                >
                  <span
                    className={cn(
                      'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ring-4 ring-card transition-colors',
                      node.state === 'current'
                        ? 'bg-primary text-primary-foreground'
                        : node.state === 'completed'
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

                  <div className={cn(isFirst ? 'sm:text-left' : isLast ? 'sm:text-right' : 'sm:text-center')}>
                    <p
                      className={cn(
                        'text-xs font-semibold sm:text-sm',
                        node.state === 'current'
                          ? 'text-foreground'
                          : node.state === 'completed'
                            ? 'text-foreground/85'
                            : 'text-muted-foreground'
                      )}
                    >
                      {node.label}
                    </p>
                    <p className="text-[11px] text-muted-foreground">{node.subtitle}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {/* Clean Audit History Feed */}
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
