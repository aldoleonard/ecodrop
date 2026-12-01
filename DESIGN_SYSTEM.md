# Design System - EcoDrop Suite (v6.2)

> **Status Dokumen:** Aktif - Selaras dengan Implementasi Produksi  
> **Versi:** 6.2 (**Material You Pure Botanical Mint**)  
> **Tanggal:** 2026-12-01  
> **Ringkasan Singkat:** Lihat [DESIGN.md](./DESIGN.md)  
> **Acuan Produk:** [PRD.md](./PRD.md)

---

## 1. Filosofi Desain & Identitas Visual

**EcoDrop Suite** mengadopsi bahasa desain **Material You Pure Botanical Mint**: bersih, terang, ramah mata, dan tegas secara hierarki data. Seluruh aplikasi (Landing Page, Warga, Kurir, dan Admin Command Center) menggunakan satu sistem warna terpadu tanpa kontras warna yang saling bertabrakan.

### Prinsip Utama
1. **Satu Harmoni Botanical Mint:** Kanvas putih murni (`#FFFFFF`), kartu Bento *Crisp Mint-Cloud* (`#F4F7F5`), aksen utama *Botanical Emerald* (`#167956`), dan highlight lembut *Soft Mint-Jade* (`#CBEEDD`). Bebas warna kuning neon, oranye mencolok, atau gradasi pelangi generik.
2. **Modular Bento Grid:** Informasi dikelompokkan dalam kartu datar beradius halus (`26px` luar, `18px` sub-kartu, `12px` chip) dengan pemisahan berbasis kontras permukaan (*tonal elevation*) alih-alih bayangan tebal.
3. **Top Navigation Terpadu:** Seluruh peran menggunakan bilah navigasi atas berbentuk *floating pill* (tanpa sidebar berat) dengan tautan aktif berbasis pill *Soft Mint-Jade* (`#CBEEDD`), berpindah ke *bottom navigation* di viewport mobile.
4. **Anti-AI-Slop:** Tanpa emoji sebagai ikon UI, tanpa *decorative pulse/glow*, tanpa teks *em-dash* (`—`), tanpa pemisah titik tengah (*dot divider*) yang terlepas pada metadata, serta selalu memadukan warna status dengan ikon Lucide + label teks.

---

## 2. Token Warna (`client/src/index.css`)

### 2.1 Permukaan & Brand
| Token CSS | Hex | Peran | Kontras Teks |
| :--- | :--- | :--- | :--- |
| `--background` / `--card` | `#FFFFFF` | Kanvas utama & kartu modal/input | `#101A15` (17.6:1 AAA) |
| `--surface-low` | `#F4F7F5` | Kartu Bento utama & section selang-seling | `#101A15` (16.4:1 AAA) |
| `--muted` / `--surface-high` | `#E9EFEA` / `#DEE6E0` | Sub-kartu, kontrol netral, state hover | `#101A15` (15.1:1 AAA) |
| `--primary` | `#167956` | Tombol CTA utama, tab aktif, marker peta, brand `Drop` | `#FFFFFF` (5.5:1 AA+) |
| `--primary-hover` | `#105F43` | Hover CTA utama | `#FFFFFF` (7.4:1 AAA) |
| `--primary-soft` | `#EAF7F0` | Latar highlight lembut, chip ikon, badge positif | `#0B3D29` (12.2:1 AAA) |
| `--secondary` / `--gamify` | `#CBEEDD` | Hero Bento, nav pill aktif, sorotan gamifikasi & $\text{CO}_2\text{e}$ | `#0D261C` (12.6:1 AAA) |
| `--foreground` | `#101A15` | Teks primer & angka KPI | di atas `#FFFFFF` |
| `--muted-foreground` | `#495750` | Teks sekunder, label, metadata | di atas `#FFFFFF` (7.4:1 AAA) |
| `--border` | `#DDE7E1` | Garis pemisah tipis pada input, modal, dan tabel | ≥ 3:1 UI contrast |

### 2.2 Warna Semantik Status (Wajib Ikon + Label)
| Status / Kategori | Background | Text | Penggunaan |
| :--- | :--- | :--- | :--- |
| **Success / Completed / Available (< 70%)** | `#EAF7F0` | `#0F5A3F` | Order selesai, saldo masuk, drop-point tersedia, akun aktif |
| **Warning / Pending / Near Full (70%–95%)** | `#FEF6E4` | `#8A5300` | Order menunggu, payout pending, drop-point hampir penuh |
| **Info / Assigned / On The Way** | `#EEF4FF` | `#1D4ED8` | Kurir ditugaskan, menuju lokasi, catatan sistem |
| **Danger / Cancelled / Rejected / Full (> 95%)** | `#FEECEB` | `#B42318` | Order dibatalkan, payout ditolak, akun disuspend, drop-point penuh |
| **Neutral / Default** | `#FFFFFF` / `#E9EFEA` | `#101A15` / `#495750` | Kode booking, kategori limbah, metadata umum |

---

## 3. Tipografi

- **Font Tunggal Terpadu:** `Plus Jakarta Sans` (weights `400`, `500`, `600`, `700`, `800`) digunakan di seluruh antarmuka: judul, isi, label, angka KPI, hingga kode booking (`ECO-XXXX`, `RWD-XXXXXX`).
- **Angka & Kode Presisi:** Gunakan `tabular-nums` (`.code-mono` tetap memakai `Plus Jakarta Sans` dengan `font-variant-numeric: tabular-nums` dan `tracking-wide`) agar kolom berat, poin, rupiah, dan kode booking sejajar rapi tanpa terasa kaku.
- **Format Judul Halaman (`document.title`):** Menggunakan pemisah `-` (contoh: `Smart Dispatch - EcoDrop Admin`), bukan titik tengah.

