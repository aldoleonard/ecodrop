# Product Requirements Document (PRD) - EcoDrop Suite

> **Status Dokumen:** Terimplementasi Penuh (Production-Ready Portfolio)  
> **Versi:** 2.0  
> **Tanggal:** 2026-12-01  
> **Posisi Dokumen:** Single Source of Truth untuk spesifikasi produk, arsitektur sistem, skema database, kontrak API, dan fitur yang telah diimplementasikan.

---

## 1. Executive Summary & Product Positioning

### 1.1 Identitas Proyek
- **Nama Proyek:** **EcoDrop Suite**
- **Positioning:** *Hyperlocal Circular Waste & Reverse Logistics Platform* — platform manajemen pengumpulan dan penyetoran limbah daur ulang berbasis peta lokasi, penjadwalan logistik penjemputan, serta buku besar poin insentif lingkungan yang dapat diaudit.
- **Tujuan Portofolio:** Menunjukkan kompetensi *Full-Stack Web Developer* melalui pola arsitektur **Decoupled Frontend-Backend** (berbeda dari aplikasi monolith) dengan penekanan kuat pada rekayasa backend:
  - **Append-Only Atomic Ledger** (`PointLedger`) & *concurrency control* anti *double-spend*.
  - **Strict Finite State Machine (FSM)** dengan *audit trail* transisi status (`OrderStatusHistory`).
  - **Spatial Haversine Calculation** di sisi server untuk pengurutan lokasi dan penugasan kurir.
  - **Unidirectional Real-Time Updates** menggunakan Server-Sent Events (SSE).
  - **Role-Based Access Control (RBAC)** dengan JWT Access Token + HttpOnly Refresh Token Rotation.

### 1.2 Struktur Repositori & Stack Teknologi
Repositori disusun sebagai **monorepo terpisah** (bukan *monolith* yang menyatukan runtime frontend dan backend):

```text
ecodrop/
├── client/               # Frontend SPA (React + Vite + TypeScript)
├── server/               # Backend REST & SSE API (Express + Prisma + TypeScript)
├── docker-compose.yml    # PostgreSQL 16 Alpine (Host port 5433 -> Container port 5432)
├── PRD.md                # Spesifikasi produk & arsitektur (dokumen ini)
├── DESIGN_SYSTEM.md      # Spesifikasi visual, warna, tipografi & komponen (tahap berikutnya)
└── AGENT_RULES.md        # Panduan aturan pengerjaan kode
```

| Layer | Teknologi | Peran Utama |
| :--- | :--- | :--- |
| **Frontend (`client/`)** | React.js (Vite + `React.lazy` + `manualChunks`), TypeScript, Tailwind CSS, React Router, Zustand, Axios, Leaflet (`react-leaflet`), Recharts, Lucide React, PWA Manifest | Antarmuka SPA Material You Pure Botanical Mint berbasis Bento Grid, peta interaktif & pelacakan kurir live, gamifikasi, manajemen state auth/UI, grafik analitik, dan konsumsi SSE. |
| **Backend (`server/`)** | Node.js, Express.js, TypeScript, Prisma ORM, PostgreSQL, Zod, JWT (Access + HttpOnly Refresh), bcryptjs, Helmet, CORS, Express Rate Limit (3 lapis), Multer (lokal maks 2 MB), Disbursement Adapter + Webhook HMAC-SHA256, Server-Sent Events (SSE), Vitest | REST API, validasi payload, autentikasi & RBAC + suspensi akun, logika FSM & transaksi atomik, kalkulasi Haversine & ETA, unggah bukti foto, webhook payout terverifikasi, dan streaming SSE. |
| **Infrastruktur Lokal** | Docker Compose — `postgres:16-alpine` dipetakan ke **`5433:5432`** | Database relasional terisolasi yang tidak bentrok dengan layanan PostgreSQL lain di port standar `5432`. |

---

## 2. Problem Statement & Business Objectives

### 2.1 Rumusan Masalah
1. **Fragmentasi Informasi Titik Setor:** Warga kesulitan mengetahui lokasi drop-point terdekat, jam operasional, jenis limbah spesifik yang diterima (Plastik PET, Kardus, Minyak Jelantah, Logam/Kaleng, E-Waste kecil), serta apakah kapasitas titik setor masih tersedia atau sudah penuh.
2. **Operasional Penjemputan Manual & Kacau:** Pemesanan penjemputan melalui pesan teks manual memicu bentrok jadwal, distribusi beban kerja kurir tidak merata, alamat sulit ditemukan tanpa pin koordinat, dan warga tidak mendapatkan kepastian status pesanan.
3. **Ketidaktransparanan Timbangan & Poin:** Selisih antara estimasi berat awal warga dan berat aktual di lapangan jarang terdokumentasi; pencatatan poin manual rentan salah hitung, rentan *double-spend* saat penukaran reward, serta tidak menampilkan dampak pengurangan emisi karbon secara terukur.
4. **Minimnya Visibilitas Kapasitas & Tonase:** Pengelola kesulitan memantau tingkat okupansi tiap drop-point untuk menjadwalkan pengangkutan keluar (*evacuation*) dan menyusun rekapitulasi tonase berkala.

### 2.2 Tujuan Bisnis & Teknis
1. **Eksplorasi Spasial Akurat:** Menyediakan peta drop-point interaktif berbasis lokasi dengan pengurutan jarak Haversine, filter multi-kriteria, dan indikator okupansi *live*.
2. **Orkestrasi Logistik Terstandar:** Menstandarkan alur `PICKUP` dan `SELF_DROPOFF` menggunakan *Finite State Machine* ketat dengan catatan riwayat status lengkap.
3. **Integritas Buku Besar Poin:** Menjamin konsistensi saldo Eco-Points melalui tabel `PointLedger` yang *append-only* dan eksekusi atomik (`prisma.$transaction`) pada pemberian poin, penukaran reward, maupun simulasi penarikan saldo.
4. **Visibilitas Operasional & Dampak Lingkungan:** Menyediakan *Admin Command Center* (okupansi, tren tonase, *Smart Dispatch Board*) dan ringkasan dampak lingkungan personal (total kg limbah daur ulang dan estimasi reduksi emisi $\text{CO}_2\text{e}$).

---

## 3. Target Personas & RBAC Permission Matrix

### 3.1 Profil Persona

| Role | Segmen & Perangkat Utama | Kebutuhan & Alur Kerja Inti |
| :--- | :--- | :--- |
| **Guest** (Publik) | Calon pengguna / reviewer (Mobile & Desktop) | Menjelajahi peta drop-point, mengecek kapasitas dan tarif poin/kg, mendaftar akun, atau memakai tombol *Quick Demo Login*. |
| **`USER`** (Warga / Contributor) | Usia 18–45 tahun (Mobile-first & Desktop) | Mencari drop-point terdekat, booking penjemputan atau setor mandiri, memantau progres order secara real-time, melihat mutasi Eco-Points & dampak $\text{CO}_2\text{e}$, menukar reward, dan mengajukan penarikan poin simulasi. |
| **`COLLECTOR`** (Kurir / Petugas Lapangan) | Usia 20–45 tahun (Mobile & Tablet) | Melihat manifest tugas harian, membuka navigasi Google Maps ke titik jemput, memperbarui status pengiriman, menimbang & mengunggah bukti foto, serta memverifikasi kode setor mandiri (`ECO-XXXX`). |
| **`ADMIN`** (Pengelola / Dispatcher) | Usia 25–55 tahun (Desktop & Tablet) | Mengelola drop-point & log pengosongan (*evacuation*), mengatur master kategori limbah & tarif, menugaskan kurir lewat *Smart Dispatch Board*, memproses *fulfillment* reward & payout, serta memantau analitik dan ekspor CSV. |

### 3.2 Matriks Izin Akses (RBAC Permission Matrix)

| Modul / Fitur | Guest | `USER` | `COLLECTOR` | `ADMIN` | Catatan Kepemilikan / Batasan |
| :--- | :---: | :---: | :---: | :---: | :--- |
| Peta Drop-Point, Filter, Haversine Sort, Detail Drawer | Read | Read | Read | Read | Publik tanpa login |
| Daftar Master Kategori Limbah & Tarif Aktif | Read | Read | Read | Full CRUD | Publik hanya melihat kategori `isActive = true` |
| Register, Login, Quick Demo Login | Create | — | — | — | Register selalu menghasilkan role `USER` |
| Refresh Token & Logout | — | Own | Own | Own | Refresh via HttpOnly Cookie |
| Profil, Ganti Password, Alamat Default & Pin Rumah | — | Own | Own | Own | Hanya data akun sendiri |
| Buat Order (`PICKUP` / `SELF_DROPOFF`) | — | Create | — | — | Validasi kategori & kapasitas drop-point |
| Lihat Daftar & Detail Order + Timeline | — | Own | Assigned / Drop-Off Lookup | All | IDOR check ketat di backend |
| Batalkan Order (`PENDING` → `CANCELLED`) | — | Own (`PENDING` only) | — | All (non-terminal, alasan wajib) | `USER` tidak bisa batal setelah `ASSIGNED` |
| Smart Dispatch Board & Assign Kurir | — | — | — | Full | Hanya order `PICKUP` berstatus `PENDING` |
| Daily Task Manifest & Link Google Maps | — | — | Own Assigned | — | Hanya order yang ditugaskan ke kurir tersebut |
| Update Status Lapangan (`ASSIGNED` → `ON_THE_WAY`) | — | — | Own Assigned | — | Validasi FSM + kepemilikan kurir |
| Verifikasi Timbangan, Upload Bukti & Selesaikan Order | — | — | Own Assigned / Self Drop-Off | — | Transaksi atomik + aturan selisih > 20% |
| Eco-Wallet, Riwayat `PointLedger`, Dampak $\text{CO}_2\text{e}$ | — | Own | — | Read (via detail/audit) | Ledger murni *append-only* |
| Katalog Reward (Lihat & Klaim) | — | Read & Redeem | — | Full CRUD + Fulfill | Anti *double-spend* atomik |
| Pengajuan Payout Simulasi (`PENDING`) | — | Create & Read Own | — | Read All + Process / Reject | Reject memicu refund otomatis ke ledger |
| Manajemen Drop-Point & Evacuation Log | — | — | — | Full CRUD + Reset | Reset kapasitas wajib mencatat `EvacuationLog` |
| Dashboard Analitik & Ekspor CSV | — | — | — | Read & Export | Khusus transaksi `COMPLETED` untuk CSV |
| Notifikasi In-App & Stream SSE | — | Own | Own | Own | Stream terisolasi per `userId` |

