import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium',
  {
    variants: {
      variant: {
        neutral: 'border-slate-300 bg-slate-100 text-slate-700',
        primary: 'border-sky-200 bg-primary-soft text-primary',
        points: 'border-accent-border bg-accent-soft text-accent-ink',
        available: 'border-cyan-200 bg-cyan-50 text-[#0E7490]',
        warning: 'border-yellow-300 bg-yellow-100 text-[#854D0E]',
        danger: 'border-rose-300 bg-rose-100 text-[#9F1239]',
      },
    },
    defaultVariants: {
      variant: 'neutral',
    },
  }
);

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
