<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./docs/ecodrop-logo-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="./docs/ecodrop-logo.svg" />
    <img src="./docs/ecodrop-logo.svg" alt="Logo EcoDrop" width="220" />
  </picture>
</p>

<p align="center">
  Platform manajemen daur ulang dan <em>reverse logistics</em> hiper-lokal berbasis peta drop-point, penjadwalan jemput terstruktur, verifikasi timbangan lapangan, serta buku besar Eco-Points yang dapat diaudit.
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

EcoDrop menghubungkan warga penyetor limbah terpilah, kurir lapangan, dan tim operasional admin dalam satu alur transaksi yang tercatat dari awal hingga selesai. Warga bisa mencari titik setor terdekat berdasarkan jarak Haversine, memesan penjemputan rumah atau setor mandiri dengan kode QR, memantau posisi kurir secara langsung lewat Server-Sent Events (SSE), lalu menukar poin menjadi hadiah atau saldo pencairan.

Repositori ini dibangun sebagai monorepo terpisah antara frontend SPA (`client/`) dan backend REST/SSE API (`server/`), dengan PostgreSQL 16 di Docker Compose pada port host `5433`.

---

## Tampilan Aplikasi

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
      <sub><strong>Manifest Kurir</strong> - Antrean jemput mobile-first, auto GPS, dan verifikasi timbangan</sub>
    </td>
    <td align="center" width="50%">
      <img src="./docs/screenshots/admin-analytics.jpg" alt="Dashboard Analitik Admin" width="100%" /><br />
      <sub><strong>Admin Command Center</strong> - Analitik tonase, antrean operasional, dan ekspor CSV</sub>
    </td>
  </tr>
</table>

---

## Fitur Utama

### Publik dan Eksplorasi Peta
- Peta interaktif Leaflet dengan indikator okupansi tiap drop-point: Tersedia (`< 70%`), Hampir Penuh (`70% - 95%`), dan Penuh (`> 95%`).
- Pengurutan titik setor terdekat menggunakan perhitungan jarak Haversine di sisi server, dilengkapi filter kategori limbah dan ketersediaan kapasitas.
- Kalkulator simulasi poin dan reduksi emisi $\text{CO}_2\text{e}$ langsung di halaman utama.

### Warga (`USER`)
- Pemesanan setoran dua mode: jemput rumah (`PICKUP`) dengan pin koordinat alamat, atau setor mandiri (`SELF_DROPOFF`) dengan kode booking dan QR Code.
- Batas maksimal 3 pesanan aktif secara bersamaan untuk mencegah penumpukan order fiktif.
- Pemantauan timeline status secara langsung lewat SSE, estimasi waktu tiba (ETA), dan peta posisi kurir live saat status `ON_THE_WAY`.
- Buku besar Eco-Wallet (`PointLedger`) bersifat append-only dengan jenis mutasi `CREDIT`, `DEBIT`, `HOLD`, dan `REFUND`.
- Penukaran katalog hadiah (voucher, donasi, merchandise), pengajuan pencairan poin, sistem Eco-Tier, lencana pencapaian, misi bulanan, ulasan kurir, dan papan peringkat warga.

### Kurir (`COLLECTOR`)
- Manifest tugas harian yang memprioritaskan order aktif di bagian atas pada layar ponsel.
- Sinkronisasi koordinat GPS otomatis (`watchPosition` dengan jeda 20 detik) selama status `ON_THE_WAY`, ditambah tombol sinkronisasi manual.
- Form verifikasi timbangan per kategori dengan aturan wajib catatan (`collectorNotes`) jika selisih berat aktual melebihi `20%`, serta unggah foto bukti timbangan (JPG/PNG/WebP maks 2 MB).
- Pembatalan lapangan dengan alasan wajib saat alamat fiktif atau warga tidak dapat dihubungi, serta loket verifikasi kode/QR untuk `SELF_DROPOFF`.

