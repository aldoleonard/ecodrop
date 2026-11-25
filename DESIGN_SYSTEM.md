# Design System — EcoDrop Suite

> **Status Dokumen:** Draft Final (Menunggu Persetujuan Eksekusi)  
> **Versi:** 1.0  
> **Tanggal:** 2026-11-25  
> **Referensi Produk:** [PRD.md](./PRD.md)  
> **Target Implementasi:** React + Tailwind CSS + shadcn/ui + Leaflet (`react-leaflet`) + Recharts + Lucide React

---

## 1. Design Philosophy & Aesthetic Direction

### 1.1 Tema Visual: *Civic Slate & Maritime Cobalt*
EcoDrop Suite adalah platform **reverse logistics** dan **buku besar poin lingkungan (ledger)** yang dipakai oleh tiga profil operasional berbeda (Warga, Kurir lapangan di bawah sinar matahari, dan Admin pengelola data padat). Tema visual yang dipilih adalah **Civic Slate & Maritime Cobalt**:

- **Light-Mode Primary yang Presisi:** Kanvas terang dingin (`#F4F6F9`) dengan permukaan kartu putih bersih (`#FFFFFF`) menjamin keterbacaan optimal bagi kurir di lapangan terbuka, kejernihan peta Leaflet, serta kenyamanan membaca tabel analitik Admin berjam-jam.
- **Identitas Infrastruktur & Fintech Ledger:** Warna brand utama **Maritime Cobalt (`#0C4A6E`)** memancarkan kesan infrastruktur kota yang tepercaya dan tegas, sementara aksen **Sovereign Plum (`#6D28D9`)** dikhususkan secara disiplin untuk nilai mata uang **Eco-Points** dan *reward* agar saldo langsung tertangkap mata tanpa mencampuradukkannya dengan status operasional.
- **Ketegasan Data di Atas Dekorasi:** Seluruh angka berat (`kg`), poin (`PTS`), emisi (`kg CO₂e`), kode booking (`ECO-XXXX`), dan koordinat menggunakan font monospace *tabular* sehingga kolom angka sejajar presisi dan mudah dibandingkan secara visual.

### 1.2 Prinsip Bento Grid / Card
Pendekatan **Bento Grid / Card** digunakan secara fungsional untuk memisahkan domain informasi dengan bobot berbeda dalam satu layar:
- **Ukuran Kartu Mengikuti Bobot Keputusan:** Kartu utama (seperti saldo Eco-Points, peta interaktif, atau antrean *Smart Dispatch*) mendapat porsi grid lebih lebar (`col-span-8` / `col-span-6`), sementara metrik pendukung dan ringkasan dampak mendapat sel ringkas (`col-span-3` / `col-span-4`).
- **Struktur Berbasis Garis Tipis, Bukan Bayangan Tebal:** Hierarki dibentuk oleh kontras permukaan (`#F4F6F9` kanvas vs `#FFFFFF` kartu vs `#EDF1F7` sub-permukaan) dan garis tepi `1px solid #DCE3EC`. Elevasi bayangan (*shadow*) dibatasi khusus untuk lapisan mengambang (*drawer*, *popover*, *tooltip*, kontrol peta).

### 1.3 Daftar Pantangan Visual (Hard Rules & Anti-AI-Slop)
1. **DILARANG Warna Hijau & Terakota:** Tidak ada warna dominan hijau (emerald/forest/mint/lime) maupun terakota/burnt orange di elemen brand, tombol utama, navigasi, atau ilustrasi.
2. **DILARANG Gradasi Generik & Efek Neon:** Tidak ada gradasi biru-ungu, *mesh gradient* dekoratif, *colored glow*, atau *backdrop-blur glassmorphism* massal di seluruh kartu. Semua permukaan inti bersifat solid matte.
3. **DILARANG Emoji & Ilustrasi Klise:** Tidak ada emoji di label UI, heading, atau tombol; tidak ada ilustrasi daun kartun, bumi tersenyum, atau karakter 3D generik. Gunakan ikon Lucide konsisten (`strokeWidth={1.75}`) hanya jika memperjelas makna.
4. **DILARANG *Pill-Everything* & *Decorative Pulse*:** Radius sudut dibedakan per tingkat komponen (kartu, tombol, badge); titik status hanya boleh menandai status *real-time* yang nyata tanpa animasi *ping/pulse* terus-menerus.
5. **DILARANG Angka Fiktif:** Setiap KPI, delta tren, atau baris feed wajib berasal dari data API/database nyata atau menampilkan *empty state* yang jujur.

---

## 2. Color System & Semantic Design Tokens

### 2.1 Palet Utama & Pemetaan Variabel CSS (Tailwind + shadcn/ui)
Didefinisikan dalam `client/src/index.css` menggunakan format HSL yang kompatibel langsung dengan konvensi `shadcn/ui`:

