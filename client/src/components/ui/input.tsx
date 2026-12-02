import * as React from 'react';
import { cn } from '@/lib/utils';

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const Input = React.forwardRef<HTMLInputElement, InputProps>(({ className, type, ...props }, ref) => (
  <input
    ref={ref}
    type={type}
    className={cn(
      'flex h-10 w-full rounded-full border border-border bg-card px-4 py-2 text-base text-foreground placeholder:text-muted-foreground transition-colors duration-150 focus-visible:border-[1.5px] focus-visible:border-primary focus-visible:outline-none disabled:bg-muted disabled:opacity-60 aria-[invalid=true]:border-destructive md:text-sm',
      className
    )}
    {...props}
  />
));
Input.displayName = 'Input';
