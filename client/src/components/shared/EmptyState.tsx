import { ReactNode } from 'react';
import { Inbox, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function EmptyState({
  icon,
  title,
  description,
  onReset,
  resetLabel = 'Reset Filter',
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description: string;
  onReset?: () => void;
  resetLabel?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'ios-card flex flex-col items-center justify-center bg-surface-low px-6 py-12 text-center',
        className
      )}
    >
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-card text-primary">
        {icon ?? <Inbox className="h-5 w-5" aria-hidden="true" />}
      </span>
      <p className="mt-3.5 font-display text-base font-bold text-foreground">{title}</p>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">{description}</p>
      {(onReset || action) && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {onReset && (
            <Button type="button" variant="inverse" size="sm" onClick={onReset}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{resetLabel}</span>
            </Button>
          )}
          {action}
        </div>
      )}
    </div>
  );
}