```css
:root {
  /* Surfaces & Neutrals */
  --background: 216 26% 97%;         /* #F4F6F9 — Canvas / Page Background */
  --foreground: 222 47% 11%;         /* #0F172A — Primary Ink */
  --card: 0 0% 100%;                 /* #FFFFFF — Bento Card Surface */
  --card-foreground: 222 47% 11%;    /* #0F172A */
  --popover: 0 0% 100%;              /* #FFFFFF */
  --popover-foreground: 222 47% 11%; /* #0F172A */

  /* Subtle Surface & Borders */
  --muted: 216 33% 95%;              /* #EDF1F7 — Nested Surface / Table Head / Chips */
  --muted-foreground: 216 18% 39%;   /* #526075 — Secondary / Metadata Ink */
  --border: 214 27% 89%;             /* #DCE3EC — Structural Bento Card Border */
  --input: 212 16% 55%;              /* #7A8B9E — Interactive Control Border (>=3:1 vs #FFF) */
  --ring: 202 80% 24%;               /* #0C4A6E — Focus Ring */

  /* Brand Actions (Non-Green, Non-Terracotta) */
  --primary: 202 80% 24%;            /* #0C4A6E — Maritime Cobalt (Primary CTA) */
  --primary-foreground: 0 0% 100%;   /* #FFFFFF */
  --primary-hover: 197 79% 15%;      /* #083344 — Maritime Deep Hover */
  --primary-soft: 204 94% 94%;       /* #E0F2FE — Active Nav / Selected Surface */

  --secondary: 217 33% 17%;          /* #1E293B — Carbon Slate (Secondary Solid CTA) */
  --secondary-foreground: 0 0% 100%; /* #FFFFFF */

  /* Domain Accent — Eksklusif Eco-Points & Reward Currency */
  --accent: 263 70% 50%;             /* #6D28D9 — Sovereign Plum */
  --accent-foreground: 0 0% 100%;    /* #FFFFFF */
  --accent-soft: 250 100% 98%;       /* #F5F3FF — Eco-Points Card/Chip Tint */
  --accent-ink: 263 69% 42%;         /* #5B21B6 — High-Contrast Plum Text */
  --accent-border: 251 91% 91%;      /* #DDD6FE */

  /* Destructive / Critical */
  --destructive: 345 83% 41%;        /* #BE123C — Crimson Rose */
  --destructive-foreground: 0 0% 100%;
  --destructive-soft: 356 100% 95%;  /* #FFE4E6 */
  --destructive-ink: 343 80% 35%;    /* #9F1239 */

  /* Radii Base */
  --radius: 0.5rem;                  /* 8px — Default Control Radius */
}
```

| Token Peran | Nama Warna | HEX | Penggunaan Spesifik |
| :--- | :--- | :---: | :--- |
| **Canvas** | Architectural Paper | `#F4F6F9` | Latar belakang utama seluruh halaman aplikasi. |
| **Bento Card** | Pure White | `#FFFFFF` | Permukaan seluruh kartu Bento, modal, dan drawer. |
| **Subtle Surface** | Mist Slate | `#EDF1F7` | Sub-panel di dalam kartu, header tabel, area filter, *skeleton base*. |
| **Card Border** | Hairline Cool | `#DCE3EC` | Border struktural `1px` untuk Bento Card dan divider. |
| **Input Border** | Steel Slate | `#7A8B9E` | Border input, select, checkbox (`3.49:1` terhadap `#FFFFFF`, lulus WCAG 1.4.11). |
| **Primary Ink** | Obsidian Slate | `#0F172A` | Judul, angka KPI, teks utama. |
| **Body Ink** | Graphite Slate | `#334155` | Paragraf isi, deskripsi kartu, isi tabel. |
| **Muted Ink** | Slate Metal | `#526075` | Label kecil, timestamp, metadata, sumbu grafik. |
| **Primary Brand** | Maritime Cobalt | `#0C4A6E` | Tombol utama, link aktif, marker terpilih, *focus ring*. |
| **Secondary Brand** | Carbon Slate | `#1E293B` | Tombol sekunder tegas (misal *Export CSV*, aksi admin). |
| **Eco-Points Accent** | Sovereign Plum | `#6D28D9` | **Khusus** saldo Eco-Points, nominal poin reward, dan badge `REFUND`. |

### 2.2 Warna Semantik Khusus Domain

Setiap status wajib memadukan **Warna + Label Teks + Ikon** (tidak pernah bergantung pada warna semata) dan menghindari hijau/terakota dengan memilih **Deep Cyan**, **Citrine Gold**, **Cobalt/Indigo**, **Sovereign Plum**, dan **Crimson Rose** (sekaligus ramah buta warna merah-hijau / *Deuteranopia*).

#### A. Status Kapasitas Drop-Point di Peta & Progress Bar
| Zona Kapasitas | Label Wajib | Ikon Lucide | Marker / Bar Fill | Badge Text | Badge Bg | Badge Border |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: |
| **`< 70%`** | Tersedia | `CheckCircle2` | `#0E7490` | `#0E7490` | `#ECFEFF` | `#A5F3FC` |
| **`70% – 95%`** | Hampir Penuh | `AlertTriangle` | `#A16207` | `#854D0E` | `#FEF9C3` | `#FDE047` |
| **`> 95%`** | Penuh | `Ban` | `#BE123C` | `#9F1239` | `#FFE4E6` | `#FDA4AF` |

> **Catatan KPI Admin (`> 80%` Kritis):** Baris drop-point dengan okupansi `> 80%` pada Admin Analytics diberi penanda teks `Kritis` menggunakan pasangan `#9F1239` di atas `#FFE4E6` untuk mendorong tindakan *Evacuation Log*.

#### B. Status Finite State Machine Order (`OrderStatus`)
| Status FSM | Label UI | Ikon Lucide | Dot / Indicator | Text HEX | Bg HEX | Border HEX |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: |
| `PENDING` | Menunggu | `Clock` | `#A16207` | `#854D0E` | `#FEF9C3` | `#FDE047` |
| `ASSIGNED` | Kurir Ditugaskan | `UserCheck` | `#1D4ED8` | `#1D4ED8` | `#EFF6FF` | `#BFDBFE` |
| `ON_THE_WAY` | Menuju Lokasi | `Truck` | `#4338CA` | `#4338CA` | `#EEF2FF` | `#C7D2FE` |
| `COMPLETED` | Selesai | `BadgeCheck` | `#0E7490` | `#0E7490` | `#ECFEFF` | `#A5F3FC` |
| `CANCELLED` | Dibatalkan | `XCircle` | `#475569` | `#475569` | `#F1F5F9` | `#CBD5E1` |

