import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium tracking-tight',
  {
    variants: {
      variant: {
        neutral: 'border-border bg-muted text-foreground/80',
        primary: 'border-accent-border bg-accent-soft text-accent-ink',
        points: 'border-accent-border bg-accent-soft text-accent-ink',
        available: 'border-[#B8E3EE] bg-[#EBF6FA] text-[#0D6E8A]',
        warning: 'border-[#F5D89A] bg-[#FEF6E4] text-[#9A6300]',
        danger: 'border-[#F8BBD0] bg-[#FDECEF] text-[#A3163C]',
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
