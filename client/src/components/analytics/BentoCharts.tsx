import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { cn, formatKg } from '@/lib/utils';

// Pure 1-Family Botanical Emerald-Mint Palette (ordered dark -> light for stacked clarity)
export const TONNAGE_SERIES_PALETTE = [
  '#0B4A34', // Deep Forest
  '#167956', // Botanical Emerald (Primary)
  '#259A6E', // Emerald Leaf
  '#4DBA8E', // Fresh Jade
  '#84D6B2', // Soft Mint
  '#BCEAD5', // Pale Botanical Mint
];

const ID_MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const ID_MONTHS_LONG = [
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

function formatMonthShort(ym: string): string {
  const m = ym.match(/^(\d{4})-(\d{2})$/);
  if (!m) return ym;
  const idx = Number(m[2]) - 1;
  return ID_MONTHS_SHORT[idx] ?? ym;
}

function formatMonthLong(ym: string): string {
  const m = ym.match(/^(\d{4})-(\d{2})$/);
  if (!m) return ym;
  const idx = Number(m[2]) - 1;
  return `${ID_MONTHS_LONG[idx] ?? m[2]} ${m[1]}`;
}

interface TooltipPayloadEntry {
  name?: string;
  value?: number;
  color?: string;
  payload?: Record<string, unknown>;
}

/** Crisp architectural stacked column segment (clean 6px radius + 2px breathing gap, zero jellybean ovals) */
function SegmentedColumnShape(props: {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  fill?: string;
}) {
  const { x = 0, y = 0, width = 0, height = 0, fill = '#167956' } = props;
  if (height <= 0 || width <= 0) return null;
  const gap = height > 5 ? 2 : 0;
  const segY = y + gap / 2;
  const segH = Math.max(height - gap, 2);
  const r = Math.min(6, segH / 2, width / 2);

  return (
    <rect
      x={x}
      y={segY}
      width={width}
      height={segH}
      rx={r}
      ry={r}
      fill={fill}
    />
  );
}

function TonnageCustomTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const rawMonth = String(payload[0]?.payload?.rawMonth ?? payload[0]?.payload?.month ?? '');
  const nonZero = payload
    .filter((p) => Number(p.value ?? 0) > 0)
    .sort((a, b) => Number(b.value ?? 0) - Number(a.value ?? 0));
  const total = nonZero.reduce((sum, p) => sum + Number(p.value ?? 0), 0);

  return (
    <div className="min-w-[220px] rounded-[18px] border border-border bg-card p-3.5 text-foreground shadow-[0_16px_38px_-8px_rgba(16,26,21,0.16)]">
      <div className="flex items-center justify-between gap-4 border-b border-border/70 pb-2">
        <span className="text-xs font-bold text-foreground">{formatMonthLong(rawMonth)}</span>
        <span className="tabular-data rounded-full bg-primary-soft px-2.5 py-0.5 font-display text-xs font-extrabold text-primary">
          {formatKg(total, 1)}
        </span>
      </div>
      {nonZero.length === 0 ? (
        <p className="pt-2 text-xs text-muted-foreground">Belum ada setoran selesai</p>
      ) : (
        <div className="mt-2.5 space-y-1.5">
          {nonZero.map((entry) => {
            const val = Number(entry.value ?? 0);
            const share = total > 0 ? Math.round((val / total) * 100) : 0;
            return (
              <div key={entry.name} className="flex items-center justify-between gap-3 text-xs">
                <span className="flex min-w-0 items-center gap-2 font-semibold text-foreground">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: entry.color }}
                  />
                  <span className="truncate">{entry.name}</span>
                </span>
                <span className="tabular-data shrink-0 font-bold text-foreground">
                  {val.toFixed(1)} kg
                  <span className="ml-1 font-medium text-muted-foreground">({share}%)</span>
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface MonthlyTonnagePillChartProps {
  data: Array<Record<string, number | string>>;
  categoryNames: string[];
}

export function MonthlyTonnagePillChart({ data, categoryNames }: MonthlyTonnagePillChartProps) {
  const [focusedCategory, setFocusedCategory] = useState<string | null>(null);
  const [chartType, setChartType] = useState<'bar' | 'area'>('bar');

  const visibleCategories = useMemo(
    () => (focusedCategory ? categoryNames.filter((c) => c === focusedCategory) : categoryNames),
    [categoryNames, focusedCategory]
  );

  const normalizedData = useMemo(
    () =>
      data.map((row) => {
        const rawMonth = String(row.month ?? '');
        const entry: Record<string, number | string> = {
          rawMonth,
          month: formatMonthShort(rawMonth),
        };
        let total = 0;
        for (const cat of visibleCategories) {
          const val = Number(row[cat] ?? 0);
          entry[cat] = Math.round(val * 10) / 10;
          total += val;
        }
        entry.__total = Math.round(total * 10) / 10;
        return entry;
      }),
    [data, visibleCategories]
  );

  const totalPeriodKg = useMemo(
    () => normalizedData.reduce((sum, r) => sum + Number(r.__total ?? 0), 0),
    [normalizedData]
  );

  if (normalizedData.length === 0) {
    return (
      <div className="ios-subcard flex h-64 items-center justify-center bg-card text-sm text-muted-foreground">
        Belum ada data tonase selesai pada periode ini.
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col justify-between gap-4">
      {/* Sub-bar: Period Total + Chart Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-2.5">
          <span className="tabular-data font-display text-2xl font-extrabold text-foreground">
            {formatKg(totalPeriodKg, 1)}
          </span>
          <span className="text-xs font-medium text-muted-foreground">
            {focusedCategory ? `Kategori ${focusedCategory}` : 'Total seluruh kategori pada periode'}
          </span>
        </div>

        <div className="grid h-10 w-full grid-cols-2 items-center rounded-full bg-card p-1 text-xs sm:inline-flex sm:w-auto">
          <button
            type="button"
            onClick={() => setChartType('bar')}
            className={cn(
              'inline-flex h-8 items-center justify-center rounded-full px-3.5 font-bold transition-colors',
              chartType === 'bar'
                ? 'bg-primary text-white'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            Batang
          </button>
          <button
            type="button"
            onClick={() => setChartType('area')}
            className={cn(
              'inline-flex h-8 items-center justify-center rounded-full px-3.5 font-bold transition-colors',
              chartType === 'area'
                ? 'bg-primary text-white'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            Tren Area
          </button>
        </div>
      </div>

      {/* Pure White Chart Surface (expands cleanly to eliminate bottom dead whitespace) */}
      <div className="ios-subcard flex flex-1 flex-col bg-card p-3 sm:p-4">
        <div className="min-h-[280px] w-full flex-1">
          <ResponsiveContainer width="100%" height="100%">
            {chartType === 'bar' ? (
              <BarChart
                data={normalizedData}
                margin={{ top: 8, right: 8, left: -14, bottom: 0 }}
                barCategoryGap="30%"
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E4ECE7" />
                <XAxis
                  dataKey="month"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#495750', fontSize: 12, fontWeight: 600, fontFamily: 'Plus Jakarta Sans, sans-serif' }}
                  dy={6}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#495750', fontSize: 11, fontFamily: 'Plus Jakarta Sans, sans-serif' }}
                  tickFormatter={(v) => `${v} kg`}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(22, 121, 86, 0.05)', radius: 10 }}
                  wrapperStyle={{ zIndex: 30, outline: 'none' }}
                  content={<TonnageCustomTooltip />}
                />
                {visibleCategories.map((cat) => {
                  const paletteIdx = categoryNames.indexOf(cat);
                  const color = TONNAGE_SERIES_PALETTE[paletteIdx % TONNAGE_SERIES_PALETTE.length];
                  return (
                    <Bar
                      key={cat}
                      dataKey={cat}
                      stackId="tonnage"
                      fill={color}
                      shape={<SegmentedColumnShape />}
                      maxBarSize={36}
                      animationDuration={380}
                    />
                  );
                })}
              </BarChart>
            ) : (
              <AreaChart data={normalizedData} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
                <defs>
                  {visibleCategories.map((cat) => {
                    const paletteIdx = categoryNames.indexOf(cat);
                    const color = TONNAGE_SERIES_PALETTE[paletteIdx % TONNAGE_SERIES_PALETTE.length];
                    return (
                      <linearGradient key={cat} id={`grad-${paletteIdx}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={color} stopOpacity={0.3} />
                        <stop offset="95%" stopColor={color} stopOpacity={0.02} />
                      </linearGradient>
                    );
                  })}
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E4ECE7" />
                <XAxis
                  dataKey="month"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#495750', fontSize: 12, fontWeight: 600, fontFamily: 'Plus Jakarta Sans, sans-serif' }}
                  dy={6}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#495750', fontSize: 11, fontFamily: 'Plus Jakarta Sans, sans-serif' }}
                  tickFormatter={(v) => `${v} kg`}
                />
                <Tooltip
                  cursor={{ stroke: '#167956', strokeWidth: 1, strokeDasharray: '4 4' }}
                  wrapperStyle={{ zIndex: 30, outline: 'none' }}
                  content={<TonnageCustomTooltip />}
                />
                {visibleCategories.map((cat) => {
                  const paletteIdx = categoryNames.indexOf(cat);
                  const color = TONNAGE_SERIES_PALETTE[paletteIdx % TONNAGE_SERIES_PALETTE.length];
                  return (
                    <Area
                      key={cat}
                      type="monotone"
                      dataKey={cat}
                      stackId="tonnage"
                      stroke={color}
                      strokeWidth={2.2}
                      fill={`url(#grad-${paletteIdx})`}
                      activeDot={{ r: 5, strokeWidth: 2, stroke: '#FFFFFF', fill: color }}
                      animationDuration={380}
                    />
                  );
                })}
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>

      {/* Borderless Material You Tonal Category Filter Chips (h-9 = consistent with size="sm" buttons) */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setFocusedCategory(null)}
          className={cn(
            'inline-flex h-9 items-center rounded-full px-3.5 text-xs font-semibold transition-colors',
            focusedCategory === null
              ? 'bg-primary text-white'
              : 'bg-card text-foreground hover:bg-secondary hover:text-tertiary'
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
                'inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors',
                isFocused
                  ? 'bg-primary text-white'
                  : 'bg-card text-foreground hover:bg-secondary hover:text-tertiary'
              )}
            >
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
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

/** Material You Expressive Segmented Donut Ring (thick sculpted botanical arcs, clean negative-space gaps, soft center disc) */
export function ModeRatioRadialChart({ items }: { items: ModeBreakdownItem[] }) {
  const [activeMode, setActiveMode] = useState<string | null>(null);
  const totalOrders = items.reduce((s, m) => s + m.total, 0);

  const chartData = useMemo(
    () =>
      items.map((item) => ({
        ...item,
        shortLabel: item.mode === 'PICKUP' ? 'Jemput Rumah' : 'Setor Mandiri',
        color: item.mode === 'PICKUP' ? '#167956' : '#84D6B2',
      })),
    [items]
  );

  const activeItem = chartData.find((i) => i.mode === activeMode) ?? null;

  // Material You Expressive geometry: r=56, strokeWidth=22 -> round cap adds 11px/end (22px total); gapPx=32 yields a crisp 10px white gap
  const r = 56;
  const cx = 80;
  const cy = 80;
  const circumference = 2 * Math.PI * r;
  const activeCount = chartData.filter((d) => d.total > 0).length;
  const gapPx = activeCount > 1 ? 32 : 0;

  let cumulativeOffset = 0;
  const segments = chartData.map((entry) => {
    const fraction = totalOrders > 0 ? entry.total / totalOrders : 0;
    const rawLen = fraction * circumference;
    const visibleLen = Math.max(0, rawLen - gapPx);
    const dashOffset = -(cumulativeOffset + gapPx / 2);
    cumulativeOffset += rawLen;
    return { ...entry, visibleLen, dashOffset };
  });

  return (
    <div className="flex flex-1 flex-col justify-between gap-3">
      <div className="ios-subcard flex flex-1 flex-col items-center justify-between gap-4 bg-card p-4">
        <div className="relative flex h-[164px] w-[164px] shrink-0 items-center justify-center">
          <svg
            viewBox="0 0 160 160"
            className="h-[164px] w-[164px] -rotate-90 select-none"
            role="img"
            aria-label="Grafik rasio mode penyetoran"
          >
            {/* Soft tonal Material You inner disc (zero gray track bleeding through gaps) */}
            <circle cx={cx} cy={cy} r={39} fill="#F4F7F5" />
            {totalOrders === 0 && (
              <circle cx={cx} cy={cy} r={r} fill="none" stroke="#EAF0EC" strokeWidth={22} />
            )}
            {segments.map((seg) => {
              if (seg.visibleLen <= 0) return null;
              const isDimmed = activeMode !== null && activeMode !== seg.mode;
              const isActive = activeMode === seg.mode;
              return (
                <circle
                  key={seg.mode}
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={isActive ? 25 : 22}
                  strokeLinecap="round"
                  strokeDasharray={`${seg.visibleLen} ${circumference}`}
                  strokeDashoffset={seg.dashOffset}
                  opacity={isDimmed ? 0.3 : 1}
                  className="cursor-pointer transition-all duration-200"
                  onMouseEnter={() => setActiveMode(seg.mode)}
                  onMouseLeave={() => setActiveMode(null)}
                  onClick={() => setActiveMode((prev) => (prev === seg.mode ? null : seg.mode))}
                />
              );
            })}
          </svg>

          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
            <span className="tabular-data font-display text-2xl font-extrabold leading-none text-foreground">
              {activeItem ? `${activeItem.percentage}%` : totalOrders}
            </span>
            <span className="mt-1 max-w-[74px] truncate text-[11px] font-semibold text-muted-foreground">
              {activeItem ? activeItem.shortLabel : 'Total Order'}
            </span>
          </div>
        </div>

        {/* Full-Width Interactive Mode Breakdown Rows */}
        <div className="w-full space-y-2">
          {chartData.map((item) => (
            <button
              key={item.mode}
              type="button"
              onMouseEnter={() => setActiveMode(item.mode)}
              onMouseLeave={() => setActiveMode(null)}
              onClick={() => setActiveMode((prev) => (prev === item.mode ? null : item.mode))}
              className={cn(
                'ios-chip flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs transition-colors',
                activeMode === item.mode
                  ? 'bg-secondary text-tertiary'
                  : 'bg-surface-low hover:bg-primary-soft/80'
              )}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                <div className="min-w-0">
                  <p className="font-bold text-foreground">{item.shortLabel}</p>
                  <p className="tabular-data text-[11px] text-muted-foreground">
                    {item.completed} selesai · {item.cancelled} batal
                  </p>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <p className="tabular-data font-display text-sm font-extrabold text-primary">
                  {item.percentage}%
                </p>
                <p className="tabular-data text-[11px] text-muted-foreground">{item.total} order</p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