#### C. Tipe Mutasi `PointLedger` (`LedgerType`)
| Tipe Ledger | Tanda Nominal | Label UI | Text HEX | Bg HEX | Border HEX |
| :--- | :---: | :--- | :---: | :---: | :---: |
| `CREDIT` | `+` | Poin Masuk | `#0E7490` | `#ECFEFF` | `#A5F3FC` |
| `DEBIT` | `-` | Tukar Reward | `#9F1239` | `#FFE4E6` | `#FECDD3` |
| `HOLD` | `-` (Terkunci) | Penarikan Tertahan | `#854D0E` | `#FEF9C3` | `#FDE047` |
| `REFUND` | `+` | Pengembalian Poin | `#5B21B6` | `#F5F3FF` | `#DDD6FE` |

#### D. Status Fulfillment Reward & Payout
| Status | Konteks | Label UI | Text HEX | Bg HEX | Border HEX |
| :--- | :--- | :--- | :---: | :---: | :---: |
| `PENDING` | Reward & Payout | Menunggu Proses | `#854D0E` | `#FEF9C3` | `#FDE047` |
| `PROCESSED` / `FULFILLED` | Payout / Reward | Diproses / Terpenuhi | `#0E7490` | `#ECFEFF` | `#A5F3FC` |
| `REJECTED` | Payout | Ditolak (Direfund) | `#9F1239` | `#FFE4E6` | `#FECDD3` |

### 2.3 Verifikasi Kontras WCAG 2.1 AA
Seluruh pasangan warna utama telah dihitung secara matematis terhadap standar WCAG AA (`≥ 4.5:1` teks normal, `≥ 3.0:1` komponen non-teks / ikon / border kontrol):

| Pasangan Warna (Foreground on Background) | Rasio Kontras | Status WCAG AA |
| :--- | :---: | :---: |
| `#0F172A` (Primary Ink) on `#FFFFFF` (Card) | **17.85 : 1** | Pass (AAA) |
| `#334155` (Body Ink) on `#FFFFFF` (Card) | **10.35 : 1** | Pass (AAA) |
| `#526075` (Muted Ink) on `#FFFFFF` / `#F4F6F9` | **6.39 : 1** / **5.90 : 1** | Pass (AA) |
| `#FFFFFF` on `#0C4A6E` (Primary Maritime) | **9.46 : 1** | Pass (AAA) |
| `#FFFFFF` on `#6D28D9` (Eco-Points Plum) | **7.10 : 1** | Pass (AAA) |
| `#5B21B6` on `#F5F3FF` (Plum Soft Badge) | **8.19 : 1** | Pass (AAA) |
| `#0E7490` on `#ECFEFF` (Tersedia / Completed / Credit) | **5.15 : 1** | Pass (AA) |
| `#854D0E` on `#FEF9C3` (Hampir Penuh / Pending / Hold) | **6.38 : 1** | Pass (AA) |
| `#9F1239` on `#FFE4E6` (Penuh / Debit / Rejected) | **6.68 : 1** | Pass (AA) |
| `#1D4ED8` on `#EFF6FF` (Assigned) | **6.16 : 1** | Pass (AA) |
| `#4338CA` on `#EEF2FF` (On The Way) | **7.07 : 1** | Pass (AA) |
| `#475569` on `#F1F5F9` (Cancelled) | **6.92 : 1** | Pass (AA) |
| `#7A8B9E` (Input Border) on `#FFFFFF` | **3.49 : 1** | Pass (Non-Text ≥ 3:1) |
| `#0E7490` / `#A16207` / `#BE123C` (Map Pins) on `#F8FAFC` | **5.12** / **4.71** / **6.01 : 1** | Pass (Non-Text & White Icon ≥ 4.5:1) |

---

## 3. Typography & Data Formatting Rules

### 3.1 Font Pairing (Google Fonts)
| Peran | Font Family | Fallback Stack | Alasan Pemilihan |
| :--- | :--- | :--- | :--- |
| **Display & Headings** | **`Plus Jakarta Sans`** (`600`, `700`) | `system-ui, sans-serif` | Proporsi geometris-humanis yang tegas untuk judul Bento Card dan KPI besar, sangat rapi untuk bahasa Indonesia. |
| **Body & UI Controls** | **`IBM Plex Sans`** (`400`, `500`, `600`) | `system-ui, sans-serif` | Dirancang khusus untuk antarmuka industrial, formulir, dan tabel padat data; keterbacaan tinggi di ukuran `13px–14px`. |
| **Tabular Data & Codes** | **`IBM Plex Mono`** (`500`, `600`) | `ui-monospace, monospace` | Pasangan alami IBM Plex; angka `0` vs `O` dan `1` vs `l` sangat jelas untuk kode booking, berat timbangan, poin, dan koordinat. |

### 3.2 Skala Tipografi (Desktop & Mobile)

| Token Level | Penggunaan | Font Family | Desktop Size / Line Height | Mobile Size / Line Height | Weight | Tracking |
| :--- | :--- | :--- | :--- | :--- | :---: | :---: |
| `page-title` | Judul halaman (`<h1>`) | Plus Jakarta Sans | `24px` (`1.5rem`) / `32px` | `20px` (`1.25rem`) / `28px` | `700` | `-0.02em` |
| `section-title` | Judul Bento Card (`<h2>`) | Plus Jakarta Sans | `16px` (`1rem`) / `24px` | `15px` (`0.9375rem`) / `22px` | `600` | `-0.01em` |
| `kpi-figure` | Nilai utama KPI / Saldo | IBM Plex Mono | `28px` (`1.75rem`) / `34px` | `24px` (`1.5rem`) / `30px` | `600` | `-0.02em` |
| `body` | Teks utama, alamat, pesan | IBM Plex Sans | `14px` (`0.875rem`) / `21px` | `14px` (`0.875rem`) / `21px` | `400` | `0` |
| `body-strong` | Nama drop-point, label form | IBM Plex Sans | `14px` (`0.875rem`) / `20px` | `14px` (`0.875rem`) / `20px` | `500`–`600` | `0` |
| `caption` | Metadata, timestamp, helper | IBM Plex Sans | `12px` (`0.75rem`) / `18px` | `12px` (`0.75rem`) / `18px` | `400`–`500` | `0` |
| `table-head` | Header tabel & label grup nav | IBM Plex Sans | `12px` (`0.75rem`) / `16px` | `11px` (`0.6875rem`) / `16px` | `600` | `+0.03em` (uppercase) |
| `data-code` | Kode booking, berat, poin, GPS | IBM Plex Mono | `13px` (`0.8125rem`) / `18px` | `13px` (`0.8125rem`) / `18px` | `500` | `0` |

