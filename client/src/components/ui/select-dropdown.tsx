import { useEffect, useId, useRef, useState } from 'react';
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
  shape = 'pill',
  className,
  menuAlign = 'left',
}: SelectDropdownProps) {
  const [open, setOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  const selectedOption = options.find((opt) => opt.value === value);
  const hasDescriptions = options.some((opt) => Boolean(opt.description));
  const visibleLimit = hasDescriptions ? 3 : 5;
  const needsScroll = options.length > visibleLimit;
  // Exact height (border-box): items + 2px gaps + 12px padding + 2px border
  const exactMaxHeight = hasDescriptions ? 3 * 56 + 4 + 12 + 2 : 5 * 44 + 8 + 12 + 2;

  function computeDirection() {
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect) return;
    const menuHeight = exactMaxHeight + 16;
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    setOpenUpward(spaceBelow < menuHeight && spaceAbove > spaceBelow);
  }

  useEffect(() => {
    if (!open) return;
    function handleOutside(event: MouseEvent | TouchEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [open]);

  function toggleOpen() {
    if (disabled) return;
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        computeDirection();
        const idx = options.findIndex((o) => o.value === value);
        setActiveIndex(idx >= 0 ? idx : 0);
      }
      return next;
    });
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;
    if (e.key === 'Escape') {
      setOpen(false);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        computeDirection();
        setOpen(true);
        setActiveIndex(Math.max(0, options.findIndex((o) => o.value === value)));
      } else {
        setActiveIndex((prev) => (prev + 1) % Math.max(options.length, 1));
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        computeDirection();
        setOpen(true);
        setActiveIndex(Math.max(0, options.findIndex((o) => o.value === value)));
      } else {
        setActiveIndex((prev) => (prev - 1 + options.length) % Math.max(options.length, 1));
      }
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && open) {
      e.preventDefault();
      const target = options[activeIndex];
      if (target) {
        onChange(target.value);
        setOpen(false);
      }
    }
  }

  return (
    <div ref={rootRef} className={cn('relative inline-block min-w-0', className)}>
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
          'flex w-full items-center justify-between gap-2.5 border bg-card text-left text-sm text-foreground transition-colors duration-150 focus-visible:border-primary focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-50',
          shape === 'pill' ? 'h-10 rounded-full px-4' : 'h-11 rounded-full px-4',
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

      {open && (
        <div
          id={listboxId}
          role="listbox"
          style={needsScroll ? { maxHeight: `${exactMaxHeight}px` } : undefined}
          className={cn(
            'animate-popover-in absolute z-[700] min-w-[200px] w-full space-y-0.5 rounded-[20px] border border-border bg-card p-1.5 shadow-[0_14px_36px_rgba(24,24,27,0.12)]',
            needsScroll ? 'overflow-y-auto' : 'overflow-hidden',
            openUpward ? 'bottom-full mb-2' : 'top-full mt-2',
            menuAlign === 'right' ? 'right-0' : 'left-0'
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
                          isSelected ? 'text-white/70' : 'text-muted-foreground'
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
      )}
    </div>
  );
}
