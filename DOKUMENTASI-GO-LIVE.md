# Panduan & Checklist Go-Live ArkanaCBT

Dokumen ini berisi panduan komprehensif langkah demi langkah dan checklist verifikasi pra-peluncuran (*Go-Live Checklist*) untuk memastikan sistem **ArkanaCBT** siap digunakan secara stabil, aman, dan berkinerja tinggi di lingkungan produksi.

---

## 1. Ringkasan Arsitektur Sistem

- **Frontend & Server Framework**: Next.js 15 (App Router, Server Components, Route Handlers) + React 19 + TypeScript.
- **Styling & Desain**: Tailwind CSS v4, desain *mobile-first*, palet warna terstandarisasi (Biru `#2563eb`, Hijau `#16a34a`, Oranye Perhatian `#ea580c`).
- **Basis Data & Autentikasi**: Supabase PostgreSQL dengan Row Level Security (RLS) ketat di semua tabel, Supabase Auth (Email + Kata Sandi & Google OAuth).
- **Penyimpanan Berkas (Object Storage)**: Supabase Storage dengan 3 bucket publik (`media-soal`, `aset-situs`, `template-sertifikat`).
- **Generator Sertifikat**: `pdf-lib` untuk pembuatan berkas PDF A4 landscape murni di sisi server, serta `qrcode` untuk verifikasi publik berbasis kode QR.
- **Infrastruktur Hosting**: Vercel (Edge Network, Serverless Functions).

---

## 2. Checklist Pra-Peluncuran (Pre-Launch Checklist)

### A. Basis Data & Supabase
- [ ] **Eksekusi Schema SQL**: Berkas `supabase/schema.sql` telah dijalankan penuh di SQL Editor Supabase tanpa error.
- [ ] **Row Level Security (RLS)**: Pastikan seluruh tabel (`profil`, `ujian`, `soal`, `percobaan_ujian`, `jawaban_peserta`, `log_pelanggaran`, `template_sertifikat`, `sertifikat`, `pengaturan_situs`, `landing_sections`) memiliki status *RLS Enabled*.
- [ ] **Bucket Storage**:
  - [ ] `media-soal`: status *Public*, untuk gambar soal pilihan ganda.
  - [ ] `aset-situs`: status *Public*, untuk logo situs, favicon, dan gambar hero.
  - [ ] `template-sertifikat`: status *Public*, untuk gambar latar sertifikat admin.
- [ ] **Trigger Profil Baru**: Trigger `on_auth_user_created` aktif sehingga setiap pendaftar baru otomatis tercatat di tabel `public.profil`.

### B. Variabel Lingkungan (Environment Variables)
Pastikan seluruh variabel berikut terisi di dasbor Vercel (**Settings -> Environment Variables**) untuk lingkungan *Production*:

| Nama Variabel | Keterangan | Contoh Nilai Produksi |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | URL domain publik aplikasi | `https://ujian.domainanda.com` |
| `NEXT_PUBLIC_SUPABASE_URL` | Endpoint URL proyek Supabase | `https://abcdefghijkl.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Kunci anonim publik Supabase | `eyJhbGciOi...` |
| `SUPABASE_SERVICE_ROLE_KEY` | Kunci layanan privat (server only) | `eyJhbGciOi...` |
| `ADMIN_EMAILS` | Daftar email bootstrap Admin pertama | `admin@domainanda.com,super@domainanda.com` |

> **PENTING**: `SUPABASE_SERVICE_ROLE_KEY` memiliki hak bypass RLS. Pastikan variabel ini **TIDAK PERNAH** diberi awalan `NEXT_PUBLIC_` dan tidak diimpor ke berkas komponen klien (*Client Component*).

### C. Konfigurasi Autentikasi (Supabase Auth)
- [ ] **Email Provider**: Aktifkan opsi *Enable Email Provider*.
- [ ] **Google OAuth**: Masukkan *Client ID* dan *Client Secret* dari Google Cloud Console.
- [ ] **Authorized Redirect URIs (Google Cloud Console)**:
  - `https://<supabase-project-ref>.supabase.co/auth/v1/callback`
- [ ] **URL Configuration (Supabase)**:
  - **Site URL**: `https://ujian.domainanda.com`
  - **Redirect URLs**:
    - `https://ujian.domainanda.com/auth/callback`
    - `http://localhost:3000/auth/callback` (untuk pengujian lokal)

---

## 3. Checklist Pengujian Fungsional Ujung-ke-Ujung (E2E)

Lakukan simulasi alur pengguna lengkap sebelum membuka sistem ke peserta:

### 1. Akun Admin Pertama
1. Daftarkan email admin di Supabase Auth atau login dengan email yang tertera di `ADMIN_EMAILS`.
2. Masuk melalui `/login` dan lengkapi profil (nama lengkap & nomor WhatsApp).
3. Verifikasi akses ke menu admin di `/admin`:
   - [ ] Manajemen Ujian & Bank Soal (`/admin/ujian`)
   - [ ] Dasbor Hasil & Anulir Nilai (`/admin/hasil`)
   - [ ] Papan Peringkat Admin (`/admin/leaderboard`)
   - [ ] Desainer Sertifikat Canvas (`/admin/sertifikat`)
   - [ ] Manajemen Pengguna & Peran (`/admin/pengguna`)
   - [ ] Pengaturan Situs & Beranda (`/admin/pengaturan`)

