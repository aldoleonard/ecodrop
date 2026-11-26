import { useMemo, useState } from 'react';
import { cn, formatKg } from '@/lib/utils';

// Harmonious monochrome + single Cobalt Indigo + restrained semantic tones (zero rainbow clash)
export const TONNAGE_SERIES_PALETTE = [
  '#111318', // Deep Ink
  '#2B4EFF', // Cobalt Indigo
  '#0D6E8A', // Deep Cerulean
  '#6E84FF', // Soft Cobalt
  '#9A6300', // Amber Ochre
  '#767B89', // Cool Graphite
];

interface MonthlyTonnagePillChartProps {
  data: Array<Record<string, number | string>>;
  categoryNames: string[];
}

export function MonthlyTonnagePillChart({ data, categoryNames }: MonthlyTonnagePillChartProps) {
  const [activeMonthIdx, setActiveMonthIdx] = useState<number | null>(null);
  const [focusedCategory, setFocusedCategory] = useState<string | null>(null);

  const visibleCategories = useMemo(
    () => (focusedCategory ? categoryNames.filter((c) => c === focusedCategory) : categoryNames),
    [categoryNames, focusedCategory]
  );

  const computed = useMemo(() => {
    const rows = data.map((row) => {
      const month = String(row.month ?? '');
      const segments = visibleCategories.map((cat) => {
        const idx = categoryNames.indexOf(cat);
        return {
          name: cat,
          value: Number(row[cat] ?? 0),
          color: TONNAGE_SERIES_PALETTE[idx % TONNAGE_SERIES_PALETTE.length],
        };
      });
      const total = segments.reduce((sum, s) => sum + s.value, 0);
      return { month, segments, total };
    });
    const maxTotal = Math.max(...rows.map((r) => r.total), 1);
    return { rows, maxTotal };
  }, [data, visibleCategories, categoryNames]);

  const inspectedRow =
    activeMonthIdx !== null ? computed.rows[activeMonthIdx] : computed.rows[computed.rows.length - 1];

  if (computed.rows.length === 0) {
    return (
      <div className="flex h-60 items-center justify-center rounded-[20px] bg-muted/50 text-sm text-muted-foreground">
        Belum ada data tonase selesai pada periode ini.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Live Inspector Strip (works on desktop hover AND mobile tap) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] bg-muted/65 px-4 py-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            {activeMonthIdx !== null ? `Detail ${inspectedRow?.month}` : `Bulan Terakhir (${inspectedRow?.month})`}
          </p>
          <p className="tabular-data mt-0.5 font-display text-xl font-bold text-foreground">
            {formatKg(inspectedRow?.total ?? 0, 1)}
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(inspectedRow?.segments ?? [])
            .filter((s) => s.value > 0)
            .slice(0, 4)
            .map((seg) => (
              <span
                key={seg.name}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-foreground"
              >
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: seg.color }} />
                <span className="max-w-[110px] truncate">{seg.name}</span>
                <span className="tabular-data font-semibold">{seg.value.toFixed(1)} kg</span>
              </span>
            ))}
        </div>
      </div>

      {/* Bespoke Pill-Column Chart with Track Rails */}
      <div className="overflow-x-auto pb-1">
        <div
          className="grid min-w-[320px] items-end gap-2.5 sm:gap-4"
          style={{ gridTemplateColumns: `repeat(${computed.rows.length}, minmax(40px, 1fr))` }}
        >
          {computed.rows.map((row, idx) => {
            const heightPct = Math.max((row.total / computed.maxTotal) * 100, row.total > 0 ? 8 : 0);
            const isSelected = activeMonthIdx === idx;
            const isDimmed = activeMonthIdx !== null && !isSelected;

            return (
              <button
                key={row.month}
                type="button"
                onMouseEnter={() => setActiveMonthIdx(idx)}
                onMouseLeave={() => setActiveMonthIdx(null)}
                onFocus={() => setActiveMonthIdx(idx)}
                onClick={() => setActiveMonthIdx((prev) => (prev === idx ? null : idx))}
                className={cn(
                  'group flex flex-col items-center gap-2.5 text-center transition-opacity duration-150 focus-visible:outline-none',
                  isDimmed && 'opacity-45'
                )}
              >
                <span className="tabular-data text-[11px] font-semibold text-foreground/80">
                  {row.total > 0 ? `${row.total.toFixed(0)}` : '0'}
                </span>

                {/* Vertical Track Rail */}
                <div className="relative flex h-44 w-full max-w-[42px] items-end justify-center overflow-hidden rounded-full bg-muted/75 p-1">
                  <div
                    className="flex w-full flex-col-reverse overflow-hidden rounded-full transition-[height] duration-300 ease-out"
                    style={{ height: `${heightPct}%` }}
                  >
                    {row.segments
                      .filter((s) => s.value > 0)
                      .map((seg) => {
                        const segPct = row.total > 0 ? (seg.value / row.total) * 100 : 0;
                        return (
                          <div
                            key={seg.name}
                            style={{
                              height: `${segPct}%`,
                              backgroundColor: seg.color,
                            }}
                            className="w-full first:rounded-b-full last:rounded-t-full"
                          />
                        );
                      })}
                  </div>
                </div>

                <span
                  className={cn(
                    'tabular-data rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors',
                    isSelected ? 'bg-secondary text-secondary-foreground' : 'text-muted-foreground'
                  )}
                >
                  {row.month}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        <button
          type="button"
          onClick={() => setFocusedCategory(null)}
          className={cn(
            'rounded-full px-3 py-1 text-xs font-medium transition-colors',
            focusedCategory === null
              ? 'bg-secondary text-secondary-foreground'
              : 'bg-muted text-muted-foreground hover:text-foreground'
          )}
        >
          Semua Kategori
        </button>
        {categoryNames.map((cat, idx) => {
          const isFocused = focusedCategory === cat;
          const color = TONNAGE_SERIES_PALETTE[idx % TONNAGE_SERIES_PALETTE.length];
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setFocusedCategory((prev) => (prev === cat ? null : cat))}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                isFocused
                  ? 'border-foreground bg-secondary text-secondary-foreground'
                  : 'border-border bg-card text-foreground hover:bg-muted/60'
              )}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: isFocused ? '#FFFFFF' : color }}
              />
              <span>{cat}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface ModeBreakdownItem {
  mode: string;
  label: string;
  total: number;
  completed: number;
  cancelled: number;
  percentage: number;
}

export function ModeRatioRadialChart({ items }: { items: ModeBreakdownItem[] }) {
  const [hoveredMode, setHoveredMode] = useState<string | null>(null);

  const totalOrders = items.reduce((s, m) => s + m.total, 0);
  const pickup = items.find((m) => m.mode === 'PICKUP') ?? items[0];
  const dropoff = items.find((m) => m.mode === 'SELF_DROPOFF') ?? items[1];

  const pickupPct = pickup?.percentage ?? 0;
  const dropoffPct = dropoff?.percentage ?? 0;

  // Two concentric Apple-style rounded-cap rings
  const outerR = 72;
  const innerR = 52;
  const outerC = 2 * Math.PI * outerR;
  const innerC = 2 * Math.PI * innerR;

  const activeItem = items.find((i) => i.mode === hoveredMode);

  return (
    <div className="space-y-5">
      <div className="relative mx-auto flex h-[196px] w-[196px] items-center justify-center">
        <svg viewBox="0 0 180 180" className="h-full w-full -rotate-90" role="img" aria-label="Rasio mode penyetoran">
          {/* Outer Ring Track (PICKUP) */}
          <circle cx="90" cy="90" r={outerR} fill="none" stroke="#ECECE7" strokeWidth="13" />
          <circle
            cx="90"
            cy="90"
            r={outerR}
            fill="none"
            stroke="#111318"
            strokeWidth="13"
            strokeLinecap="round"
            strokeDasharray={outerC}
            strokeDashoffset={outerC * (1 - pickupPct / 100)}
            className={cn(
              'transition-[stroke-dashoffset,opacity] duration-500 ease-out',
              hoveredMode && hoveredMode !== pickup?.mode && 'opacity-30'
            )}
          />

          {/* Inner Ring Track (SELF_DROPOFF) */}
          <circle cx="90" cy="90" r={innerR} fill="none" stroke="#ECECE7" strokeWidth="13" />
          <circle
            cx="90"
            cy="90"
            r={innerR}
            fill="none"
            stroke="#2B4EFF"
            strokeWidth="13"
            strokeLinecap="round"
            strokeDasharray={innerC}
            strokeDashoffset={innerC * (1 - dropoffPct / 100)}
            className={cn(
              'transition-[stroke-dashoffset,opacity] duration-500 ease-out',
              hoveredMode && hoveredMode !== dropoff?.mode && 'opacity-30'
            )}
          />
        </svg>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="tabular-data font-display text-3xl font-bold text-foreground">
            {activeItem ? `${activeItem.percentage}%` : totalOrders}
          </span>
          <span className="mt-0.5 text-[11px] font-medium text-muted-foreground">
            {activeItem ? activeItem.label : 'Total Order'}
          </span>
        </div>
      </div>

      {/* Interactive Mode Breakdown Pills */}
      <div className="space-y-2">
        {items.map((item) => {
          const isPickup = item.mode === 'PICKUP';
          const color = isPickup ? '#111318' : '#2B4EFF';
          return (
            <button
              key={item.mode}
              type="button"
              onMouseEnter={() => setHoveredMode(item.mode)}
              onMouseLeave={() => setHoveredMode(null)}
              onClick={() => setHoveredMode((prev) => (prev === item.mode ? null : item.mode))}
              className={cn(
                'flex w-full items-center justify-between rounded-[18px] border border-border px-3.5 py-2.5 text-left text-xs transition-colors',
                hoveredMode === item.mode ? 'bg-muted/80' : 'bg-card hover:bg-muted/40'
              )}
            >
              <div className="flex items-center gap-2.5">
                <span className="h-3 w-3 rounded-full" style={{ backgroundColor: color }} />
                <div>
                  <p className="font-semibold text-foreground">{item.label}</p>
                  <p className="tabular-data text-[11px] text-muted-foreground">
                    {item.completed} selesai • {item.cancelled} batal
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="tabular-data font-bold text-foreground">{item.percentage}%</p>
                <p className="tabular-data text-[11px] text-muted-foreground">{item.total} order</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
