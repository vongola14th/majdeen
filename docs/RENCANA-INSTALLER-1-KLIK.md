# Rencana Fitur: 1-Klik Installer ala WordPress (Vercel + Supabase)

Dokumen ini menyimpan rancangan arsitektur **1-Klik Deploy & Setup Wizard (`/install`)** untuk **ArkanaCBT**, agar pengguna/lembaga baru dapat memasang aplikasi secara mandiri tanpa perlu copy-paste environment variables maupun menjalankan SQL secara manual di Supabase.

> **Status:** rencana saja, belum ada kode installer (`src/app/install`, `/api/install/*`) yang dibuat. Isi dokumen ini sudah **diaudit terhadap kode & skema yang ada saat ini** (lihat Bagian 0).

---

## 0. Temuan Audit terhadap Kode & Skema Saat Ini (Wajib Dipahami Sebelum Mengerjakan)

| # | Fakta di kode saat ini | Dampak pada rencana |
|---|---|---|
| 1 | `supabase/schema.sql` memiliki **23 `CREATE POLICY` tetapi 0 `DROP POLICY IF EXISTS`**. Trigger `updated_at` sudah aman (`DROP TRIGGER IF EXISTS`), bucket Storage & `pengaturan_situs` sudah `ON CONFLICT DO NOTHING`. | Menjalankan `schema.sql` **dua kali akan gagal** (`policy ... already exists`). Skema installer wajib ditambah `DROP POLICY IF EXISTS` sebelum tiap `CREATE POLICY` (termasuk policy `storage.objects`) dan dijalankan dalam **1 transaksi** (`BEGIN/COMMIT`) agar kegagalan di tengah tidak meninggalkan skema setengah jadi. |
| 2 | Skema terpecah: `schema.sql` + `migrasi-fase-8.sql` + `migrasi-fase-9.sql` + `migrasi-fase-10.sql`. Tabel `push_subscriptions` dan kolom `notif_terbit_*` **hanya ada di fase 10**; kolom tambahan `pengaturan_situs` ada di fase 8 & 9. | Urutan penggabungan wajib: `schema.sql` → 8 → 9 → 10. **`README.md` bagian 3 (baris 70) saat ini hanya menyuruh menjalankan `schema.sql`** sehingga jalur manual sudah tidak lengkap — perbaiki juga README untuk jalur manual. |
| 3 | `pg` dan `@types/pg` ada di `dependencies`, tetapi **tidak diimpor di mana pun di `src/`**. `next.config.ts` hanya punya `serverExternalPackages: ["web-push"]`. | `pg` perlu ditambahkan ke `serverExternalPackages`; `@types/pg` dipindah ke `devDependencies`. Tidak ada kode koneksi Postgres langsung yang bisa dipakai ulang. |
| 4 | `ambilPengaturanSitusSegar()` di `src/lib/pengaturan.ts` membungkus query dengan `try/catch` lalu **mengembalikan `PENGATURAN_BAWAAN` untuk SEMUA error**. `app/page.tsx` memakainya. | **Jangan memakai ulang** fungsi ini untuk deteksi instalasi — error "tabel belum ada" tertelan sehingga halaman tampil seolah normal. Buat `cekStatusInstalasi()` sendiri yang membedakan error. |
| 5 | `profil.peran` punya `CHECK (peran IN ('admin','editor_soal','peserta'))`; `penugasan_peran_email.peran` juga ber-`CHECK`. **Tidak ada trigger di `auth.users`** — baris `profil` dibuat oleh kode (`sinkronkanProfilPengguna()` di `src/lib/auth.ts`). `profil.email` bersifat `UNIQUE NOT NULL`. | Installer **harus menyisipkan baris `profil` sendiri** (email huruf kecil) setelah `createUser`. `CREATE TABLE IF NOT EXISTS` tidak mengubah `CHECK` lama, jadi penambahan peran baru (mis. `demo_admin`) butuh `ALTER TABLE ... DROP CONSTRAINT / ADD CONSTRAINT`. |
| 6 | Bootstrap admin lewat `ADMIN_EMAILS` **sudah ada dan aktif** di `sinkronkanProfilPengguna()` (`src/lib/auth.ts` baris 96–106) dan didokumentasikan di `README.md`/`.env.example`. | Pertahankan sebagai **jalur alternatif/manual** (kompatibilitas mundur). Dengan installer, `ADMIN_EMAILS` tidak lagi wajib. Installer juga sebaiknya menulis 1 baris `log_perubahan_peran` ("Admin pertama dibuat lewat installer") seperti yang dilakukan jalur bootstrap. |
| 7 | Konfigurasi VAPID dibaca **hanya dari env**: `src/lib/push.ts` (`apakahPushTerkonfigurasi()` & `inisialisasiWebPush()` — keduanya **sinkron**), komponen client `TombolPushNotifikasi.tsx` (baris 28) & `BannerPushMelayang.tsx` (baris 26) membaca `process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY` yang **ditanam saat build**. Pemakai fungsi push: `api/admin/push/route.ts` dan `api/admin/ujian/route.ts`. | Kunci dari DB (runtime) **tidak bisa** di-inline ke bundle client → komponen client harus mengambil lewat `GET /api/push/config`. Dua fungsi di `push.ts` harus menjadi **async** bila memakai fallback DB, dan semua pemanggilnya ikut diubah. Env tetap **diprioritaskan**; bila `VAPID_*` env sudah diisi, installer **tidak boleh** meng-generate kunci baru. Pesan error di `api/admin/push/route.ts` (baris 48) juga perlu diperbarui. |
| 8 | Nama env Supabase dibaca di **4 tempat**: `src/lib/supabase/client.ts`, `server.ts`, `admin.ts`, dan `src/middleware.ts` (hanya nama lama `ANON_KEY` / `SERVICE_ROLE_KEY`). `client.ts` memakai `process.env.NEXT_PUBLIC_*!`. | Fallback nama baru (`PUBLISHABLE_KEY` / `SECRET_KEY`) wajib di keempat file, dan di kode client **harus berupa akses statis** (`process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY \|\| process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`), bukan akses dinamis, karena Next.js hanya meng-inline referensi statis. Pesan error di `admin.ts` juga disesuaikan. |
| 9 | Fallback URL pribadi tersebar: `src/app/layout.tsx` (baris 9–12), `src/app/ujian/[id]/page.tsx` (baris 111–114), `src/app/api/sertifikat/unduh/route.ts` (baris 412, memakai `NEXT_PUBLIC_APP_URL` yang **tidak ada di `.env.example`**), `src/lib/push.ts` (baris 23 & 32), serta `.env.example` baris 10. | Seragamkan ke `NEXT_PUBLIC_SITE_URL` → `VERCEL_PROJECT_PRODUCTION_URL` → `VERCEL_URL` (selalu tambahkan `https://`). Hapus semua string `arkana-lms.vercel.app`. |
| 10 | Pendaftaran mandiri **sudah ada** di kode: `LoginForm.tsx` memanggil `supabase.auth.signUp` (baris 108) dan `resetPasswordForEmail` (baris 136); ada halaman `atur-ulang-kata-sandi`. | Catatan SMTP bukan hipotetis: SMTP bawaan Supabase sangat terbatas, jadi panduan **Custom SMTP** wajib ada di README. Tentukan juga apakah "Confirm email" aktif di Supabase. |
| 11 | Pengaturan situs di-cache `unstable_cache` 60 detik (`TAG_CACHE_PENGATURAN`), dan `app/page.tsx` bersifat `force-dynamic`. | Setelah `/api/install/selesai`, panggil `revalidateTag(TAG_CACHE_PENGATURAN)` supaya nama situs/pengaturan awal langsung tampil. |
| 12 | `pengaturan_situs` hanya punya 1 baris (`id = 1`, `CHECK (id = 1)`), kolom teks sambutan bernama `teks_sambutan`, **tidak ada kolom deskripsi**. | Field "Deskripsi Singkat" di wizard dipetakan ke `teks_sambutan`; nama lembaga ke `nama_situs`. Pakai `UPDATE ... WHERE id = 1` / upsert. |
| 13 | `vercel.json` memanggil `node scripts/cek-atribusi.mjs && next build`, sementara `package.json` sudah punya `prebuild` yang sama → pemeriksaan **berjalan dua kali**. `vercel.json` juga mengunci `regions: ["sin1"]`. | Tidak berbahaya; boleh disederhanakan. Region Singapura perlu disebut di README sebagai bawaan (dapat diubah pengguna). |
| 14 | Tidak ada **Server Actions** (`"use server"` = 0 berkas). Semua penulisan admin lewat route handler (`/api/admin/*`) yang memakai klien **service_role** (melewati RLS). | Relevan untuk Demo Admin (lihat dokumen open source): RLS **tidak** melindungi route handler yang memakai `buatKlienSupabaseAdmin()`, jadi penjagaan di route handler adalah garis pertahanan utama. |

