# Agent Engineering Rules - EcoDrop Suite

> **Status Dokumen:** Aktif sebagai Standar Rekayasa Wajib  
> **Versi:** 2.0  
> **Tanggal:** 2026-12-01  
> **Dokumen Acuan Mutlak:** [PRD.md](./PRD.md), [DESIGN.md](./DESIGN.md), & [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md)

Dokumen ini mengikat seluruh pengembangan dan pemeliharaan **EcoDrop Suite**. Tidak ada aturan keamanan, integritas data, atau standar visual yang boleh dilangkahi.

---

## 1. Single Source of Truth & Scope Discipline

1. **Acuan Mutlak:** Seluruh fitur, skema database, endpoint REST/SSE, formula perhitungan, dan antarmuka WAJIB mengacu pada [PRD.md](./PRD.md) dan [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md).
2. **Batasan Ruang Lingkup (Explicit Non-Goals):**
   - Tidak ada Real-Time Chat atau WebSocket / Socket.io (komunikasi *real-time* menggunakan SSE satu arah termasuk update lokasi GPS kurir `courier:location`).
   - Tidak ada algoritma optimasi rute VRP/TSP kompleks (gunakan *Smart Collector Weighted Scoring* 55% jarak Haversine + 45% beban tugas).
   - Tidak ada AI / Computer Vision pendeteksi gambar limbah.
   - Tidak ada pengiriman Email SMTP atau Mobile Push Notification (FCM).
   - Tidak ada Multi-Tenant atau manajemen invoice B2B pabrik daur ulang.
   - Integrasi disbursement menggunakan *Adapter Pattern* (`SIMULATOR` default + `XENDIT_SANDBOX` opsional dengan webhook HMAC-SHA256) tanpa mentransfer uang produksi nyata.
3. **Prinsip Kode Minimal & Tepat Sasaran:** Hindari abstraksi berlebihan, *wrapper* kosong, atau kode "untuk nanti". Gunakan pola dan dependensi yang sudah ditetapkan di stack proyek.

---

## 2. Workspace, Environment & Infrastructure Rules

1. **Struktur Monorepo Decoupled:**
   ```text
   ecodrop/
   ├── client/               # React + Vite + TypeScript + Tailwind + shadcn/ui
   ├── server/               # Node.js + Express + TypeScript + Prisma
   ├── docker-compose.yml    # PostgreSQL 16 Alpine (port host 5433)
   ├── PRD.md
   ├── DESIGN_SYSTEM.md
   └── AGENT_RULES.md
   ```
   - Dilarang mencampur kode atau `node_modules` antara `client/` dan `server/`; keduanya memiliki `package.json`, `tsconfig.json`, dan skrip build terpisah.
2. **Isolasi Port Database PostgreSQL:**
   - Layanan `postgres:16-alpine` di `docker-compose.yml` **WAJIB** memetakan port **`5433:5432`** agar tidak bentrok dengan PostgreSQL proyek lain di port `5432`.
   - `DATABASE_URL` lokal wajib mengarah ke `localhost:5433`.
3. **Manajemen Secret & Environment:**
   - **DILARANG KERAS** menaruh secret, JWT key, password database, atau kredensial sensitif langsung di dalam source code maupun meng-commit file `.env`.
   - Pastikan `.gitignore` mengecualikan `.env`, `.env.*` (kecuali `.env.example`), `node_modules/`, `dist/`, dan `server/uploads/proofs/*` (pertahankan `.gitkeep`).
   - Sediakan `.env.example` yang lengkap dan terdokumentasi di `client/` (`VITE_API_BASE_URL`) dan `server/` (`PORT`, `NODE_ENV`, `DATABASE_URL`, `CLIENT_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN`, `MIN_PAYOUT_POINTS`, `POINT_TO_IDR_RATE`).
   - Validasi seluruh environment variable wajib saat startup server menggunakan Zod; hentikan proses (*fail fast*) jika ada variabel kritis yang hilang.

---

## 3. Backend Architecture & Engineering Standards (`server/`)

