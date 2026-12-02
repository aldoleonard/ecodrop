<p align="center">
  <img src="./docs/ecodrop-logo.svg" alt="Logo EcoDrop" width="240" />
</p>

<p align="center">
  Platform manajemen limbah daur ulang, peta drop-point, penjemputan kurir real-time, verifikasi timbangan lapangan, dan buku besar Eco-Points Kota Bandung.
</p>

<p align="center">
  <a href="#tampilan-aplikasi">Tampilan</a> ·
  <a href="#fitur-utama">Fitur Utama</a> ·
  <a href="#arsitektur-sistem">Arsitektur</a> ·
  <a href="#menjalankan-secara-lokal">Instalasi Lokal</a> ·
  <a href="#akun-demo">Akun Demo</a> ·
  <a href="./SECURITY.md">Keamanan</a>
</p>

---

## Ringkasan Proyek

EcoDrop menyatukan tiga kebutuhan utama pengelolaan limbah daur ulang perkotaan ke dalam satu platform: pencarian titik setor berbasis peta Haversine, orkestrasi penjemputan kurir secara langsung, serta pencatatan poin insentif yang dapat diaudit.

Warga dapat memantau kapasitas drop-point tanpa login, menjadwalkan jemput rumah (`PICKUP`) atau setor mandiri dengan kode QR (`SELF_DROPOFF`), mengikuti posisi kurir lewat Server-Sent Events (SSE), lalu menukar Eco-Points menjadi hadiah atau saldo pencairan. Seluruh perubahan status pesanan dikunci oleh *Finite State Machine* (FSM) dan tercatat permanen di `OrderStatusHistory` serta `PointLedger`.

---

## Tampilan Aplikasi

### Tampilan Desktop

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./docs/screenshots/landing-page.jpg" alt="Landing Page EcoDrop" width="100%" /><br />
      <sub><strong>Landing Page</strong> - Hero Pure Botanical Mint dan navigasi utama</sub>
    </td>
    <td align="center" width="50%">
      <img src="./docs/screenshots/explore-map.jpg" alt="Peta Hub Drop-Point" width="100%" /><br />
      <sub><strong>Peta Hub Publik</strong> - Pencarian titik setor terdekat berbasis Haversine</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="./docs/screenshots/user-dashboard.jpg" alt="Dashboard Warga" width="100%" /><br />
      <sub><strong>Dashboard Warga</strong> - Saldo poin, dampak CO2e, misi bulanan, dan order aktif</sub>
    </td>
    <td align="center" width="50%">
      <img src="./docs/screenshots/eco-wallet.jpg" alt="Eco-Wallet dan Riwayat Poin" width="100%" /><br />
      <sub><strong>Eco-Wallet</strong> - Mutasi PointLedger append-only dan pengajuan tarik poin</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="./docs/screenshots/collector-manifest.jpg" alt="Manifest Tugas Kurir" width="100%" /><br />
      <sub><strong>Manifest Kurir</strong> - Antrean jemput harian, auto GPS, dan verifikasi timbangan</sub>
    </td>
    <td align="center" width="50%">
      <img src="./docs/screenshots/admin-analytics.jpg" alt="Dashboard Analitik Admin" width="100%" /><br />
      <sub><strong>Admin Command Center</strong> - Analitik tonase, antrean operasional, dan ekspor CSV</sub>
    </td>
  </tr>
</table>

### Tampilan Mobile

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./docs/screenshots/mobile-landing.jpg" alt="Landing Page Mobile Portrait" width="260" /><br />
      <sub><strong>Landing Page</strong> - Hero responsif dan tombol aksi cepat di layar ponsel</sub>
    </td>
    <td align="center" width="50%">
      <img src="./docs/screenshots/mobile-explore-map.jpg" alt="Peta Hub Mobile Portrait" width="260" /><br />
      <sub><strong>Peta Hub</strong> - Pencarian titik setor dan panel kapasitas drop-point</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="./docs/screenshots/mobile-user-dashboard.jpg" alt="Dashboard Warga Mobile Portrait" width="260" /><br />
      <sub><strong>Beranda Warga</strong> - Ringkasan saldo poin, Eco-Tier, dan pesanan berjalan</sub>
    </td>
    <td align="center" width="50%">
      <img src="./docs/screenshots/mobile-collector-tasks.jpg" alt="Manifest Kurir Mobile Portrait" width="260" /><br />
      <sub><strong>Manifest Kurir</strong> - Daftar jemput aktif di posisi teratas khusus perangkat mobile</sub>
    </td>
  </tr>
</table>

---

## Fitur Utama

### Publik dan Peta Hub
- Peta interaktif Leaflet Kota Bandung dengan indikator okupansi tiap drop-point: Tersedia (`< 70%`), Hampir Penuh (`70% - 95%`), dan Penuh (`> 95%`).
- Pengurutan titik setor terdekat menggunakan perhitungan jarak Haversine di sisi server, dilengkapi filter kategori limbah dan ketersediaan kapasitas.
- Kalkulator simulasi poin dan reduksi emisi $\text{CO}_2\text{e}$ langsung di halaman utama.