---

## 4. Functional Requirements

### Modul A — Eksplorasi Spasial & Publik (Pre-Login)

**Fitur Inti:**
1. **Peta Drop-Point Interaktif:** Menampilkan seluruh drop-point aktif menggunakan Leaflet (`react-leaflet`).
2. **Indikator Kapasitas Live pada Marker:** Setiap marker menampilkan status okupansi berdasarkan rasio $\text{occupancy} = (\text{currentLoadKg} / \text{maxCapacityKg}) \times 100\%$:
   - **Tersedia:** `< 70%`
   - **Hampir Penuh:** `70%` s/d `95%` (inklusif)
   - **Penuh:** `> 95%`
   - Status harus diperjelas dengan label teks/ikon (tidak bergantung pada warna semata) demi aksesibilitas.
3. **Perhitungan & Pengurutan Jarak (Haversine):**
   - Mendukung deteksi koordinat via Browser Geolocation API atau penempatan pin manual oleh pengguna di peta.
   - Koordinat `(lat, lng)` dikirim ke backend untuk dihitung jaraknya dalam kilometer (km) dan diurutkan dari yang terdekat.
4. **Filter Multi-Kriteria:**
   - Jenis limbah yang diterima (satu atau beberapa kategori).
   - Status operasional aktif/buka.
   - Ketersediaan kapasitas (misal: sembunyikan drop-point yang Penuh `> 95%`).
5. **Detail Drawer / Panel Drop-Point:**
   - Menampilkan nama, alamat lengkap, jam operasional, jarak dari pengguna (jika koordinat tersedia), *progress bar* kapasitas (`currentLoadKg / maxCapacityKg`), daftar kategori limbah yang diterima beserta tarif `pointsPerKg` dan `co2FactorPerKg`.
   - Tombol aksi cepat **"Setor ke Sini"**:
     - Jika sudah login sebagai `USER`: langsung mengarahkan ke form booking mode `SELF_DROPOFF` dengan drop-point tersebut terisi otomatis.
     - Jika Guest: mengarahkan ke halaman Login dengan menyimpan *redirect intent* (`?redirect=/orders/new?mode=SELF_DROPOFF&dropPointId=<id>`).

**Business Rules & Edge Cases:**
- Jika izin Browser Geolocation ditolak pengguna, peta tetap dimuat pada koordinat default kota seeding tanpa memblokir halaman, dengan petunjuk ringan untuk mengklik peta guna menentukan posisi manual.
- Jika `currentLoadKg > maxCapacityKg` akibat timbangan lapangan melebihi sisa slot, *progress bar* dibatasi visual maksimal `100%`, namun angka aktual tetap ditampilkan apa adanya (misal `512 / 500 kg`) dan status tetap **Penuh**.
- Drop-point berstatus `isActive = false` tidak muncul pada peta publik.

---

### Modul B — Autentikasi, Keamanan & Demo Portfolio

**Fitur Inti:**
1. **Registrasi & Login:**
   - Registrasi akun baru memerlukan nama lengkap, email unik, nomor telepon, dan password (minimal 8 karakter). Role otomatis ditetapkan ke `USER`.
   - Login memvalidasi email & hash password (`bcryptjs`), mengembalikan JWT Access Token (masa berlaku pendek, **15 menit**) di respons JSON dan menetapkan Refresh Token (masa berlaku **7 hari**) pada **HttpOnly Cookie**.
2. **Rotasi Refresh Token & Logout Bersih:**
   - Endpoint refresh memverifikasi Refresh Token terhadap hash yang tersimpan di tabel `RefreshToken`, mencabut token lama, dan menerbitkan pasangan Access + Refresh Token baru.
   - Logout menandai Refresh Token sebagai dicabut (`revokedAt`) di database dan menghapus cookie dari browser.
3. **Proteksi RBAC & Validasi Payload:**
   - Semua rute terproteksi melewati middleware autentikasi JWT + middleware otorisasi role.
   - Semua payload `body`, `query`, dan `params` divalidasi dengan skema Zod; error dikembalikan dengan format terstruktur (`400 Bad Request` / `422 Unprocessable Entity`).
4. **Halaman Profil:**
   - Edit nama dan nomor telepon.
   - Ganti password (wajib memverifikasi `currentPassword`).
   - Simpan alamat rumah default beserta pin koordinat peta (`defaultAddress`, `defaultLat`, `defaultLng`) agar terisi otomatis saat membuat booking `PICKUP`.
5. **Quick Demo Login (Khusus Portofolio):**
   - Halaman Login menyediakan 3 tombol sekali klik: **"Masuk sebagai Warga"**, **"Masuk sebagai Kurir"**, dan **"Masuk sebagai Admin"**.
   - Ketiganya memanggil endpoint login standar menggunakan kredensial akun hasil seeding realistis agar *reviewer* atau *recruiter* dapat menguji seluruh alur tanpa registrasi manual.

**Business Rules & Edge Cases:**
- Jika Refresh Token yang sudah dicabut digunakan kembali (*token reuse*), backend menolak permintaan dengan `401 Unauthorized` dan mencabut seluruh sesi aktif pengguna tersebut sebagai mitigasi pencurian token.
- Ganti password mencabut seluruh Refresh Token lama milik pengguna selain sesi saat ini (atau memaksa login ulang).

---

### Modul C — Contributor / Warga (`USER`)

**Fitur Inti:**
1. **Form Booking Fleksibel (2 Mode):**
   - **Mode 1 — `PICKUP` (Jemput di Rumah):**
     - Pilih 1 atau lebih kategori limbah aktif dalam satu pesanan, masukkan estimasi berat per kategori (`> 0 kg`, maks 2 desimal).
     - Pilih tanggal penjemputan dan slot waktu (`MORNING`: 08:00–12:00, `AFTERNOON`: 13:00–17:00, `EVENING`: 17:00–20:00).
     - Masukkan alamat & pin koordinat peta (terisi otomatis dari profil jika sudah disimpan) serta `userNotes` opsional.
   - **Mode 2 — `SELF_DROPOFF` (Setor Mandiri):**
     - Pilih drop-point tujuan aktif yang belum Penuh (`<= 95%`), pilih 1+ kategori limbah yang diterima oleh drop-point tersebut beserta estimasi beratnya, serta tanggal & slot kedatangan.
     - Sistem menghasilkan kode booking unik (contoh: `ECO-8492`) dan merender **QR Code** (memuat kode booking) pada halaman detail order untuk dipindai/diinput petugas di lokasi.
2. **Kalkulator Estimasi Instan:**
   - Saat warga mengisi estimasi berat per kategori di form, UI langsung menghitung dan menampilkan estimasi total Eco-Points dan estimasi reduksi emisi $\text{CO}_2\text{e}$ sebelum tombol submit ditekan.
   - Rumus pembulatan poin: `Math.round(weightKg * pointsPerKg)` per item lalu dijumlahkan (konsisten antara client dan server).
3. **Order Timeline Tracker:**
   - Menampilkan riwayat status kronologis dari `OrderStatusHistory` (`PENDING` → `ASSIGNED` → `ON_THE_WAY` → `COMPLETED` / `CANCELLED`) lengkap dengan timestamp, peran/nama aktor pengubah, dan catatan.
   - Warga hanya dapat membatalkan pesanan mandiri selama status masih `PENDING`.
4. **Real-Time Status & Balance Updates (SSE):**
   - Ketika kurir atau admin mengubah status order, menyelesaikan timbangan, atau memproses payout, tampilan timeline order, saldo Eco-Wallet, dan badge notifikasi di layar warga terbarui otomatis tanpa *page reload*.
5. **Eco-Wallet & Ledger:**
   - Menampilkan saldo Eco-Points aktif, kartu ringkasan total kg limbah terkumpul, dan total kg $\text{CO}_2\text{e}$ dicegah (dihitung dari order `COMPLETED`).
   - Daftar riwayat mutasi `PointLedger` (*append-only*: `CREDIT`, `DEBIT`, `HOLD`, `REFUND`) dengan kolom nominal perubahan (`+/-`), `balanceAfter`, referensi transaksi, dan waktu.
6. **Katalog Reward Redemption:**
   - Menampilkan daftar reward aktif (voucher belanja, donasi bibit pohon, dsb.) beserta harga poin dan sisa stok.
   - Penukaran dijalankan dalam satu transaksi atomik untuk mencegah *double-spend* dan *overselling* stok, menghasilkan kode klaim unik (contoh: `RWD-7F3K9A`) dengan status awal `PENDING`.