### 3.1 Standar TypeScript & Pemisahan Layer
1. **TypeScript Strict Mode:** `"strict": true`, `"noUncheckedIndexedAccess": true` (atau null-safety ketat), dan `"noImplicitReturns": true` wajib aktif di `server/tsconfig.json`.
2. **Larangan `any`:** Dilarang menggunakan tipe `any` tanpa komentar justifikasi eksplisit; gunakan `unknown` + *type guard* atau tipe hasil inferensi Zod/Prisma.
3. **Arsitektur Layer Tegas:**
   ```text
   routes -> middlewares (Auth, RBAC, RateLimit, Upload) -> validators (Zod) -> controllers -> services -> prisma
   ```
   - **`routes/`:** Mendefinisikan endpoint, merangkai middleware (Auth, RBAC, Multer, Zod validator), dan meneruskan ke controller.
   - **`middlewares/`:** Autentikasi JWT, otorisasi RBAC (`requireRole(...)`), validasi Zod, konfigurasi Multer + verifikasi *magic bytes*, *rate limiter*, dan *Centralized Error Handler*.
   - **`validators/`:** Skema Zod terpisah per domain (`auth`, `dropPoint`, `order`, `wallet`, `reward`, `payout`, `admin`).
   - **`controllers/`:** Hanya membaca `req` yang sudah tervalidasi, memanggil service, mengatur cookie jika diperlukan, dan mengirim respons HTTP standar. **Dilarang menulis query Prisma atau logika bisnis di controller.**
   - **`services/`:** Seluruh logika bisnis, FSM, Haversine, *Weighted Collector Scoring*, transaksi `prisma.$transaction()`, dan pemancaran SSE pasca-commit.

### 3.2 Kontrak Respons REST API & Centralized Error Handling
Semua endpoint REST wajib menggunakan amplop JSON seragam:

```json
// Respons Sukses
{
  "success": true,
  "message": "Order berhasil dibuat",
  "data": {},
  "meta": { "page": 1, "limit": 20, "total": 42, "totalPages": 3 }
}

// Respons Error
{
  "success": false,
  "message": "Transisi status order tidak valid",
  "errors": [
    { "field": "status", "code": "INVALID_STATE_TRANSITION", "message": "Order berstatus COMPLETED tidak dapat diubah" }
  ]
}
```

- Gunakan class `AppError(statusCode, code, message, errors?)` untuk error domain.
- **Centralized Error Middleware** (dipasang paling akhir di `app.ts`) wajib memetakan secara bersih:
  - `ZodError` → `400` / `422` dengan detail per field.
  - `PrismaClientKnownRequestError` (`P2002` unique conflict → `409`, `P2025` not found → `404`, `P2003` foreign key → `400`).
  - `MulterError` (`LIMIT_FILE_SIZE` → `413`, tipe file ditolak → `400`).
  - `JsonWebTokenError` / `TokenExpiredError` → `401`.
  - Error tak terduga → `500` dengan pesan generik; **dilarang membocorkan `stack` trace atau detail internal DB saat `NODE_ENV=production`**.

### 3.3 Integritas Data, FSM & Transaksi Atomik
1. **Wajib `prisma.$transaction()`:** Setiap operasi *multi-write* yang menyentuh poin, stok reward, kapasitas drop-point, atau penyelesaian/pengosongan wajib berjalan atomik dalam satu transaksi:
   - Penyelesaian order (`PICKUP` & `SELF_DROPOFF`) → update order & items + `OrderStatusHistory` + `PointLedger` (`CREDIT`) + increment `DropPoint.currentLoadKg` + `Notification`.
   - Penukaran reward → lock baris `User` (`SELECT id FROM "User" WHERE id = $1 FOR UPDATE`) + cek saldo `SUM(amount)` dari `PointLedger` + atomic conditional decrement `Reward.stock` (`WHERE id = $1 AND stock > 0`) + `PointLedger` (`DEBIT`) + `RewardRedemption`.
   - Pengajuan payout → lock baris `User` (`FOR UPDATE`) + cek saldo ≥ minimum & nominal + `PointLedger` (`HOLD` negatif) + `PayoutRequest` (`PENDING`).
   - Penolakan payout (`REJECTED`) → lock `PayoutRequest` & `User` + validasi status `PENDING` + update status + `PointLedger` (`REFUND` positif) + `Notification`.
   - Pengosongan drop-point (*Evacuation Log*) → lock `DropPoint` + validasi `currentLoadKg > 0` + insert `EvacuationLog` + reset `currentLoadKg = 0`.
