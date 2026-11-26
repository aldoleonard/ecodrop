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
  stepNo: string;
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
        stepNo: '01',
        label: 'Booking Dibuat',
        subtitle: 'Tiket QR aktif',
        state: 'completed',
      },
      {
        key: 'verify',
        stepNo: '02',
        label: 'Verifikasi di Drop-Point',
        subtitle: isCompleted ? 'Terverifikasi petugas' : 'Tunjukkan QR ke petugas',
        state: isCompleted ? 'completed' : 'current',
      },
      {
        key: 'done',
        stepNo: '03',
        label: 'Selesai & Poin Masuk',
        subtitle: isCompleted ? 'Eco-Points dikreditkan' : 'Menunggu timbang',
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
      stepNo: `0${index + 1}`,
      label: ORDER_STATUS_META[step].label,
      subtitle: isCurrent ? 'Tahap saat ini' : isCompleted ? 'Selesai' : 'Menunggu',
      state: isCurrent ? 'current' : isCompleted ? 'completed' : 'upcoming',
    };
  });
}

export function OrderTimelineStepper({ mode, status, histories }: OrderTimelineStepperProps) {
  const nodes = buildTimelineNodes(mode, status);
  const currentIdx = Math.max(
    0,
    nodes.findIndex((n) => n.state === 'current')
  );
  const progressPercent =
    status === 'COMPLETED'
      ? 100
      : nodes.length > 1
        ? Math.round(((currentIdx + 0.5) / nodes.length) * 100)
        : 100;

  return (
    <div className="space-y-5">
      {status === 'CANCELLED' ? (
        <div className="ios-subcard flex items-center gap-3 bg-muted/70 px-4 py-3.5 text-sm text-foreground">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-destructive text-white">
            <XCircle className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="font-semibold">Pesanan Dibatalkan</p>
            <p className="text-xs text-muted-foreground">Proses pesanan ini telah dihentikan.</p>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Sleek Continuous Progress Bar */}
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-[#155E63] transition-[width] duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          {/* Segmented Editorial Step Tiles */}
          <ol
            className={cn(
              'grid grid-cols-1 gap-2.5',
              nodes.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2 lg:grid-cols-4'
            )}
          >
            {nodes.map((node) => {
              const isCurrent = node.state === 'current';
              const isCompleted = node.state === 'completed';

              return (
                <li
                  key={node.key}
                  className={cn(
                    'ios-subcard flex items-start justify-between gap-3 border p-3.5 transition-colors',
                    isCurrent
                      ? 'border-[#18181B] bg-[#18181B] text-white'
                      : isCompleted
                        ? 'border-border bg-muted/55 text-foreground'
                        : 'border-border/70 bg-card text-muted-foreground'
                  )}
                >
                  <div className="min-w-0">
                    <p
                      className={cn(
                        'code-mono text-[11px] font-semibold',
                        isCurrent ? 'text-[#A1A1AA]' : isCompleted ? 'text-[#155E63]' : 'text-muted-foreground/70'
                      )}
                    >
                      Tahap {node.stepNo}
                    </p>
                    <p
                      className={cn(
                        'mt-0.5 text-sm font-bold leading-snug',
                        isCurrent ? 'text-white' : isCompleted ? 'text-foreground' : 'text-muted-foreground'
                      )}
                    >
                      {node.label}
                    </p>
                    <p
                      className={cn(
                        'mt-0.5 text-xs',
                        isCurrent ? 'text-[#D4D4D8]' : 'text-muted-foreground'
                      )}
                    >
                      {node.subtitle}
                    </p>
                  </div>

                  <span
                    className={cn(
                      'flex h-7 w-7 shrink-0 items-center justify-center rounded-full',
                      isCurrent
                        ? 'bg-white text-[#18181B]'
                        : isCompleted
                          ? 'bg-[#E9F4F4] text-[#155E63]'
                          : 'bg-muted text-[#67676F]'
                    )}
                  >
                    {isCompleted || isCurrent ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {/* Compact Chronological Audit Rail */}
      <div className="space-y-2.5 border-t border-border/80 pt-4">
        <p className="text-xs font-semibold text-muted-foreground">
          Riwayat aktivitas ({histories.length})
        </p>
        <ol className="relative space-y-3 border-l border-border pl-4 ml-1.5">
          {histories.map((h, idx) => {
            const isLatest = idx === histories.length - 1;
            return (
              <li key={h.id} className="relative flex flex-col gap-0.5 text-xs sm:flex-row sm:items-baseline sm:justify-between">
                <span
                  aria-hidden="true"
                  className={cn(
                    'absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-card',
                    isLatest ? 'bg-[#18181B]' : 'bg-[#155E63]'
                  )}
                />
                <div className="min-w-0 pr-2">
                  <p className="font-semibold text-foreground">
                    {ORDER_STATUS_META[h.toStatus].label}
                    <span className="font-normal text-muted-foreground">
                      {' · '}oleh {h.changedBy.fullName}
                    </span>
                  </p>
                  {h.note && <p className="mt-0.5 text-muted-foreground">{h.note}</p>}
                </div>
                <span className="tabular-data shrink-0 text-[11px] text-muted-foreground">
                  {formatDateTime(h.createdAt)}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