> **Aturan Zoom:** Seluruh ukuran font didefinisikan dalam `rem` (bukan `px` terkunci) tanpa container ber-`overflow: hidden` pada teks agar tetap terbaca bersih pada zoom browser `200%`.

### 3.3 Aturan Pemformatan Data Domain
Semua nilai numerik wajib menyertakan kelas Tailwind `font-mono tabular-nums`:

| Jenis Data | Format Standar (Locale `id-ID`) | Contoh Tampilan | Catatan Implementasi |
| :--- | :--- | :--- | :--- |
| **Berat Limbah** | Maks 2 desimal + satuan `kg` | `12,50 kg` / `0,80 kg` | Estimasi vs aktual sejajar kanan (*right-aligned*) di tabel. |
| **Eco-Points** | Ribuan bertitik + `PTS` | `1.450 PTS` | Mutasi wajib diawali `+` atau `-` (misal `+250 PTS`, `-500 PTS`). |
| **Reduksi Emisi** | 2 desimal + `kg CO₂e` | `18,40 kg CO₂e` | Gunakan subscript `CO₂e` (atau `CO2e` di ekspor CSV). |
| **Rupiah Simulasi** | Prefiks `Rp ` tanpa desimal | `Rp 15.000` | Ditampilkan berdampingan dengan ekuivalen poin di Payout. |
| **Kode Booking / Klaim** | Uppercase Monospace dalam chip subtle | `ECO-8492` / `RWD-7F3K9A` | Disertai tombol *Copy* berikon dengan feedback teks `"Tersalin"`. |
| **Jarak Haversine** | 2 desimal + `km` | `1,35 km` | Jika `< 1 km`, tetap `0,45 km` agar mudah dibandingkan di daftar. |
| **Koordinat Peta** | 4–5 desimal dipisah koma | `-6.2088, 106.8456` | Hanya tampil di detail admin/kurir atau *picker* peta. |
| **Waktu & Tanggal** | `DD MMM YYYY, HH:mm` WIB | `25 Nov 2026, 14:30` | Gunakan format relatif (`5 mnt lalu`) hanya untuk notifikasi baru (`< 24 jam`) dengan tooltip tanggal penuh. |

---

## 4. Bento Grid Layout & Responsive Breakpoints

### 4.1 Breakpoints & Token Geometri Seragam
- **Breakpoints:** Mobile `< 768px` (`default`/`sm`), Tablet `768px–1023px` (`md`), Desktop `≥ 1024px` (`lg`/`xl`), Container maksimal `max-w-[1440px] mx-auto`.
- **Spacing & Padding:**
  - Margin halaman luar: `px-4 py-4` (Mobile), `px-6 py-6` (Tablet/Desktop).
  - Jarak antar Bento Card: `gap-4` (`16px`) di Mobile/Tablet, `gap-5` (`20px`) di Desktop.
  - Padding internal Bento Card: `p-4` (`16px`) di Mobile, `p-5` (`20px`) di Desktop (`p-6` hanya untuk hero wallet card atau form utama).
- **Border & Radius (Terkendali per Hirarki):**
  - Bento Card utama: `rounded-2xl` (`16px`), `border border-[#DCE3EC]`, `bg-white`.
  - Inner sub-card / banner / dialog: `rounded-xl` (`12px`).
  - Tombol, input, select, nav item: `rounded-lg` (`8px`).
  - Status badge, kode booking, chip kategori: `rounded-md` (`6px`). *(Tidak menggunakan `rounded-full` untuk semua elemen; `rounded-full` khusus avatar, progress bar track, dan titik status).*
- **Shadow Policy:**
  - Bento Card diam: `shadow-none` (ground plane datar).
  - Bento Card interaktif (*hover* pada kartu klik-buka): `hover:border-[#94A3B8]` + `transition-colors`.
  - Floating surfaces (Drawer, Modal, Tooltip Recharts, Map Control): `shadow-lg shadow-slate-900/10`.

### 4.2 Pola Bento Grid per Peran

#### A. Dashboard Warga (`USER` — `/dashboard`)
Keputusan utama layar: *cek saldo + pantau order aktif + langsung setor/booking.*
- **Desktop (`lg:grid-cols-12`, `gap-5`):**
  - Baris 1: **Eco-Wallet Hero Card** (`col-span-5`, saldo `PTS` + tombol cepat "Booking Setor" & "Tukar Reward") | **Dampak Lingkungan Card** (`col-span-4`, total `kg` terkumpul + total `kg CO₂e` dicegah) | **Status Koneksi & Ringkasan Order** (`col-span-3`, jumlah order aktif + akses cepat riwayat).
  - Baris 2: **Order Aktif & Mini Timeline Live SSE** (`col-span-7`) | **Drop-Point Terdekat Anda** (`col-span-5`, 3 titik terdekat + link buka peta penuh).
- **Tablet (`md:grid-cols-6`):** Wallet (`col-span-6`) → Dampak (`col-span-3`) + Ringkasan (`col-span-3`) → Order Aktif (`col-span-6`) → Drop-Point Terdekat (`col-span-6`).
- **Mobile (`grid-cols-1`):** Stack vertikal tunggal; CTA "Booking Setor" langsung terlihat di layar pertama (*above the fold*).