2. **Append-Only `PointLedger`:** DILARANG melakukan `UPDATE` atau `DELETE` pada baris `PointLedger` yang sudah tercatat. Setiap penyesuaian (pembatalan/penolakan payout) wajib dicatat sebagai baris baru (`REFUND`) lengkap dengan `balanceAfter`.
3. **Finite State Machine (FSM) Ketat:**
   - Semua perubahan status order wajib melewati satu modul validator FSM terpusat di service layer sesuai tabel transisi `PRD.md` Bagian 5.4 (`PICKUP`: `PENDING → ASSIGNED → ON_THE_WAY → COMPLETED` / `CANCELLED`; `SELF_DROPOFF`: `PENDING → COMPLETED` / `CANCELLED`).
   - Setiap perubahan status wajib mencatat baris baru di `OrderStatusHistory` (termasuk `fromStatus`, `toStatus`, `changedById`, dan `note`).
   - Transisi ilegal atau dari status terminal (`COMPLETED`/`CANCELLED`) wajib ditolak dengan HTTP `409 Conflict`.
4. **Snapshot Tarif Historis:** Saat order dibuat, wajib menyalin `pointsPerKg` dan `co2FactorPerKg` dari `WasteCategory` ke kolom `pointsPerKgSnapshot` dan `co2FactorSnapshot` pada `OrderItem`. Perhitungan poin final wajib memakai nilai snapshot tersebut dengan pembulatan konsisten `Math.round(actualWeightKg * pointsPerKgSnapshot)`.
5. **Validasi Discrepancy Timbangan (> 20%):** Di backend saat menyelesaikan order, hitung deviasi tiap item dan total berat; jika ada yang melebihi `20%`, wajib menolak permintaan dengan `400 Bad Request` apabila `collectorNotes` kosong atau kurang dari 5 karakter non-spasi.
6. **Sanitasi Ekspor CSV:** Seluruh field teks yang diawali `=`, `+`, `-`, `@`, `\t`, atau `\r` wajib diprefiks `'` sebelum ditulis ke stream CSV.

### 3.4 Keamanan OWASP & Upload File (Multer)
1. **Autentikasi & RBAC:**
   - Password di-hash menggunakan `bcryptjs` (minimal `10` salt rounds).
   - Access Token JWT berumur pendek (`15m`), dikirim via header `Authorization: Bearer <token>`.
   - Refresh Token disimpan di **HttpOnly Cookie** (`httpOnly: true`, `sameSite: 'lax'`, `secure: NODE_ENV === 'production'`, `path: '/api/auth'`) dengan hash tersimpan di tabel `RefreshToken` untuk rotasi dan deteksi *reuse*.
   - Setiap rute terproteksi wajib memeriksa autentikasi, role (`RBAC`), dan kepemilikan resource (*anti-IDOR*, misal `order.userId === req.user.id` atau `order.collectorId === req.user.id`).
2. **Proteksi HTTP & Rate Limiting:** Aktifkan `trust proxy`, `helmet()`, `cors({ origin: env.CLIENT_URL, credentials: true })`, batas JSON body (`express.json({ limit: '100kb' })`), cache header immutable untuk `/uploads/proofs`, serta 3 lapis *rate limiter* (`globalApiLimiter` 300 req/15m, `authLimiter` 30 req/15m untuk login/register/refresh, dan `sensitiveActionLimiter` 15 req/15m untuk ganti password, buat order, ajukan payout, dan klaim reward).
3. **Webhook & Account Guard:**
   - Webhook disbursement (`POST /api/webhooks/disbursement`) wajib memverifikasi signature HMAC-SHA256 menggunakan `crypto.timingSafeEqual` + idempotency key.
   - Akun dengan `isActive = false` (disuspend admin) langsung ditolak (`403`) di middleware auth dan seluruh `RefreshToken` aktifnya dicabut saat suspensi.
4. **Aturan Upload Bukti Timbangan (Multer):**
   - Simpan lokal di `server/uploads/proofs/` dan sajikan dengan header `X-Content-Type-Options: nosniff`.
   - Batas ukuran keras: **2 MB** (`2 * 1024 * 1024` bytes).
   - Validasi ganda: whitelist MIME (`image/jpeg`, `image/png`, `image/webp`) + whitelist ekstensi + verifikasi *magic bytes* header file.
   - Rename wajib menggunakan nama acak aman (`crypto.randomUUID()` + ekstensi valid); abaikan `originalname` sepenuhnya untuk mencegah *path traversal*.
   - Jika transaksi database penyelesaian order gagal setelah upload sukses, wajib menghapus file yang terunggah di blok `catch` agar tidak meninggalkan *orphan file*.