### Warga (`USER`)
- Pemesanan setoran dua mode: jemput rumah (`PICKUP`) dengan pin koordinat alamat, atau setor mandiri (`SELF_DROPOFF`) dengan kode booking dan QR Code.
- Pembatasan maksimal 3 pesanan aktif secara bersamaan untuk mencegah penumpukan order fiktif.
- Pelacakan timeline status secara langsung lewat SSE, estimasi waktu tiba (ETA), dan peta posisi kurir live saat status `ON_THE_WAY`.
- Buku besar Eco-Wallet (`PointLedger`) bersifat *append-only* (`CREDIT`, `DEBIT`, `HOLD`, `REFUND`), penukaran katalog hadiah, pengajuan pencairan poin, sistem Eco-Tier, lencana pencapaian, misi bulanan, ulasan kurir, dan papan peringkat.

### Kurir (`COLLECTOR`)
- Manifest tugas harian *mobile-first* yang menempatkan order aktif di posisi teratas pada layar ponsel.
- Sinkronisasi koordinat GPS otomatis (`watchPosition` jeda 20 detik) selama status `ON_THE_WAY`, ditambah sinkronisasi manual dari modal detail tugas.
- Verifikasi timbangan per kategori dengan aturan wajib catatan (`collectorNotes`) bila deviasi berat aktual melebihi `20%`, serta unggah foto bukti timbangan (JPG/PNG/WebP maks 2 MB).
- Pembatalan lapangan dengan alasan wajib untuk kasus alamat fiktif, serta loket verifikasi kode/QR untuk `SELF_DROPOFF`.

### Admin Command Center (`ADMIN`)
- Smart Dispatch Board dengan rekomendasi kurir otomatis berdasarkan skor tertimbang (`55%` jarak Haversine + `45%` beban tugas harian) dan pengalihan kurir saat keterlambatan SLA (`ASSIGNED -> ASSIGNED`).
- Manajemen drop-point beserta pencatatan pengosongan (`EvacuationLog`) yang mereset beban muatan secara atomik.
- Manajemen master kategori limbah dan tarif poin/$\text{CO}_2\text{e}$ dengan sistem snapshot pada `OrderItem` agar transaksi lama tidak berubah.
- Manajemen pengguna dan kurir (`/admin/users`), termasuk suspensi akun yang langsung mencabut seluruh sesi `RefreshToken` aktif.
- Pemenuhan klaim hadiah, verifikasi pencairan poin manual atau via Disbursement Gateway Adapter (`SIMULATOR` dan `XENDIT_SANDBOX`) dengan webhook HMAC-SHA256, serta dasbor analitik tonase dan ekspor CSV aman.

---

## Arsitektur Sistem

```mermaid
flowchart LR
  subgraph Client["client/ (React + Vite + TypeScript)"]
    UI["Material You Bento UI (Tailwind CSS)"]
    Map["Leaflet + Recharts"]
    Store["Zustand (Auth & SSE Realtime)"]
    Axios["Axios (Single-Flight Silent Refresh)"]
  end

  subgraph Server["server/ (Express + TypeScript + Prisma)"]
    MW["Helmet + CORS + 3-Tier RateLimit + Zod + RBAC"]
    Svc["Domain Services (FSM, Haversine, Scoring, Ledger, Disbursement)"]
    Multer["Multer Upload Guard (<=2MB + Magic Bytes)"]
    SSE["In-Memory SSE Registry (User -> Set<Response>)"]
  end

  subgraph Infra["Docker Compose"]
    PG[("PostgreSQL 16 Alpine\nlocalhost:5433 -> 5432")]
    Disk[("server/uploads/proofs/")]
  end

  UI --> Store
  UI --> Map
  UI --> Axios
  Axios -- "REST JSON + HttpOnly Cookie" --> MW
  Store -- "GET /api/sse/stream?ticket=..." --> SSE
  MW --> Svc
  MW --> Multer --> Disk
  Svc --> PG
  Svc -. "Post-Commit Emit" .-> SSE
```

### Alur Status Pesanan (FSM)
Transisi status dikunci secara deterministik pada `server/src/utils/orderFsm.ts`:

```text
Mode PICKUP:
PENDING (Menunggu Kurir)
  ├─> ASSIGNED (Kurir Ditugaskan, mendukung SLA Reassign ASSIGNED -> ASSIGNED)
  │     ├─> ON_THE_WAY (Kurir Menuju Lokasi + Auto GPS SSE)
  │     │     ├─> COMPLETED (Selesai, timbangan diverifikasi & poin masuk atomik)
  │     │     └─> CANCELLED (Dibatalkan di lapangan / oleh admin dengan alasan wajib)
  │     └─> CANCELLED (Dibatalkan oleh admin dengan alasan wajib)
  └─> CANCELLED (Dibatalkan oleh warga atau admin)

Mode SELF_DROPOFF:
PENDING (Menunggu Kedatangan di Hub)
  ├─> COMPLETED (Diverifikasi petugas via kode/QR & poin masuk atomik)
  └─> CANCELLED (Dibatalkan oleh warga atau admin)
```