7. **Simulated Payout Workflow (Tarik Poin):**
   - Warga mengajukan penarikan poin ke rekening bank atau e-wallet simulasi (jenis tujuan, nomor akun, nama pemilik, jumlah poin minimal **500 poin**, nilai konversi simulasi default `1 poin = Rp 10`).
   - Saat diajukan, poin langsung dikunci via entri `HOLD` (nominal negatif) di `PointLedger` secara atomik.
   - Warga dapat memantau status (`PENDING` → `PROCESSED` / `REJECTED`). Jika ditolak admin, poin dikembalikan otomatis melalui entri `REFUND` (nominal positif) di `PointLedger`.
8. **Notifikasi In-App Ringan:**
   - Ikon lonceng dengan badge jumlah belum dibaca (*unread count*) diambil dari REST API dan diperbarui *real-time* saat event SSE diterima; mendukung aksi "Tandai sudah dibaca" (per item & semua).

**Business Rules & Edge Cases:**
- Satu pesanan tidak boleh memuat kategori limbah yang sama dua kali (digabungkan atau ditolak oleh validasi Zod).
- Estimasi berat per item wajib dalam rentang `0.1 kg` s/d `500 kg`.
- Pada mode `SELF_DROPOFF`, semua kategori yang dipilih wajib termasuk dalam daftar kategori yang diterima drop-point tujuan; jika tidak, backend menolak dengan `400 Bad Request`.
- Saat order dibuat, backend menyimpan **snapshot** `pointsPerKgSnapshot` dan `co2FactorSnapshot` pada setiap `OrderItem` agar perubahan tarif di kemudian hari tidak mengubah perhitungan order berjalan.
- Penukaran reward atau pengajuan payout ditolak dengan `409 Conflict` jika saldo tersedia tidak cukup atau stok reward habis.

---

### Modul D — Kurir / Petugas Lapangan (`COLLECTOR`)

**Fitur Inti:**
1. **Daily Task Manifest:**
   - Daftar tugas `PICKUP` yang ditugaskan kepada kurir yang sedang login.
   - Urutan prioritas default: status aktif (`ON_THE_WAY` → `ASSIGNED` → `COMPLETED`), lalu `scheduledDate` terdekat, lalu slot waktu (`MORNING` → `AFTERNOON` → `EVENING`).
2. **Navigasi Praktis:**
   - Setiap kartu tugas memiliki tombol **"Buka di Google Maps"** yang membuka tab eksternal `https://www.google.com/maps/search/?api=1&query=<pickupLat>,<pickupLng>`.
3. **Transisi Status Lapangan:**
   - Kurir mengubah status tugas `PICKUP` secara bertahap: `ASSIGNED` → `ON_THE_WAY` → `COMPLETED`.
4. **Verifikasi Timbangan & Penyelesaian Order:**
   - Form timbangan menampilkan setiap `OrderItem` berdampingan antara estimasi warga (`estimatedWeightKg`) dan input berat aktual (`actualWeightKg`).
   - **Aturan Discrepancy Notes (> 20%):** Jika selisih berat aktual terhadap estimasi pada **salah satu item** atau pada **total berat** melebihi `20%`:
     $$\frac{|\text{actual} - \text{estimated}|}{\text{estimated}} > 0.20$$
     maka kolom `collectorNotes` **WAJIB** diisi (minimal 5 karakter non-spasi), divalidasi di frontend dan backend.
   - **Foto Bukti Timbangan (Opsional):** Kurir dapat mengunggah maksimal 1 foto bukti (JPG/PNG/WebP, maks 2 MB) menggunakan Multer.
   - Saat diselesaikan, backend mengeksekusi satu transaksi atomik (rincian di Bagian 5.5) dan memancarkan event SSE ke warga setelah commit berhasil.
5. **Verifikasi Self Drop-Off:**
   - Kurir/petugas lokasi memiliki fitur pencarian cepat berdasarkan kode booking (`ECO-XXXX`) atau input hasil pemindaian QR Code.
   - Menampilkan detail order `SELF_DROPOFF` berstatus `PENDING` sehingga petugas langsung dapat menimbang, mengisi berat aktual (aturan selisih > 20% dan foto bukti tetap berlaku), dan menyelesaikan pesanan (`PENDING` → `COMPLETED`).

**Business Rules & Edge Cases:**
- Kurir **tidak dapat** menyelesaikan atau mengubah status order `PICKUP` milik kurir lain (`403 Forbidden`).
- Kurir **tidak dapat** melewatkan status `ON_THE_WAY` pada order `PICKUP` (harus `ASSIGNED` → `ON_THE_WAY` → `COMPLETED`).
- Jika berat aktual salah satu item adalah `0 kg` (misal item batal diserahkan di tempat), tetap diizinkan selama minimal satu item pada pesanan memiliki `actualWeightKg > 0` dan `collectorNotes` diisi (karena deviasi 100% > 20%). Jika seluruh item `0 kg`, kurir tidak boleh menyelesaikan order — admin harus membatalkannya.
- Jika transaksi DB gagal saat menyelesaikan order setelah file foto terunggah, backend wajib menghapus file sementara yang sudah ditulis ke disk agar tidak meninggalkan *orphan file*.

---

### Modul E — Admin Command Center (`ADMIN`)

**Fitur Inti:**
1. **Manajemen Drop-Point & Evacuation Log:**
   - CRUD drop-point: nama, alamat, koordinat via klik peta interaktif, jam operasional, `maxCapacityKg`, daftar kategori limbah yang diterima, dan toggle status aktif.
   - **Catat Pengosongan (*Evacuation Log*):** Aksi untuk mereset `currentLoadKg` drop-point kembali ke `0` saat truk mitra mengangkut limbah keluar, sekaligus mencatat rekam audit pada tabel `EvacuationLog` (berat yang diangkut = nilai `currentLoadKg` sebelum reset, catatan opsional, admin pencatat, timestamp) dalam satu transaksi atomik.
2. **Master Kategori Limbah & Tarif:**
   - CRUD kategori limbah (`name`, `description`, `pointsPerKg`, `co2FactorPerKg`, `isActive`).
   - Perubahan tarif hanya berlaku untuk pesanan baru yang dibuat setelah perubahan; transaksi lama tidak pernah berubah karena nilai tarif disimpan sebagai *snapshot* pada `OrderItem`.
3. **Smart Dispatch Board:**
   - Menampilkan daftar antrean order `PICKUP` berstatus `PENDING`.
   - **Smart Collector Recommendation:** Saat admin memilih satu order `PENDING`, backend menghitung skor kecocokan seluruh kurir aktif menggunakan *weighted scoring* berbasis (1) jumlah tugas aktif kurir hari ini dan (2) jarak Haversine dari base drop-point kurir ke lokasi jemput order. Kurir peringkat #1 otomatis ditandai badge **"Rekomendasi Terbaik"**.
   - Admin dapat menugaskan kurir terpilih (dan bila perlu memilih drop-point tujuan; default otomatis ke `collector.baseDropPointId`) sehingga status berubah `PENDING` → `ASSIGNED`.
   - Admin dapat membatalkan pesanan bermasalah (status non-terminal) dengan mengisi `cancellationReason` yang wajib.
4. **Manajemen Reward & Payout Fulfillment:**
   - CRUD katalog reward (nama, deskripsi, kategori, `pointsCost`, `stock`, status aktif).
   - Melihat daftar klaim reward warga dan memperbarui status `PENDING` → `FULFILLED`.
   - Melihat daftar pengajuan tarik poin warga (`PayoutRequest`) dan memverifikasi:
     - `PENDING` → `PROCESSED` (dengan `adminNotes` / nomor referensi transfer simulasi).
     - `PENDING` → `REJECTED` (dengan `adminNotes` wajib) yang otomatis membuat entri `REFUND` di `PointLedger` secara atomik.
5. **Dashboard Analitik & Ekspor Laporan:**
   - **4 Kartu KPI Ringkas:**
     1. Total Tonase Bulan Ini (`kg`, dari order `COMPLETED` bulan berjalan).
     2. Total $\text{CO}_2\text{e}$ Dicegah (`kg CO2e`, kumulatif atau sesuai rentang filter).
     3. Order Aktif (jumlah order berstatus `PENDING`, `ASSIGNED`, `ON_THE_WAY`).
     4. Drop-Point Kritis (jumlah drop-point aktif dengan okupansi `> 80%`).
   - **Visualisasi Recharts:**
     1. Grafik tren tonase bulanan per kategori limbah (*stacked bar / line chart*).
     2. Grafik perbandingan rasio mode `PICKUP` vs `SELF_DROPOFF` (*donut / pie chart*).
     3. Daftar peringkat drop-point dengan okupansi tertinggi beserta tombol cepat menuju pengosongan (*Evacuation Log*).
   - **Ekspor CSV:** Mengunduh rekap transaksi `COMPLETED` (mendukung filter `startDate` & `endDate`) berisi booking code, tanggal selesai, mode, warga, kurir, drop-point, total berat aktual (kg), total poin, dan total $\text{CO}_2\text{e}$ (kg).

**Business Rules & Edge Cases:**
- Drop-point dengan `currentLoadKg === 0` tidak dapat dicatat pengosongannya (`400 Bad Request`).
- Drop-point atau kategori limbah yang sudah pernah direferensikan oleh order historis tidak di-hard-delete, melainkan dinonaktifkan (`isActive = false`) untuk menjaga integritas data audit.
- Nilai sel teks pada ekspor CSV yang diawali karakter `=`, `+`, `-`, `@`, tab, atau CR wajib diawali petik tunggal (`'`) untuk mencegah *CSV Formula Injection*.