---

## 4. Sistem Komponen UI (`client/src/components/`)

| Komponen | Lokasi | Standar Implementasi |
| :--- | :--- | :--- |
| **`Button`** | `ui/button.tsx` | Full-pill (`rounded-full`), ikon inline tanpa lingkaran pembungkus, feedback tekan `active:brightness-95` (tanpa `scale` agar teks & ikon tajam), `cursor-pointer`, target sentuh ≥ `44px` di mobile. |
| **`Pill`** | `ui/pill.tsx` | Tinggi seragam `h-6` (`24px`), `px-2.5`, `rounded-full`, `text-[11px] font-semibold`, varian semantik (`default`, `primary`, `success`, `warning`, `info`, `danger`, `neutral`, `white`). |
| **`Modal`** | `ui/modal.tsx` | Transisi CSS 2-fase (`200ms ease-out`), menyimpan referensi konten selama animasi penutupan agar tidak berkedip kosong, `backdrop` solid-translucent tanpa glitch, header & footer `sticky` dengan garis batas pada konten panjang. |
| **`SearchInput`** | `ui/search-input.tsx` | Input `rounded-full` seragam di seluruh halaman dengan ikon pencarian kiri dan tombol hapus (`X`) kanan. |
| **`SelectDropdown`** | `ui/select-dropdown.tsx` | Pengganti penuh `<select>` native dengan navigasi keyboard, posisi adaptif, dan fokus border tegas tanpa glow. |
| **`DatePicker`** | `ui/date-picker.tsx` | Pemilih tanggal kalender kustom Material You menggantikan `<input type="date">` native. |
| **`EmptyState`** | `ui/EmptyState.tsx` | Kartu state kosong seragam (`rounded-[26px]`, latar `#F4F7F5`, ikon kontainer putih, judul, deskripsi ringkas, dan CTA kontras tinggi) di seluruh role Warga, Kurir, dan Admin. |
| **`StatusBadge`** | `ui/status-badge.tsx` | Wrapper di atas `<Pill>` yang memetakan status order, payout, dan klaim reward lengkap dengan ikon Lucide. |
| **`CourierLiveMap`** | `map/CourierLiveMap.tsx` | Peta Leaflet pelacakan lokasi kurir *live* via SSE lengkap dengan penanda posisi kurir dan titik jemput. |
| **Skeleton Loader** | `ui/skeleton.tsx` & `PageShellSkeleton` | Bentuk skeleton presisi mengikuti grid Bento halaman terkait, digunakan saat lazy-loading rute (`React.lazy`) dan fetching API. |

---

## 5. Pola Interaksi, Layout & Mobile-Native

1. **Tab Filter & Counter Konsisten:** Setiap toggle tab menampilkan jumlah data tiap tab (misal `Menunggu (4)`). Pada tab berisi 4 pilihan di layar mobile, tata letak menggunakan grid `2x2` agar tidak terpotong atau memaksa scroll horizontal sempit.
2. **Persistensi Filter URL:** Filter status, mode, pencarian, dan halaman pagination disimpan pada URL query (`useSearchParams`) sehingga saat pengguna membuka detail lalu kembali, filter tetap terjaga. Tombol **Reset** dieksekusi secara atomik dalam satu pembaruan query.
3. **Alur Mobile-First Kurir:** Pada `CollectorTasksPage`, daftar tugas aktif ditempatkan di atas ringkasan hero pada layar mobile agar kurir langsung dapat menindaklanjuti pesanan tanpa scroll panjang. Tombol navigasi Google Maps berada di dalam modal detail tugas agar kartu manifest tetap lega.
4. **Mobile Landscape & Safe Viewport:**
   - `html { overflow-y: scroll; }` mencegah pergeseran layout horizontal dan celah putih di samping overlay modal.
   - `textarea { resize: none; }` menjaga keutuhan proporsi form dialog.
   - Media query `@media (max-height: 540px) and (orientation: landscape)` menyesuaikan tinggi peta Leaflet pada Peta Hub agar tetap lega dan mudah dioperasikan saat ponsel dimiringkan.
   - Mendukung `touch-action: manipulation`, `-webkit-tap-highlight-color: transparent`, `100dvh`, dan `@media (prefers-reduced-motion: reduce)`.

---

## 6. Identitas Logo & Aset Visual

- **Logo Mark (`client/public/favicon.svg`):** Bentuk geometris cincin-C terbuka menghadap kanan berwarna *Deep Botanical Ink* (`#101A15`) dipadukan bilah horizontal membulat berwarna *Botanical Emerald* (`#167956`) yang membentuk inisial geometris `E`/`G`.
- **Wordmark:** `Eco` (`#101A15`) + `Drop` (`#167956`) dengan `Plus Jakarta Sans` ExtraBold.
- **Ilustrasi Hero (`client/public/hero-ecodrop-material.jpg`):** Gaya vektor datar *lineless* Material You dalam palet Pure Botanical Mint (`#F4FAF6`, `#CBEEDD`, `#167956`, `#0F5A3F`, `#101A15`, `#FFFFFF`).
