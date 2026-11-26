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
import { toast } from 'sonner';
import { ModeRatioRadialChart, MonthlyTonnagePillChart } from '@/components/analytics/BentoCharts';
import { CapacityProgressBar } from '@/components/shared/CapacityProgressBar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SelectDropdown } from '@/components/ui/select-dropdown';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { cn, formatKg } from '@/lib/utils';
import { ApiSuccessResponse } from '@/types/auth';
import { CapacityStatus } from '@/types/spatial';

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

const CSV_STATUS_OPTIONS = [
  { value: 'COMPLETED', label: 'Status: COMPLETED' },
  { value: 'PENDING', label: 'Status: PENDING' },
  { value: 'CANCELLED', label: 'Status: CANCELLED' },
];

const CSV_MODE_OPTIONS = [
  { value: '', label: 'Semua Mode' },
  { value: 'PICKUP', label: 'Jemput Rumah (PICKUP)' },
  { value: 'SELF_DROPOFF', label: 'Setor Mandiri (SELF_DROPOFF)' },
];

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
        <Skeleton className="h-20 rounded-[28px]" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Skeleton className="h-80 rounded-[28px] lg:col-span-8" />
          <Skeleton className="h-80 rounded-[28px] lg:col-span-4" />
        </div>
      </div>
    );
  }

  const kpi = data?.kpi;
  const maxCollectorKg = Math.max(...(data?.collectorActivity ?? []).map((c) => c.totalWeightKg), 1);

  return (
    <div className="space-y-6">
      {/* Editorial Top Summary Row (Responsive: stack -> 2x2 grid -> inline strip) */}
      <div className="flex flex-col justify-between gap-5 pt-1 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Command Center • Kota Bandung
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground sm:text-4xl">
            Ringkasan Operasional
          </h1>
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-3 sm:flex sm:flex-wrap sm:items-center sm:gap-x-8">
          <div>
            <p className="text-xs text-muted-foreground">Tonase Kumulatif</p>
            <p className="tabular-data mt-0.5 font-display text-xl font-bold text-foreground sm:text-2xl">
              {formatKg(kpi?.totalTonnageAllTimeKg ?? 0, 1)}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">CO₂e Dicegah</p>
            <p className="tabular-data mt-0.5 font-display text-xl font-bold text-[#0D6E8A] sm:text-2xl">
              {(kpi?.totalCo2PreventedKg ?? 0).toFixed(1)} kg
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Order Aktif</p>
            <p className="tabular-data mt-0.5 font-display text-xl font-bold text-primary sm:text-2xl">
              {kpi?.activeOrdersCount ?? 0}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Titik Kritis (≥80%)</p>
            <p
              className={cn(
                'tabular-data mt-0.5 font-display text-xl font-bold sm:text-2xl',
                (kpi?.criticalDropPointsCount ?? 0) > 0 ? 'text-destructive' : 'text-foreground'
              )}
            >
              {kpi?.criticalDropPointsCount ?? 0}
            </p>
          </div>
        </div>
      </div>

      {/* Bento Row 1: Bespoke Pill-Bar Chart (8 cols) + Deep Ink Anchor Card (4 cols) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Tonase Terkumpul per Kategori ({months} Bulan)</CardTitle>
              <CardDescription>
                Ketuk atau arahkan kursor ke batang untuk rincian; klik kategori untuk menyaring.
              </CardDescription>
            </div>
            <div className="inline-flex self-start rounded-full border border-border bg-muted p-1">
              {[3, 6, 12].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMonths(m)}
                  className={cn(
                    'tabular-data rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors',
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
            <MonthlyTonnagePillChart
              data={data?.monthlyTonnageTrend ?? []}
              categoryNames={data?.categoryNames ?? []}
            />
          </CardContent>
        </Card>

        {/* Single Dark Anchor Card (Deep Ink #111318) */}
        <div className="flex flex-col justify-between rounded-[28px] bg-secondary p-6 text-white lg:col-span-4">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-white/60">Tonase Bulan Berjalan</span>
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white">
                <Scale className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="tabular-data mt-2 font-display text-4xl font-bold tracking-tight text-white">
              {formatKg(kpi?.totalTonnageThisMonthKg ?? 0, 1)}
            </p>
            <p className="tabular-data mt-1 text-xs text-white/60">
              {kpi?.completedOrdersThisMonth ?? 0} order selesai bulan ini
            </p>
          </div>

          <div className="mt-6 space-y-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-white/50">
              Antrean Butuh Tindakan
            </p>
            <Link
              to="/admin/payouts"
              className="flex items-center justify-between rounded-[20px] bg-white/10 px-4 py-3 text-sm transition-colors hover:bg-white/15"
            >
              <span className="inline-flex items-center gap-2.5 font-medium">
                <Banknote className="h-4 w-4 text-[#D4D4D8]" aria-hidden="true" />
                <span>Payout Pending</span>
              </span>
              <span className="tabular-data inline-flex items-center gap-1 font-bold">
                {kpi?.pendingPayoutsCount ?? 0}
                <ArrowUpRight className="h-3.5 w-3.5 text-[#A1A1AA]" aria-hidden="true" />
              </span>
            </Link>

            <Link
              to="/admin/rewards"
              className="flex items-center justify-between rounded-[20px] bg-white/10 px-4 py-3 text-sm transition-colors hover:bg-white/15"
            >
              <span className="inline-flex items-center gap-2.5 font-medium">
                <Gift className="h-4 w-4 text-[#D4D4D8]" aria-hidden="true" />
                <span>Klaim Reward Pending</span>
              </span>
              <span className="tabular-data inline-flex items-center gap-1 font-bold">
                {kpi?.pendingRedemptionsCount ?? 0}
                <ArrowUpRight className="h-3.5 w-3.5 text-[#A1A1AA]" aria-hidden="true" />
              </span>
            </Link>

            <Button asChild variant="primary" size="lg" className="mt-1 w-full justify-between">
              <Link to="/admin/dispatch">
                <span>Buka Smart Dispatch Board</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      </div>

      {/* Bento Row 2: Bespoke Radial Mode Ratio (4 cols) + Top Occupancy Drop-Points (8 cols) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
        <Card className="md:col-span-5 lg:col-span-4">
          <CardHeader>
            <CardTitle>Rasio Mode Penyetoran</CardTitle>
            <CardDescription>Perbandingan Jemput Rumah vs Setor Mandiri.</CardDescription>
          </CardHeader>
          <CardContent>
            <ModeRatioRadialChart items={data?.modeBreakdown ?? []} />
          </CardContent>
        </Card>

        <Card className="md:col-span-7 lg:col-span-8">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Okupansi Drop-Point Tertinggi (Bandung)</CardTitle>
              <CardDescription>Prioritaskan jadwal truk pengosongan untuk titik di atas 80%.</CardDescription>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link to="/admin/drop-points">Catat Pengosongan</Link>
            </Button>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(data?.topDropPoints ?? []).slice(0, 6).map((dp) => (
              <div key={dp.id} className="rounded-[20px] border border-border bg-muted/45 p-4">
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

      {/* Bento Row 3: Collector Activity (6 cols) + Secure CSV Export (6 cols) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
        <Card className="md:col-span-6">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Truck className="h-4 w-4 text-primary" aria-hidden="true" />
              <CardTitle>Produktivitas Kurir Lapangan</CardTitle>
            </div>
            <CardDescription>Akumulasi order selesai dan tonase tertimbang per kurir.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {(data?.collectorActivity ?? []).map((c) => {
              const barPct = Math.max((c.totalWeightKg / maxCollectorKg) * 100, 6);
              return (
                <div key={c.collectorId} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <div>
                      <span className="font-semibold text-foreground">{c.fullName}</span>
                      <span className="tabular-data ml-2 text-xs text-muted-foreground">
                        {c.completedOrders} order
                      </span>
                    </div>
                    <span className="tabular-data font-semibold text-foreground">
                      {formatKg(c.totalWeightKg, 1)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-secondary transition-[width] duration-300"
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card className="md:col-span-6">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Download className="h-4 w-4 text-primary" aria-hidden="true" />
              <CardTitle>Ekspor Laporan Transaksi (CSV)</CardTitle>
            </div>
            <CardDescription>
              UTF-8 BOM + sanitasi formula otomatis (OWASP CWE-1236) siap buka di Excel &amp; Sheets.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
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
              <div className="space-y-1.5">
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

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <SelectDropdown
                value={exportStatus}
                onChange={setExportStatus}
                options={CSV_STATUS_OPTIONS}
                ariaLabel="Filter status CSV"
                shape="field"
                className="w-full"
              />
              <SelectDropdown
                value={exportMode}
                onChange={setExportMode}
                options={CSV_MODE_OPTIONS}
                ariaLabel="Filter mode CSV"
                shape="field"
                className="w-full"
              />
            </div>

            <Button
              variant="default"
              size="lg"
              className="w-full"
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