---

## 5. Technical Architecture & Engineering Specifications

### 5.1 Alur Arsitektur Decoupled Client–Server

```mermaid
flowchart LR
  subgraph Client["client/ (React + Vite SPA)"]
    UI["Pages & Bento Components"]
    Store["Zustand Store (Auth & SSE State)"]
    API["Axios Client (JWT + Refresh Interceptor)"]
    SSEClient["EventSource (Real-Time Listener)"]
    Map["Leaflet Map + Recharts"]
  end

  subgraph Server["server/ (Express + TypeScript API)"]
    MW["Helmet + CORS + RateLimit + Zod + RBAC"]
    Ctrl["Route Controllers"]
    Svc["Domain Services (FSM, Haversine, Scoring, Ledger)"]
    Multer["Multer Upload Guard (<=2MB)"]
    SSEReg["In-Memory SSE Registry"]
    Prisma["Prisma ORM Client"]
  end

  subgraph Infra["Docker Compose"]
    PG[("PostgreSQL 16 Alpine\nHost :5433 -> :5432")]
    Disk[("Local Storage\nserver/uploads/proofs/")]
  end

  UI --> Store
  UI --> Map
  UI --> API
  Store --> SSEClient
  API -- "REST JSON + HttpOnly Cookie" --> MW
  SSEClient -- "GET /api/events/stream?ticket=..." --> SSEReg
  MW --> Ctrl --> Svc
  Ctrl --> Multer --> Disk
  Svc --> Prisma --> PG
  Svc -. "Post-Commit Emit" .-> SSEReg
```

### 5.2 Rumus Spasial Haversine (Backend)
Untuk menghitung jarak permukaan bumi $d$ (dalam kilometer) antara titik pengguna $(\phi_1, \lambda_1)$ dan drop-point $(\phi_2, \lambda_2)$:

$$a = \sin^2\left(\frac{\Delta \phi}{2}\right) + \cos(\phi_1)\cos(\phi_2)\sin^2\left(\frac{\Delta \lambda}{2}\right)$$

$$d = 2R \cdot \operatorname{atan2}\left(\sqrt{a}, \sqrt{1 - a}\right)$$

Dengan:
- $R = 6371\text{ km}$ (jari-jari rata-rata bumi).
- $\phi = \text{lat} \times \frac{\pi}{180}$, $\lambda = \text{lng} \times \frac{\pi}{180}$.
- Validasi koordinat wajib: $-90 \le \text{lat} \le 90$ dan $-180 \le \text{lng} \le 180$.
- Hasil jarak dibulatkan 2 angka desimal (`distanceKm`), lalu daftar drop-point diurutkan menaik (`ASC`) berdasarkan `distanceKm` (tie-breaker: okupansi terendah, lalu nama alfabetis).

### 5.3 Rumus Smart Collector Recommendation (Weighted Scoring)
Saat admin membuka *Smart Dispatch Board* untuk sebuah order `PICKUP` di koordinat $(lat_o, lng_o)$, backend menilai setiap kurir aktif (`role = COLLECTOR`, memiliki `baseDropPoint`):

1. **Komponen Jarak ($S_{\text{dist}} \in [0, 100]$):**
   - Hitung $d$ = jarak Haversine (km) dari `collector.baseDropPoint` ke lokasi jemput order.
   - Normalisasi dengan batas referensi $D_{\max} = 20\text{ km}$:
     $$S_{\text{dist}} = \max\left(0,\; 100 \times \left(1 - \frac{d}{D_{\max}}\right)\right)$$
2. **Komponen Beban Tugas Harian ($S_{\text{load}} \in [0, 100]$):**
   - Hitung $L$ = jumlah order `PICKUP` milik kurir pada `scheduledDate` order tersebut yang masih aktif (`status IN ('ASSIGNED', 'ON_THE_WAY')`).
   - Normalisasi dengan kapasitas referensi harian $L_{\max} = 8$ tugas:
     $$S_{\text{load}} = \max\left(0,\; 100 \times \left(1 - \frac{L}{L_{\max}}\right)\right)$$
3. **Skor Gabungan ($S_{\text{total}} \in [0, 100]$):**
   $$S_{\text{total}} = \operatorname{round}\left(0.55 \times S_{\text{dist}} + 0.45 \times S_{\text{load}},\; 1\right)$$

- **Pengurutan:** Menurun (`DESC`) berdasarkan $S_{\text{total}}$.
- **Tie-breaker:** $L$ paling sedikit → $d$ paling dekat → `collector.name` alfabetis.
- Kurir urutan pertama menerima flag `isRecommended: true` (badge **"Rekomendasi Terbaik"**) beserta rincian `distanceKm`, `activeTasksToday`, dan `score` untuk transparansi keputusan admin.

### 5.4 Finite State Machine (FSM)

```mermaid
stateDiagram-v2
  [*] --> PENDING : USER creates order

  PENDING --> ASSIGNED : ADMIN assigns collector [PICKUP]
  PENDING --> COMPLETED : COLLECTOR verifies code/QR & weighs [SELF_DROPOFF]
  PENDING --> CANCELLED : USER cancels own / ADMIN cancels with reason

  ASSIGNED --> ON_THE_WAY : COLLECTOR departs [PICKUP]
  ASSIGNED --> CANCELLED : ADMIN cancels with reason [PICKUP]

  ON_THE_WAY --> COMPLETED : COLLECTOR weighs & completes [PICKUP]
  ON_THE_WAY --> CANCELLED : ADMIN cancels with reason [PICKUP]

  COMPLETED --> [*]
  CANCELLED --> [*]
```

**Tabel Transisi Valid Order:**

| Mode | Dari Status | Ke Status | Aktor Sah | Syarat Tambahan |
| :--- | :--- | :--- | :--- | :--- |
| `PICKUP` | `PENDING` | `ASSIGNED` | `ADMIN` | `collectorId` valid; `dropPointId` diset (default base drop-point kurir) |
| `PICKUP` | `PENDING` | `CANCELLED` | `USER` (owner), `ADMIN` | Jika `ADMIN`, `cancellationReason` wajib |
| `PICKUP` | `ASSIGNED` | `ON_THE_WAY` | `COLLECTOR` (assigned) | Hanya kurir yang ditugaskan |
| `PICKUP` | `ASSIGNED` | `CANCELLED` | `ADMIN` | `cancellationReason` wajib |
| `PICKUP` | `ON_THE_WAY` | `COMPLETED` | `COLLECTOR` (assigned) | Berat aktual valid, discrepancy note jika > 20%, transaksi atomik |
| `PICKUP` | `ON_THE_WAY` | `CANCELLED` | `ADMIN` | `cancellationReason` wajib |
| `SELF_DROPOFF` | `PENDING` | `COMPLETED` | `COLLECTOR` | Lookup `bookingCode` cocok, berat aktual valid, transaksi atomik |
| `SELF_DROPOFF` | `PENDING` | `CANCELLED` | `USER` (owner), `ADMIN` | Jika `ADMIN`, `cancellationReason` wajib |

*Transisi di luar tabel ini (termasuk dari `COMPLETED` atau `CANCELLED`) wajib ditolak dengan HTTP `409 Conflict`.*

**FSM Entitas Pendukung:**
- **PayoutRequest:** `PENDING` → `PROCESSED` (`ADMIN`) | `PENDING` → `REJECTED` (`ADMIN`, alasan wajib + refund atomik).
- **RewardRedemption:** `PENDING` → `FULFILLED` (`ADMIN`).

### 5.5 Atomic Transaction Boundaries (`prisma.$transaction`)
Semua operasi *multi-write* yang menyangkut poin, stok, kapasitas, atau transisi status kritis wajib berjalan di dalam satu transaksi PostgreSQL via `prisma.$transaction`:

| Operasi | Kontrol Konkurensi | Langkah Atomik di Dalam Transaksi | Efek Pasca-Commit |
| :--- | :--- | :--- | :--- |
| **1. Penyelesaian Order** | Lock baris `Order` & `User` (`SELECT ... FOR UPDATE`) | Validasi transisi FSM → Update `OrderItem.actualWeightKg`, `pointsAwarded`, `co2SavedKg` memakai snapshot → Update `Order` (`COMPLETED`, total berat/poin/CO2, `proofImageUrl`, `collectorNotes`) → Insert `OrderStatusHistory` → Hitung saldo baru & Insert `PointLedger` (`CREDIT`) → Increment `DropPoint.currentLoadKg` → Insert `Notification` untuk warga. | Emit SSE (`order:status_updated`, `wallet:balance_updated`, `notification:new`). |
| **2. Penukaran Reward** | Lock baris `User` (`FOR UPDATE`) + conditional update `Reward` (`WHERE id = $1 AND stock > 0`) | Hitung saldo tersedia dari `PointLedger` (cek `>= reward.pointsCost`) → Decrement `Reward.stock` (gagal jika 0 rows affected) → Insert `PointLedger` (`DEBIT`, negatif) → Insert `RewardRedemption` (`PENDING`, `claimCode` unik) → Insert `Notification`. | Emit SSE (`wallet:balance_updated`, `notification:new`). |
| **3. Pengajuan Payout** | Lock baris `User` (`FOR UPDATE`) | Validasi saldo tersedia `>= pointsAmount` & `pointsAmount >= MIN_PAYOUT_POINTS` → Insert `PointLedger` (`HOLD`, negatif) → Insert `PayoutRequest` (`PENDING`) → Insert `Notification`. | Emit SSE (`wallet:balance_updated`). |
| **4. Verifikasi Payout (Reject/Process)** | Lock baris `PayoutRequest` & `User` (`FOR UPDATE`) | Validasi status `PENDING` → Update `PayoutRequest` (`PROCESSED` / `REJECTED`) → Jika `REJECTED`, Insert `PointLedger` (`REFUND`, positif) → Insert `Notification` untuk warga. | Emit SSE (`wallet:balance_updated` jika ditolak, `notification:new`). |
| **5. Pengosongan Drop-Point** | Lock baris `DropPoint` (`FOR UPDATE`) | Validasi `currentLoadKg > 0` → Insert `EvacuationLog` dengan `evacuatedWeightKg = currentLoadKg` → Reset `DropPoint.currentLoadKg = 0`. | — |
| **6. Dispatch & Status Update** | Validasi FSM pada baris `Order` | Update `Order` (`status`, `collectorId`, `dropPointId`) → Insert `OrderStatusHistory` → Insert `Notification` (warga & kurir saat assign). | Emit SSE (`order:status_updated`, `dispatch:order_assigned`, `notification:new`). |