#### B. Manifest Kurir (`COLLECTOR` — `/collector/manifest`)
Keputusan utama layar: *ambil tugas prioritas berikutnya, navigasi ke lokasi, timbang & selesaikan.*
- **Mobile-First (`grid-cols-1`, `gap-4`):**
  - Atas: **Compact Shift Bar** (2 metrik ringkas: Tugas Tersisa Hari Ini + Selesai Hari Ini) & tombol pintas **"Verifikasi Self Drop-Off (`ECO-XXXX`)"**.
  - Utama: Daftar vertikal kartu tugas `PICKUP` berurutan (`ON_THE_WAY` selalu di paling atas dengan border `#4338CA` 2px agar langsung teridentifikasi, diikuti `ASSIGNED`, lalu `COMPLETED` yang terlipat/redup).
- **Tablet (`md:grid-cols-2`, `gap-4`):** Shift Bar penuh di atas (`col-span-2`), kartu tugas tampil 2 kolom rapi dengan tombol aksi besar di bagian bawah setiap kartu.
- **Desktop (`lg:grid-cols-12`):** Daftar Manifest (`col-span-8`) berdampingan dengan panel **Quick Self Drop-Off Lookup** (`col-span-4`) agar petugas drop-point desktop dapat langsung mengetik kode `ECO-XXXX`.

#### C. Command Center Admin (`ADMIN` — `/admin/analytics` & `/admin/dispatch`)
Keputusan utama layar: *identifikasi titik kritis >80%, tugaskan kurir optimal, pantau tonase.*
- **Desktop (`lg:grid-cols-12`, di dalam shell Sidebar `240px`):**
  - Baris 1 (KPI Row): 4 Bento KPI Card (`col-span-3` masing-masing) — Total Tonase Bulan Ini, Total $\text{CO}_2\text{e}$ Dicegah, Order Aktif, dan **Drop-Point Kritis (>80%)** (diberi penekanan border `#FDA4AF` bila nilainya `> 0`).
  - Baris 2 (Charts): **Tren Tonase Bulanan per Kategori** (`col-span-8`) | **Rasio Mode Pickup vs Self Drop-Off** (`col-span-4`).
  - Baris 3 (Actionable Operations): **Okupansi Drop-Point Tertinggi** (`col-span-7`, dengan tombol aksi cepat "Catat Pengosongan") | **Akses Cepat Antrean Dispatch & Fulfillment** (`col-span-5`, jumlah pending + link langsung ke `/admin/dispatch` & `/admin/fulfillment`).
- **Smart Dispatch Board (`/admin/dispatch`):** Split Bento 2-panel di Desktop (`col-span-5` antrean order `PICKUP` `PENDING` | `col-span-7` panel detail order terpilih + daftar kurir dengan skor *Weighted Scoring* & badge **"Rekomendasi Terbaik"**).
- **Tablet (`md:grid-cols-6`):** KPI 2×2 (`col-span-3`), grafik stack `col-span-6`, Dispatch berubah menjadi daftar + drawer kanan.
- **Mobile (`grid-cols-1`):** Stack tunggal dengan tabel yang berubah menjadi kartu ringkas (*responsive card rows*) agar tidak memaksa scroll horizontal menyakitkan.

---

## 5. Component Specifications (Berbasis shadcn/ui)

Setiap komponen interaktif wajib memiliki `cursor-pointer` (saat enabled), `disabled:cursor-not-allowed disabled:opacity-50`, dan indikator fokus seragam:
`focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C4A6E] focus-visible:ring-offset-2`.

### 5.1 Bento KPI Card
- **Anatomi:** Header (label metrik `12px` `#526075` + ikon Lucide `18px` dalam kotak `36×36px` `rounded-lg bg-[#EDF1F7]`), Nilai Utama (`kpi-figure` `28px` `font-mono`), Footer kontekstual (satuan / periode nyata, misal `"Bulan berjalan • 42 order selesai"` — tanpa delta fiktif).
- **Varian Eco-Points:** Ikon kotak menggunakan `bg-[#F5F3FF] text-[#6D28D9]`, angka poin memakai `#5B21B6`.
- **Varian Kritis (Admin Drop-Point > 80%):** Saat nilai `> 0`, border kartu berubah `border-[#FDA4AF]` dan kotak ikon `bg-[#FFE4E6] text-[#9F1239]`.
- **State:** `default` (statis `bg-white border-[#DCE3EC]`), `loading` (skeleton 3 blok senada tinggi konten), `clickable` (jika mengarah ke halaman detail: `hover:border-[#0C4A6E]`).

### 5.2 Drop-Point Card (Daftar Peta & Drawer)
- **Anatomi:**
  1. Baris atas: Nama Drop-Point (`15px font-semibold #0F172A`) + Badge Jarak Haversine (`font-mono text-xs bg-[#EDF1F7] px-2 py-0.5 rounded-md`, misal `1,35 km`).
  2. Baris alamat & jam operasional (`12px #526075`, 1–2 baris terpotong rapi tanpa memutus angka).
  3. **Capacity Progress Bar** + status badge (`Tersedia` / `Hampir Penuh` / `Penuh`).
  4. Baris chip kategori limbah diterima (maks 3 chip + `+N lainnya` di daftar; tampil lengkap beserta tarif `PTS/kg` & `CO₂e/kg` di Detail Drawer).
  5. Di Drawer: tombol penuh lebar **"Setor ke Sini"** (`bg-[#0C4A6E] text-white h-11 rounded-lg`).
- **State:**
  - `default`: `bg-white border-[#DCE3EC]`.
  - `hover`: `border-[#7A8B9E] bg-[#F8FAFC]`.
  - `active / selected` (sinkron dengan pin peta aktif): `border-[#0C4A6E] ring-1 ring-[#0C4A6E] bg-[#F0F9FF]/40`.
  - `disabled` (untuk booking `SELF_DROPOFF` jika Penuh `> 95%`): tombol "Setor ke Sini" dinonaktifkan dengan label jelas `"Kapasitas Penuh — Pilih Titik Lain"`.