### 3.5 Standar Server-Sent Events (SSE)
- Gunakan **single-use short-lived ticket** (`POST /api/events/ticket`, TTL 30 detik) untuk membuka `GET /api/events/stream?ticket=...` sehingga JWT tidak pernah muncul di URL atau access log.
- Kelola koneksi aktif pada registry terisolasi per pengguna (`Map<string, Set<Response>>`).
- Kirim komentar heartbeat `: keep-alive\n\n` setiap **25 detik** untuk menjaga koneksi melewati proxy/browser idle timeout.
- Wajib membersihkan timer heartbeat dan menghapus objek `Response` dari `Set`/`Map` pada event `req.on('close')` agar tidak terjadi *memory leak*.
- **Post-Commit Rule:** Event SSE (`order:status_updated`, `courier:location`, `wallet:balance_updated`, `dispatch:order_assigned`, `notification:new`) HANYA boleh dipancarkan **setelah** `prisma.$transaction()` berhasil *commit* (kecuali update GPS kurir non-finansial yang langsung diteruskan pasca-update order).

---

## 4. Frontend Architecture & UI/UX Standards (`client/`)

1. **Kepatuhan Penuh pada `DESIGN.md` & `DESIGN_SYSTEM.md` (v6.2):**
   - Wajib menerapkan tema **Material You Pure Botanical Mint** (`#FFFFFF` canvas, `#F4F7F5` Bento card, `#167956` Botanical Emerald primary, `#CBEEDD` Soft Mint-Jade secondary, `#101A15` Deep Botanical Ink), tipografi tunggal `Plus Jakarta Sans` (`tabular-nums` untuk KPI dan kode booking), dan layout **Bento Grid / Card** dengan top navigation floating pill (tanpa sidebar).
   - **Larangan Warna & Anti-Slop:** Bebas warna kuning/oranye yang bertabrakan, tanpa gradasi biru-ungu, tanpa *glassmorphism* massal, tanpa *decorative pulse/glow*, tanpa emoji di UI, tanpa *em-dash*, dan selalu padukan warna status dengan ikon + label teks (WCAG AA+).
2. **Komponen, Code-Splitting & Styling:**
   - Gunakan primitif UI terpadu (`Button` dengan `active:brightness-95` tanpa `scale`, `Pill` `h-6`, `Modal` transisi 2-fase + sticky header/footer, `SearchInput`, `SelectDropdown`, `DatePicker`, `EmptyState`, dan Bento-matched Skeleton).
   - Terapkan `React.lazy()` per halaman dengan `<Suspense>` di dalam shell + Vite `manualChunks` (`vendor-react`, `vendor-charts`, `vendor-map`) serta PWA `manifest.webmanifest`.
   - Setiap elemen interaktif yang aktif wajib memiliki `cursor-pointer`, state `hover`/`active`/`disabled`, serta `focus-visible` ring kontras tinggi.
3. **Responsivitas Multi-Viewport & URL Filter Persistence:**
   - Wajib berfungsi rapi di Desktop (`≥ 1024px`), Tablet (`768px–1023px`), Mobile Portrait (`< 768px`), dan Mobile Landscape (`max-height: 540px`), dengan target sentuh minimal `44px`, tab 4-item `2x2` di mobile, dan filter tersimpan di URL (`useSearchParams`) dengan reset atomik.
4. **State Management & HTTP Client (Zustand + Axios):**
   - Simpan state autentikasi (`accessToken`, `user`) di **Zustand in-memory** (jangan simpan Access Token di `localStorage`).
   - Gunakan satu instance Axios terpusat (`withCredentials: true`) dengan request interceptor penyisip Bearer token dan response interceptor untuk *silent refresh* saat menerima `401`.
   - **Anti Infinite-Retry Loop:** Tandai request yang sudah dicoba ulang (`_retry = true`), antrekan request paralel selama satu proses refresh berjalan (*single-flight refresh promise*), kecualikan endpoint `/api/auth/refresh` & `/api/auth/login` dari interceptor retry, dan lakukan logout bersih jika refresh gagal.
5. **Validasi Form & UX Feedback:**
   - Validasi semua form di client menggunakan Zod yang aturannya selaras dengan backend (termasuk validasi dinamis wajib `collectorNotes` saat deviasi berat > 20%).
   - Setiap tampilan data wajib menyediakan **Bento-matched Skeleton** (loading), **Empty State** informatif dengan CTA, **Error State** dengan aksi coba lagi, dan **Toast** untuk umpan balik aksi & event SSE.

---

## 5. Database, Migration & Demo Seeder Rules

1. **Prisma Migrate Disiplin:**
   - Setiap perubahan pada `server/prisma/schema.prisma` wajib dibuat lewat `npx prisma migrate dev --name <nama_deskriptif>` (contoh: `init_ecodrop_schema`).
   - Dilarang menggunakan `prisma db push` sebagai pengganti migrasi pada skema final agar riwayat migrasi tetap dapat direproduksi bersih.