> **Prinsip Saldo Anti Double-Spend:** `PointLedger` adalah sumber kebenaran (*append-only*, tidak pernah di-`UPDATE` atau `DELETE`). Setiap transaksi keuangan mengunci baris `User` pemilik saldo menggunakan `SELECT id FROM "User" WHERE id = $1 FOR UPDATE` sebelum menghitung `SUM(amount)` dari `PointLedger` dan menuliskan baris ledger baru lengkap dengan `balanceAfter`.

### 5.6 Kontrak Server-Sent Events (SSE)
Karena API browser `EventSource` tidak mendukung header `Authorization` kustom, autentikasi SSE menggunakan **Single-Use Short-Lived Ticket** agar JWT Access Token tidak pernah terekspos di URL/log server:

1. Client terautentikasi memanggil `POST /api/events/ticket` (dengan Bearer JWT) → menerima `{ ticket: "<random-hex>", expiresInSec: 30 }`.
2. Client membuka koneksi `EventSource('/api/events/stream?ticket=<ticket>')`.
3. Backend memvalidasi & langsung menghanguskan *ticket* tersebut, lalu mendaftarkan koneksi pada in-memory registry `Map<userId, Set<Response>>`.
4. Response headers wajib:
   - `Content-Type: text/event-stream`
   - `Cache-Control: no-cache, no-transform`
   - `Connection: keep-alive`
5. **Heartbeat:** Server mengirim komentar `: keep-alive\n\n` setiap **25 detik**; koneksi dibersihkan otomatis pada event `req.on('close')`.

**Skema Event SSE:**

| Nama Event | Penerima | Payload JSON |
| :--- | :--- | :--- |
| `connected` | Pemilik koneksi | `{ "userId": "uuid", "connectedAt": "ISO-8601" }` |
| `order:status_updated` | `USER` (pemilik order) | `{ "orderId": "uuid", "bookingCode": "ECO-8492", "status": "ON_THE_WAY", "updatedAt": "ISO-8601" }` |
| `wallet:balance_updated` | `USER` (pemilik saldo) | `{ "balance": 1450, "delta": 250, "ledgerType": "CREDIT", "referenceId": "uuid" }` |
| `dispatch:order_assigned` | `COLLECTOR` (kurir ditugaskan) | `{ "orderId": "uuid", "bookingCode": "ECO-8492", "timeSlot": "MORNING", "scheduledDate": "YYYY-MM-DD" }` |
| `notification:new` | Target `userId` | `{ "id": "uuid", "type": "ORDER_COMPLETED", "title": "...", "message": "...", "createdAt": "ISO-8601" }` |

### 5.7 Aturan Keamanan Upload File (Multer)
- **Lokasi Penyimpanan:** `server/uploads/proofs/` (disajikan melalui rute `/uploads/proofs/:filename` dengan header `X-Content-Type-Options: nosniff` dan `Content-Disposition: inline`).
- **Batas Ukuran:** Maksimal **2 MB** (`2 * 1024 * 1024` bytes); file lebih besar ditolak dengan `413 Payload Too Large`.
- **Validasi Tipe File (Ganda):**
  1. Whitelist MIME (`image/jpeg`, `image/png`, `image/webp`) dan ekstensi (`.jpg`, `.jpeg`, `.png`, `.webp`).
  2. Verifikasi *magic bytes* header file di server setelah upload untuk mencegah file berbahaya yang hanya diganti ekstensinya.
- **Penamaan File:** Menggunakan `crypto.randomUUID()` + ekstensi valid; nama file asli dari client diabaikan sepenuhnya untuk mencegah *path traversal*.

---

## 6. Database Schema Blueprint (Prisma + PostgreSQL)

### 6.1 Enums

```prisma
enum Role {
  USER
  COLLECTOR
  ADMIN
}

enum OrderMode {
  PICKUP
  SELF_DROPOFF
}

enum OrderStatus {
  PENDING
  ASSIGNED
  ON_THE_WAY
  COMPLETED
  CANCELLED
}

enum TimeSlot {
  MORNING
  AFTERNOON
  EVENING
}

enum LedgerType {
  CREDIT
  DEBIT
  HOLD
  REFUND
}

enum LedgerReferenceType {
  ORDER
  REWARD_REDEMPTION
  PAYOUT_REQUEST
}

enum RedemptionStatus {
  PENDING
  FULFILLED
}

enum PayoutStatus {
  PENDING
  PROCESSED
  REJECTED
}

enum NotificationType {
  ORDER_CREATED
  ORDER_ASSIGNED
  ORDER_ON_THE_WAY
  ORDER_COMPLETED
  ORDER_CANCELLED
  REWARD_REDEEMED
  REWARD_FULFILLED
  PAYOUT_REQUESTED
  PAYOUT_PROCESSED
  PAYOUT_REJECTED
}
```

### 6.2 Model & Relasi Utama

| Model | Kolom Kunci & Tipe | Relasi & Constraint | Index Penting |
| :--- | :--- | :--- | :--- |
| **`User`** | `id` (UUID PK), `email` (String Unique), `passwordHash`, `fullName`, `phone`, `role` (`Role`, default `USER`), `defaultAddress?`, `defaultLat?` (Float), `defaultLng?` (Float), `baseDropPointId?` (FK → `DropPoint`, khusus `COLLECTOR`), `createdAt`, `updatedAt` | 1:N `Order` (as contributor), 1:N `Order` (as collector), 1:N `PointLedger`, 1:N `RefreshToken`, 1:N `RewardRedemption`, 1:N `PayoutRequest`, 1:N `Notification`, N:1 `DropPoint` (`baseDropPoint`) | `@@index([role])` |
| **`RefreshToken`** | `id` (UUID PK), `tokenHash` (String Unique), `userId` (FK), `expiresAt`, `revokedAt?`, `createdAt` | N:1 `User` (`onDelete: Cascade`) | `@@index([userId, revokedAt])` |
| **`WasteCategory`** | `id` (UUID PK), `name` (String Unique), `slug` (String Unique), `description?`, `pointsPerKg` (Int), `co2FactorPerKg` (Decimal(6,3)), `isActive` (Boolean, default `true`), `createdAt`, `updatedAt` | M:N `DropPoint` (via `DropPointCategory`), 1:N `OrderItem` | `@@index([isActive])` |
| **`DropPoint`** | `id` (UUID PK), `name`, `address`, `lat` (Float), `lng` (Float), `operatingHours` (String, misal `"08:00 - 17:00"`), `maxCapacityKg` (Decimal(10,2)), `currentLoadKg` (Decimal(10,2), default `0`), `isActive` (Boolean, default `true`), `createdAt`, `updatedAt` | M:N `WasteCategory` (via `DropPointCategory`), 1:N `Order`, 1:N `User` (collectors), 1:N `EvacuationLog` | `@@index([isActive])` |
| **`DropPointCategory`** | `dropPointId` (FK), `wasteCategoryId` (FK) | Composite PK `@@id([dropPointId, wasteCategoryId])` | `@@index([wasteCategoryId])` |
| **`Order`** | `id` (UUID PK), `bookingCode` (String Unique, misal `ECO-8492`), `mode` (`OrderMode`), `status` (`OrderStatus`, default `PENDING`), `userId` (FK), `collectorId?` (FK → `User`), `dropPointId?` (FK → `DropPoint`), `scheduledDate` (DateTime), `timeSlot` (`TimeSlot`), `pickupAddress?`, `pickupLat?` (Float), `pickupLng?` (Float), `userNotes?`, `collectorNotes?`, `cancellationReason?`, `proofImageUrl?`, `totalEstimatedWeightKg` (Decimal(10,2)), `totalActualWeightKg?` (Decimal(10,2)), `totalPointsEarned?` (Int), `totalCo2SavedKg?` (Decimal(10,3)), `completedAt?`, `createdAt`, `updatedAt` | N:1 `User` (contributor), N:1 `User?` (collector), N:1 `DropPoint?`, 1:N `OrderItem`, 1:N `OrderStatusHistory` | `@@index([userId, createdAt])`, `@@index([collectorId, status, scheduledDate])`, `@@index([status, mode, scheduledDate])` |
| **`OrderItem`** | `id` (UUID PK), `orderId` (FK), `wasteCategoryId` (FK), `estimatedWeightKg` (Decimal(10,2)), `actualWeightKg?` (Decimal(10,2)), **`pointsPerKgSnapshot`** (Int), **`co2FactorSnapshot`** (Decimal(6,3)), `pointsAwarded?` (Int), `co2SavedKg?` (Decimal(10,3)) | N:1 `Order` (`onDelete: Cascade`), N:1 `WasteCategory`, `@@unique([orderId, wasteCategoryId])` | `@@index([wasteCategoryId])` |
| **`OrderStatusHistory`** | `id` (UUID PK), `orderId` (FK), `fromStatus?` (`OrderStatus`), `toStatus` (`OrderStatus`), `changedById` (FK → `User`), `note?`, `createdAt` | N:1 `Order` (`onDelete: Cascade`), N:1 `User` | `@@index([orderId, createdAt])` |
| **`PointLedger`** | `id` (UUID PK), `userId` (FK), `type` (`LedgerType`), `amount` (Int — positif utk `CREDIT`/`REFUND`, negatif utk `DEBIT`/`HOLD`), `balanceAfter` (Int), `referenceType` (`LedgerReferenceType`), `referenceId` (String), `description` (String), `createdAt` | N:1 `User` (append-only, tanpa `updatedAt`) | `@@index([userId, createdAt])`, `@@index([referenceType, referenceId])` |
| **`Reward`** | `id` (UUID PK), `name`, `description`, `category` (String, misal `"VOUCHER"`, `"DONATION"`), `pointsCost` (Int), `stock` (Int), `imageUrl?`, `isActive` (Boolean, default `true`), `createdAt`, `updatedAt` | 1:N `RewardRedemption` | `@@index([isActive, stock])` |
| **`RewardRedemption`** | `id` (UUID PK), `userId` (FK), `rewardId` (FK), `pointsSpent` (Int), `claimCode` (String Unique), `status` (`RedemptionStatus`, default `PENDING`), `fulfilledById?` (FK → `User`), `fulfilledAt?`, `createdAt` | N:1 `User`, N:1 `Reward`, N:1 `User?` (admin) | `@@index([userId, createdAt])`, `@@index([status])` |
| **`PayoutRequest`** | `id` (UUID PK), `userId` (FK), `pointsAmount` (Int), `rupiahEquivalent` (Int), `destinationType` (String, misal `"BANK"`, `"EWALLET"`), `providerName` (String, misal `"BCA"`, `"GoPay"`), `accountNumber`, `accountHolderName`, `status` (`PayoutStatus`, default `PENDING`), `adminNotes?`, `processedById?` (FK → `User`), `processedAt?`, `createdAt` | N:1 `User`, N:1 `User?` (admin) | `@@index([userId, createdAt])`, `@@index([status, createdAt])` |
| **`EvacuationLog`** | `id` (UUID PK), `dropPointId` (FK), `adminId` (FK → `User`), `evacuatedWeightKg` (Decimal(10,2)), `notes?`, `evacuatedAt` (DateTime, default `now()`) | N:1 `DropPoint`, N:1 `User` | `@@index([dropPointId, evacuatedAt])` |
| **`Notification`** | `id` (UUID PK), `userId` (FK), `type` (`NotificationType`), `title`, `message`, `referenceId?`, `isRead` (Boolean, default `false`), `createdAt` | N:1 `User` (`onDelete: Cascade`) | `@@index([userId, isRead, createdAt])` |

