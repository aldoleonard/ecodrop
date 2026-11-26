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
  const [activeIndex, setActiveIndex] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  const selectedOption = options.find((opt) => opt.value === value);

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
          'flex w-full items-center justify-between gap-2.5 border border-border bg-card text-left text-sm text-foreground transition-[border-color,background-color,box-shadow] duration-150 hover:border-foreground/25 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-50',
          shape === 'pill' ? 'h-10 rounded-full px-4' : 'h-11 rounded-2xl px-4',
          open && 'border-primary ring-2 ring-ring/20'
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
          className={cn(
            'animate-popover-in absolute z-50 mt-2 max-h-64 min-w-[200px] w-full overflow-y-auto rounded-[22px] border border-border bg-card p-1.5 shadow-[0_14px_36px_rgba(17,19,24,0.12)]',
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
                    'flex min-h-[40px] w-full items-center justify-between gap-2 rounded-2xl px-3.5 py-2 text-left text-sm transition-colors',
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