### 5.3 Capacity Progress Bar
- **Anatomi:** Label kiri (`Tersedia • 54%` dengan ikon status) + angka kanan (`270,00 / 500,00 kg` dalam `font-mono`), di bawahnya *track* tinggi `8px` (`h-2 rounded-full bg-[#EDF1F7]`) dan *fill* sesuai zona warna (`#0E7490` / `#A16207` / `#BE123C`).
- **Edge Case Overflow (`currentLoadKg > maxCapacityKg`):** Lebar bar dikunci visual `100%` (`Math.min(100, ratio)`), warna fill `#BE123C`, dan teks angka tetap jujur (misal `512,00 / 500,00 kg • 102%`).
- **Aksesibilitas:** Memakai `role="progressbar"`, `aria-valuenow`, `aria-valuemin="0"`, `aria-valuemax="100"`, dan `aria-label="Kapasitas Drop-Point"`.

### 5.4 Order Timeline Stepper (`OrderStatusHistory`)
- **Anatomi:**
  - Jalur `PICKUP`: 4 langkah berurutan (`PENDING` → `ASSIGNED` → `ON_THE_WAY` → `COMPLETED`).
  - Jalur `SELF_DROPOFF`: 2 langkah ringkas (`PENDING` → `COMPLETED`).
  - Jalur `CANCELLED`: Langkah terakhir yang dicapai berhenti, disambung node terminal `CANCELLED` (`#475569`) yang menampilkan `cancellationReason` dan aktor pembatal.
- **Visual Node:**
  - *Selesai:* Lingkaran `24px` solid `#0E7490` + ikon `Check` putih, garis penghubung solid `#0E7490`.
  - *Aktif saat ini:* Lingkaran `24px` solid warna status FSM (`#0C4A6E` / `#4338CA` / `#A16207`) dengan *outer ring* statis `4px` tint lunak (tanpa loop pulse).
  - *Belum dicapai:* Lingkaran `24px` `bg-white border-2 border-[#CBD5E1]`, garis penghubung putus-putus `#DCE3EC`.
- **Detail Riwayat:** Di bawah setiap node tercapai ditampilkan timestamp (`font-mono 12px`), nama & peran aktor pengubah (`Admin / Kurir / Anda`), serta `note` bila ada.
- **Responsif:** Vertikal di Mobile & Sidebar Drawer; Horizontal ringkas di bagian atas Detail Order Desktop (dengan daftar audit lengkap di bawahnya).

### 5.5 Quick Demo Login Bar
- **Penempatan:** Di bawah form Login standar pada halaman `/login`, dipisahkan divider teks `"Atau uji cepat dengan akun demo"`.
- **Anatomi:** Grid 3 kartu-tombol ringkas (`grid-cols-1 sm:grid-cols-3 gap-2.5`) dalam container `bg-[#EDF1F7] p-3 rounded-xl border border-[#DCE3EC]`:
  1. **Warga (`USER`)** — Ikon `User`, sub-label `"Booking & Eco-Wallet"`
  2. **Kurir (`COLLECTOR`)** — Ikon `Truck`, sub-label `"Manifest & Timbang"`
  3. **Admin (`ADMIN`)** — Ikon `ShieldCheck`, sub-label `"Dispatch & Analitik"`
- **State:** `default` (`bg-white border-[#DCE3EC] text-[#0F172A]`), `hover` (`border-[#0C4A6E] bg-[#E0F2FE]/50`), `loading` (menampilkan spinner kecil hanya pada tombol yang diklik, 2 tombol lain `disabled` agar mencegah double-login).

### 5.6 Eco-Points Ledger Row
- **Anatomi (Tabel Desktop / Kartu Baris Mobile):**
  1. **Badge Tipe Mutasi** (`CREDIT` / `DEBIT` / `HOLD` / `REFUND`) dengan warna semantik Bagian 2.2.C.
  2. **Deskripsi & Referensi:** Misal `"Order Selesai"` + chip kode `ECO-8492` atau `"Tarik Poin ke GoPay"` + timestamp `font-mono 12px`.
  3. **Kolom Nominal (`right-aligned`):** `+250 PTS` (`#0E7490`, bold mono) atau `-500 PTS` (`#9F1239` / `#854D0E`).
  4. **Kolom Saldo Akhir (`balanceAfter`):** `Saldo: 1.450 PTS` (`font-mono 13px #334155`).
- **State:** Baris baru yang masuk dari event SSE `wallet:balance_updated` mendapat *highlight flash* 1 kali selama `1.2s` (`bg-[#F5F3FF]` → transisi halus ke `bg-white`), lalu berhenti.

### 5.7 Discrepancy Alert Banner (Selisih Timbangan > 20%)
- **Pemicu:** Muncul otomatis *real-time* di form timbangan Kurir segera setelah input `actualWeightKg` pada item mana pun atau total berat menyimpang `> 20%` dari estimasi warga.
- **Anatomi:** Container `rounded-xl border border-[#FDA4AF] bg-[#FFF1F2] p-4` dengan border aksen kiri `4px solid #BE123C` (bermakna peringatan wajib, bukan dekorasi).
  - Ikon `AlertOctagon` (`#BE123C`) + Judul `"Selisih Timbangan Melebihi 20%"` (`#9F1239`, `font-semibold`).
  - Rincian angka deviasi aktual (misal `"Estimasi 5,00 kg vs Aktual 3,20 kg (-36%)"` dalam `font-mono`).
  - Instruksi eksplisit: `"Catatan selisih (collectorNotes) wajib diisi minimal 5 karakter sebelum menyelesaikan pesanan."`
- **Sinkronisasi Form:** Saat banner aktif dan `collectorNotes.trim().length < 5`, textarea catatan otomatis mendapat state `error` (`border-[#BE123C]`, pesan validasi inline di bawah field) dan tombol submit tetap tervalidasi jelas.