---

## 7. REST API Contract Overview

Semua endpoint berada di bawah prefix `/api` dan mengembalikan amplop JSON konsisten:
- **Sukses:** `{ "success": true, "data": ..., "meta"?: { "page", "limit", "total" } }`
- **Error:** `{ "success": false, "error": { "code": "ERROR_CODE", "message": "...", "details"?: [...] } }`

### 7.1 Auth, Profil & Sistem

| Method | Path | Role | Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Health check server & koneksi PostgreSQL. |
| `POST` | `/api/auth/register` | Public | Registrasi akun `USER` baru. |
| `POST` | `/api/auth/login` | Public | Login email/password → Access Token + HttpOnly Refresh Cookie. |
| `POST` | `/api/auth/refresh` | Auth Cookie | Rotasi Refresh Token dan terbitkan Access Token baru. |
| `POST` | `/api/auth/logout` | Authenticated | Cabut Refresh Token & hapus cookie. |
| `GET` | `/api/users/me` | Authenticated | Ambil profil akun yang sedang login (termasuk alamat default). |
| `PATCH` | `/api/users/me` | Authenticated | Perbarui profil, alamat default, dan pin koordinat rumah. |
| `PATCH` | `/api/users/me/password` | Authenticated | Ganti password dengan verifikasi password lama. |

### 7.2 Publik — Spasial & Master Data

| Method | Path | Role | Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/drop-points` | Public | Daftar drop-point aktif; mendukung query `lat`, `lng` (Haversine sort), `categoryId`, `availableOnly`, `search`. |
| `GET` | `/api/drop-points/:id` | Public | Detail satu drop-point beserta kategori diterima & rasio kapasitas. |
| `GET` | `/api/waste-categories` | Public | Daftar kategori limbah aktif beserta `pointsPerKg` dan `co2FactorPerKg`. |

### 7.3 Contributor (`USER`) — Order, Wallet, Reward, Payout & Notifikasi

| Method | Path | Role | Deskripsi |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/orders` | `USER` | Buat order baru (`PICKUP` atau `SELF_DROPOFF`) dengan snapshot tarif. |
| `GET` | `/api/orders` | `USER` | Riwayat order milik sendiri (filter `status`, `mode`, paginasi). |
| `GET` | `/api/orders/:id` | `USER`, `COLLECTOR`, `ADMIN` | Detail order lengkap termasuk `items` dan `statusHistory` (dengan cek kepemilikan). |
| `PATCH` | `/api/orders/:id/cancel` | `USER` | Batalkan order milik sendiri (hanya jika status `PENDING`). |
| `GET` | `/api/wallet/summary` | `USER` | Saldo Eco-Points aktif, total kg terkumpul, dan total kg $\text{CO}_2\text{e}$ dicegah. |
| `GET` | `/api/wallet/ledger` | `USER` | Riwayat mutasi `PointLedger` (paginasi, filter `type`). |
| `GET` | `/api/rewards` | `USER`, `ADMIN` | Daftar katalog reward aktif. |
| `POST` | `/api/rewards/:id/redeem` | `USER` | Tukar poin dengan reward secara atomik → kembalikan `claimCode`. |
| `GET` | `/api/redemptions` | `USER` | Riwayat penukaran reward milik sendiri. |
| `POST` | `/api/payouts` | `USER` | Ajukan penarikan poin simulasi (atomik `HOLD` di `PointLedger`). |
| `GET` | `/api/payouts` | `USER` | Riwayat pengajuan tarik poin milik sendiri. |
| `GET` | `/api/notifications` | Authenticated | Daftar notifikasi in-app + `unreadCount`. |
| `PATCH` | `/api/notifications/:id/read` | Authenticated | Tandai satu notifikasi sebagai sudah dibaca. |
| `PATCH` | `/api/notifications/read-all` | Authenticated | Tandai seluruh notifikasi pengguna sebagai sudah dibaca. |

### 7.4 Collector (`COLLECTOR`) — Manifest, Lapangan & Self Drop-Off

