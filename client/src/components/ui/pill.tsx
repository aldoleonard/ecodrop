import { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type PillVariant = 'neutral' | 'mint' | 'soft' | 'primary' | 'info' | 'warning' | 'destructive';

const PILL_STYLES: Record<PillVariant, string> = {
  neutral: 'bg-card text-foreground',
  mint: 'bg-secondary text-tertiary',
  soft: 'bg-surface-low text-foreground',
  primary: 'bg-primary text-white',
  info: 'bg-info-soft text-info',
  warning: 'bg-warning-soft text-warning',
  destructive: 'bg-destructive-soft text-destructive-ink',
};

export function Pill({
  variant = 'neutral',
  className,
  children,
}: {
  variant?: PillVariant;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex h-6 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-semibold leading-none',
        PILL_STYLES[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
