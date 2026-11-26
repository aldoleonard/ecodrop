import { useCallback, useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Banknote,
  Download,
  Gift,
  Loader2,
  Scale,
  Truck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { CapacityProgressBar } from '@/components/shared/CapacityProgressBar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { cn, formatKg } from '@/lib/utils';
import { ApiSuccessResponse } from '@/types/auth';
import { CapacityStatus } from '@/types/spatial';

// Non-green, non-terracotta palette verified >= 3:1 against #FFFFFF
const CATEGORY_SERIES_COLORS = ['#2454E8', '#A16207', '#6338F0', '#0B7285', '#BE123C', '#14171F'];
const MODE_SERIES_COLORS = ['#14171F', '#2454E8'];

interface AnalyticsOverview {
  kpi: {
    totalTonnageThisMonthKg: number;
    totalTonnageAllTimeKg: number;
    totalCo2PreventedKg: number;
    activeOrdersCount: number;
    completedOrdersThisMonth: number;
    criticalDropPointsCount: number;
    pendingPayoutsCount: number;
    pendingRedemptionsCount: number;
  };
  categoryNames: string[];
  monthlyTonnageTrend: Array<Record<string, number | string>>;
  modeBreakdown: Array<{
    mode: string;
    label: string;
    total: number;
    completed: number;
    cancelled: number;
    percentage: number;
  }>;
  topDropPoints: Array<{
    id: string;
    name: string;
    address: string;
    currentLoadKg: number;
    maxCapacityKg: number;
    occupancyPercent: number;
    capacityStatus: CapacityStatus;
    totalProcessedKg: number;
  }>;
  collectorActivity: Array<{
    collectorId: string;
    fullName: string;
    completedOrders: number;
    totalWeightKg: number;
  }>;
}

export function AdminAnalyticsPage() {
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [months, setMonths] = useState(6);

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [exportStatus, setExportStatus] = useState('COMPLETED');
  const [exportMode, setExportMode] = useState('');
  const [exporting, setExporting] = useState(false);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<ApiSuccessResponse<AnalyticsOverview>>('/admin/analytics/overview', {
        params: { months },
      });
      setData(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat dashboard analitik'));
    } finally {
      setLoading(false);
    }
  }, [months]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  async function handleExportCsv() {
    setExporting(true);
    try {
      const params: Record<string, string> = {};
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      if (exportStatus) params.status = exportStatus;
      if (exportMode) params.mode = exportMode;

      const res = await api.get('/admin/reports/orders/export', {
        params,
        responseType: 'blob',
      });

      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `ecodrop-orders-report-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success('Laporan CSV berhasil diunduh');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal mengekspor laporan CSV'));
    } finally {
      setExporting(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="space-y-5" aria-busy="true">
        <Skeleton className="h-20 rounded-[24px]" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Skeleton className="h-80 rounded-[28px] lg:col-span-8" />
          <Skeleton className="h-80 rounded-[28px] lg:col-span-4" />
        </div>
      </div>
    );
  }

  const kpi = data?.kpi;
  const totalModeOrders = (data?.modeBreakdown ?? []).reduce((s, m) => s + m.total, 0);

  return (
    <div className="space-y-6">
      {/* Editorial Top Summary Row (Threadly style — no 4-equal-box cliché) */}
      <div className="flex flex-col justify-between gap-6 pt-2 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Command Center • Kota Bandung
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
            Ringkasan Operasional
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
          <div>
            <p className="text-xs text-muted-foreground">Tonase Kumulatif</p>
            <p className="tabular-data mt-0.5 text-2xl font-bold text-foreground">
              {formatKg(kpi?.totalTonnageAllTimeKg ?? 0, 1)}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">CO₂e Dicegah</p>
            <p className="tabular-data mt-0.5 text-2xl font-bold text-[#0B7285]">
              {(kpi?.totalCo2PreventedKg ?? 0).toFixed(1)} kg
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Order Aktif</p>
            <p className="tabular-data mt-0.5 text-2xl font-bold text-primary">
              {kpi?.activeOrdersCount ?? 0}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Titik Kritis (≥80%)</p>
            <p
              className={cn(
                'tabular-data mt-0.5 text-2xl font-bold',
                (kpi?.criticalDropPointsCount ?? 0) > 0 ? 'text-destructive' : 'text-foreground'
              )}
            >
              {kpi?.criticalDropPointsCount ?? 0}
            </p>
          </div>
        </div>
      </div>

      {/* Bento Grid Row 1: Stacked Bar Chart (8 cols) + Dark Obsidian Anchor Card (4 cols) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="rounded-[28px] lg:col-span-8">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Tonase Terkumpul per Kategori ({months} Bulan Terakhir)</CardTitle>
              <CardDescription>Berat aktual (kg) dari pesanan berstatus COMPLETED.</CardDescription>
            </div>
            <div className="inline-flex rounded-full border border-border bg-muted p-1">
              {[3, 6, 12].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMonths(m)}
                  className={cn(
                    'tabular-data rounded-full px-3 py-1 text-xs font-semibold transition-colors',
                    months === m
                      ? 'bg-secondary text-secondary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {m}B
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.monthlyTonnageTrend ?? []} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
                  <CartesianGrid vertical={false} stroke="#E5E3DC" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="month"
                    tick={{ fill: '#5A6070', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#5A6070', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    axisLine={false}
                    tickLine={false}
                    unit=" kg"
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E3E0D8',
                      borderRadius: '14px',
                      fontSize: '12px',
                      fontFamily: 'JetBrains Mono',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  {(data?.categoryNames ?? []).map((catName, idx) => (
                    <Bar
                      key={catName}
                      dataKey={catName}
                      stackId="tonnage"
                      fill={CATEGORY_SERIES_COLORS[idx % CATEGORY_SERIES_COLORS.length]}
                      radius={idx === (data?.categoryNames.length ?? 1) - 1 ? [6, 6, 0, 0] : [0, 0, 0, 0]}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Dark Obsidian Anchor Bento: This Month Tonnage + Pending Action Queue */}
        <div className="flex flex-col justify-between rounded-[28px] bg-[#14171F] p-6 text-white lg:col-span-4">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">Tonase Bulan Berjalan</span>
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/10 text-sky-300">
                <Scale className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>
            <p className="tabular-data mt-2 text-4xl font-bold tracking-tight text-white">
              {formatKg(kpi?.totalTonnageThisMonthKg ?? 0, 1)}
            </p>
            <p className="tabular-data mt-1 text-xs text-slate-400">
              {kpi?.completedOrdersThisMonth ?? 0} order selesai bulan ini
            </p>
          </div>

          <div className="mt-6 space-y-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Antrean Butuh Tindakan
            </p>
            <Link
              to="/admin/payouts"
              className="flex items-center justify-between rounded-2xl bg-white/10 px-4 py-3 text-sm transition-colors hover:bg-white/15"
            >
              <span className="inline-flex items-center gap-2.5 font-medium">
                <Banknote className="h-4 w-4 text-amber-300" aria-hidden="true" />
                <span>Payout Pending</span>
              </span>
              <span className="tabular-data inline-flex items-center gap-1 font-bold">
                {kpi?.pendingPayoutsCount ?? 0}
                <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              </span>
            </Link>

            <Link
              to="/admin/rewards"
              className="flex items-center justify-between rounded-2xl bg-white/10 px-4 py-3 text-sm transition-colors hover:bg-white/15"
            >
              <span className="inline-flex items-center gap-2.5 font-medium">
                <Gift className="h-4 w-4 text-[#A78BFA]" aria-hidden="true" />
                <span>Klaim Reward Pending</span>
              </span>
              <span className="tabular-data inline-flex items-center gap-1 font-bold">
                {kpi?.pendingRedemptionsCount ?? 0}
                <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              </span>
            </Link>

            <Link
              to="/admin/dispatch"
              className="flex items-center justify-between rounded-2xl bg-primary px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
            >
              <span>Buka Smart Dispatch Board</span>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>

      {/* Bento Grid Row 2: Mode Breakdown (4 cols) + Top Occupancy Drop-Points (8 cols) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="rounded-[28px] lg:col-span-4">
          <CardHeader>
            <CardTitle>Rasio Mode Penyetoran</CardTitle>
            <CardDescription>Perbandingan Jemput Rumah vs Setor Mandiri.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="h-[210px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data?.modeBreakdown ?? []}
                    dataKey="total"
                    nameKey="label"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={82}
                    stroke="#FFFFFF"
                    strokeWidth={3}
                  >
                    {(data?.modeBreakdown ?? []).map((entry, idx) => (
                      <Cell key={entry.mode} fill={MODE_SERIES_COLORS[idx % MODE_SERIES_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E3E0D8',
                      borderRadius: '14px',
                      fontSize: '12px',
                      fontFamily: 'JetBrains Mono',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2 border-t border-border pt-3 text-xs">
              {(data?.modeBreakdown ?? []).map((m, idx) => (
                <div key={m.mode} className="flex items-center justify-between">
                  <span className="flex items-center gap-2 font-medium text-foreground">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: MODE_SERIES_COLORS[idx % MODE_SERIES_COLORS.length] }}
                    />
                    {m.label}
                  </span>
                  <span className="tabular-data text-muted-foreground">
                    {m.total} ({m.percentage}%)
                  </span>
                </div>
              ))}
              <p className="tabular-data pt-1 text-right text-[11px] text-muted-foreground">
                Total: {totalModeOrders} order
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-[28px] lg:col-span-8">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Okupansi Drop-Point Tertinggi (Bandung)</CardTitle>
              <CardDescription>Prioritaskan jadwal truk pengosongan untuk titik di atas 80%.</CardDescription>
            </div>
            <Button asChild variant="outline" size="sm" className="rounded-full">
              <Link to="/admin/drop-points">Catat Pengosongan</Link>
            </Button>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(data?.topDropPoints ?? []).slice(0, 6).map((dp) => (
              <div key={dp.id} className="rounded-2xl border border-border bg-muted/40 p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-foreground">{dp.name}</span>
                  {dp.occupancyPercent >= 80 && <Badge variant="danger">Kritis</Badge>}
                </div>
                <CapacityProgressBar
                  currentLoadKg={dp.currentLoadKg}
                  maxCapacityKg={dp.maxCapacityKg}
                  occupancyPercent={dp.occupancyPercent}
                  capacityStatus={dp.capacityStatus}
                />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Bento Grid Row 3: Collector Activity (6 cols) + Secure CSV Export (6 cols) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="rounded-[28px] lg:col-span-6">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Truck className="h-4 w-4 text-primary" aria-hidden="true" />
              <CardTitle>Produktivitas Kurir Lapangan</CardTitle>
            </div>
            <CardDescription>Akumulasi order selesai dan tonase tertimbang per kurir.</CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-border/70">
            {(data?.collectorActivity ?? []).map((c) => (
              <div key={c.collectorId} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <p className="font-semibold text-foreground">{c.fullName}</p>
                  <p className="tabular-data text-xs text-muted-foreground">
                    {c.completedOrders} order selesai
                  </p>
                </div>
                <span className="tabular-data rounded-full bg-muted px-3 py-1 text-xs font-bold text-foreground">
                  {formatKg(c.totalWeightKg, 1)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="rounded-[28px] lg:col-span-6">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Download className="h-4 w-4 text-primary" aria-hidden="true" />
              <CardTitle>Ekspor Laporan Transaksi (CSV)</CardTitle>
            </div>
            <CardDescription>
              UTF-8 BOM + sanitasi formula otomatis (OWASP CWE-1236) siap buka di Excel &amp; Sheets.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="csv-start" className="text-xs">
                  Dari Tanggal
                </Label>
                <Input
                  id="csv-start"
                  type="date"
                  className="tabular-data"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="csv-end" className="text-xs">
                  Sampai Tanggal
                </Label>
                <Input
                  id="csv-end"
                  type="date"
                  className="tabular-data"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <select
                value={exportStatus}
                onChange={(e) => setExportStatus(e.target.value)}
                aria-label="Filter status CSV"
                className="h-10 rounded-xl border border-input bg-card px-3 text-xs text-foreground"
              >
                <option value="COMPLETED">Status: COMPLETED</option>
                <option value="PENDING">Status: PENDING</option>
                <option value="CANCELLED">Status: CANCELLED</option>
              </select>
              <select
                value={exportMode}
                onChange={(e) => setExportMode(e.target.value)}
                aria-label="Filter mode CSV"
                className="h-10 rounded-xl border border-input bg-card px-3 text-xs text-foreground"
              >
                <option value="">Semua Mode</option>
                <option value="PICKUP">PICKUP</option>
                <option value="SELF_DROPOFF">SELF_DROPOFF</option>
              </select>
            </div>

            <Button
              variant="default"
              size="lg"
              className="w-full rounded-full"
              disabled={exporting}
              onClick={() => void handleExportCsv()}
            >
              {exporting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Unduh Laporan CSV</span>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