| Method | Path | Role | Deskripsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/collector/tasks` | `COLLECTOR` | Daily Task Manifest (`PICKUP` ditugaskan ke kurir ini, urut prioritas & slot). |
| `PATCH` | `/api/collector/orders/:id/start` | `COLLECTOR` | Transisi `ASSIGNED` → `ON_THE_WAY`. |
| `GET` | `/api/collector/dropoff/lookup/:bookingCode` | `COLLECTOR` | Cari order `SELF_DROPOFF` berstatus `PENDING` berdasarkan kode/QR `ECO-XXXX`. |
| `POST` | `/api/collector/orders/:id/complete` | `COLLECTOR` | `multipart/form-data`: input berat aktual, `collectorNotes` (wajib jika selisih > 20%), opsional `proofImage` (≤ 2 MB) → eksekusi transaksi penyelesaian atomik. |

### 7.5 Admin (`ADMIN`) — Command Center, Dispatch, Fulfillment & Analitik

| Method | Path | Role | Deskripsi |
| :--- | :--- | :--- | :--- |
| `POST` / `PATCH` / `DELETE` | `/api/admin/drop-points` (`/:id`) | `ADMIN` | Tambah, ubah, atau nonaktifkan drop-point & relasi kategori limbahnya. |
| `POST` | `/api/admin/drop-points/:id/evacuate` | `ADMIN` | Catat `EvacuationLog` dan reset `currentLoadKg = 0` secara atomik. |
| `GET` | `/api/admin/drop-points/:id/evacuations` | `ADMIN` | Riwayat log pengosongan drop-point. |
| `POST` / `PATCH` / `DELETE` | `/api/admin/waste-categories` (`/:id`) | `ADMIN` | Kelola master kategori limbah & tarif poin/CO2. |
| `GET` | `/api/admin/dispatch/pending` | `ADMIN` | Daftar order `PICKUP` berstatus `PENDING`. |
| `GET` | `/api/admin/dispatch/orders/:id/recommendations` | `ADMIN` | Daftar kurir terurut berdasarkan *Smart Collector Weighted Scoring*. |
| `PATCH` | `/api/admin/dispatch/orders/:id/assign` | `ADMIN` | Tugaskan kurir (dan opsional `dropPointId`) → `PENDING` → `ASSIGNED`. |
| `PATCH` | `/api/admin/orders/:id/cancel` | `ADMIN` | Batalkan order non-terminal dengan `cancellationReason` wajib. |
| `GET` | `/api/admin/orders` | `ADMIN` | Daftar seluruh order dengan filter status, mode, tanggal, drop-point. |
| `POST` / `PATCH` / `DELETE` | `/api/admin/rewards` (`/:id`) | `ADMIN` | Kelola katalog reward & stok. |
| `GET` | `/api/admin/redemptions` | `ADMIN` | Daftar seluruh klaim reward warga (filter `status`). |
| `PATCH` | `/api/admin/redemptions/:id/fulfill` | `ADMIN` | Ubah status klaim reward `PENDING` → `FULFILLED`. |
| `GET` | `/api/admin/payouts` | `ADMIN` | Daftar seluruh pengajuan tarik poin warga (filter `status`). |
| `PATCH` | `/api/admin/payouts/:id/process` | `ADMIN` | Setujui & tandai payout `PROCESSED` (dengan `adminNotes` simulasi). |
| `PATCH` | `/api/admin/payouts/:id/reject` | `ADMIN` | Tolak payout (`REJECTED`, `adminNotes` wajib) + refund atomik ke `PointLedger`. |
| `GET` | `/api/admin/analytics/overview` | `ADMIN` | Data 4 KPI utama, tren tonase bulanan per kategori, rasio mode, & top okupansi drop-point. |
| `GET` | `/api/admin/reports/export` | `ADMIN` | Unduh file `text/csv` rekap order `COMPLETED` (filter opsional `startDate`, `endDate`). |
| `GET` | `/api/admin/users` | `ADMIN` | Daftar seluruh pengguna (`USER` & `COLLECTOR`) dengan filter peran, status aktif/nonaktif, pencarian, & paginasi. |
| `PATCH` | `/api/admin/users/:id/status` | `ADMIN` | Suspend / reaktivasi akun pengguna (`isActive`, `suspendReason`) serta mencabut seluruh `RefreshToken` aktif saat suspensi. |
| `POST` | `/api/admin/payouts/:id/dispatch-gateway` | `ADMIN` | Eksekusi pencairan poin via Disbursement Gateway Adapter (`SIMULATOR` / `XENDIT_SANDBOX`) dengan *idempotency key*. |
| `POST` | `/api/webhooks/disbursement` | Webhook HMAC | Callback asinkron dari gateway disbursement dengan verifikasi signature HMAC-SHA256 (`crypto.timingSafeEqual`). |
| `PATCH` | `/api/collector/orders/:id/location` | `COLLECTOR` | Pembaruan koordinat GPS kurir (otomatis via `watchPosition` 20 detik atau manual) + push SSE `courier:location` ke warga. |
| `POST` | `/api/orders/:id/review` | `USER` | Ulasan & rating warga terhadap order yang telah `COMPLETED`. |
| `GET` | `/api/wallet/achievements` & `/api/wallet/leaderboard` | `USER` | Progres tier, lencana pencapaian, misi bulanan, dan papan peringkat kontributor Bandung. |

### 7.6 Real-Time SSE

| Method | Path | Role | Deskripsi |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/events/ticket` | Authenticated | Terbitkan *single-use ticket* (TTL 30 detik) untuk membuka stream SSE. |
| `GET` | `/api/events/stream?ticket=...` | Ticket Auth | Membuka koneksi *Server-Sent Events* persisten per pengguna. |

---

## 8. UI/UX High-Level Guidelines

### 8.1 Prinsip Layout & Identitas Visual (v6.2 Material You Pure Botanical Mint)
- **Pendekatan Layout:** Menggunakan sistem **Bento Grid / Card** yang modern, modular, dengan top navigation floating pill (tanpa sidebar) yang beradaptasi mulus di Desktop, Tablet, Mobile Portrait, dan Mobile Landscape.
- **Palet & Tipografi:** Menggunakan tema **Material You Pure Botanical Mint** (`#FFFFFF` canvas, `#F4F7F5` Bento card, `#167956` Botanical Emerald, `#CBEEDD` Soft Mint-Jade, `#101A15` Deep Botanical Ink) dengan tipografi tunggal `Plus Jakarta Sans` (`tabular-nums`). Spesifikasi lengkap merujuk pada [DESIGN.md](./DESIGN.md) dan [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md).

### 8.2 Struktur Halaman Utama (Sitemap)
- **Publik & Auth:**
  - `/` - **Landing Page**: Hero ilustrasi Pure Botanical Mint, kalkulator estimasi poin/$\text{CO}_2\text{e}$, statistik jaringan Bandung, dan FAQ.
  - `/explore` - **Explore Map**: Peta Leaflet *split Bento view* (daftar hub terdekat + peta + filter multi-kriteria + Detail Drawer Drop-Point).
  - `/login` & `/register` - Halaman autentikasi dengan panel **3 Tombol Quick Demo Login** (Warga, Kurir, Admin).
- **Warga (`USER`):**
  - `/dashboard` - Bento overview: Saldo Eco-Points, Dampak $\text{CO}_2\text{e}$, Misi Bulanan tersinkron dengan Pencapaian, Order Aktif (*live SSE*), akses cepat Booking.
  - `/orders/new` - Form Booking 2 Mode (`PICKUP` / `SELF_DROPOFF`, batas maks 3 order aktif anti-spam) + Kalkulator Estimasi Instan.
  - `/orders` & `/orders/:id` - Riwayat pesanan (filter URL-persisted), Timeline `OrderStatusHistory`, Live ETA & `CourierLiveMap` via SSE, QR Code (`SELF_DROPOFF`), ulasan order, tombol batal (`PENDING`).
  - `/wallet` - Eco-Wallet, mutasi `PointLedger`, dan penarikan saldo (Payout).
  - `/rewards` - Katalog Reward & riwayat klaim.
  - `/achievements` - Tier kontributor, lencana publik, misi bulanan, dan leaderboard.
  - `/profile` - Edit profil, ganti password, dan pin alamat default rumah.
- **Kurir (`COLLECTOR`):**
  - `/collector` - Daily Task Manifest (mobile-first: daftar tugas di atas ringkasan), auto GPS `watchPosition` saat `ON_THE_WAY`, modal detail tugas + Google Maps, pembatalan lapangan dengan alasan wajib, dan verifikasi timbangan.
  - `/collector/dropoff` - Verifikasi cepat kode booking (`ECO-XXXX`) / QR Code untuk `SELF_DROPOFF`.
- **Admin (`ADMIN`):**
  - `/admin` - Bento Dashboard Analitik (KPI, grafik Recharts tonase & rasio mode, top okupansi, ekspor CSV).
  - `/admin/dispatch` - *Smart Dispatch Board* dengan rekomendasi kurir ber-skor, **SLA Reassign** (`ASSIGNED` -> `ASSIGNED`), dan detail pesanan.
  - `/admin/drop-points` - CRUD Drop-Point dengan pemilih koordinat peta & modal *Evacuation Log*.
  - `/admin/categories` - Master Kategori Limbah & Tarif Poin/$\text{CO}_2$.
  - `/admin/rewards` - Manajemen Katalog Reward & Fulfillment Klaim.
  - `/admin/payouts` - Verifikasi Payout Manual maupun **Via Gateway** (`SIMULATOR` / `XENDIT_SANDBOX` + Webhook HMAC-SHA256).
  - `/admin/users` - Manajemen Pengguna & Kurir (daftar terpaginasi, filter peran/status, suspend & reaktivasi akun dengan pencabutan sesi langsung).

---

## 9. Non-Functional Requirements

### 9.1 Keamanan (Baseline OWASP)
- **Autentikasi & Sesi:** Password di-hash dengan `bcryptjs` (cost factor ≥ 10); Access Token berumur pendek (15 menit) disimpan di memori client (Zustand), bukan `localStorage`; Refresh Token disimpan dalam HttpOnly cookie (`SameSite=Lax`, `Secure` di produksi) dengan rotasi di database.
- **Otorisasi & Anti-IDOR:** Setiap endpoint sumber daya spesifik (`orderId`, `payoutId`, `notificationId`) wajib memverifikasi `ownerId === req.user.id` atau peran yang sah di lapisan service.
- **Proteksi API:** `helmet()` untuk header keamanan HTTP, konfigurasi `cors` dengan whitelist origin frontend + `credentials: true`, serta *rate limiting* pada endpoint `/api/auth/login` dan `/api/auth/register`.
- **Integritas Input & Query:** Validasi ketat dengan Zod di batas API, query terparameterisasi melalui Prisma ORM (mencegah SQL Injection), validasi *magic bytes* pada upload file, dan sanitasi formula pada ekspor CSV.

### 9.2 Performa & Reliabilitas
- Target waktu respons API standar (non-export): `< 250 ms` pada dataset demo/menengah dengan dukungan index database yang didefinisikan di Bagian 6.2.
- Endpoint daftar historis (`orders`, `ledger`, `notifications`, `redemptions`, `payouts`) mendukung paginasi (`page`, `limit`, default `20`, maks `100`).
- Koneksi SSE dibersihkan secara deterministik saat client terputus untuk mencegah *memory leak* di proses Node.js.

### 9.3 Responsivitas & Aksesibilitas
- Desain *mobile-first* untuk alur `USER` dan `COLLECTOR` (target sentuh tombol minimal `44×44 px`), dan *desktop-first* yang tetap nyaman di tablet untuk `ADMIN`.
- Kontras warna teks/UI wajib memenuhi standar minimal WCAG AA, mendukung navigasi keyboard, dan tidak menyampaikan status hanya lewat warna (selalu disertai teks atau ikon).

