# EcoDrop Design System (v6.2 - Material You Pure Botanical Mint)

Single source of truth untuk warna, tipografi, tombol full-pill, sudut lengkung halus, dan komponen UI EcoDrop. **100% satu harmoni hijau-mint bersih tanpa kuning, tanpa oranye, tanpa warna tabrakan, dan nyaman di mata.**

## 1. Color Palette (Pure Botanical Emerald & Soft Mint-Jade)

| Peran | Token | Nama | Hex | Teks Pasangan (Kontras) | Penggunaan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Canvas (60%)** | `--background` / `--card` | Pure White | `#FFFFFF` | `#101A15` (17.6:1 AAA) | Canvas utama yang terang & bersih |
| **Surface Low** | `--surface-low` | Crisp Mint-Cloud | `#F4F7F5` | `#101A15` (16.4:1 AAA) | Bento card solid & section selang-seling |
| **Surface Container** | `--muted` / `--surface-high` | Soft Mist | `#E9EFEA` / `#DEE6E0` | `#101A15` (15.1:1 AAA) | Sub-card, kontrol netral, & hover |
| **Primary (Brand)** | `--primary` / `--primary-hover` | Botanical Emerald | `#167956` / `#105F43` | `#FFFFFF` (5.5:1 AA+) | CTA utama, wordmark `Drop`, kartu tracker & hasil simulasi, pin peta |
| **Primary Soft** | `--primary-soft` | Light Mint Wash | `#EAF7F0` | `#0B3D29` (12.2:1 AAA) | Chip ikon, highlight lembut, status tersedia |
| **Secondary (Soft Highlight)** | `--secondary` / `--gamify` | Soft Mint-Jade | `#CBEEDD` | `#0D261C` (12.6:1 AAA) | Hero Statement Bento, nav pill aktif, highlight gamifikasi & CO₂e |
| **Neutral Ink** | `--foreground` / `--muted-foreground` | Deep Botanical Ink & Slate | `#101A15` / `#495750` | di atas putih (7.4:1 AAA) | Tipografi primer & sekunder |
| **Semantic Status** | Warning / Danger / Info | Warm Amber / Crimson / Indigo | `#8A5300` on `#FEF6E4` / `#B42318` on `#FEECEB` / `#1D4ED8` on `#EEF4FF` | AA+ | Status order, payout, dan okupansi (selalu dengan ikon + label) |

## 2. Typography, Components, & Motion Rules

- **Unified Font Family:** `Plus Jakarta Sans` untuk heading, body, KPI (`tabular-nums`), dan kode booking (`.code-mono` memakai sans yang sama dengan tracking & `tabular-nums` agar konsisten, tanpa monospace kaku).
- **Clean Full-Pill Buttons (`rounded-full`):** Ikon inline langsung tanpa lingkaran pembungkus; feedback tekan menggunakan `active:brightness-95` (tanpa `scale()` agar teks & ikon tidak jitter/blur).
- **Reusable Core Primitives:**
  - `<Pill>` (`h-6`, `px-2.5`, `rounded-full`, `text-[11px] font-semibold`) untuk semua badge status, mode, kategori, kode booking, dan peran.
  - `<SearchInput>` (`rounded-full`, ikon search kiri + tombol clear kanan) konsisten di seluruh dashboard.
  - `<EmptyState>` (`rounded-[26px]`, ikon container, deskripsi, CTA opsional) seragam di Warga, Kurir, dan Admin.
  - `<Modal>` dengan transisi CSS 2-fase (`200ms ease-out`), mempertahankan konten saat animasi tutup, `sticky` header & footer dengan border pemisah pada modal yang bisa di-scroll, serta `textarea { resize: none }`.
  - `<SelectDropdown>` dan `<DatePicker>` kustom menggantikan kontrol native browser.
- **Straight-Edge Smooth Corners & Spacing:** `.ios-card` (`26px`), `.ios-subcard` (`18px`), `.ios-chip` (`12px`), `gap-5` (`20px`) antar Bento card, `p-6` outer card, `p-4` inner sub-card.
- **Responsive & Mobile-Native:** `overflow-y: scroll` pada `html` (mencegah layout shift & celah overlay modal), target sentuh minimal `44px`, tab 4-item memakai grid `2x2` di mobile dengan jumlah data di semua tab, filter URL-persisted (`useSearchParams`), dan penyesuaian tinggi peta khusus mobile landscape (`max-height: 540px`).
