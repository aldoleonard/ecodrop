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
import { DatePicker } from '@/components/ui/date-picker';
import { Label } from '@/components/ui/label';
import { SelectDropdown } from '@/components/ui/select-dropdown';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { cn, formatKg } from '@/lib/utils';
import { useRealtimeStore } from '@/stores/realtime.store';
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
  { value: 'COMPLETED', label: 'Status: Selesai' },
  { value: 'PENDING', label: 'Status: Menunggu' },
  { value: 'CANCELLED', label: 'Status: Dibatalkan' },
];

const CSV_MODE_OPTIONS = [
  { value: '', label: 'Semua Mode' },
  { value: 'PICKUP', label: 'Jemput Rumah' },
  { value: 'SELF_DROPOFF', label: 'Setor Mandiri' },
];

export function AdminAnalyticsPage() {
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [months, setMonths] = useState(6);
  const lastOrderEventAt = useRealtimeStore((s) => s.lastOrderEventAt);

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
  }, [loadAnalytics, lastOrderEventAt]);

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
      <div className="space-y-6" aria-busy="true">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="space-y-2">
            <Skeleton className="h-4 w-44 rounded-full" />
            <Skeleton className="h-9 w-72 rounded-full" />
          </div>
          <div className="grid grid-cols-2 gap-4 sm:flex sm:gap-8">
            <Skeleton className="h-12 w-28 rounded-2xl" />
            <Skeleton className="h-12 w-28 rounded-2xl" />
            <Skeleton className="h-12 w-24 rounded-2xl" />
            <Skeleton className="h-12 w-24 rounded-2xl" />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Skeleton className="h-[420px] rounded-[30px] lg:col-span-8" />
          <Skeleton className="h-[420px] rounded-[30px] lg:col-span-4" />
        </div>
      </div>
    );
  }

  const kpi = data?.kpi;
  const maxCollectorKg = Math.max(...(data?.collectorActivity ?? []).map((c) => c.totalWeightKg), 1);

  return (
    <div className="space-y-6">
      {/* Editorial Top Summary Row */}
      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-sm font-medium text-muted-foreground">
            Pusat kendali · Kota Bandung
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground sm:text-[32px]">
            Ringkasan Operasional
          </h1>
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-3 border-t border-border/80 pt-4 sm:flex sm:flex-wrap sm:items-center sm:gap-x-8 lg:border-t-0 lg:pt-0">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Tonase kumulatif</p>
            <p className="tabular-data mt-0.5 font-display text-xl font-bold text-foreground sm:text-2xl">
              {formatKg(kpi?.totalTonnageAllTimeKg ?? 0, 1)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">CO₂e dicegah</p>
            <p className="tabular-data mt-0.5 font-display text-xl font-bold text-[#155E63] sm:text-2xl">
              {(kpi?.totalCo2PreventedKg ?? 0).toFixed(1)} kg
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Order aktif</p>
            <p className="tabular-data mt-0.5 font-display text-xl font-bold text-foreground sm:text-2xl">
              {kpi?.activeOrdersCount ?? 0}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Titik kritis (≥80%)</p>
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

      {/* Bento Row 1: Recharts Monthly Tonnage (8 cols) + Deep Charcoal Anchor Card (4 cols) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="flex flex-col lg:col-span-8">
          <CardHeader className="flex flex-col gap-3 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Tonase Terkumpul per Kategori ({months} Bulan)</CardTitle>
              <CardDescription>
                Arahkan kursor ke grafik untuk rincian; klik kategori untuk menyaring tren.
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
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {m}B
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="flex-1">
            <MonthlyTonnagePillChart
              data={data?.monthlyTonnageTrend ?? []}
              categoryNames={data?.categoryNames ?? []}
            />
          </CardContent>
        </Card>

        {/* Single Dark Anchor Card (Deep Charcoal #18181B with circular contour arcs) */}
        <div className="ios-card dark-surface relative flex flex-col justify-between gap-6 overflow-hidden border border-[#27272A] bg-primary p-6 text-white lg:col-span-4">
          <svg
            aria-hidden="true"
            viewBox="0 0 420 340"
            fill="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
            preserveAspectRatio="xMaxYMax slice"
          >
            <circle cx="380" cy="310" r="105" stroke="#27272A" strokeWidth="1" />
            <circle cx="380" cy="310" r="170" stroke="#232327" strokeWidth="1" />
            <circle cx="380" cy="310" r="240" stroke="#1F1F23" strokeWidth="1" />
          </svg>

          <div className="relative z-10">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#A1A1AA]">Tonase bulan berjalan</p>
                <p className="tabular-data mt-1.5 font-display text-4xl font-bold tracking-tight text-white">
                  {formatKg(kpi?.totalTonnageThisMonthKg ?? 0, 1)}
                </p>
                <p className="tabular-data mt-1 text-xs text-[#A1A1AA]">
                  {kpi?.completedOrdersThisMonth ?? 0} order selesai bulan ini
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#2E2E33] bg-[#222226] text-[#E4E4E7]">
                <Scale className="h-[18px] w-[18px]" aria-hidden="true" />
              </span>
            </div>
          </div>

          <div className="relative z-10 space-y-2.5">
            <p className="text-xs font-medium text-[#A1A1AA]">Antrean perlu tindakan</p>
            <Link
              to="/admin/payouts"
              className="ios-subcard flex items-center justify-between border border-[#27272A] bg-[#202024] px-4 py-3 text-sm transition-colors hover:bg-[#27272A]"
            >
              <span className="inline-flex items-center gap-2.5 font-medium text-white">
                <Banknote className="h-4 w-4 text-[#E4E4E7]" aria-hidden="true" />
                <span>Payout pending</span>
              </span>
              <span className="tabular-data inline-flex items-center gap-1 font-bold text-white">
                {kpi?.pendingPayoutsCount ?? 0}
                <ArrowUpRight className="h-3.5 w-3.5 text-[#A1A1AA]" aria-hidden="true" />
              </span>
            </Link>

            <Link
              to="/admin/rewards"
              className="ios-subcard flex items-center justify-between border border-[#27272A] bg-[#202024] px-4 py-3 text-sm transition-colors hover:bg-[#27272A]"
            >
              <span className="inline-flex items-center gap-2.5 font-medium text-white">
                <Gift className="h-4 w-4 text-[#E4E4E7]" aria-hidden="true" />
                <span>Klaim reward pending</span>
              </span>
              <span className="tabular-data inline-flex items-center gap-1 font-bold text-white">
                {kpi?.pendingRedemptionsCount ?? 0}
                <ArrowUpRight className="h-3.5 w-3.5 text-[#A1A1AA]" aria-hidden="true" />
              </span>
            </Link>

            <Button
              asChild
              size="default"
              className="mt-1 min-h-[48px] w-full justify-between rounded-full bg-white px-5 text-foreground hover:bg-white/90"
            >
              <Link to="/admin/dispatch">
                <span>Buka Smart Dispatch Board</span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      </div>

      {/* Bento Row 2: Recharts Donut Mode Ratio (4 cols) + Top Occupancy Drop-Points (8 cols) */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
        <Card className="flex flex-col md:col-span-5 lg:col-span-4">
          <CardHeader className="pb-4">
            <CardTitle>Rasio Mode Penyetoran</CardTitle>
            <CardDescription>Perbandingan Jemput Rumah vs Setor Mandiri.</CardDescription>
          </CardHeader>
          <CardContent>
            <ModeRatioRadialChart items={data?.modeBreakdown ?? []} />
          </CardContent>
        </Card>

        <Card className="flex flex-col md:col-span-7 lg:col-span-8">
          <CardHeader className="flex flex-col gap-3 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Okupansi Drop-Point Tertinggi (Bandung)</CardTitle>
              <CardDescription>Prioritaskan jadwal truk pengosongan untuk titik di atas 80%.</CardDescription>
            </div>
            <Button asChild variant="outline" size="sm" className="shrink-0 rounded-full">
              <Link to="/admin/drop-points">Catat Pengosongan</Link>
            </Button>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(data?.topDropPoints ?? []).slice(0, 6).map((dp) => (
              <div key={dp.id} className="ios-subcard border border-border bg-muted/45 p-4">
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
        <Card className="flex flex-col md:col-span-6">
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>Produktivitas Kurir Lapangan</CardTitle>
                <CardDescription>Akumulasi order selesai dan tonase tertimbang per kurir.</CardDescription>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-foreground">
                <Truck className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {(data?.collectorActivity ?? []).length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                Belum ada data aktivitas kurir.
              </p>
            ) : (
              (data?.collectorActivity ?? []).map((c, idx) => {
                const barPct = Math.max((c.totalWeightKg / maxCollectorKg) * 100, 6);
                return (
                  <div key={c.collectorId} className="ios-subcard space-y-2 bg-muted/45 p-3.5">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <div className="flex items-center gap-2.5">
                        <span className="tabular-data flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                          {idx + 1}
                        </span>
                        <div>
                          <span className="font-semibold text-foreground">{c.fullName}</span>
                          <span className="tabular-data ml-2 text-xs text-muted-foreground">
                            {c.completedOrders} order
                          </span>
                        </div>
                      </div>
                      <span className="tabular-data font-display font-bold text-foreground">
                        {formatKg(c.totalWeightKg, 1)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-border/80">
                      <div
                        className="h-full rounded-full bg-[#155E63] transition-[width] duration-300"
                        style={{ width: `${barPct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card className="flex flex-col md:col-span-6">
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle>Ekspor Laporan Transaksi (CSV)</CardTitle>
                <CardDescription>
                  UTF-8 BOM + sanitasi formula otomatis (OWASP CWE-1236) siap buka di Excel &amp; Sheets.
                </CardDescription>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E9F4F4] text-[#155E63]">
                <Download className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="csv-start" className="text-xs">
                  Dari Tanggal
                </Label>
                <DatePicker
                  id="csv-start"
                  value={startDate}
                  onChange={setStartDate}
                  placeholder="Semua tanggal"
                  clearable
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="csv-end" className="text-xs">
                  Sampai Tanggal
                </Label>
                <DatePicker
                  id="csv-end"
                  value={endDate}
                  onChange={setEndDate}
                  placeholder="Semua tanggal"
                  clearable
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
              size="default"
              className="min-h-[48px] w-full rounded-full"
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
