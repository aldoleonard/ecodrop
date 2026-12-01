import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex select-none touch-manipulation items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-[background-color,border-color,color,filter] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:brightness-95 disabled:pointer-events-none disabled:opacity-45 cursor-pointer',
  {
    variants: {
      variant: {
        // Fresh Botanical Green Primary CTA
        default: 'bg-primary text-primary-foreground hover:bg-primary-hover',
        primary: 'bg-primary text-primary-foreground hover:bg-primary-hover',
        // Pure White Borderless CTA (distinct deeper mint-jade hover across surface-low, primary-soft, secondary, and primary cards)
        inverse: 'bg-card text-foreground hover:bg-[#B4E2CB] hover:text-tertiary',
        // Soft Tonal Borderless CTA (for pure white surfaces; crisp mint-jade hover)
        tonal: 'bg-surface-low text-foreground hover:bg-secondary hover:text-tertiary',
        // Unified Brand Accent CTA
        accent: 'bg-primary text-primary-foreground hover:bg-primary-hover',
        // Soft Mint-Jade Highlight CTA
        secondary: 'bg-secondary text-secondary-foreground hover:bg-[#B4E2CB]',
        // Crisp Solid Outline CTA
        outline: 'border border-border bg-card text-foreground hover:bg-surface-low',
        ghost: 'text-foreground hover:bg-surface-low',
        destructive: 'bg-destructive text-destructive-foreground hover:bg-[#74162A]',
      },
      size: {
        default: 'h-10 px-5 text-sm',
        sm: 'h-9 px-3.5 text-xs sm:text-sm',
        lg: 'h-12 min-h-[48px] px-6 text-sm',
        icon: 'h-10 w-10 p-0',
        'icon-sm': 'h-9 w-9 p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
  }
);
Button.displayName = 'Button';