### 9.4 Seeder & Demo Readiness
Skrip seeding (`prisma/seed.ts`) harus **idempoten** (aman dijalankan berulang) dan menyediakan skenario realistis siap demo:
- **Akun Demo (Quick Demo Login):**
  - 1 akun `ADMIN`
  - 3 akun `COLLECTOR` yang terikat pada drop-point berbeda (agar fitur *Smart Collector Recommendation* langsung menunjukkan variasi jarak & beban tugas).
  - 2 akun `USER` (1 akun utama untuk tombol Quick Demo Login dengan riwayat order, poin, dan notifikasi yang kaya; 1 akun warga tambahan untuk memperkaya data analitik).
- **Master Kategori Limbah (5 kategori):** Plastik PET, Kardus & Kertas, Minyak Jelantah, Logam/Kaleng, dan E-Waste Kecil dengan tarif poin/kg dan koefisien $\text{CO}_2\text{e}$/kg yang realistis.
- **Drop-Point (≥ 6 lokasi):** Koordinat realistis dalam satu wilayah kota dengan variasi okupansi sengaja disiapkan mencakup semua zona: Tersedia (`<70%`), Hampir Penuh (`70%–95%`), dan Penuh (`>95%`), plus 1 drop-point kritis `>80%` untuk KPI admin.
- **Data Transaksi Awal:** Order di seluruh status FSM (`PENDING`, `ASSIGNED`, `ON_THE_WAY`, `COMPLETED`, `CANCELLED`) untuk mode `PICKUP` dan `SELF_DROPOFF` (termasuk minimal 1 kode `SELF_DROPOFF` `PENDING` siap diverifikasi kurir), riwayat `PointLedger` konsisten, 4+ item katalog Reward, minimal 1 `PayoutRequest` `PENDING`, dan 1 `EvacuationLog` historis.

---

## 10. Explicit Non-Goals (Out of Scope)

Fitur-fitur berikut **sengaja tidak dikembangkan** pada EcoDrop Suite untuk menjaga fokus arsitektur dan ruang lingkup:

| # | Fitur di Luar Cakupan | Pengganti / Pendekatan di EcoDrop Suite |
| :-: | :--- | :--- |
| 1 | **Real-Time Chat & WebSocket / Socket.io** | Komunikasi real-time satu arah menggunakan **Server-Sent Events (SSE)** untuk pembaruan status, saldo, notifikasi, dan koordinat GPS kurir (`courier:location`). |
| 2 | **Transfer Uang Produksi Nyata** | **Disbursement Gateway Adapter** (`SIMULATOR` default + `XENDIT_SANDBOX` opsional) lengkap dengan *idempotency key*, webhook **HMAC-SHA256**, serta mekanisme `HOLD` & `REFUND` atomik. |
| 3 | **Optimasi Rute Kompleks (VRP / TSP)** | **Smart Collector Recommendation** menggunakan *weighted scoring* (beban tugas harian + jarak Haversine) dan fitur **SLA Reassign**. |
| 4 | **AI / Computer Vision** pendeteksi gambar limbah | Pemilihan kategori terstruktur + verifikasi timbangan aktual & foto bukti manual oleh kurir. |
| 5 | **Email SMTP & Mobile Push Notification (FCM)** | Notifikasi in-app tersimpan di database + push *real-time* melalui SSE. |
| 6 | **Multi-Tenant / Manajemen Invoice B2B Pabrik Daur Ulang** | Fokus pada satu entitas pengelola kota/komunitas lengkap dengan *Evacuation Log* dan ekspor CSV. |

---

## 11. Phased Implementation Roadmap

Eksekusi dibagi menjadi **5 fase modular** yang masing-masing menghasilkan *deliverable* terverifikasi sebelum berlanjut ke fase berikutnya.

### Fase 1 — Foundation, Database, Auth & Seeding
- **Cakupan:**
  - Inisialisasi struktur monorepo `client/`, `server/`, dan `docker-compose.yml` (PostgreSQL 16 Alpine pada host port `5433:5432`).
  - Implementasi skema Prisma lengkap (`schema.prisma`), migrasi awal, dan skrip `seed.ts` idempoten.
  - Setup Express server (`Helmet`, `CORS`, `Zod` error handler, centralized logger/error middleware, `/api/health`).
  - Modul Autentikasi & Profil: Register, Login, Refresh Token Rotation (HttpOnly Cookie), Logout, RBAC middleware, Profil + alamat default.
  - Setup kerangka React (`client/`) + Tailwind + shadcn/ui + Zustand auth store + Axios refresh interceptor + Halaman Login/Register lengkap dengan **3 Tombol Quick Demo Login**.
- **Definition of Done (DoD):**
  - PostgreSQL berjalan di `localhost:5433`, migrasi & seeding sukses tanpa error.
  - Ketiga tombol Quick Demo Login berhasil masuk ke role masing-masing, rute terproteksi menolak role tidak sah (`403`), dan refresh token berotasi bersih.

### Fase 2 — Spatial Exploration & Master Data Management
- **Cakupan:**
  - Backend: endpoint publik drop-point (Haversine sorting + filter multi-kriteria) dan master kategori limbah; endpoint Admin CRUD Drop-Point, CRUD Kategori Limbah, dan transaksi atomik `EvacuationLog`.
  - Frontend: halaman Publik Explore Map (`react-leaflet`) dengan marker indikator kapasitas (`<70%`, `70%–95%`, `>95%`), Geolocation / klik pin manual, filter multi-kriteria, Detail Drawer + tombol "Setor ke Sini".
  - Frontend Admin: halaman manajemen Drop-Point (dengan pemilih pin peta & modal Catat Pengosongan) serta manajemen Master Kategori Limbah.
- **Definition of Done (DoD):**
  - Pengurutan jarak Haversine terverifikasi akurat terhadap koordinat uji, filter kombinasi bekerja benar, dan aksi *Evacuation Log* mereset `currentLoadKg = 0` sambil menyimpan rekam historisnya.

### Fase 3 — Reverse Logistics, FSM, Smart Dispatch & Collector Flow
- **Cakupan:**
  - Backend: pembuatan order `PICKUP` & `SELF_DROPOFF` (snapshot tarif, kode `ECO-XXXX`), pembatalan order, engine validasi FSM + `OrderStatusHistory`, *Smart Collector Weighted Scoring*, assignment kurir, manifest kurir, lookup `SELF_DROPOFF`, konfigurasi Multer (≤ 2 MB + *magic bytes*), aturan discrepancy notes > 20%, dan transaksi atomik penyelesaian order (poin + ledger `CREDIT` + increment `currentLoadKg`).
  - Frontend `USER`: Form Booking 2 Mode + Kalkulator Estimasi Instan, halaman detail order dengan Timeline `OrderStatusHistory` dan QR Code (`SELF_DROPOFF`).
  - Frontend `ADMIN`: *Smart Dispatch Board* dengan badge "Rekomendasi Terbaik" & pembatalan order.
  - Frontend `COLLECTOR`: Daily Task Manifest, tombol Google Maps, halaman Verifikasi Timbangan & upload bukti foto, serta halaman Verifikasi Self Drop-Off.
- **Definition of Done (DoD):**
  - Seluruh transisi FSM valid bekerja dan transisi ilegal mengembalikan `409 Conflict`.
  - Selisih timbangan > 20% tanpa `collectorNotes` ditolak oleh UI dan API; perubahan tarif kategori tidak mengubah poin order lama; penyelesaian order memperbarui ledger dan kapasitas drop-point secara atomik.

### Fase 4 — Atomic Eco-Wallet, Rewards, Simulated Payout & Real-Time SSE
- **Cakupan:**
  - Backend: endpoint Eco-Wallet & `PointLedger`, CRUD & penukaran Reward atomik (row-lock + stok guard), alur `PayoutRequest` (`HOLD` → `PROCESSED` / `REJECTED` + `REFUND`), Notifikasi In-App, serta modul SSE (`POST /api/events/ticket`, `GET /api/events/stream`, heartbeat, cleanup).
  - Frontend `USER`: halaman Eco-Wallet (saldo, dampak $\text{CO}_2\text{e}$, tabel ledger, katalog reward & kode klaim, form & riwayat payout), integrasi `EventSource` global untuk update *real-time* timeline order/saldo/lonceng notifikasi.
  - Frontend `ADMIN`: halaman Fulfillment Reward & verifikasi Payout (Proses / Tolak dengan refund otomatis).
- **Definition of Done (DoD):**
  - Uji konkurensi penukaran reward / payout simultan tidak pernah menghasilkan saldo negatif atau stok negatif.
  - Saat kurir menyelesaikan order di satu tab, timeline dan saldo di tab warga terbarui otomatis via SSE tanpa reload halaman.

### Fase 5 — Analytics Dashboard, CSV Export, Polish & Verification
- **Cakupan:**
  - Backend: agregasi KPI analitik (tonase bulan ini, total $\text{CO}_2\text{e}$, order aktif, drop-point kritis > 80%), data grafik tren bulanan per kategori & rasio mode, serta endpoint ekspor CSV dengan sanitasi formula.
  - Frontend `ADMIN`: Dashboard Analitik Bento Grid dengan grafik Recharts & tombol unduh CSV.
  - Verifikasi menyeluruh: responsivitas mobile/tablet/desktop, pemeriksaan aksesibilitas & konsistensi visual sesuai `DESIGN_SYSTEM.md`, serta uji end-to-end seluruh skenario utama (Warga, Kurir, Admin).
- **Definition of Done (DoD):**
  - Grafik dan KPI cocok dengan data aktual database, file CSV terbuka bersih dan aman, nol error build TypeScript (`client/` & `server/`), dan seluruh skenario portofolio berjalan mulus dengan akun demo.
