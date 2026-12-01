import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Banknote,
  ClipboardList,
  Download,
  Gift,
  Leaf,
  Loader2,
  Route,
  Scale,
  Truck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { ModeRatioRadialChart, MonthlyTonnagePillChart } from '@/components/analytics/BentoCharts';
import { PublicProfileModal } from '@/components/gamification/PublicProfileModal';
import { CapacityProgressBar } from '@/components/shared/CapacityProgressBar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DatePicker } from '@/components/ui/date-picker';
import { Label } from '@/components/ui/label';
import { Modal, ModalCloseButton } from '@/components/ui/modal';
import { SelectDropdown } from '@/components/ui/select-dropdown';
import { Skeleton } from '@/components/ui/skeleton';
import { api, getApiErrorMessage } from '@/lib/api';
import { cn, formatKg } from '@/lib/utils';
import { useRealtimeStore } from '@/stores/realtime.store';
import { ApiSuccessResponse } from '@/types/auth';
import { PublicUserProfileDto } from '@/types/order';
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

  const [exportOpen, setExportOpen] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [exportStatus, setExportStatus] = useState('COMPLETED');
  const [exportMode, setExportMode] = useState('');
  const [exporting, setExporting] = useState(false);

  const [selectedProfile, setSelectedProfile] = useState<PublicUserProfileDto | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  async function openPublicProfile(userId: string) {
    setProfileLoading(true);
    setSelectedProfile(null);
    try {
      const res = await api.get<ApiSuccessResponse<PublicUserProfileDto>>(
        `/users/${userId}/public-profile`
      );
      setSelectedProfile(res.data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal memuat profil kurir'));
    } finally {
      setProfileLoading(false);
    }
  }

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
      setExportOpen(false);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Gagal mengekspor laporan CSV'));
    } finally {
      setExporting(false);
    }
  }

  if (loading && !data) {
    return (
      <div className="space-y-6" aria-busy="true">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="space-y-2">
            <Skeleton className="h-3.5 w-44 rounded-full" />
            <Skeleton className="h-9 w-72 rounded-full" />
          </div>
          <div className="flex gap-2.5">
            <Skeleton className="h-10 w-32 rounded-full" />
            <Skeleton className="h-10 w-44 rounded-full" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="ios-subcard h-24 w-full" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <Skeleton className="ios-card h-[440px] lg:col-span-8" />
          <div className="flex flex-col gap-4 lg:col-span-4">
            <Skeleton className="ios-card h-56" />
            <Skeleton className="ios-card h-48" />
          </div>
        </div>
      </div>
    );
  }

  const kpi = data?.kpi;
  const maxCollectorKg = Math.max(...(data?.collectorActivity ?? []).map((c) => c.totalWeightKg), 1);
  const hasCriticalHubs = (kpi?.criticalDropPointsCount ?? 0) > 0;
  const totalPendingVerifications = (kpi?.pendingPayoutsCount ?? 0) + (kpi?.pendingRedemptionsCount ?? 0);

  return (
    <div className="space-y-6">
      {/* Editorial Command Header (CSV Export tucked cleanly into on-demand modal) */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-bold text-primary">Pusat Kendali · Kota Bandung</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-foreground sm:text-[32px]">
            Ringkasan Operasional
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="tonal"
            size="default"
            onClick={() => setExportOpen(true)}
            className="flex-1 sm:flex-none"
          >
            <Download className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Ekspor CSV</span>
          </Button>
          <Button asChild size="default" className="flex-1 sm:flex-none">
            <Link to="/admin/dispatch">
              <Route className="h-4 w-4" aria-hidden="true" />
              <span>Buka Dispatch</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* Section 1: 4 Standalone Executive Summary Cards (zero outer wrapper card) */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="ios-card flex flex-col justify-between gap-2.5 bg-surface-low p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-muted-foreground">Tonase kumulatif</span>
            <Scale className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          </div>
          <div>
            <p className="tabular-data font-display text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">
              {formatKg(kpi?.totalTonnageAllTimeKg ?? 0, 1)}
            </p>
            <p className="tabular-data mt-0.5 text-xs text-muted-foreground">
              Bulan ini {formatKg(kpi?.totalTonnageThisMonthKg ?? 0, 1)}
            </p>
          </div>
        </div>

        <div className="ios-card flex flex-col justify-between gap-2.5 bg-surface-low p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-muted-foreground">CO₂e dicegah</span>
            <Leaf className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          </div>
          <div>
            <p className="tabular-data font-display text-xl font-extrabold tracking-tight text-primary sm:text-2xl">
              {(kpi?.totalCo2PreventedKg ?? 0).toFixed(1)} kg
            </p>
            <p className="tabular-data mt-0.5 text-xs text-muted-foreground">
              {kpi?.completedOrdersThisMonth ?? 0} order selesai bulan ini
            </p>
          </div>
        </div>

        <Link
          to="/admin/dispatch"
          className="ios-card group flex flex-col justify-between gap-2.5 bg-surface-low p-5 transition-colors hover:bg-primary-soft/80"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-muted-foreground">Order aktif</span>
            <ArrowUpRight
              className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary"
              aria-hidden="true"
            />
          </div>
          <div>
            <p className="tabular-data font-display text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">
              {kpi?.activeOrdersCount ?? 0}
            </p>
            <p className="mt-0.5 text-xs font-medium text-primary">Kelola di Dispatch</p>
          </div>
        </Link>

        <Link
          to={hasCriticalHubs ? '/admin/drop-points' : '/admin/payouts'}
          className={cn(
            'ios-card group flex flex-col justify-between gap-2.5 p-5 transition-colors',
            hasCriticalHubs
              ? 'bg-destructive-soft text-destructive-ink hover:opacity-95'
              : 'bg-surface-low hover:bg-primary-soft/80'
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className={cn(
                'text-xs font-semibold',
                hasCriticalHubs ? 'text-destructive-ink' : 'text-muted-foreground'
              )}
            >
              {hasCriticalHubs ? 'Titik kritis (≥80%)' : 'Antrean verifikasi'}
            </span>
            {hasCriticalHubs ? (
              <AlertTriangle className="h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
            ) : (
              <ArrowUpRight
                className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary"
                aria-hidden="true"
              />
            )}
          </div>
          <div>
            <p
              className={cn(
                'tabular-data font-display text-xl font-extrabold tracking-tight sm:text-2xl',
                hasCriticalHubs ? 'text-destructive' : 'text-foreground'
              )}
            >
              {hasCriticalHubs ? kpi?.criticalDropPointsCount ?? 0 : totalPendingVerifications}
            </p>
            <p
              className={cn(
                'mt-0.5 text-xs font-medium',
                hasCriticalHubs ? 'text-destructive-ink/85' : 'text-primary'
              )}
            >
              {hasCriticalHubs ? 'Perlu pengosongan hub' : 'Payout & klaim reward'}
            </p>
          </div>
        </Link>
      </div>

      {/* Section 2: Primary Telemetry Canvas (8 cols Chart + 4 cols Tactical Queue & Mode Donut) */}
      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
        {/* Left (8 cols): Flagship Monthly Tonnage Stacked Column / Area Canvas */}
        <Card className="flex flex-col lg:col-span-8">
          <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Tonase Terkumpul per Kategori ({months} Bulan)</CardTitle>
              <CardDescription className="mt-0.5">
                Arahkan kursor untuk rincian bulanan atau pilih kategori di bawah grafik.
              </CardDescription>
            </div>
            <div className="grid h-10 w-full grid-cols-3 rounded-full bg-card p-1 sm:inline-flex sm:w-auto">
              {[3, 6, 12].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMonths(m)}
                  className={cn(
                    'tabular-data inline-flex h-8 items-center justify-center rounded-full px-3.5 text-xs font-bold transition-colors',
                    months === m
                      ? 'bg-primary text-white'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {m}B
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col">
            <div className={cn('flex flex-1 flex-col transition-opacity duration-200', loading && 'opacity-60')}>
              <MonthlyTonnagePillChart
                data={data?.monthlyTonnageTrend ?? []}
                categoryNames={data?.categoryNames ?? []}
              />
            </div>
          </CardContent>
        </Card>

        {/* Right (4 cols): Stacked Tactical Action Sidebar (Botanical Green Queue + Compact SVG Donut) */}
        <div className="flex flex-col gap-4 lg:col-span-4">
          {/* Botanical Emerald Tactical Action Queue */}
          <div className="ios-card relative overflow-hidden bg-primary p-5 text-white">
            <svg
              aria-hidden="true"
              viewBox="0 0 240 240"
              fill="none"
              className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 select-none"
            >
              <circle cx="170" cy="70" r="130" fill="#13694A" />
              <circle cx="170" cy="70" r="88" stroke="#1E8A63" strokeWidth="12" />
            </svg>

            <div className="relative z-10 flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-secondary">Antrean Operasional</p>
                <h2 className="mt-0.5 font-display text-lg font-extrabold text-white">
                  Perlu Tindakan
                </h2>
              </div>
              <span className="tabular-data inline-flex h-8 min-w-[32px] items-center justify-center rounded-full bg-secondary px-2.5 font-display text-xs font-extrabold text-tertiary">
                {(kpi?.criticalDropPointsCount ?? 0) + totalPendingVerifications}
              </span>
            </div>

            <div className="relative z-10 mt-4 space-y-2">
              <Link
                to="/admin/drop-points"
                className="ios-chip flex items-center justify-between bg-card px-3.5 py-2.5 text-xs text-foreground transition-colors hover:bg-secondary hover:text-tertiary"
              >
                <span className="inline-flex items-center gap-2 font-bold">
                  <AlertTriangle
                    className={cn('h-3.5 w-3.5', hasCriticalHubs ? 'text-destructive' : 'text-primary')}
                    aria-hidden="true"
                  />
                  <span>Drop-Point kritis (≥80%)</span>
                </span>
                <span
                  className={cn(
                    'tabular-data inline-flex items-center gap-1 font-display text-sm font-extrabold',
                    hasCriticalHubs ? 'text-destructive' : 'text-primary'
                  )}
                >
                  {kpi?.criticalDropPointsCount ?? 0}
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </Link>

              <Link
                to="/admin/payouts"
                className="ios-chip flex items-center justify-between bg-card px-3.5 py-2.5 text-xs text-foreground transition-colors hover:bg-secondary hover:text-tertiary"
              >
                <span className="inline-flex items-center gap-2 font-bold">
                  <Banknote className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>Payout menunggu</span>
                </span>
                <span className="tabular-data inline-flex items-center gap-1 font-display text-sm font-extrabold text-primary">
                  {kpi?.pendingPayoutsCount ?? 0}
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </Link>

              <Link
                to="/admin/rewards"
                className="ios-chip flex items-center justify-between bg-card px-3.5 py-2.5 text-xs text-foreground transition-colors hover:bg-secondary hover:text-tertiary"
              >
                <span className="inline-flex items-center gap-2 font-bold">
                  <Gift className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>Klaim reward menunggu</span>
                </span>
                <span className="tabular-data inline-flex items-center gap-1 font-display text-sm font-extrabold text-primary">
                  {kpi?.pendingRedemptionsCount ?? 0}
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </Link>

              <Link
                to="/admin/dispatch"
                className="ios-chip flex items-center justify-between bg-card px-3.5 py-2.5 text-xs text-foreground transition-colors hover:bg-secondary hover:text-tertiary"
              >
                <span className="inline-flex items-center gap-2 font-bold">
                  <ClipboardList className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>Order sedang berjalan</span>
                </span>
                <span className="tabular-data inline-flex items-center gap-1 font-display text-sm font-extrabold text-foreground">
                  {kpi?.activeOrdersCount ?? 0}
                  <ArrowUpRight className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                </span>
              </Link>
            </div>
          </div>

          {/* Compact Mode Ratio Telemetry Card */}
          <Card className="flex flex-1 flex-col">
            <CardHeader className="pb-2.5">
              <CardTitle className="text-base">Rasio Mode Penyetoran</CardTitle>
              <CardDescription>Jemput Rumah vs Setor Mandiri.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col">
              <ModeRatioRadialChart items={data?.modeBreakdown ?? []} />
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Section 3: Network Capacity Matrix (7 cols) + Courier Fleet Ranking (5 cols) */}
      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
        <Card className="flex flex-col lg:col-span-7">
          <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Okupansi Drop-Point Bandung</CardTitle>
              <CardDescription className="mt-0.5">
                Urutan titik dengan beban tertinggi untuk prioritas pengosongan.
              </CardDescription>
            </div>
            <Button asChild variant="inverse" size="sm" className="w-full shrink-0 sm:w-auto">
              <Link to="/admin/drop-points">Catat Pengosongan</Link>
            </Button>
          </CardHeader>
          <CardContent className="grid flex-1 grid-cols-1 content-start gap-3.5 sm:grid-cols-2">
            {(data?.topDropPoints ?? []).slice(0, 6).map((dp) => (
              <div key={dp.id} className="ios-subcard flex flex-col justify-between gap-2.5 bg-card p-4">
                <div className="flex min-h-[26px] items-center justify-between gap-2">
                  <span className="truncate text-sm font-bold text-foreground">{dp.name}</span>
                  {dp.occupancyPercent >= 80 && (
                    <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full bg-destructive-soft px-3 py-1 text-xs font-medium text-destructive-ink">
                      Kritis
                    </span>
                  )}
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

        <Card className="flex flex-col lg:col-span-5">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <CardTitle>Produktivitas Armada Kurir</CardTitle>
                <CardDescription className="mt-0.5">
                  Akumulasi order selesai dan tonase tertimbang.
                </CardDescription>
              </div>
              <span className="ios-chip flex h-10 w-10 shrink-0 items-center justify-center bg-primary-soft text-primary">
                <Truck className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col gap-3.5">
            {(data?.collectorActivity ?? []).length === 0 ? (
              <div className="ios-subcard bg-card p-6 text-center text-xs text-muted-foreground">
                Belum ada data aktivitas kurir.
              </div>
            ) : (
              (data?.collectorActivity ?? []).map((c, idx) => {
                const barPct = Math.max((c.totalWeightKg / maxCollectorKg) * 100, 6);
                return (
                  <button
                    key={c.collectorId}
                    type="button"
                    onClick={() => void openPublicProfile(c.collectorId)}
                    title="Lihat profil & radar performa kurir"
                    className="ios-subcard flex w-full flex-1 flex-col justify-center gap-2.5 bg-card p-4 text-left transition-colors hover:bg-primary-soft/75"
                  >
                    <div className="flex w-full items-center justify-between gap-2 text-sm">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={cn(
                            'tabular-data flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold',
                            idx === 0
                              ? 'bg-primary text-white'
                              : 'bg-secondary text-tertiary'
                          )}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-bold text-foreground">{c.fullName}</p>
                          <p className="tabular-data text-xs text-muted-foreground">
                            {c.completedOrders} order selesai
                          </p>
                        </div>
                      </div>
                      <span className="tabular-data shrink-0 font-display text-base font-extrabold text-primary">
                        {formatKg(c.totalWeightKg, 1)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-low">
                      <div
                        className="h-full rounded-full bg-primary transition-[width] duration-300"
                        style={{ width: `${barPct}%` }}
                      />
                    </div>
                  </button>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      {/* On-Demand CSV Export Modal */}
      <Modal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        canClose={!exporting}
        ariaLabel="Ekspor Laporan Transaksi CSV"
        className="max-w-lg"
        header={
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-extrabold text-foreground">
                Ekspor Laporan Transaksi (CSV)
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Format UTF-8 siap buka di Excel dan Google Sheets.
              </p>
            </div>
            <ModalCloseButton disabled={exporting} onClick={() => setExportOpen(false)} ariaLabel="Tutup ekspor CSV" />
          </div>
        }
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="tonal"
              size="default"
              disabled={exporting}
              onClick={() => setExportOpen(false)}
              className="w-full sm:w-auto"
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="default"
              size="default"
              disabled={exporting}
              onClick={() => void handleExportCsv()}
              className="w-full sm:w-auto"
            >
              {exporting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Unduh Laporan CSV</span>
            </Button>
          </div>
        }
      >
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="csv-start">Dari Tanggal</Label>
              <DatePicker
                id="csv-start"
                value={startDate}
                onChange={setStartDate}
                placeholder="Semua tanggal"
                clearable
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="csv-end">Sampai Tanggal</Label>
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
            <div className="space-y-1.5">
              <Label>Status Order</Label>
              <SelectDropdown
                value={exportStatus}
                onChange={setExportStatus}
                options={CSV_STATUS_OPTIONS}
                ariaLabel="Filter status CSV"
                shape="field"
                className="w-full"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Mode Layanan</Label>
              <SelectDropdown
                value={exportMode}
                onChange={setExportMode}
                options={CSV_MODE_OPTIONS}
                ariaLabel="Filter mode CSV"
                shape="field"
                className="w-full"
              />
            </div>
          </div>
        </div>
      </Modal>

      {/* Courier Radar & Public Profile Modal */}
      <PublicProfileModal
        profile={selectedProfile}
        loading={profileLoading}
        onClose={() => {
          setSelectedProfile(null);
          setProfileLoading(false);
        }}
      />
    </div>
  );
}
