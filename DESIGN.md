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

## 2. Button, Corner Radius, & Spacing Rules

- **Clean Full-Pill Buttons (`rounded-full`):** Ikon inline langsung tanpa lingkaran pembungkus, feedback tekan `active:scale-[0.97]`.
- **Straight-Edge Smooth Corners:** `.ios-card` (`26px`), `.ios-subcard` (`18px`), `.ios-chip` (`12px`).
- **Uniform Bento Spacing:** `gap-5` (`20px`) vertikal & horizontal antar Bento card, `p-6` outer card, `p-4` inner sub-card.