Pesanan berstatus `COMPLETED` dan `CANCELLED` bersifat final (`409 Conflict` jika diubah kembali).

### Sorotan Rekayasa & Keamanan
- **Transaksi Atomik & Anti Double-Spend:** Mutasi `PointLedger`, stok hadiah, dan kapasitas drop-point berjalan dalam `prisma.$transaction()` dengan penguncian baris PostgreSQL (`SELECT ... FOR UPDATE`).
- **Autentikasi & Suspensi Seketika:** Access Token JWT (`15m`) disimpan di memori Zustand, Refresh Token dirotasi via cookie `HttpOnly` dengan deteksi *token reuse*, dan suspensi akun (`isActive = false`) langsung menolak request berikutnya (`403`) serta mencabut seluruh refresh token aktif.
- **Rate Limit, Webhook & Upload Guard:** Rate limiter 3 lapis (`globalApiLimiter`, `authLimiter`, `sensitiveActionLimiter`), verifikasi webhook HMAC-SHA256 menggunakan `crypto.timingSafeEqual`, validasi Multer berbasis MIME + *magic bytes* (`<= 2 MB`), tiket SSE 30 detik sekali pakai, serta sanitasi ekspor CSV (CWE-1236).
- **Performa Frontend & PWA:** Halaman dipecah dengan `React.lazy()` + Vite `manualChunks` (`vendor-react`, `vendor-charts`, `vendor-map`) serta dilengkapi `manifest.webmanifest`.

---

## Stack Teknologi dan Struktur Folder

| Bagian | Teknologi |
| :--- | :--- |
| Frontend (`client/`) | React 19, Vite (`React.lazy` + `manualChunks`), TypeScript, Tailwind CSS, React Router, Zustand, Axios, Leaflet (`react-leaflet`), Recharts, `qrcode.react`, Lucide React, Sonner, PWA Manifest |
| Backend (`server/`) | Node.js, Express, TypeScript (`strict`), Prisma ORM, PostgreSQL 16, Zod, JWT + HttpOnly Cookie, `bcryptjs`, Helmet, CORS, `express-rate-limit`, Multer, Server-Sent Events (SSE), Vitest |
| Infrastruktur Lokal | Docker Compose (`postgres:16-alpine`, port `5433:5432`) |

```text
ecodrop/
├── client/                 # Frontend SPA (Material You Pure Botanical Mint)
├── server/                 # REST + SSE API, skema Prisma, seeder, dan unit test Vitest
├── docs/                   # Logo SVG dan tangkapan layar aplikasi untuk README
├── docker-compose.yml      # PostgreSQL 16 Alpine pada port host 5433
├── PRD.md                  # Spesifikasi produk, alur peran, dan kontrak API
├── DESIGN_SYSTEM.md        # Sistem desain Material You Pure Botanical Mint (v6.2)
├── SECURITY.md             # Arsitektur keamanan OWASP, kontrol, dan daftar uji (v2.0)
└── AGENT_RULES.md          # Standar rekayasa dan gerbang verifikasi proyek
```

---

## Menjalankan Secara Lokal

### Prasyarat
- Node.js `>= 20`
- Docker dan Docker Compose

### 1. Jalankan PostgreSQL (Port `5433`)
```bash
docker compose up -d
```

### 2. Konfigurasi dan Jalankan Backend (`server/`)
```bash
cd server
cp .env.example .env
npm install
npx prisma migrate dev
npx prisma db seed
npm run dev
```
Server berjalan di `http://localhost:5000` dengan endpoint pengecekan `GET /api/health`.

### 3. Konfigurasi dan Jalankan Frontend (`client/`)
```bash
cd client
cp .env.example .env
npm install
npm run dev
```
Aplikasi web berjalan di `http://localhost:5173`.

### 4. Jalankan Pengujian Otomatis
```bash
cd server
npm test
```

---

## Akun Demo

Halaman `/login` menyediakan tiga tombol **Quick Demo Login** yang terhubung langsung ke akun hasil seeder dengan kata sandi `EcoDrop123!`:

| Peran | Nama | Email | Rute Awal |
| :--- | :--- | :--- | :--- |
| `ADMIN` (Admin) | Nadia Kusuma | `admin@ecodrop.id` | `/admin` |
| `COLLECTOR` (Kurir) | Dimas Santoso | `kurir@ecodrop.id` | `/collector` |
| `USER` (Warga) | Raka Pratama | `warga@ecodrop.id` | `/dashboard` |

Contoh kode booking setor mandiri (`SELF_DROPOFF`) siap uji verifikasi petugas: `ECO-8492`.

---

## Dokumentasi Terkait

- [PRD.md](./PRD.md) - Spesifikasi produk, alur bisnis, FSM, dan daftar endpoint API.
- [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) - Sistem desain Material You Pure Botanical Mint (v6.2).
- [SECURITY.md](./SECURITY.md) - Arsitektur keamanan OWASP, kontrol, dan daftar uji keamanan (v2.0).
- [AGENT_RULES.md](./AGENT_RULES.md) - Standar rekayasa kode dan gerbang verifikasi.