---

## 1. Tujuan Utama
- **Tanpa setting ENV manual:** Koneksi Supabase (`URL`, `ANON_KEY`, `SERVICE_ROLE_KEY`, dan `POSTGRES_URL_NON_POOLING`) otomatis disuntikkan lewat integrasi resmi **Vercel + Supabase**; satu-satunya isian manual adalah `INSTALL_TOKEN`.
- **Tanpa buka Supabase SQL Editor:** Seluruh tabel, RLS policy, dan migrasi dijalankan otomatis dari halaman `/install`.
- **Tanpa generate VAPID keys manual:** Kunci Web Push (VAPID public & private key) otomatis di-generate **sekali** saat instalasi (jika belum ada di env/DB) dan disimpan aman di database.
- **Tanpa setting `ADMIN_EMAILS` manual:** Akun Admin pertama dibuat melalui form wizard `/install`, lalu `/install` otomatis terkunci permanen. (`ADMIN_EMAILS` tetap didukung sebagai jalur manual.)

---

## 2. Arsitektur & Alur Pengguna

### Tahap 1 — Tombol "Deploy with Vercel" (1-Klik)
> **Urutan:** tombol ini baru dipasang di `README.md` **setelah** `/install` selesai dan teruji. Tombol yang mengarah ke aplikasi tanpa installer akan menghasilkan deploy yang tidak bisa dipakai.

