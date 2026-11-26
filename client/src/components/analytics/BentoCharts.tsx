import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { cn, formatKg } from '@/lib/utils';

// EcoDrop v2.1 Editorial Chart Palette (Deep Charcoal, Deep Petrol, Steel Navy, Warm Bronze, Slate, Muted Wine)
export const TONNAGE_SERIES_PALETTE = [
  '#18181B', // Deep Charcoal
  '#155E63', // Deep Petrol
  '#243B53', // Steel Navy
  '#8A5A12', // Warm Bronze
  '#52525B', // Slate Zinc
  '#9B2242', // Muted Wine
];

interface TooltipPayloadEntry {
  name?: string;
  value?: number;
  color?: string;
}

function TonnageCustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const nonZero = payload.filter((p) => Number(p.value ?? 0) > 0);
  const total = nonZero.reduce((sum, p) => sum + Number(p.value ?? 0), 0);

  return (
    <div className="min-w-[190px] rounded-[18px] border border-[#27272A] bg-[#18181B] p-3.5 text-white shadow-[0_14px_34px_rgba(24,24,27,0.28)]">
      <div className="flex items-center justify-between gap-4 border-b border-[#27272A] pb-2">
        <span className="text-xs font-medium text-[#A1A1AA]">{label}</span>
        <span className="tabular-data font-display text-sm font-bold text-white">
          {formatKg(total, 1)}
        </span>
      </div>
      {nonZero.length === 0 ? (
        <p className="pt-2 text-xs text-[#A1A1AA]">Belum ada setoran selesai</p>
      ) : (
        <div className="mt-2 space-y-1.5">
          {nonZero.map((entry) => (
            <div key={entry.name} className="flex items-center justify-between gap-3 text-xs">
              <span className="flex min-w-0 items-center gap-2 text-[#E4E4E7]">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: entry.color }}
                />
                <span className="truncate">{entry.name}</span>
              </span>
              <span className="tabular-data shrink-0 font-semibold text-white">
                {Number(entry.value ?? 0).toFixed(1)} kg
              </span>
            </div>
          ))}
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
        const entry: Record<string, number | string> = { month: String(row.month ?? '') };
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
      <div className="ios-subcard flex h-64 items-center justify-center bg-muted/50 text-sm text-muted-foreground">
        Belum ada data tonase selesai pada periode ini.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Sub-bar: Period Total + Bar/Area Chart Mode Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-baseline gap-2.5">
          <span className="tabular-data font-display text-2xl font-bold text-foreground">
            {formatKg(totalPeriodKg, 1)}
          </span>
          <span className="text-xs text-muted-foreground">
            {focusedCategory ? `Kategori ${focusedCategory}` : 'Total seluruh kategori pada periode'}
          </span>
        </div>

        <div className="inline-flex rounded-full border border-border bg-muted/70 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setChartType('bar')}
            className={cn(
              'rounded-full px-3 py-1 font-semibold transition-colors',
              chartType === 'bar' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            Batang
          </button>
          <button
            type="button"
            onClick={() => setChartType('area')}
            className={cn(
              'rounded-full px-3 py-1 font-semibold transition-colors',
              chartType === 'area' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            Tren Area
          </button>
        </div>
      </div>

      {/* Live Interactive Recharts Canvas */}
      <div className="h-[248px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          {chartType === 'bar' ? (
            <BarChart data={normalizedData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }} barCategoryGap="24%">
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E8E6E1" />
              <XAxis
                dataKey="month"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#67676F', fontSize: 12, fontWeight: 500 }}
                dy={6}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#67676F', fontSize: 11 }}
                tickFormatter={(v) => `${v} kg`}
              />
              <Tooltip
                cursor={{ fill: 'rgba(24, 24, 27, 0.05)', radius: 12 }}
                content={<TonnageCustomTooltip />}
              />
              {visibleCategories.map((cat, idx) => {
                const paletteIdx = categoryNames.indexOf(cat);
                const color = TONNAGE_SERIES_PALETTE[paletteIdx % TONNAGE_SERIES_PALETTE.length];
                const isTop = idx === visibleCategories.length - 1;
                return (
                  <Bar
                    key={cat}
                    dataKey={cat}
                    stackId="tonnage"
                    fill={color}
                    radius={isTop ? [8, 8, 0, 0] : [0, 0, 0, 0]}
                    maxBarSize={42}
                    animationDuration={450}
                  />
                );
              })}
            </BarChart>
          ) : (
            <AreaChart data={normalizedData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <defs>
                {visibleCategories.map((cat) => {
                  const paletteIdx = categoryNames.indexOf(cat);
                  const color = TONNAGE_SERIES_PALETTE[paletteIdx % TONNAGE_SERIES_PALETTE.length];
                  return (
                    <linearGradient key={cat} id={`grad-${paletteIdx}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={color} stopOpacity={0.28} />
                      <stop offset="95%" stopColor={color} stopOpacity={0.02} />
                    </linearGradient>
                  );
                })}
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E8E6E1" />
              <XAxis
                dataKey="month"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#67676F', fontSize: 12, fontWeight: 500 }}
                dy={6}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#67676F', fontSize: 11 }}
                tickFormatter={(v) => `${v} kg`}
              />
              <Tooltip content={<TonnageCustomTooltip />} />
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
                    strokeWidth={2}
                    fill={`url(#grad-${paletteIdx})`}
                    animationDuration={450}
                  />
                );
              })}
            </AreaChart>
          )}
        </ResponsiveContainer>
      </div>

      {/* Interactive Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        <button
          type="button"
          onClick={() => setFocusedCategory(null)}
          className={cn(
            'rounded-full px-3 py-1 text-xs font-semibold transition-colors',
            focusedCategory === null
              ? 'bg-primary text-primary-foreground'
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
                  ? 'border-primary bg-primary text-primary-foreground'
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

function ModeCustomTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload?: ModeBreakdownItem }>;
}) {
  if (!active || !payload?.[0]?.payload) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-[16px] border border-[#27272A] bg-[#18181B] px-3.5 py-2.5 text-xs text-white shadow-xl">
      <p className="font-semibold text-white">{item.label}</p>
      <p className="tabular-data mt-1 text-[#D4D4D8]">
        {item.total} order ({item.percentage}%)
      </p>
      <p className="tabular-data text-[11px] text-[#A1A1AA]">
        {item.completed} selesai · {item.cancelled} batal
      </p>
    </div>
  );
}

export function ModeRatioRadialChart({ items }: { items: ModeBreakdownItem[] }) {
  const [activeMode, setActiveMode] = useState<string | null>(null);
  const totalOrders = items.reduce((s, m) => s + m.total, 0);
  const activeItem = items.find((i) => i.mode === activeMode);

  const chartData = useMemo(
    () =>
      items.map((item) => ({
        ...item,
        color: item.mode === 'PICKUP' ? '#18181B' : '#155E63',
      })),
    [items]
  );

  return (
    <div className="space-y-4">
      <div className="relative mx-auto h-[196px] w-[196px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              dataKey="total"
              nameKey="label"
              cx="50%"
              cy="50%"
              innerRadius={62}
              outerRadius={86}
              paddingAngle={4}
              cornerRadius={10}
              stroke="none"
              onMouseEnter={(_, idx) => setActiveMode(chartData[idx]?.mode ?? null)}
              onMouseLeave={() => setActiveMode(null)}
            >
              {chartData.map((entry) => (
                <Cell
                  key={entry.mode}
                  fill={entry.color}
                  fillOpacity={activeMode && activeMode !== entry.mode ? 0.35 : 1}
                />
              ))}
            </Pie>
            <Tooltip content={<ModeCustomTooltip />} />
          </PieChart>
        </ResponsiveContainer>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="tabular-data font-display text-3xl font-bold text-foreground">
            {activeItem ? `${activeItem.percentage}%` : totalOrders}
          </span>
          <span className="mt-0.5 text-[11px] font-medium text-muted-foreground">
            {activeItem ? activeItem.label : 'Total Order'}
          </span>
        </div>
      </div>

      {/* Interactive Mode Breakdown Rows */}
      <div className="space-y-2.5">
        {chartData.map((item) => (
          <button
            key={item.mode}
            type="button"
            onMouseEnter={() => setActiveMode(item.mode)}
            onMouseLeave={() => setActiveMode(null)}
            onClick={() => setActiveMode((prev) => (prev === item.mode ? null : item.mode))}
            className={cn(
              'ios-subcard flex w-full items-center justify-between border border-border px-3.5 py-2.5 text-left text-xs transition-colors',
              activeMode === item.mode ? 'bg-muted/80' : 'bg-card hover:bg-muted/40'
            )}
          >
            <div className="flex items-center gap-2.5">
              <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
              <div>
                <p className="font-semibold text-foreground">{item.label}</p>
                <p className="tabular-data text-[11px] text-muted-foreground">
                  {item.completed} selesai · {item.cancelled} batal
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="tabular-data font-bold text-foreground">{item.percentage}%</p>
              <p className="tabular-data text-[11px] text-muted-foreground">{item.total} order</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
