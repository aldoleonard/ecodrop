import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const DAY_HEADERS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const POPOVER_WIDTH = 300;
const POPOVER_HEIGHT_EST = 352;

function parseIsoDate(iso: string): Date | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDisplayDate(iso: string): string {
  const parsed = parseIsoDate(iso);
  if (!parsed) return '';
  return parsed.toLocaleDateString('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

interface DatePickerProps {
  id?: string;
  value: string;
  onChange: (isoDate: string) => void;
  placeholder?: string;
  minDate?: string;
  clearable?: boolean;
  disabled?: boolean;
  className?: string;
}

export function DatePicker({
  id,
  value,
  onChange,
  placeholder = 'Pilih tanggal...',
  minDate,
  clearable = false,
  disabled = false,
  className,
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const rootRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const popoverId = useId();

  const selectedDate = useMemo(() => parseIsoDate(value), [value]);
  const minDateObj = useMemo(() => (minDate ? parseIsoDate(minDate) : null), [minDate]);
  const todayIso = useMemo(() => toIsoDate(new Date()), []);

  const [viewMonth, setViewMonth] = useState<Date>(() => selectedDate ?? new Date());

  useEffect(() => {
    if (selectedDate) {
      setViewMonth(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1));
    }
  }, [selectedDate]);

  const updatePosition = useCallback(() => {
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect) return;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < POPOVER_HEIGHT_EST && rect.top > spaceBelow;
    const top = openUpward
      ? Math.max(12, rect.top - POPOVER_HEIGHT_EST - 8)
      : Math.min(window.innerHeight - POPOVER_HEIGHT_EST - 12, rect.bottom + 8);
    const maxLeft = Math.max(12, window.innerWidth - POPOVER_WIDTH - 12);
    const left = Math.max(12, Math.min(rect.left, maxLeft));
    setCoords({ top, left });
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePosition();

    function handleOutside(e: MouseEvent | TouchEvent) {
      const target = e.target as Node;
      if (rootRef.current?.contains(target) || popoverRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    window.addEventListener('keydown', handleKey, true);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      window.removeEventListener('keydown', handleKey, true);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, updatePosition]);

  function toggleOpen() {
    if (disabled) return;
    setOpen((prev) => {
      const next = !prev;
      if (next) updatePosition();
      return next;
    });
  }

  const calendarDays = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDayOfMonth = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: Array<{ date: Date; iso: string; inMonth: boolean }> = [];
    for (let i = firstDayOfMonth - 1; i >= 0; i--) {
      const d = new Date(year, month, -i);
      cells.push({ date: d, iso: toIsoDate(d), inMonth: false });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      cells.push({ date: d, iso: toIsoDate(d), inMonth: true });
    }
    const remaining = 42 - cells.length;
    for (let i = 1; i <= remaining; i++) {
      const d = new Date(year, month + 1, i);
      cells.push({ date: d, iso: toIsoDate(d), inMonth: false });
    }
    return cells;
  }, [viewMonth]);

  function isDisabledDate(d: Date): boolean {
    if (!minDateObj) return false;
    const target = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const min = new Date(minDateObj.getFullYear(), minDateObj.getMonth(), minDateObj.getDate()).getTime();
    return target < min;
  }

  return (
    <div ref={rootRef} className={cn('relative inline-block w-full min-w-0', className)}>
      {/* Mobile & Tablet (< 1024px): Pixel-identical custom pill facade + invisible native <input type="date"> overlay */}
      <div className="relative lg:hidden">
        <div
          aria-hidden="true"
          className={cn(
            'flex h-10 w-full items-center justify-between gap-2.5 rounded-full border border-border bg-card px-4 text-left text-sm transition-colors',
            disabled && 'bg-muted opacity-50'
          )}
        >
          <span className={cn('tabular-data truncate', value ? 'text-foreground' : 'text-muted-foreground')}>
            {value ? formatDisplayDate(value) : placeholder}
          </span>
          <CalendarIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
        </div>
        <input
          id={id ? `${id}-native` : undefined}
          type="date"
          value={value}
          min={minDate}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          aria-label={placeholder}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
        />
      </div>

      {/* Custom Material You calendar popover on laptop & desktop (>= 1024px) */}
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={popoverId}
        onClick={toggleOpen}
        className={cn(
          'hidden h-10 w-full items-center justify-between gap-2.5 rounded-full border bg-card px-4 text-left text-sm transition-colors duration-150 focus-visible:border-primary focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-50 lg:flex',
          open ? 'border-[1.5px] border-primary' : 'border-border hover:border-foreground/30'
        )}
      >
        <span className={cn('tabular-data truncate', value ? 'text-foreground' : 'text-muted-foreground')}>
          {value ? formatDisplayDate(value) : placeholder}
        </span>
        <CalendarIcon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>

      {open &&
        createPortal(
          <div
            ref={popoverRef}
            id={popoverId}
            role="dialog"
            aria-label="Pilih tanggal"
            style={{ top: coords.top, left: coords.left, width: POPOVER_WIDTH }}
            className="animate-popover-in fixed z-[700] rounded-[24px] border border-border bg-card p-4 shadow-[0_16px_40px_rgba(24,24,27,0.16)]"
          >
            {/* Month Header */}
            <div className="mb-3 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setViewMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1))}
                aria-label="Bulan sebelumnya"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="font-display text-sm font-bold text-foreground">
                {MONTH_NAMES[viewMonth.getMonth()]} {viewMonth.getFullYear()}
              </span>
              <button
                type="button"
                onClick={() => setViewMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1))}
                aria-label="Bulan berikutnya"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Weekday Headers */}
            <div className="mb-1.5 grid grid-cols-7 text-center text-[11px] font-medium text-muted-foreground">
              {DAY_HEADERS.map((d) => (
                <span key={d} className="py-1">
                  {d}
                </span>
              ))}
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 gap-0.5">
              {calendarDays.map((cell) => {
                const isSelected = cell.iso === value;
                const isToday = cell.iso === todayIso;
                const isDisabled = isDisabledDate(cell.date);
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    disabled={isDisabled}
                    onClick={() => {
                      onChange(cell.iso);
                      setOpen(false);
                    }}
                    className={cn(
                      'tabular-data flex h-9 w-9 items-center justify-center rounded-full text-xs font-medium transition-colors',
                      isSelected
                        ? 'bg-primary font-semibold text-primary-foreground'
                        : isToday
                          ? 'border border-primary font-semibold text-foreground hover:bg-muted'
                          : cell.inMonth
                            ? 'text-foreground hover:bg-muted'
                            : 'text-muted-foreground/45 hover:bg-muted/50',
                      isDisabled && 'cursor-not-allowed opacity-30 hover:bg-transparent'
                    )}
                  >
                    {cell.date.getDate()}
                  </button>
                );
              })}
            </div>

            {/* Quick Footer */}
            <div className="mt-3 flex items-center justify-between border-t border-border/80 pt-2.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  onChange(todayIso);
                  setOpen(false);
                }}
                className="rounded-full px-3 py-1 font-semibold text-foreground transition-colors hover:bg-muted"
              >
                Hari Ini
              </button>
              {clearable && value && (
                <button
                  type="button"
                  onClick={() => {
                    onChange('');
                    setOpen(false);
                  }}
                  className="rounded-full px-3 py-1 font-medium text-muted-foreground transition-colors hover:bg-destructive-soft hover:text-destructive-ink"
                >
                  Hapus
                </button>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