2. **Idempotent Demo Seeder (`server/prisma/seed.ts`):**
   - Harus aman dijalankan berulang kali (`upsert` / pengecekan kunci unik tanpa menduplikasi data transaksi atau ledger).
   - Wajib mengisi data realistis siap uji portofolio:
     - **Akun Demo:** 1 `ADMIN`, 3 `COLLECTOR` (masing-masing terikat ke `baseDropPoint` berbeda agar *Smart Collector Recommendation* menunjukkan perbandingan skor nyata), dan 2 `USER` — dengan 3 akun utama (`USER`, `COLLECTOR`, `ADMIN`) terhubung langsung ke tombol **Quick Demo Login** di halaman Login.
     - **5 Master Kategori Limbah:** Plastik PET, Kardus & Kertas, Minyak Jelantah, Logam/Kaleng, dan E-Waste Kecil dengan tarif poin & faktor $\text{CO}_2\text{e}$ realistis.
     - **8–10 Drop-Point:** Koordinat realistis dalam satu kota dengan sebaran okupansi lengkap (`< 70%` Tersedia, `70%–95%` Hampir Penuh, `> 95%` Penuh, serta beberapa titik `> 80%` untuk KPI kritis Admin).
     - **Katalog Reward:** Minimal 4–6 item aktif (voucher & donasi bibit pohon) dengan stok bervariasi.
     - **Histori Transaksi Realistis:** Contoh order mencakup seluruh status FSM (`PENDING`, `ASSIGNED`, `ON_THE_WAY`, `COMPLETED`, `CANCELLED`) pada mode `PICKUP` & `SELF_DROPOFF` (termasuk minimal 1 kode `SELF_DROPOFF` `PENDING` siap diverifikasi petugas), `OrderStatusHistory` lengkap, riwayat `PointLedger` yang konsisten, minimal 1 `PayoutRequest` `PENDING`, dan minimal 1 `EvacuationLog`.

---

## 6. Verification & Definition of Done (Wajib Sebelum Selesai Tiap Fase)

Sebuah fase **belum boleh dinyatakan selesai** sebelum seluruh gerbang berikut lulus dengan bukti output nyata:

1. **Typecheck & Build Bersih (0 Error):**
   - Jalankan `npx tsc --noEmit` dan `npm run build` di `server/` maupun `client/`.
2. **Verifikasi Database & Seeding (Port `5433`):**
   - Pastikan PostgreSQL Docker aktif di port host `5433`, jalankan migrasi (`npx prisma migrate deploy` / `migrate dev`), dan verifikasi `npx prisma db seed` berjalan sukses termasuk saat dijalankan ulang (uji idempotensi).
3. **Pengujian Edge Case Kritis (Sesuai Cakupan Fase):**
   - **RBAC & Anti-IDOR:** Akses lintas role atau lintas kepemilikan mengembalikan `403 Forbidden`; akses tanpa token valid mengembalikan `401 Unauthorized`.
   - **Finite State Machine:** Transisi status order ilegal (misal `ASSIGNED → COMPLETED` tanpa `ON_THE_WAY` pada `PICKUP`, atau mengubah order `COMPLETED`/`CANCELLED`) ditolak dengan `409 Conflict`.
   - **Atomisitas & Anti Double-Spend:** Penukaran reward/pengajuan payout melebihi saldo atau saat stok `0` ditolak secara atomik tanpa menghasilkan saldo negatif atau stok negatif; penolakan payout menghasilkan entri `REFUND` di `PointLedger`.
   - **Discrepancy & Upload Security:** Selisih berat aktual > 20% tanpa `collectorNotes` ditolak `400`; file upload `> 2 MB` ditolak `413` dan file non-gambar / spoofed MIME ditolak `400`.
   - **Real-Time SSE:** Pembaruan status/saldo oleh Kurir/Admin langsung muncul di layar Warga tanpa reload dan koneksi tertutup bersih saat tab ditutup.
4. **Kebersihan Kode:**
   - Bebas *dead code*, *unused imports*, variabel tak terpakai, file sementara, serta `console.log` debugging yang tertinggal (gunakan logger terstruktur ringan di server bila diperlukan).
5. **Verifikasi Visual & Responsivitas:**
   - Pastikan tampilan memenuhi `DESIGN.md` & `DESIGN_SYSTEM.md` v6.2 (Material You Pure Botanical Mint, Bento Grid rapi, kontras WCAG AA+) di viewport Desktop, Tablet, Mobile Portrait, dan Mobile Landscape.
