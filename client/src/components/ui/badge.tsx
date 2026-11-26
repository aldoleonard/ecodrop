import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

// Quiet, borderless-feel architectural micro-tags (avoids overused bordered AI-slop pills)
const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1 text-xs font-medium tracking-tight',
  {
    variants: {
      variant: {
        neutral: 'bg-muted text-foreground/80',
        primary: 'bg-accent-soft text-accent-ink',
        points: 'bg-accent-soft text-accent-ink',
        available: 'bg-[#EEF6F6] text-[#155E63]',
        warning: 'bg-[#FBF5E9] text-[#8A5A12]',
        danger: 'bg-[#FBF0F3] text-[#9B2242]',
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
