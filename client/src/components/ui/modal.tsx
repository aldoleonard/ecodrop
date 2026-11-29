import { ReactNode, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';

const EXIT_DURATION_MS = 150;

// Module-level ref count so stacked modals (e.g. Ticket + Weighing/Profile) keep scroll locked cleanly
let openModalLockCount = 0;
let savedHtmlOverflow = '';
let savedBodyPaddingRight = '';

function acquireScrollLock() {
  if (openModalLockCount === 0) {
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    savedHtmlOverflow = document.documentElement.style.overflow;
    savedBodyPaddingRight = document.body.style.paddingRight;

    document.documentElement.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
      document.documentElement.style.setProperty('--modal-scrollbar-comp', `${scrollbarWidth}px`);
    }
  }
  openModalLockCount += 1;
}

function releaseScrollLock() {
  openModalLockCount = Math.max(0, openModalLockCount - 1);
  if (openModalLockCount === 0) {
    document.documentElement.style.overflow = savedHtmlOverflow;
    document.body.style.paddingRight = savedBodyPaddingRight;
    document.documentElement.style.removeProperty('--modal-scrollbar-comp');
  }
}

/**
 * Reusable portaled Modal with 0px-shift scroll lock and composite-only enter/exit transitions.
 * Never dismisses on backdrop click per EcoDrop UX contract (close via X, Cancel, or Escape).
 */
export function Modal({
  open,
  onClose,
  canClose = true,
  mobileFullScreen = false,
  ariaLabel,
  className,
  children,
}: {
  open: boolean;
  onClose: () => void;
  canClose?: boolean;
  mobileFullScreen?: boolean;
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

  // Ref-counted 0px-shift scroll lock while mounted (including stacked modals & exit fade)
  useEffect(() => {
    if (!rendered) return;
    acquireScrollLock();
    return () => {
      releaseScrollLock();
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
        'fixed inset-0 z-[100] flex justify-center bg-black/50 backdrop-blur-[2px]',
        mobileFullScreen
          ? 'items-center p-0 sm:p-4'
          : 'items-end p-0 sm:items-center sm:p-4',
        closing ? 'animate-modal-backdrop-out pointer-events-none' : 'animate-modal-backdrop'
      )}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
    >
      <div
        data-modal-content=""
        className={cn(
          'w-full max-w-lg overflow-x-hidden overscroll-contain bg-card shadow-[0_20px_50px_rgba(24,24,27,0.2)]',
          mobileFullScreen
            ? 'flex h-[100dvh] max-h-[100dvh] flex-col rounded-none border-0 p-0 sm:block sm:h-auto sm:max-h-[90dvh] sm:overflow-y-auto sm:rounded-[28px] sm:border sm:border-border sm:p-6'
            : 'max-h-[80dvh] overflow-y-auto rounded-t-[28px] rounded-b-none border-t border-border p-5 pb-[calc(20px+env(safe-area-inset-bottom,0px))] sm:max-h-[86dvh] sm:rounded-[28px] sm:border sm:p-6',
          mobileFullScreen
            ? closing
              ? 'animate-modal-exit'
              : 'animate-modal-enter'
            : closing
              ? 'animate-sheet-exit'
              : 'animate-sheet-enter',
          className
        )}
      >
        {children}
      </div>
    </div>,
    document.body
  );
}
