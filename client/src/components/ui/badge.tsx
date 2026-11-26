import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

// Smooth iOS borderless soft-tinted pill badges (no harsh outlines)
const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium tracking-tight',
  {
    variants: {
      variant: {
        neutral: 'bg-muted text-foreground/80',
        primary: 'bg-accent-soft text-accent-ink',
        points: 'bg-accent-soft text-accent-ink',
        available: 'bg-[#E9F4F4] text-[#155E63]',
        warning: 'bg-[#FBF3E4] text-[#8A5A12]',
        danger: 'bg-[#FBECEF] text-[#9B2242]',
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