### 2. Pembuatan Ujian & Soal
1. Buat satu ujian baru berstatus *Terbit*.
2. Tambahkan soal dengan beragam variasi:
   - Teks biasa pilihan ganda (A, B, C, D).
   - Soal bahasa Arab / teks kanan ke kiri (RTL).
   - Soal dengan gambar pendukung dan video YouTube.
3. Uji fitur **Impor Soal CSV/Excel** untuk memastikan parser berjalan mulus.

### 3. Pengerjaan Ujian oleh Peserta (Sistem Anti-Curang)
1. Buka sesi penyamaran (*Incognito*) dan masuk sebagai peserta.
2. Akses halaman `/ujian` dan mulai pengerjaan ujian.
3. Uji deteksi anti-curang:
   - Tekan `Alt+Tab` atau pindah tab browser -> pastikan peringatan pelanggaran muncul.
   - Keluar dari mode layar penuh (*Fullscreen*) -> pastikan pelanggaran tercatat.
   - Coba lakukan pelanggaran hingga melampaui batas -> pastikan sistem melakukan *auto-submit* otomatis.
4. Selesaikan ujian secara normal dan periksa halaman hasil (`/ujian/[id]/hasil`).

### 4. Terbit Sertifikat & Verifikasi Publik
1. Kerjakan ujian hingga lulus (nilai >= KKM).
2. Unduh sertifikat format PDF melalui tombol **Unduh Sertifikat**.
3. Buka berkas PDF, pastikan tata letak, nama peserta, nilai, tanggal, dan kode QR tercetak rapi.
4. Pindai kode QR sertifikat menggunakan ponsel:
   - Harus mengarah ke `https://<domain>/verify/<kode_verifikasi>`.
   - Halaman terbuka tanpa perlu login.
   - Menampilkan status valid, nama peserta, nilai, dan penerbit.
   - Privasi aman: **TIDAK MENAMPILKAN** email maupun nomor WhatsApp peserta.

### 5. Dasbor Hasil Admin & Anulir Nilai
1. Masuk kembali sebagai Admin ke `/admin/hasil`.
2. Periksa data percobaan peserta yang baru saja selesai.
3. Buka **Inspeksi Log Pelanggaran** -> periksa detail riwayat timestamp dan jenis pelanggaran.
4. Uji tombol **Ekspor CSV** -> pastikan berkas `.csv` UTF-8 dapat dibuka langsung di Excel dengan delimiter rapi.
5. Uji tombol **Anulir Nilai**:
   - Masukkan alasan anulir (misal: "Pelanggaran terkonfirmasi pengawas").
   - Pastikan status percobaan berubah menjadi *Dianulir*.
   - Buka kembali tautan verifikasi publik sertifikat tersebut -> pastikan status sertifikat berubah menjadi **Dibatalkan / Tidak Valid**.

---

## 4. Checklist Keamanan & Kinerja

- [ ] **Anti-Tidur Supabase Free Tier (`/api/health`)**:
  - Paket gratis Supabase memiliki fitur *auto-pause* setelah 7 hari tanpa aktivitas.
  - Daftarkan URL `https://<domain-anda>/api/health` ke layanan pemantau berkala gratis (misalnya [cron-job.org](https://cron-job.org) atau [UptimeRobot](https://uptimerobot.com)) dengan frekuensi **1 kali setiap 24 jam**.
- [ ] **Kerahasiaan Kunci Layanan**:
  - Pastikan berkas `.env.local` tidak pernah di-commit ke Git (`.gitignore` aktif).
- [ ] **Caching & Revalidasi**:
  - Halaman ujian aktif dan admin telah disetel `export const dynamic = "force-dynamic"` agar selalu menyajikan data realtime.
- [ ] **Responsivitas Seluler**:
  - Seluruh tombol dan bidang input memenuhi standar aksesibilitas sentuh seluler (tinggi minimum 44px).

---

## 5. Prosedur Perubahan Domain / Subdomain di Vercel

Jika ingin mengganti domain atau menghubungkan domain kustom baru kapan saja:
1. Masuk ke dasbor Vercel proyek Anda -> **Settings -> Domains**.
2. Tambahkan domain baru (misal: `ujian.sekolah.sch.id`).
3. Buat CNAME atau A record pada DNS provider domain Anda sesuai panduan di Vercel.
4. Buka **Settings -> Environment Variables** di Vercel:
   - Ubah `NEXT_PUBLIC_SITE_URL` menjadi URL domain baru (contoh: `https://ujian.sekolah.sch.id`).
5. Masuk ke dasbor Supabase -> **Authentication -> URL Configuration**:
   - Ubah **Site URL** menjadi domain baru.
   - Tambahkan `https://ujian.sekolah.sch.id/auth/callback` pada daftar **Redirect URLs**.
6. Lakukan **Redeploy** di Vercel (buka menu *Deployments*, pilih commit terbaru -> *Redeploy*).
7. Selesai! Sistem berpindah domain secara instan tanpa perlu mengubah baris kode apa pun.

---

## 6. Kontak & Dukungan Darurat

Jika terjadi kendala saat go-live:
1. Periksa log serverless functions di tab **Logs** dasbor Vercel.
2. Periksa log basis data di tab **Database -> Postgres Logs** dasbor Supabase.
3. Jika Supabase mengalami jeda tidur (*paused*), masuk ke dasbor Supabase dan tekan tombol **Restore Project**.
