# Kebijakan Keamanan - EcoDrop Suite

Dokumen ini menjelaskan versi yang didukung, cara melaporkan celah keamanan, serta kontrol keamanan yang diterapkan pada kode sumber EcoDrop Suite.

## Versi yang Didukung

Perbaikan keamanan diterapkan pada cabang pengembangan aktif dan rilis utama terbaru.

| Cabang / Versi | Status Dukungan |
| :--- | :--- |
| `main` (rilis terbaru) | Didukung |
| `develop` (pengembangan aktif) | Didukung |
| Rilis lama di luar dua cabang di atas | Tidak didukung |

## Melaporkan Celah Keamanan

Jangan membuka Issue publik untuk laporan kerentanan yang masih bisa dieksploitasi. Laporkan temuan secara pribadi melalui fitur **GitHub Security Advisories** ("Report a vulnerability") pada repositori ini.

Sertakan informasi berikut agar tim pengelola dapat mereproduksi dan memverifikasi masalah dengan cepat:

- Ringkasan celah keamanan dan dampaknya terhadap data atau alur aplikasi.
- Langkah reproduksi yang jelas, termasuk endpoint, payload, atau peran akun yang digunakan.
- Bukti konsep (tangkapan layar, permintaan HTTP, atau log respons tanpa kredensial sensitif).
- Saran mitigasi jika tersedia.

Pengelola menargetkan konfirmasi penerimaan laporan dalam 3 hari kerja dan memberikan pembaruan status hingga perbaikan dirilis.

## Kontrol Keamanan yang Diterapkan

Seluruh kontrol berikut aktif di sisi server (`server/`) dan klien (`client/`):

### Autentikasi, Sesi, dan Suspensi Akun
- Kata sandi di-hash menggunakan `bcryptjs` sebelum disimpan ke PostgreSQL.
- Access Token JWT berumur pendek (`15m`) disimpan di memori klien melalui Zustand, tidak disimpan di `localStorage`.
- Refresh Token disimpan pada cookie `HttpOnly` (`SameSite=Lax`, `Secure` di lingkungan produksi, `path: /api/auth`) dengan hash tersimpan di tabel `RefreshToken`.
- Setiap pembaruan token merotasi token lama; penggunaan ulang token yang sudah dicabut (*token reuse*) langsung mencabut seluruh sesi aktif akun tersebut.
- Saat admin menonaktifkan akun (`isActive = false`), middleware autentikasi langsung menolak permintaan berikutnya dengan status `403` dan seluruh `RefreshToken` aktif milik akun tersebut dicabut.

### Otorisasi dan Validasi Input
- Setiap endpoint terproteksi melewati pemeriksaan peran (RBAC: `USER`, `COLLECTOR`, `ADMIN`) serta validasi kepemilikan sumber daya di lapisan service untuk mencegah IDOR.
- Seluruh payload `body`, `query`, dan `params` divalidasi dengan Zod sebelum masuk ke controller dan service.
- Pengaturan environment wajib divalidasi dengan Zod saat server dinyalakan (*fail-fast* jika variabel kritis kosong).

### Proteksi HTTP dan Rate Limiting
- Server mengaktifkan `trust proxy`, `helmet()`, batas payload JSON `100kb`, serta whitelist CORS dengan `credentials: true`.
- Rate limiting diterapkan dalam tiga lapis melalui `server/src/middlewares/rateLimit.ts`:
  - `globalApiLimiter`: 300 permintaan per 15 menit untuk seluruh jalur `/api`.
  - `authLimiter`: 30 permintaan per 15 menit untuk login, registrasi, dan refresh token.
  - `sensitiveActionLimiter`: 15 permintaan per 15 menit untuk ganti kata sandi, pembuatan order, pengajuan pencairan poin, dan penukaran hadiah.

### Integritas Transaksi, Webhook, Upload, dan Ekspor
- Mutasi poin (`PointLedger`), stok hadiah, dan kapasitas drop-point berjalan atomik di dalam `prisma.$transaction()` dengan penguncian baris PostgreSQL (`SELECT ... FOR UPDATE`) untuk mencegah saldo negatif dan *double-spend*.
- Callback webhook disbursement (`POST /api/webhooks/disbursement`) memverifikasi tanda tangan HMAC-SHA256 menggunakan `crypto.timingSafeEqual` beserta pengecekan *idempotency key*.
- Unggahan foto bukti timbangan (Multer) dibatasi maksimal 2 MB, diverifikasi melalui whitelist MIME, ekstensi, dan *magic bytes* file, lalu disimpan dengan nama acak `crypto.randomUUID()` dan header `X-Content-Type-Options: nosniff`. File otomatis dihapus jika transaksi database gagal.
- Koneksi Server-Sent Events (SSE) memakai tiket sekali pakai berumur 30 detik (`POST /api/sse/ticket`) sehingga JWT tidak pernah muncul di URL atau log akses.
- Ekspor CSV memberi awalan tanda petik tunggal (`'`) pada sel teks yang diawali `=`, `+`, `-`, `@`, `\t`, atau `\r` untuk mencegah *CSV Formula Injection* (CWE-1236).

## Catatan Pengoperasian Produksi

Sebelum menjalankan EcoDrop Suite di lingkungan produksi, pastikan langkah berikut dipenuhi:

- Ganti seluruh nilai bawaan `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, dan `DISBURSEMENT_WEBHOOK_SECRET` dengan kunci acak yang kuat.
- Jangan pernah meng-commit file `.env` atau kredensial gateway ke repositori Git.
- Jalankan aplikasi di belakang HTTPS agar cookie `HttpOnly` dengan flag `Secure` aktif penuh.
- Gunakan adapter `SIMULATOR` hanya untuk pengembangan atau demo; untuk integrasi nyata, gunakan kredensial sandbox atau produksi pada variabel lingkungan server.
