import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  ClipboardList,
  Download,
  Gift,
  Leaf,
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
import { formatKg } from '@/lib/utils';
import { ApiSuccessResponse } from '@/types/auth';
import { CapacityStatus } from '@/types/spatial';

// Non-green, non-terracotta palette verified >= 3:1 against #FFFFFF (DESIGN_SYSTEM.md §6.2)
const CATEGORY_SERIES_COLORS = ['#0C4A6E', '#A16207', '#6D28D9', '#0284C7', '#BE123C', '#334155'];
const MODE_SERIES_COLORS = ['#0C4A6E', '#0284C7'];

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

  // CSV Export filters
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-32 rounded-2xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Skeleton className="h-80 rounded-2xl lg:col-span-8" />
          <Skeleton className="h-80 rounded-2xl lg:col-span-4" />
        </div>
      </div>
    );
  }

  const kpi = data?.kpi;
  const totalModeOrders = (data?.modeBreakdown ?? []).reduce((s, m) => s + m.total, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
            Admin Command Center &amp; Analitik
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Pemantauan tonase daur ulang, okupansi drop-point kritis, antrean operasional, dan ekspor laporan.
          </p>
        </div>

        <select
          value={months}
          onChange={(e) => setMonths(Number(e.target.value))}
          aria-label="Rentang bulan grafik"
          className="h-10 rounded-lg border border-input bg-card px-3 text-sm text-foreground"
        >
          <option value={3}>3 Bulan Terakhir</option>
          <option value={6}>6 Bulan Terakhir</option>
          <option value={12}>12 Bulan Terakhir</option>
        </select>
      </div>

      {/* KPI Bento Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Tonase Bulan Ini</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-primary">
                <Scale className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="tabular-data mt-2 text-2xl font-bold text-foreground">
              {formatKg(kpi?.totalTonnageThisMonthKg ?? 0, 1)}
            </p>
            <p className="tabular-data mt-1 text-xs text-muted-foreground">
              Total kumulatif: {formatKg(kpi?.totalTonnageAllTimeKg ?? 0, 1)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Total CO₂e Dicegah</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-50 text-[#0E7490]">
                <Leaf className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="tabular-data mt-2 text-2xl font-bold text-[#0E7490]">
              {(kpi?.totalCo2PreventedKg ?? 0).toFixed(1)} kg
            </p>
            <p className="mt-1 text-xs text-muted-foreground">dari seluruh order terverifikasi</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Order Aktif</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <ClipboardList className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="tabular-data mt-2 text-2xl font-bold text-foreground">
              {kpi?.activeOrdersCount ?? 0}
            </p>
            <Link
              to="/admin/dispatch"
              className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <span>Buka Smart Dispatch</span>
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>

        <Card className={(kpi?.criticalDropPointsCount ?? 0) > 0 ? 'border-rose-300' : undefined}>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">Drop-Point Kritis (≥80%)</span>
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                  (kpi?.criticalDropPointsCount ?? 0) > 0
                    ? 'bg-destructive-soft text-destructive-ink'
                    : 'bg-muted text-primary'
                }`}
              >
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="tabular-data mt-2 text-2xl font-bold text-foreground">
              {kpi?.criticalDropPointsCount ?? 0}
            </p>
            <Link
              to="/admin/drop-points"
              className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <span>Jadwalkan Pengosongan</span>
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Pending Fulfillment Quick Bar */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-yellow-100 text-[#854D0E]">
                <Banknote className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs text-muted-foreground">Pengajuan Payout Pending</p>
                <p className="tabular-data text-lg font-bold text-foreground">
                  {kpi?.pendingPayoutsCount ?? 0} pengajuan
                </p>
              </div>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link to="/admin/payouts">Verifikasi</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <Gift className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs text-muted-foreground">Klaim Reward Menunggu Fulfillment</p>
                <p className="tabular-data text-lg font-bold text-foreground">
                  {kpi?.pendingRedemptionsCount ?? 0} klaim
                </p>
              </div>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link to="/admin/rewards">Proses Klaim</Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader>
            <CardTitle>Tonase Terkumpul per Kategori Limbah ({months} Bulan Terakhir)</CardTitle>
            <CardDescription>
              Akumulasi berat aktual (kg) dari pesanan berstatus COMPLETED per bulan.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.monthlyTonnageTrend ?? []} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                  <CartesianGrid vertical={false} stroke="#E2E8F0" strokeDasharray="3 3" />
                  <XAxis
                    dataKey="month"
                    tick={{ fill: '#526075', fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#526075', fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                    axisLine={false}
                    tickLine={false}
                    unit=" kg"
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#DCE3EC',
                      borderRadius: '8px',
                      fontSize: '12px',
                      fontFamily: 'IBM Plex Mono',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  {(data?.categoryNames ?? []).map((catName, idx) => (
                    <Bar
                      key={catName}
                      dataKey={catName}
                      stackId="tonnage"
                      fill={CATEGORY_SERIES_COLORS[idx % CATEGORY_SERIES_COLORS.length]}
                      radius={idx === (data?.categoryNames.length ?? 1) - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Rasio Mode Pickup vs Self Drop-Off</CardTitle>
            <CardDescription>Distribusi total pesanan berdasarkan metode penyetoran.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data?.modeBreakdown ?? []}
                    dataKey="total"
                    nameKey="label"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={84}
                    stroke="#FFFFFF"
                    strokeWidth={2}
                  >
                    {(data?.modeBreakdown ?? []).map((entry, idx) => (
                      <Cell key={entry.mode} fill={MODE_SERIES_COLORS[idx % MODE_SERIES_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#DCE3EC',
                      borderRadius: '8px',
                      fontSize: '12px',
                      fontFamily: 'IBM Plex Mono',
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
      </div>

      {/* Bottom Row: Top Drop-Points + Collector Activity + CSV Export */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Drop-Point dengan Okupansi Tertinggi</CardTitle>
              <CardDescription>Prioritaskan pengangkutan truk untuk titik di atas 80%.</CardDescription>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link to="/admin/drop-points">Catat Pengosongan</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {(data?.topDropPoints ?? []).slice(0, 5).map((dp) => (
              <div key={dp.id} className="rounded-xl border border-border p-3.5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-foreground">{dp.name}</span>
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

        <div className="space-y-5 lg:col-span-5">
          {/* CSV Export Panel */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Download className="h-4 w-4 text-primary" aria-hidden="true" />
                <CardTitle>Ekspor Laporan Transaksi (CSV)</CardTitle>
              </div>
              <CardDescription>
                Dilengkapi UTF-8 BOM &amp; sanitasi formula anti CSV Injection (CWE-1236).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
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

              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={exportStatus}
                  onChange={(e) => setExportStatus(e.target.value)}
                  aria-label="Filter status CSV"
                  className="h-10 rounded-lg border border-input bg-card px-2.5 text-xs text-foreground"
                >
                  <option value="COMPLETED">Status: COMPLETED</option>
                  <option value="PENDING">Status: PENDING</option>
                  <option value="CANCELLED">Status: CANCELLED</option>
                </select>
                <select
                  value={exportMode}
                  onChange={(e) => setExportMode(e.target.value)}
                  aria-label="Filter mode CSV"
                  className="h-10 rounded-lg border border-input bg-card px-2.5 text-xs text-foreground"
                >
                  <option value="">Semua Mode</option>
                  <option value="PICKUP">PICKUP</option>
                  <option value="SELF_DROPOFF">SELF_DROPOFF</option>
                </select>
              </div>

              <Button
                variant="secondary"
                className="w-full"
                disabled={exporting}
                onClick={() => void handleExportCsv()}
              >
                {exporting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="h-4 w-4" aria-hidden="true" />
                )}
                <span>Ekspor CSV</span>
              </Button>
            </CardContent>
          </Card>

          {/* Collector Activity */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Truck className="h-4 w-4 text-primary" aria-hidden="true" />
                <CardTitle>Aktivitas Kurir</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="divide-y divide-border p-0">
              {(data?.collectorActivity ?? []).map((c) => (
                <div key={c.collectorId} className="flex items-center justify-between px-5 py-3 text-sm">
                  <div>
                    <p className="font-medium text-foreground">{c.fullName}</p>
                    <p className="tabular-data text-xs text-muted-foreground">
                      {c.completedOrders} order selesai
                    </p>
                  </div>
                  <span className="tabular-data font-semibold text-primary">
                    {formatKg(c.totalWeightKg, 1)}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