### 5.8 SSE Live Connection & Toast Update Indicator
- **Indikator Koneksi (Header Utility):**
  - *Terhubung:* Chip tenang `bg-[#ECFEFF] text-[#0E7490] border border-[#A5F3FC] rounded-md px-2 py-1 text-xs` berisi titik solid `6px` (`#0E7490`, **tanpa endless pulse**) + teks `"Live"`.
  - *Menyambung Ulang:* `bg-[#FEF9C3] text-[#854D0E]` + ikon `RefreshCw` + teks `"Menyambung..."`.
  - *Terputus:* `bg-[#F1F5F9] text-[#475569]` + tombol klik `"Muat Ulang Koneksi"`.
- **Toast Pembaruan Real-Time:** Menggunakan `sonner` (atau shadcn Toast) di pojok kanan-atas (Desktop) / atas-tengah (Mobile), permukaan putih solid berborder `#DCE3EC`, shadow ringan, durasi `4500ms`, mendukung `aria-live="polite"`, dan memuat pesan spesifik (contoh: `"Order ECO-8492 selesai ditimbang • +320 PTS masuk ke Eco-Wallet"`).

---

## 6. Spatial Map (Leaflet) & Data Visualization (Recharts) Guidelines

### 6.1 Peta Interaktif Leaflet (`react-leaflet`)
- **Tile Provider:** **CartoDB Positron (Light All)** — `https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png` (dengan atribusi OSM & CARTO).
  - *Alasan:* Kanvas peta monokrom abu-putih bersih tanpa blok warna hijau pekat bawaan OSM standar, sehingga selaras dengan tema *Civic Slate* dan membuat marker kapasitas langsung terbaca.
- **Custom SVG Capacity Markers (`L.divIcon`):**
  - Ukuran `34×42px` (pin teardrop bersih dengan stroke putih `2px` agar kontras di atas jalan/label peta) dengan warna + ikon internal berbeda agar aman untuk buta warna:
    - Tersedia (`<70%`): Fill `#0E7490` + ikon `Check` putih.
    - Hampir Penuh (`70%–95%`): Fill `#A16207` + ikon `!` putih.
    - Penuh (`>95%`): Fill `#BE123C` + ikon `×` putih.
  - Marker terpilih (*selected*) membesar `scale(1.18)` dengan ring putih + ring luar `#0C4A6E`.
  - Pin posisi pengguna: Lingkaran `#0C4A6E` `16px` dengan ring putih `3px` dan halo statis `bg-[#0C4A6E]/15` (bukan pulse tak henti).
- **Pola Layout Peta:**
  - **Desktop (`lg+`):** **Split-Pane Bento** setinggi `calc(100vh - 64px)` — sisi kiri panel tetap `400px` (search, filter kategori/kapasitas, tombol "Gunakan Lokasi Saya", dan daftar Drop-Point Card terurut Haversine); sisi kanan kanvas peta penuh + **Detail Drawer** meluncur di atas sisi kanan peta (`380px`, `shadow-lg`) saat marker/kartu diklik.
  - **Mobile (`< lg`):** Segmented toggle sticky di atas (**"Peta"** | **"Daftar (N)"**), tombol filter membuka Sheet, dan klik pin peta membuka **Bottom Sheet Drawer** yang nyaman dijangkau ibu jari.

### 6.2 Visualisasi Data Recharts (Admin Analytics)
Setiap grafik wajib memiliki **judul berbentuk pertanyaan/insight operasional** (contoh: *"Tonase Terkumpul per Kategori Limbah (6 Bulan Terakhir)"*, bukan sekadar *"Overview"*).

- **Palet 5 Kategori Limbah (Non-Hijau, Non-Terakota, semua `≥ 3:1` terhadap `#FFFFFF`):**
  1. **Plastik PET:** `#0C4A6E` (Maritime Cobalt — `9.46:1`)
  2. **Kardus & Kertas:** `#A16207` (Citrine Gold — `4.92:1`)
  3. **Minyak Jelantah:** `#6D28D9` (Sovereign Plum — `7.10:1`)
  4. **Logam / Kaleng:** `#0284C7` (Cerulean Blue — `4.10:1`)
  5. **E-Waste Kecil:** `#BE123C` (Crimson Rose — `6.29:1`)
- **Palet Rasio Mode (`PICKUP` vs `SELF_DROPOFF` — Donut Chart):**
  - `PICKUP`: `#0C4A6E` (Maritime Cobalt)
  - `SELF_DROPOFF`: `#0284C7` (Cerulean Blue)
  - Gunakan `stroke="#FFFFFF" strokeWidth={2}` antar-potongan dan tampilkan total order di tengah donut (`IBM Plex Mono`).
- **Styling Axis, Grid & Tooltip:**
  - `CartesianGrid`: horizontal saja (`vertical={false}`), `stroke="#E2E8F0"`, `strokeDasharray="3 3"`.
  - `XAxis` & `YAxis`: `tick={{ fill: '#526075', fontSize: 11, fontFamily: 'IBM Plex Mono' }}`, `axisLine={false}`, `tickLine={false}`.
  - `Tooltip`: kartu putih solid (`bg-white border border-[#DCE3EC] rounded-lg px-3 py-2 shadow-md`), tanpa blur, seluruh angka terformat `tabular-nums` lengkap dengan satuan (`kg` / `order`).
  - `ResponsiveContainer`: selalu dibungkus container dengan tinggi eksplisit (`h-[280px] sm:h-[320px]`) agar tidak memicu *layout shift*.

---

## 7. Role-Based Navigation & Ergonomics

### 7.1 `USER` (Warga / Contributor — Mobile-First & Desktop)
- **Desktop (`lg+`):** Top Navigation Bar setinggi `64px` (`bg-white border-b border-[#DCE3EC]`) berisi Logo EcoDrop (kiri), 4 link utama (`Peta`, `Dashboard`, `Pesanan`, `Eco-Wallet`), dan kanan: Chip SSE `Live`, Lonceng Notifikasi + badge unread (`#BE123C`), serta Menu Profil.
- **Mobile (`< lg`):** Top Header ringkas (`56px`: Logo + Notifikasi + Profil) + **Bottom Navigation Bar** tetap (`64px`, `pb-safe`) dengan 4 destinasi (`Peta`, `Beranda`, `Pesanan`, `Wallet`), masing-masing minimal tap target `44×44px` dengan ikon + label teks (tidak pernah ikon saja).
- **Item Aktif:** Dinyatakan lewat kombinasi latar `bg-[#E0F2FE]`, teks `text-[#0C4A6E] font-semibold`, dan indikator garis `2px` pada tab aktif.

