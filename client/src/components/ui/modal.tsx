import { ReactNode, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';

const EXIT_DURATION_MS = 150;

/**
 * Reusable portaled Modal with 0px-shift scroll lock and composite-only enter/exit transitions.
 * Never dismisses on backdrop click per EcoDrop UX contract (close via X, Cancel, or Escape).
 */
export function Modal({
  open,
  onClose,
  canClose = true,
  ariaLabel,
  className,
  children,
}: {
  open: boolean;
  onClose: () => void;
  canClose?: boolean;
  ariaLabel: string;
  className?: string;
  children: ReactNode;
}) {
  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (open) {
      setRendered(true);
      setClosing(false);
      return;
    }
    if (!rendered) return;
    setClosing(true);
    const timer = window.setTimeout(() => {
      setRendered(false);
      setClosing(false);
    }, EXIT_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [open, rendered]);

  // 0px-shift scroll lock while mounted (respects scrollbar-gutter: stable without double-padding)
  useEffect(() => {
    if (!rendered) return;
    const widthBefore = document.documentElement.clientWidth;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyPaddingRight = document.body.style.paddingRight;

    document.documentElement.style.overflow = 'hidden';
    const widthDelta = document.documentElement.clientWidth - widthBefore;
    if (widthDelta > 0) {
      document.body.style.paddingRight = `${widthDelta}px`;
      document.documentElement.style.setProperty('--modal-scrollbar-comp', `${widthDelta}px`);
    }

    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.paddingRight = prevBodyPaddingRight;
      document.documentElement.style.removeProperty('--modal-scrollbar-comp');
    };
  }, [rendered]);

  // Escape key dismissal
  useEffect(() => {
    if (!open || !canClose) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, canClose, onClose]);

  if (!rendered) return null;

  return createPortal(
    <div
      className={cn(
        'fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]',
        closing ? 'animate-modal-backdrop-out pointer-events-none' : 'animate-modal-backdrop'
      )}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
    >
      <div
        data-modal-content=""
        className={cn(
          'ios-card max-h-[90dvh] w-full max-w-lg overflow-x-hidden overflow-y-auto overscroll-contain border border-border bg-card p-5 shadow-[0_20px_50px_rgba(24,24,27,0.2)] sm:p-6',
          closing ? 'animate-modal-exit' : 'animate-modal-enter',
          className
        )}
      >
        {children}
      </div>
    </div>,
    document.body
  );
}
