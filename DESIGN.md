# EcoDrop Design System (v2.2)

Single source of truth untuk warna, tombol, kartu, tipografi, dan aturan interaksi di seluruh halaman EcoDrop (Landing Page, Auth, Dashboard Warga, Kurir, Admin).

## 1. Color Palette (Aturan 60-30-10)

### 60% Canvas & Neutral Surfaces
| Token | Nama | Hex | Penggunaan |
| --- | --- | --- | --- |
| `--background` | Warm Paper | `#F6F5F2` | Canvas utama halaman & kartu di atas section putih |
| `--card` | Pure White | `#FFFFFF` | Kartu utama (`.ios-card`), sub-card, & section selang-seling |
| `--muted` | Warm Sand | `#EFECE7` | Track tab, permukaan sekunder, & hover halus |
| `--border` | Hairline | `#E8E6E1` | Border tipis kartu, input, & divider |

### 30% Struktur & Aksi Utama
| Token | Nama | Hex | Penggunaan |
| --- | --- | --- | --- |
| `--foreground` / `--primary` | Deep Charcoal | `#18181B` | Judul, teks utama, Button Primary (latar terang), & maks. **1 Dark Anchor Card** per section/halaman |
| `--primary-hover` | Charcoal Hover | `#2B2B30` | Hover state Button Primary |
| `--muted-foreground` | Muted Ink | `#67676F` | Deskripsi & label sekunder (WCAG AA ≥ 5.5:1) |

### 10% Warna Brand (Deep Petrol)
| Token | Nama | Hex | Penggunaan |
| --- | --- | --- | --- |
| `--accent` | Deep Petrol | `#155E63` | Wordmark `Drop`, highlight headline (`Eco-Points.`), eyebrow section, nomor langkah (`01`, `02`), angka dampak/berat aktual, progress bar, pin peta aktif, focus ring, & ikon aksen kunci |
| `--accent-hover` | Deep Petrol Hover | `#104B4F` | Hover state Button Accent |
| `--accent-soft` | Soft Petrol Tint | `#E9F4F4` | Chip ikon & baris terpilih (bukan background kartu besar) |
| `--accent-on-dark` | Light Petrol | `#94D2D6` | Pasangan `#155E63` di atas Dark Card `#18181B` (nomor `03`, angka `CO₂e`, ikon daun — kontras AAA > 11:1) |

### Semantic Status (Hanya Saat Ada Status)
| Token | Nama | Hex | Penggunaan |
| --- | --- | --- | --- |
| `--warning` | Warm Bronze | `#8A5A12` | Peringatan & Drop-Point hampir penuh (`NEAR_FULL`) |
| `--destructive` | Muted Wine | `#9B2242` | Error, aksi destruktif, & Drop-Point penuh (`FULL`) |

## 2. Button System (`client/src/components/ui/button.tsx`)

Semua tombol memakai `rounded-full`, `active:scale-[0.97]`, dan `focus-visible:ring-2 focus-visible:ring-ring`.

| Variant | Background | Teks | Hover | Kapan Dipakai |
| --- | --- | --- | --- | --- |
| `default` / `primary` | `#18181B` | `#FFFFFF` | `#2B2B30` | CTA utama di permukaan terang |
| `inverse` | `#FFFFFF` | `#18181B` | `#F6F5F2` | CTA utama di atas Dark Card `#18181B` |
| `outline` | `#FFFFFF` + border `#E8E6E1` | `#18181B` | border `#18181B/25` + bg `#EFECE7/60` | CTA sekunder di permukaan terang (`Masuk`, `Lihat Peta`) |
| `secondary` | `#EFECE7` | `#18181B` | `#E5E1D9` | Aksi netral di dalam kartu putih |
| `accent` | `#155E63` | `#FFFFFF` | `#104B4F` | Aksi aksen brand (dipakai hemat, maks. 1 per layar) |
| `ghost` | Transparan | `#18181B` | `#EFECE7` | Aksi ikon/baris ringan |
| `destructive` | `#9B2242` | `#FFFFFF` | `#7E1B35` | Hapus / tolak / batalkan permanen |

## 3. Bento Card & Corner System (`client/src/index.css`)

- **Outer Bento Card (`.ios-card`):** `border-radius: 30px`, ditingkatkan ke `42px` + `corner-shape: squircle` pada browser pendukung.
- **Inner Sub-Card (`.ios-subcard`):** `border-radius: 20px`, ditingkatkan ke `28px` + `corner-shape: squircle`.
- **Padding seragam:** Kartu luar `p-6`, sub-card `p-4`, gap antar kartu `gap-4`, jarak header ke isi `gap-5`.
- **Anti-slop motion:** Elemen statis non-interaktif (gambar hero, chip informasi, kartu baca) **tidak boleh** diberi efek hover atau `cursor-pointer`.

## 4. Typography & UI Rules

- Font utama `Manrope` untuk display, body, dan angka besar (`.tabular-data`). Monospace (`.code-mono`) khusus kode booking (`ECO-XXXX`) dan koordinat.
- Tanpa em-dash (`—`) dan tanpa bullet `•` (gunakan ` · ` untuk pemisah inline).
- Status badge selalu `whitespace-nowrap shrink-0`.
- Semua modal di-portal ke `document.body` (`z-[100]`, scroll-locked, tutup hanya via `X`, `Batal`, atau `Escape` — tanpa backdrop click).