### 7.2 `COLLECTOR` (Kurir / Petugas Lapangan — High-Contrast Mobile & Tablet)
- **Ergonomi Lapangan:**
  - Target sentuh tombol aksi utama (`Mulai Jalan`, `Input Timbangan`, `Buka di Google Maps`, `Selesaikan Order`) minimal tinggi **`48px`** (`min-h-12`) dengan teks `15px font-semibold` agar mudah ditekan dengan satu tangan.
  - Navigasi ringkas 2 tab utama di bagian atas/bawah: **Manifest Jemput** & **Verifikasi Drop-Off (`ECO-XXXX`)**, plus akses Profil.
  - **Form Input Timbangan Minim Friksi:** Input berat aktual menggunakan `type="number" inputMode="decimal" step="0.1"` dengan ukuran font `18px font-mono` (`h-12`), tombol stepper cepat (`-0.5` / `+0.5` opsional), perbandingan estimasi tepat di sebelah label, dan `padding-bottom` ekstra (`pb-24`) pada halaman form agar input terbawah tidak pernah tertutup keyboard layar ponsel.

### 7.3 `ADMIN` (Pengelola / Dispatcher — Desktop Command Center & Tablet)
- **Sidebar Shell (`240px` expanded / `64px` collapsed):**
  - Dikelompokkan dalam 3 label grup tenang (`table-head` style):
    1. **Operasional:** Analitik & Laporan, Smart Dispatch, Semua Order
    2. **Infrastruktur:** Drop-Point & Evakuasi, Kategori Limbah
    3. **Insentif:** Reward & Payout
  - Tombol collapse nyata dengan `aria-expanded` dan tooltip/accessible name saat mode ikon saja.
  - Penanda rute aktif bertahan di mode expanded & collapsed (`bg-[#E0F2FE] text-[#0C4A6E] font-semibold` + indikator bar kiri `3px solid #0C4A6E`).
  - Di Tablet/Mobile (`< lg`), sidebar berubah menjadi **Sheet Drawer** dengan tombol pemicu di Top Bar, dapat ditutup dengan tombol `Escape`, dan mengembalikan fokus ke tombol pemicu saat ditutup.

---

## 8. States, Motion & Polish Guidelines

### 8.1 Loading States (Bento-Matched Skeletons)
- Jangan gunakan spinner polos di tengah layar kosong. Gunakan komponen shadcn `Skeleton` (`bg-[#E2E8F0]`) yang meniru dimensi asli Bento Card, baris tabel, atau panel peta agar mencegah *Cumulative Layout Shift (CLS)*.
- Setiap kontainer yang memuat data menyertakan `aria-busy="true"` dan label aksesibilitas `<span className="sr-only">Memuat data...</span>`.
- Tombol submit saat proses API menampilkan spinner `16px` sejajar teks status (`"Menyimpan..."`, `"Memverifikasi..."`) dan otomatis `disabled`.

### 8.2 Empty States (Kontekstual & Aksi Jelas)
Setiap *empty state* membedakan kondisi **belum ada data (first-run)** vs **hasil filter nihil** dalam Bento Card putih rapi dengan ikon Lucide `28px` di kotak `48×48px bg-[#EDF1F7] text-[#526075]`, judul singkat, penjelasan 1 kalimat, dan **1 CTA langsung**:
- *Belum ada pesanan (`USER`):* `"Belum ada pesanan setor limbah"` → CTA **"Buat Booking Pertama"**.
- *Filter peta tidak menemukan hasil:* `"Tidak ada drop-point yang cocok dengan filter ini"` → CTA **"Reset Filter"**.
- *Antrean Dispatch kosong (`ADMIN`):* `"Semua pesanan penjemputan sudah ditugaskan"` (tanpa CTA palsu).
- *Manifest kurir kosong (`COLLECTOR`):* `"Belum ada tugas penjemputan hari ini"` → CTA sekunder **"Verifikasi Self Drop-Off"**.

### 8.3 Error States & Validasi Form
- **Error Halaman / API:** Banner atau Bento Card error (`border-[#FDA4AF] bg-[#FFF1F2]`) menyebut apa yang gagal secara manusiawi (bukan stack trace mentah) + tombol **"Coba Lagi"**.
- **Validasi Form (Zod + React):** Setiap field wajib memiliki `<label htmlFor>` terlihat (tidak pernah mengandalkan `placeholder` sebagai label). Saat error: border `#BE123C`, `aria-invalid="true"`, dan teks pesan error spesifik di bawah input (`text-xs text-[#9F1239]`) yang terhubung via `aria-describedby`.

### 8.4 Micro-Transitions & Motion Discipline
- **Durasi & Kurva:** Cepat dan utilitarian — `150ms` untuk hover/focus/button press, `200ms` untuk drawer/modal/accordion dengan kurva `cubic-bezier(0.2, 0, 0, 1)`.
- **Properti Aman Frame-Rate:** Hanya menganimasikan properti ringan (`opacity`, `transform`, `background-color`, `border-color`).
- **Tanpa Loop Berlebihan:** Tidak ada elemen mengambang, *bounce*, atau *pulse* tak berujung. Satu-satunya animasi perhatian otomatis adalah *single-shot highlight* (`1.2s`) pada baris ledger/order yang baru diperbarui melalui SSE.
- **Reduced Motion:** Wajib mematuhi `@media (prefers-reduced-motion: reduce)` — seluruh transisi transform dan highlight diperpendek ke `0.01ms` atau diubah menjadi perubahan state instan.
