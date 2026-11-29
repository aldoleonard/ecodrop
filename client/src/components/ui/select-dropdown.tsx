import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SelectOption {
  value: string;
  label: string;
  description?: string;
}

interface SelectDropdownProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  ariaLabel?: string;
  id?: string;
  /** 'pill' for filter toolbars (rounded-full), 'field' for forms (rounded-2xl) */
  shape?: 'pill' | 'field';
  className?: string;
  menuAlign?: 'left' | 'right';
}

export function SelectDropdown({
  value,
  onChange,
  options,
  placeholder = 'Pilih opsi',
  disabled = false,
  ariaLabel,
  id,
  shape: _shape = 'pill',
  className,
  menuAlign = 'left',
}: SelectDropdownProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: 200,
  });
  const [activeIndex, setActiveIndex] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  const selectedOption = options.find((opt) => opt.value === value);
  const hasDescriptions = options.some((opt) => Boolean(opt.description));
  const visibleLimit = hasDescriptions ? 3 : 5;
  const needsScroll = options.length > visibleLimit;
  // Exact height (border-box): items + 2px gaps + 12px padding + 2px border
  const exactMaxHeight = hasDescriptions ? 3 * 56 + 4 + 12 + 2 : 5 * 44 + 8 + 12 + 2;

  const updatePosition = useCallback(() => {
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect) return;
    const itemCount = Math.min(options.length || 1, visibleLimit);
    const estMenuHeight = needsScroll
      ? exactMaxHeight
      : itemCount * (hasDescriptions ? 56 : 44) + Math.max(0, itemCount - 1) * 2 + 14;
    const width = Math.max(200, rect.width);
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < estMenuHeight + 16 && rect.top > spaceBelow;
    const top = openUpward
      ? Math.max(12, rect.top - estMenuHeight - 8)
      : Math.min(window.innerHeight - estMenuHeight - 12, rect.bottom + 8);
    const rawLeft = menuAlign === 'right' ? rect.right - width : rect.left;
    const maxLeft = Math.max(12, window.innerWidth - width - 12);
    const left = Math.max(12, Math.min(rawLeft, maxLeft));
    setCoords({ top, left, width });
  }, [exactMaxHeight, hasDescriptions, menuAlign, needsScroll, options.length, visibleLimit]);

  useEffect(() => {
    if (!open) return;
    updatePosition();

    function handleOutside(event: MouseEvent | TouchEvent) {
      const target = event.target as Node;
      if (rootRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    }
    function handleEsc(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    window.addEventListener('keydown', handleEsc, true);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      window.removeEventListener('keydown', handleEsc, true);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, updatePosition]);

  function toggleOpen() {
    if (disabled) return;
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        updatePosition();
        const idx = options.findIndex((o) => o.value === value);
        setActiveIndex(idx >= 0 ? idx : 0);
      }
      return next;
    });
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;
    if (e.key === 'Escape') {
      if (open) {
        e.stopPropagation();
        setOpen(false);
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        updatePosition();
        setOpen(true);
        setActiveIndex(Math.max(0, options.findIndex((o) => o.value === value)));
      } else {
        setActiveIndex((prev) => (prev + 1) % options.length);
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        updatePosition();
        setOpen(true);
        setActiveIndex(Math.max(0, options.findIndex((o) => o.value === value)));
      } else {
        setActiveIndex((prev) => (prev - 1 + options.length) % options.length);
      }
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      if (open && activeIndex >= 0 && options[activeIndex]) {
        e.preventDefault();
        onChange(options[activeIndex].value);
        setOpen(false);
      }
    }
  }

  return (
    <div ref={rootRef} className={cn('relative inline-block w-full min-w-0', className)}>
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        onClick={toggleOpen}
        onKeyDown={handleKeyDown}
        className={cn(
          'flex h-10 w-full items-center justify-between gap-2.5 rounded-full border bg-card px-4 text-left text-sm text-foreground transition-colors duration-150 focus-visible:border-primary focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-50',
          open ? 'border-[1.5px] border-primary' : 'border-border hover:border-foreground/30'
        )}
      >
        <span className={cn('truncate', !selectedOption && 'text-muted-foreground')}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={cn(
            'h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200',
            open && 'rotate-180 text-foreground'
          )}
          aria-hidden="true"
        />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            style={{
              top: coords.top,
              left: coords.left,
              width: coords.width,
            }}
            className={cn(
              'animate-popover-in fixed z-[700] overflow-hidden rounded-[20px] border border-border bg-card shadow-[0_14px_36px_rgba(16,26,21,0.14)]',
              needsScroll ? 'py-1.5 pl-1.5 pr-1' : 'p-1.5'
            )}
          >
            <div
              style={needsScroll ? { maxHeight: `${exactMaxHeight - 14}px` } : undefined}
              className={cn(
                'space-y-0.5',
                needsScroll ? 'overflow-y-auto overscroll-contain pr-1' : ''
              )}
            >
              {options.length === 0 ? (
                <div className="px-3.5 py-2.5 text-xs text-muted-foreground">Tidak ada opsi</div>
              ) : (
                options.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  const isHighlighted = idx === activeIndex;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                      }}
                      className={cn(
                        'flex w-full items-center justify-between gap-2 rounded-[14px] px-3.5 text-left text-sm transition-colors',
                        hasDescriptions ? 'h-[56px]' : 'h-[44px]',
                        isSelected
                          ? 'bg-secondary font-medium text-secondary-foreground'
                          : isHighlighted
                            ? 'bg-muted text-foreground'
                            : 'text-foreground hover:bg-muted/70'
                      )}
                    >
                      <span className="min-w-0 flex-1 truncate">
                        <span className="block truncate">{opt.label}</span>
                        {opt.description && (
                          <span
                            className={cn(
                              'block truncate text-[11px]',
                              isSelected ? 'text-tertiary/80' : 'text-muted-foreground'
                            )}
                          >
                            {opt.description}
                          </span>
                        )}
                      </span>
                      {isSelected && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