### Admin (`ADMIN`)
- Smart Dispatch Board dengan rekomendasi kurir otomatis berdasarkan skor tertimbang (`55%` jarak Haversine + `45%` beban tugas harian) serta pengalihan kurir saat keterlambatan SLA (`ASSIGNED -> ASSIGNED`).
- Manajemen drop-point beserta pencatatan pengosongan (`EvacuationLog`) yang mereset beban muatan secara atomik.
- Manajemen master kategori limbah dan tarif poin/$\text{CO}_2\text{e}$ tanpa mengubah perhitungan order historis karena tarif dibekukan sebagai snapshot pada `OrderItem`.
- Manajemen pengguna dan kurir (`/admin/users`), termasuk suspensi akun yang langsung mencabut seluruh sesi `RefreshToken` aktif.
- Pemenuhan klaim hadiah, verifikasi pencairan poin manual atau melalui Disbursement Gateway Adapter (`SIMULATOR` dan `XENDIT_SANDBOX`) dengan verifikasi webhook HMAC-SHA256.
- Dashboard analitik tonase bulanan, rasio mode layanan, peringkat okupansi drop-point, serta ekspor laporan CSV yang aman dari *CSV Formula Injection*.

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

### Sorotan Rekayasa Backend
- Transaksi atomik (`prisma.$transaction`) dengan penguncian baris PostgreSQL (`SELECT ... FOR UPDATE`) mencegah saldo negatif dan *double-spend* saat penukaran hadiah maupun pengajuan payout bersamaan.
- Finite State Machine (FSM) terpusat menjaga transisi status tetap sah dan mencatat jejak perubahan di `OrderStatusHistory`.
- Koneksi SSE memakai tiket sekali pakai berumur 30 detik (`POST /api/sse/ticket`), mengirim heartbeat setiap 25 detik, dan membersihkan koneksi saat tab ditutup.
- Endpoint webhook disbursement memeriksa tanda tangan HMAC-SHA256 dengan `crypto.timingSafeEqual` serta menjaga idempotensi agar callback ganda tidak diproses ulang.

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
├── docs/                   # Aset logo SVG dan tangkapan layar README
├── docker-compose.yml      # PostgreSQL 16 Alpine pada port host 5433
├── PRD.md                  # Spesifikasi produk dan kontrak API
├── DESIGN.md               # Ringkasan token warna, tipografi, dan aturan komponen
├── DESIGN_SYSTEM.md        # Panduan lengkap Design System v6.2
├── SECURITY.md             # Kebijakan pelaporan celah dan kontrol keamanan
└── AGENT_RULES.md          # Standar rekayasa dan verifikasi proyek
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

Halaman `/login` menyediakan tiga tombol **Quick Demo Login** yang terhubung langsung ke akun hasil seeder:

| Peran | Nama | Email | Kata Sandi |
| :--- | :--- | :--- | :--- |
| `USER` (Warga) | Raka Pratama | `warga@ecodrop.id` | `EcoDrop123!` |
| `COLLECTOR` (Kurir) | Dimas Santoso | `kurir@ecodrop.id` | `EcoDrop123!` |
| `ADMIN` (Admin) | Nadia Kusuma | `admin@ecodrop.id` | `EcoDrop123!` |

Contoh kode booking setor mandiri (`SELF_DROPOFF`) siap uji verifikasi petugas: `ECO-8492`.

---

## Dokumentasi Terkait

- [PRD.md](./PRD.md) - Spesifikasi produk, alur bisnis, FSM, dan daftar endpoint API.
- [DESIGN.md](./DESIGN.md) & [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) - Sistem desain Material You Pure Botanical Mint (v6.2).
- [SECURITY.md](./SECURITY.md) - Prosedur pelaporan celah dan rincian kontrol keamanan.
- [AGENT_RULES.md](./AGENT_RULES.md) - Standar rekayasa kode dan gerbang verifikasi.