Tombol memakai integrasi resmi Supabase Marketplace (`integration-ids=oac_VqOgBHqhEoFTPzGkPd7L0iH6`) dan parameter wajib `INSTALL_TOKEN`:

```markdown
[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2F<USERNAME>%2F<REPO-PUBLIC>&integration-ids=oac_VqOgBHqhEoFTPzGkPd7L0iH6&env=INSTALL_TOKEN&envDescription=Buat%20kode%20rahasia%20bebas%20(minimal%2012%20karakter)%20untuk%20membuka%20wizard%20%2Finstall%20pertama%20kali)
```

> **Catatan URL Repo:** `<USERNAME>/<REPO-PUBLIC>` harus mengarah ke **repositori publik open-source** (bukan repo private). Repo private dapat diganti nanti; cukup perbarui placeholder ini.

Yang terjadi saat tombol diklik:
1. Repository di-clone ke akun GitHub pengguna.
2. Vercel meminta pengguna **Create / Connect Supabase** di layar yang sama, serta mengisi 1 kolom **`INSTALL_TOKEN`** (kode rahasia karangan pemilik situs untuk membuka wizard).
3. Supabase menyuntikkan env ke project Vercel:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` (atau `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`)
   - `SUPABASE_SERVICE_ROLE_KEY` (atau `SUPABASE_SECRET_KEY`)
   - `POSTGRES_URL_NON_POOLING` / `POSTGRES_URL`
4. Redirect URL Auth Supabase **belum pasti** terbentuk otomatis pada alur Marketplace → jadikan butir uji; untuk *custom domain* pasca-instalasi tetap tambahkan `<domain>/auth/callback` di *Redirect URLs* Supabase.

> **Catatan kompatibilitas env:** lihat Bagian 0 butir 8 (4 file + akses statis di kode client).

> **Deploy pertama:** env Supabase bisa belum terbaca pada build pertama (race condition integrasi, Supabase dapat melakukan redeploy otomatis). Halaman `/install` harus menampilkan pesan *"Menunggu redeploy otomatis dari Supabase — muat ulang halaman beberapa saat lagi"* alih-alih error mentah.

---

### Tahap 2 — Setup Wizard `/install` ala WordPress

**Deteksi status instalasi**
- Fungsi terpusat `cekStatusInstalasi()` (satu-satunya sumber kebenaran, dipakai `/`, `/login`, `/install`, dan semua `/api/install/*`). Query sendiri ke `pengaturan_situs` memakai `buatKlienSupabaseAdmin()` **tanpa cache** dan **bukan** lewat `ambilPengaturanSitusSegar()` (lihat Bagian 0 butir 4).
- Hasil:
  - `PGRST205` (PostgREST) atau `42P01` (PostgreSQL) → **belum terinstal**.
  - `sudah_terinstal = true` → **terinstal**.
  - Error lain (jaringan, kredensial, env hilang) → **status tidak diketahui**: jangan redirect ke `/install` dan jangan dianggap belum terinstal; tampilkan halaman diagnosis.
- Pengecekan dilakukan di Server Component `app/page.tsx` dan `app/login/page.tsx` (bukan di Edge `middleware.ts`, agar tidak membebani setiap request). `/install` dan `/api/install/*` tidak berada di `RUTE_TERLINDUNGI` middleware sehingga tetap bisa dibuka sebelum login.
- **Instalasi lama:** jika tabel `profil` sudah punya minimal 1 `admin` tetapi `sudah_terinstal` masih `false`, migrasi harus **backfill `sudah_terinstal = true`** agar tidak terjadi loop `/` → `/install` yang terkunci.
- Jika **sudah terinstal**, `/install` redirect ke `/` dan seluruh `/api/install/*` membalas **HTTP 403**.

**Pengamanan anti-hijacking (wajib)**
- `INSTALL_TOKEN` **wajib di production** (`NODE_ENV === "production"`): bila env kosong, instalasi **ditolak total** (bukan dilewati). Minimal 12 karakter; bandingkan dengan `crypto.timingSafeEqual`; tambahkan pembatasan percobaan sederhana untuk mencegah tebak-tebakan.
- `POST /api/install/database` menjalankan DDL, jadi **wajib** melewati pemeriksaan token + status yang sama dengan `/api/install/selesai`.
- **Klaim atomik tanpa advisory lock:** gunakan kolom `status_instalasi` (`belum` | `berjalan` | `selesai`) + `instalasi_berjalan_sejak timestamptz` di `pengaturan_situs`. Klaim lewat `UPDATE pengaturan_situs SET status_instalasi='berjalan', instalasi_berjalan_sejak=now() WHERE id=1 AND (status_instalasi='belum' OR instalasi_berjalan_sejak < now() - interval '10 minutes') RETURNING id`. Hanya 1 request yang mendapat baris; klaim yang menggantung (fungsi serverless mati di tengah jalan) otomatis kedaluwarsa. Pendekatan ini jalan lewat supabase-js (REST) sehingga tidak bergantung pada session lock Postgres.
- **Kompensasi `createUser`:** `auth.admin.createUser()` ada di luar transaksi SQL. Urutan: klaim → `createUser` → insert `profil` + `log_perubahan_peran` + update `pengaturan_situs` (`status_instalasi='selesai'`, `sudah_terinstal=true`). Jika langkah setelah `createUser` gagal → `auth.admin.deleteUser(userId)` + kembalikan `status_instalasi='belum'`.
- Tampilkan di README: *"Segera buka `/install` begitu deploy selesai."*

#### Langkah di Halaman `/install`:
1. **Pemeriksaan Sistem (Otomatis)** — `GET /api/install/status`:
   - Koneksi Supabase, `POSTGRES_URL_NON_POOLING`, keberadaan `INSTALL_TOKEN`, dan status instalasi.
   - Jika env Supabase belum terbaca → pesan *menunggu redeploy* (lihat catatan Tahap 1).
2. **Langkah 1 — Inisialisasi Database (1 Klik):**
   - Input `INSTALL_TOKEN`.
   - `POST /api/install/database` — `export const runtime = "nodejs"`, driver `pg` ke `POSTGRES_URL_NON_POOLING` (**bukan** pooler/transaction mode).
   - **SSL:** buang parameter `sslmode` dari connection string sebelum konek (jika tidak, opsi `ssl` objek ditimpa oleh `node-postgres`). Utamakan CA Supabase; `rejectUnauthorized: false` hanya sebagai fallback terkontrol.
   - Jalankan skema gabungan idempoten dalam **1 transaksi** (urutan `schema.sql` → fase 8 → 9 → 10), berisi: `CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `DROP POLICY IF EXISTS` + `CREATE POLICY` (termasuk `storage.objects`), `DROP TRIGGER IF EXISTS` + `CREATE TRIGGER`, `INSERT INTO storage.buckets ... ON CONFLICT (id) DO NOTHING`, tabel `rahasia_sistem`, tabel `schema_migrations`, kolom `sudah_terinstal`/`status_instalasi`/`vapid_public_key`, serta backfill `sudah_terinstal`.
   - Akhiri dengan `NOTIFY pgrst, 'reload schema';` agar PostgREST langsung mengenali tabel/kolom baru.
   - Uji eksplisit bahwa role koneksi (`postgres`) boleh membuat policy pada `storage.objects` lewat koneksi langsung (bukan SQL Editor).
   - **Bundling SQL ke Vercel:** jangan `fs.readFileSync` file `.sql` saat runtime (rawan `ENOENT`). Hasilkan modul TypeScript otomatis dari berkas `supabase/*.sql` lewat skrip `scripts/gabung-sql.mjs` (keluaran `src/lib/install-sql.generated.ts`), dan tambahkan pemeriksaan CI/`prebuild` bahwa berkas hasil generate **sinkron** dengan sumber. Dengan begitu `supabase/*.sql` tetap satu-satunya sumber kebenaran dan tidak ada salinan manual.
3. **Langkah 2 — Identitas Lembaga & Akun Admin Pertama:**
   - Form: Kode Instalasi (`INSTALL_TOKEN`), Nama Situs/Lembaga → `nama_situs`, Deskripsi Singkat (opsional) → `teks_sambutan`, Nama Lengkap Admin, Email Admin (huruf kecil), Kata Sandi Admin.
   - `POST /api/install/selesai` (`runtime = "nodejs"`): klaim atomik → `createUser({ email, password, email_confirm: true })` → insert `profil` (`peran='admin'`, `profil_lengkap=true`) → insert `log_perubahan_peran` → update `pengaturan_situs` (`id=1`) → generate VAPID (Langkah 3) → `status_instalasi='selesai'` → `revalidateTag(TAG_CACHE_PENGATURAN)`.
4. **Langkah 3 — Auto-Generate VAPID Keys Secara Aman:**
   - Hanya jika **belum ada** kunci di env (`VAPID_PRIVATE_KEY` & `NEXT_PUBLIC_VAPID_PUBLIC_KEY`) **dan** belum ada di database. **Jangan pernah menimpa** kunci yang sudah ada — mengganti kunci membatalkan semua langganan push aktif.
   - `vapid_public_key` → `pengaturan_situs` (publik, dibaca client lewat `GET /api/push/config`).
   - `vapid_private_key` → tabel terpisah **`public.rahasia_sistem`** dengan RLS aktif dan **tanpa policy** untuk `anon`/`authenticated` (hanya terbaca via `service_role`). Alasannya: `pengaturan_situs` punya policy `"Pengaturan situs: baca publik"` (`FOR SELECT USING (true)`) sehingga siapa pun dengan anon key bisa membaca semua kolomnya.
   - `VAPID_SUBJECT`: pakai env bila ada, jika tidak gunakan `mailto:` email admin pertama dari DB (bukan `admin@arkana-lms.vercel.app`).
   - Perubahan kode terkait: lihat Bagian 0 butir 7 (`push.ts` menjadi async, komponen client memakai `/api/push/config`, pesan error admin push).

---

## 3. Catatan Fitur Opsional, Update, & Pengujian Pasca-Instalasi
- **Langsung berfungsi setelah wizard:** login email + kata sandi untuk admin yang dibuat installer, database, bank soal, ujian, sertifikat PDF, PWA, dan push notifikasi.
- **Pendaftaran mandiri & lupa kata sandi:** karena `signUp` dan `resetPasswordForEmail` sudah dipakai di `LoginForm.tsx`, SMTP bawaan Supabase yang sangat terbatas akan jadi hambatan → README wajib menjelaskan **Custom SMTP** dan pengaturan "Confirm email".
- **Login Google (Gmail):** opsional; diaktifkan admin di Dashboard Supabase (*Authentication → Providers → Google*) dengan OAuth Client ID milik lembaga masing-masing.
- **Strategi update pasca-instalasi (Rencana `v1.1.0`):**
  1. **Migration Runner (`/admin` + `POST /api/admin/migrasi`):**
     - Tabel `schema_migrations` mencatat versi migrasi yang sudah dijalankan (`0001_skema_awal`, `0002_...`, dst.).
     - Pengecekan versi dilakukan di lapisan terpisah yang hanya membaca `schema_migrations` (tidak langsung menanyakan kolom baru di halaman utama).
     - Wajibkan migrasi yang kompatibel mundur (tambah kolom dulu, hapus belakangan), dan saat ada migrasi tertunda tampilkan banner 1-klik **"Perbarui Database"** khusus Admin (dengan lock atomik agar 2 admin tidak menjalankan bersamaan).
     - Untuk database lama yang sudah berjalan sebelum `schema_migrations` ada, sediakan langkah *baseline* (deteksi skema yang sudah ada lalu tandai `0001_skema_awal` tanpa mengulang DDL).
  2. **Sinkronisasi Kode untuk Pengguna:**
     - **Jalur Fork (Rekomendasi untuk update 1-klik):** User melakukan *Fork* repo `arkanacbt` lalu import ke Vercel; untuk update cukup klik **"Sync fork → Update branch"** di web GitHub.
     - **Jalur Tombol *Deploy with Vercel* (Clone):** Karena Vercel membuat repo baru tanpa histori bersama, workflow sinkronisasi otomatis (`v1.1.0`) harus: (a) dipicu manual dengan memilih tag rilis (bukan `main`), (b) memakai `--allow-unrelated-histories` pada sinkron pertama, (c) membuka **Pull Request** ke `main` (bukan push langsung, agar bisa cek Preview Vercel), dan (d) mengecualikan folder `.github/workflows/` dari merge (karena `GITHUB_TOKEN` bawaan diblokir GitHub untuk mengubah file workflow).
     - Ingatkan pengguna agar hanya memodifikasi di zona aman (`src/landing-custom/`, `public/landing-custom/`, dan pengaturan DB) agar tidak konflik saat update.
- **Jalur manual tetap didukung:** README bagian 3–5 (SQL Editor + `ADMIN_EMAILS`) dipertahankan, tetapi harus diperbaiki agar menyebut urutan `schema.sql` + migrasi 8, 9, 10 (atau berkas gabungan hasil generate).
- **Butir uji wajib sebelum rilis publik** (gunakan repo publik sementara):
  - Tombol *Deploy with Vercel* dari akun GitHub & Vercel kosong (bandingkan parameter `integration-ids` dengan alur Marketplace `stores`).
  - Apakah Redirect URL Auth Supabase terbentuk otomatis pada alur Marketplace.
  - Deploy pertama saat env belum terbaca (pesan *menunggu redeploy*).
  - Klik "Inisialisasi Database" dua kali berturut-turut (harus idempoten) dan simulasi gagal di tengah (transaksi harus rollback).
  - Dua request `/api/install/selesai` bersamaan (hanya satu yang boleh berhasil) dan simulasi gagal setelah `createUser` (user harus terhapus).
  - Instalasi lama yang sudah punya admin (tidak boleh terkena loop `/install`).

---

## 4. Daftar Tugas Implementasi (Status `v1.0.0` & Rencana `v1.1.0`)
- [x] **Skema SQL & Generator:** `DROP POLICY IF EXISTS` di `supabase/schema.sql`, `supabase/migrasi-installer.sql` (`rahasia_sistem`, `schema_migrations`, kolom status/VAPID, backfill), dan `scripts/gabung-sql.mjs` → `src/lib/install-sql.generated.ts`.
- [x] **Env Supabase & Dependensi:** fallback `PUBLISHABLE_KEY` / `SECRET_KEY` di `client.ts`, `server.ts`, `admin.ts`, `middleware.ts`, serta `pg` di `next.config.ts`.
- [x] **URL & Identitas:** `src/lib/situs.ts` (`ambilOriginSitus`), `layout.tsx`, `ujian/[id]/page.tsx`, `api/sertifikat/unduh/route.ts`, `push.ts`, `.env.example`.
- [x] **Push/VAPID DB:** `src/lib/push.ts` async + `generateDanSimpanVapidJikaBelumAda()`, `GET /api/push/config`, `TombolPushNotifikasi.tsx`, `BannerPushMelayang.tsx`, `api/admin/push/route.ts`.
- [x] **API & UI Installer `/install`:** `src/lib/instalasi.ts` (`cekStatusInstalasi`), `/api/install/status`, `/api/install/database`, `/api/install/selesai`, `src/app/install/page.tsx`, `WizardInstalasi.tsx` (bahasa ramah awam + latar Antigravity).
- [x] **README & Rilis Awal:** jalur manual + tombol *Deploy with Vercel* (`azulzulzul/arkanacbt` + `&env=INSTALL_TOKEN`) + clean initial push `v1.0.0`.
- [ ] **Uji End-to-End Akun Kosong (`v1.0.0`):** uji tombol *Deploy with Vercel* + Supabase Integration dari akun kosong, cek redirect URL Marketplace, dan jalankan `/install` sampai selesai.
- [x] **Migration Runner (`v1.1.0`):** daftar migrasi bernomor di `scripts/gabung-sql.mjs`, `src/lib/migrasi.ts`, deteksi baseline instalasi lama, banner `BannerMigrasiAdmin.tsx` di panel admin, dan endpoint `GET/POST /api/admin/migrasi` (dengan PostgreSQL advisory lock atomik).
- [ ] **Workflow Sinkronisasi (`v1.1.0`):** panduan jalur Fork sudah masuk `README.md`; workflow sinkronisasi manual berbasis tag + PR (mengecualikan `.github/workflows/`) disiapkan setelah lolos uji di repo clone.
