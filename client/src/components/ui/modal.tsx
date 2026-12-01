import { ReactNode, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Uniform circular tonal close button used across every Modal header */
export function ModalCloseButton({
  onClick,
  disabled = false,
  ariaLabel = 'Tutup',
  className,
}: {
  onClick: () => void;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      className={cn(
        'flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-low text-muted-foreground transition-colors duration-150 hover:bg-secondary hover:text-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:brightness-95 disabled:pointer-events-none disabled:opacity-45',
        className
      )}
    >
      <X className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

const EXIT_DURATION_MS = 220;

// Module-level ref count so stacked modals keep scroll locked cleanly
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
 * Reusable portaled Modal with silky GPU-only CSS transitions (opacity + transform),
 * preserved children/header/footer during exit, 0px-shift scroll lock, and optional
 * sticky header/footer slots whose divider lines appear ONLY when body content is scrollable.
 */
export function Modal({
  open,
  onClose,
  canClose = true,
  mobileFullScreen = false,
  ariaLabel,
  header,
  footer,
  headerClassName,
  bodyClassName,
  footerClassName,
  className,
  children,
}: {
  open: boolean;
  onClose: () => void;
  canClose?: boolean;
  mobileFullScreen?: boolean;
  ariaLabel: string;
  header?: ReactNode;
  footer?: ReactNode;
  headerClassName?: string;
  bodyClassName?: string;
  footerClassName?: string;
  className?: string;
  children: ReactNode;
}) {
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(false);
  const [isScrollable, setIsScrollable] = useState(false);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const bodyInnerRef = useRef<HTMLDivElement | null>(null);

  // Preserve last open slots during exit transition so conditional `{target && ...}` modals never collapse
  const cachedChildrenRef = useRef<ReactNode>(children);
  const cachedHeaderRef = useRef<ReactNode>(header);
  const cachedFooterRef = useRef<ReactNode>(footer);
  if (open) {
    cachedChildrenRef.current = children;
    cachedHeaderRef.current = header;
    cachedFooterRef.current = footer;
  }

  const activeHeader = open ? header : cachedHeaderRef.current;
  const activeFooter = open ? footer : cachedFooterRef.current;
  const activeChildren = open ? children : cachedChildrenRef.current;
  const hasStickySlots = activeHeader !== undefined || activeFooter !== undefined;

  useEffect(() => {
    if (open) {
      setMounted(true);
      let raf2 = 0;
      const raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => {
          setVisible(true);
        });
      });
      return () => {
        window.cancelAnimationFrame(raf1);
        window.cancelAnimationFrame(raf2);
      };
    }

    setVisible(false);
    if (!mounted) return;
    const timer = window.setTimeout(() => {
      setMounted(false);
    }, EXIT_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [open, mounted]);

  useEffect(() => {
    if (!mounted) return;
    acquireScrollLock();
    return () => {
      releaseScrollLock();
    };
  }, [mounted]);

  useEffect(() => {
    if (!open || !canClose) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, canClose, onClose]);

  // Show header/footer divider borders strictly when the body actually overflows and can scroll
  useEffect(() => {
    if (!mounted || !hasStickySlots) {
      setIsScrollable(false);
      return;
    }
    const scrollEl = bodyRef.current;
    const innerEl = bodyInnerRef.current;
    if (!scrollEl) return;

    const updateScrollable = () => {
      const scrollable = scrollEl.scrollHeight > scrollEl.clientHeight + 2;
      setIsScrollable((prev) => (prev === scrollable ? prev : scrollable));
    };

    updateScrollable();
    const raf = window.requestAnimationFrame(updateScrollable);

    const ro = new ResizeObserver(updateScrollable);
    ro.observe(scrollEl);
    if (innerEl) ro.observe(innerEl);
    window.addEventListener('resize', updateScrollable);

    return () => {
      window.cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('resize', updateScrollable);
    };
  }, [mounted, hasStickySlots, activeChildren, activeHeader, activeFooter]);

  if (!mounted) return null;

  return createPortal(
    <div
      className={cn(
        'fixed inset-0 z-[100] flex justify-center bg-black/45 transition-opacity duration-200 ease-out',
        mobileFullScreen
          ? 'items-center p-0 sm:p-4'
          : 'items-end p-0 sm:items-center sm:p-4',
        visible ? 'opacity-100' : 'pointer-events-none opacity-0'
      )}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
    >
      <div
        data-modal-content=""
        className={cn(
          'w-full max-w-lg overflow-x-hidden overscroll-contain bg-card shadow-[0_20px_50px_rgba(24,24,27,0.18)] will-change-[transform,opacity] transition-[transform,opacity] duration-200 ease-out',
          hasStickySlots
            ? mobileFullScreen
              ? 'flex h-[100dvh] max-h-[100dvh] flex-col overflow-hidden rounded-none border-0 p-0 sm:h-auto sm:max-h-[90dvh] sm:rounded-[28px] sm:border sm:border-border'
              : 'flex max-h-[85dvh] flex-col overflow-hidden rounded-t-[28px] rounded-b-none border-t border-border p-0 sm:max-h-[88dvh] sm:rounded-[28px] sm:border'
            : mobileFullScreen
              ? 'flex h-[100dvh] max-h-[100dvh] flex-col rounded-none border-0 p-0 sm:block sm:h-auto sm:max-h-[90dvh] sm:overflow-y-auto sm:rounded-[28px] sm:border sm:border-border sm:p-6'
              : 'max-h-[80dvh] overflow-y-auto rounded-t-[28px] rounded-b-none border-t border-border p-5 pb-[calc(20px+env(safe-area-inset-bottom,0px))] sm:max-h-[86dvh] sm:rounded-[28px] sm:border sm:p-6',
          visible
            ? 'translate-y-0 scale-100 opacity-100'
            : mobileFullScreen
              ? 'translate-y-2 scale-[0.97] opacity-0'
              : 'translate-y-8 opacity-0 sm:translate-y-2 sm:scale-[0.97]',
          className
        )}
      >
        {hasStickySlots ? (
          <>
            {activeHeader !== undefined && (
              <div
                className={cn(
                  'shrink-0 border-b bg-card px-5 pt-5 pb-3.5 transition-colors duration-150 sm:px-6 sm:pt-6 sm:pb-4',
                  isScrollable ? 'border-border/80' : 'border-transparent',
                  headerClassName
                )}
              >
                {activeHeader}
              </div>
            )}
            <div
              ref={bodyRef}
              className={cn(
                'min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 sm:px-6',
                activeHeader !== undefined ? 'pt-3 sm:pt-3.5' : 'pt-5 sm:pt-6',
                activeFooter !== undefined
                  ? 'pb-4 sm:pb-5'
                  : 'pb-[calc(20px+env(safe-area-inset-bottom,0px))] sm:pb-6',
                bodyClassName
              )}
            >
              <div ref={bodyInnerRef}>{activeChildren}</div>
            </div>
            {activeFooter !== undefined && (
              <div
                className={cn(
                  'shrink-0 border-t bg-card px-5 pt-3.5 pb-[calc(14px+env(safe-area-inset-bottom,0px))] transition-colors duration-150 sm:px-6 sm:pt-4 sm:pb-5',
                  isScrollable ? 'border-border/80' : 'border-transparent',
                  footerClassName
                )}
              >
                {activeFooter}
              </div>
            )}
          </>
        ) : (
          activeChildren
        )}
      </div>
    </div>,
    document.body
  );
}
