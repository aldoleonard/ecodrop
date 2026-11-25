import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { AdminShell } from '@/components/layout/AdminShell';
import { CollectorShell } from '@/components/layout/CollectorShell';
import { UserShell } from '@/components/layout/UserShell';
import { LoginPage } from '@/pages/LoginPage';
import { ProfilePage } from '@/pages/ProfilePage';
import { RegisterPage } from '@/pages/RegisterPage';
import { RolePlaceholderPage } from '@/pages/RolePlaceholderPage';
import { getHomePathForRole, useAuthStore } from '@/stores/auth.store';

function RootRedirect() {
  const { user, isInitialized } = useAuthStore();
  if (!isInitialized) return null;
  return <Navigate to={user ? getHomePathForRole(user.role) : '/login'} replace />;
}

function GuestOnly({ children }: { children: React.ReactNode }) {
  const { user, isInitialized } = useAuthStore();
  if (!isInitialized) return null;
  if (user) return <Navigate to={getHomePathForRole(user.role)} replace />;
  return <>{children}</>;
}

export default function App() {
  const refreshSession = useAuthStore((s) => s.refreshSession);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  return (
    <BrowserRouter>
      <Toaster position="top-right" richColors={false} toastOptions={{ duration: 4500 }} />
      <Routes>
        <Route path="/" element={<RootRedirect />} />
        <Route
          path="/login"
          element={
            <GuestOnly>
              <LoginPage />
            </GuestOnly>
          }
        />
        <Route
          path="/register"
          element={
            <GuestOnly>
              <RegisterPage />
            </GuestOnly>
          }
        />

        {/* USER (Warga / Contributor) */}
        <Route element={<ProtectedRoute allowedRoles={['USER']} />}>
          <Route element={<UserShell />}>
            <Route
              path="/dashboard"
              element={
                <RolePlaceholderPage
                  title="Beranda Warga"
                  description="Ringkasan Eco-Wallet, dampak reduksi karbon, dan status pesanan aktif Anda."
                  targetPhase="Fase 2–4"
                  highlights={[
                    'Kartu saldo Eco-Points & ringkasan CO₂e',
                    'Order aktif dengan pembaruan status SSE real-time',
                    'Daftar drop-point terdekat berbasis jarak Haversine',
                    'Akses cepat form booking jemput & setor mandiri',
                  ]}
                />
              }
            />
            <Route
              path="/explore"
              element={
                <RolePlaceholderPage
                  title="Peta Drop-Point Interaktif"
                  description="Eksplorasi titik setor terdekat lengkap dengan indikator okupansi live."
                  targetPhase="Fase 2"
                  highlights={[
                    'Peta Leaflet CartoDB Positron dengan pin kapasitas',
                    'Pengurutan jarak otomatis menggunakan rumus Haversine',
                    'Filter kategori limbah & ketersediaan kapasitas',
                    'Detail Drawer kapasitas dan tombol cepat Setor ke Sini',
                  ]}
                />
              }
            />
            <Route
              path="/orders"
              element={
                <RolePlaceholderPage
                  title="Pesanan & Booking Setor"
                  description="Buat pesanan jemput rumah atau setor mandiri, lalu pantau riwayat statusnya."
                  targetPhase="Fase 3"
                  highlights={[
                    'Form booking mode PICKUP dan SELF_DROPOFF',
                    'Kalkulator estimasi poin & CO₂e instan',
                    'Timeline OrderStatusHistory & kode QR ECO-XXXX',
                    'Pembatalan mandiri khusus status PENDING',
                  ]}
                />
              }
            />
            <Route
              path="/wallet"
              element={
                <RolePlaceholderPage
                  title="Eco-Wallet, Reward & Payout"
                  description="Buku besar mutasi Eco-Points append-only, katalog reward, dan penarikan saldo simulasi."
                  targetPhase="Fase 4"
                  highlights={[
                    'Riwayat PointLedger (CREDIT, DEBIT, HOLD, REFUND)',
                    'Penukaran katalog reward atomik anti double-spend',
                    'Pengajuan Simulated Payout dengan mekanisme HOLD',
                    'Pembaruan saldo otomatis via Server-Sent Events',
                  ]}
                />
              }
            />
            <Route path="/profile" element={<ProfilePage />} />
          </Route>
        </Route>

        {/* COLLECTOR (Kurir / Petugas Lapangan) */}
        <Route element={<ProtectedRoute allowedRoles={['COLLECTOR']} />}>
          <Route element={<CollectorShell />}>
            <Route
              path="/collector/manifest"
              element={
                <RolePlaceholderPage
                  title="Manifest Tugas Harian"
                  description="Daftar penjemputan terjadwal dengan navigasi cepat dan verifikasi timbangan."
                  targetPhase="Fase 3"
                  highlights={[
                    'Prioritas tugas ON_THE_WAY dan ASSIGNED berdasarkan slot',
                    'Tautan navigasi langsung ke Google Maps',
                    'Form timbangan aktual dengan aturan catatan selisih > 20%',
                    'Upload foto bukti timbangan maksimal 2 MB',
                  ]}
                />
              }
            />
            <Route
              path="/collector/dropoff"
              element={
                <RolePlaceholderPage
                  title="Verifikasi Self Drop-Off"
                  description="Cari kode booking ECO-XXXX atau hasil pindai QR untuk menimbang setor mandiri."
                  targetPhase="Fase 3"
                  highlights={[
                    'Lookup cepat order SELF_DROPOFF berstatus PENDING',
                    'Input berat aktual per kategori limbah',
                    'Penyelesaian atomik (poin, ledger, kapasitas drop-point)',
                    'Pembaruan otomatis ke layar warga via SSE',
                  ]}
                />
              }
            />
            <Route path="/collector/profile" element={<ProfilePage />} />
          </Route>
        </Route>

        {/* ADMIN (Pengelola / Dispatcher) */}
        <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
          <Route element={<AdminShell />}>
            <Route
              path="/admin/analytics"
              element={
                <RolePlaceholderPage
                  title="Dashboard Analitik & Laporan"
                  description="Pantau tonase bulanan, reduksi CO₂e, okupansi kritis, dan ekspor CSV."
                  targetPhase="Fase 5"
                  highlights={[
                    '4 KPI utama termasuk indikator drop-point kritis > 80%',
                    'Grafik Recharts tren tonase per kategori limbah',
                    'Grafik rasio mode Pickup vs Self Drop-Off',
                    'Ekspor CSV transaksi selesai dengan sanitasi formula',
                  ]}
                />
              }
            />
            <Route
              path="/admin/dispatch"
              element={
                <RolePlaceholderPage
                  title="Smart Dispatch Board"
                  description="Tugaskan kurir optimal menggunakan weighted scoring jarak Haversine dan beban tugas."
                  targetPhase="Fase 3"
                  highlights={[
                    'Antrean order PICKUP berstatus PENDING',
                    'Rekomendasi kurir terbaik berdasarkan skor jarak & beban',
                    'Penugasan kurir yang langsung memicu notifikasi SSE',
                    'Pembatalan order bermasalah dengan catatan wajib',
                  ]}
                />
              }
            />
            <Route
              path="/admin/orders"
              element={
                <RolePlaceholderPage
                  title="Manajemen Semua Order"
                  description="Pemantauan seluruh pesanan lintas warga, kurir, dan drop-point."
                  targetPhase="Fase 3"
                  highlights={[
                    'Filter status FSM, mode order, dan rentang tanggal',
                    'Audit lengkap OrderStatusHistory dan bukti timbangan',
                  ]}
                />
              }
            />
            <Route
              path="/admin/drop-points"
              element={
                <RolePlaceholderPage
                  title="Manajemen Drop-Point & Evakuasi"
                  description="Kelola titik setor, kapasitas maksimal, dan catat pengosongan truk mitra."
                  targetPhase="Fase 2"
                  highlights={[
                    'CRUD Drop-Point dengan pemilih koordinat peta',
                    'Pengaturan kategori limbah yang diterima per titik',
                    'Aksi Catat Pengosongan (EvacuationLog) reset beban ke 0 kg',
                  ]}
                />
              }
            />
            <Route
              path="/admin/categories"
              element={
                <RolePlaceholderPage
                  title="Master Kategori Limbah & Tarif"
                  description="Atur tarif Eco-Points/kg dan koefisien reduksi CO₂e tanpa mengubah transaksi lama."
                  targetPhase="Fase 2"
                  highlights={[
                    'CRUD kategori limbah & status aktif',
                    'Perlindungan histori lewat snapshot tarif di OrderItem',
                  ]}
                />
              }
            />
            <Route
              path="/admin/fulfillment"
              element={
                <RolePlaceholderPage
                  title="Fulfillment Reward & Payout"
                  description="Kelola katalog reward, klaim warga, dan verifikasi penarikan saldo simulasi."
                  targetPhase="Fase 4"
                  highlights={[
                    'CRUD katalog reward & pengelolaan stok',
                    'Fulfillment klaim reward PENDING ke FULFILLED',
                    'Verifikasi Payout PROCESSED atau REJECTED dengan refund otomatis',
                  ]}
                />
              }
            />
            <Route path="/admin/profile" element={<ProfilePage />} />
          </Route>
        </Route>

        <Route path="*" element={<RootRedirect />} />
      </Routes>
    </BrowserRouter>
  );
}
