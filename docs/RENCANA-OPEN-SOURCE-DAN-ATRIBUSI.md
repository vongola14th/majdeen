# Rencana Rilis Open Source, Akun Demo Admin, & Perlindungan Atribusi (Credit)

Dokumen ini merangkum arsitektur dan aturan untuk merilis **ArkanaCBT** sebagai proyek *open source* yang tetap menjaga keamanan repositori pengembangan internal, menyediakan akun Demo Admin *read-only*, serta melindungi atribusi pembuatnya secara hukum maupun teknis.

---

## 1. Strategi 2 Repositori (Private Dev + Public Open Source)

Agar pengembangan fitur baru tetap leluasa tanpa mengganggu stabilitas rilis publik:
- **Repo Private (`origin`):** Digunakan untuk eksperimen, pengembangan harian, dan data/konfigurasi internal.
- **Repo Public (`public`):** Khusus rilis stabil (*clean release*) untuk komunitas *open source*.
- **Aturan Rilis Bersih:**
  1. Pastikan `.env.local`, kunci privat, dan URL/email pribadi tidak pernah masuk ke repo *public*.
  2. Bersihkan seluruh fallback URL & email pribadi yang masih *hardcoded* menjadi variabel lingkungan dinamis. Lokasi aktual: `src/app/layout.tsx` (baris 9–12), `src/app/ujian/[id]/page.tsx` (baris 111–114), `src/app/api/sertifikat/unduh/route.ts` (baris 412), `src/lib/push.ts` (baris 23 & 32: `mailto:admin@arkana-lms.vercel.app`), dan `.env.example` (baris 10).
  3. Seragamkan nama variabel URL situs memakai `NEXT_PUBLIC_SITE_URL` (hapus `NEXT_PUBLIC_APP_URL` di `api/sertifikat/unduh/route.ts` yang tidak terdokumentasi di `.env.example`).
  4. Lengkapi `.env.example`: tambahkan `INSTALL_TOKEN` dan variabel VAPID (opsional), tandai `ADMIN_EMAILS`/kunci Supabase sebagai *opsional bila memakai installer*, ganti nilai contoh `arkana-lms.vercel.app` dengan placeholder generik, dan ganti `admin@arkana.test` agar tidak terbawa ke repo publik. Variabel khusus demo (mis. penanda situs demo) hanya didokumentasikan bila benar-benar dipakai kode.
  5. Perbaiki `README.md` bagian 3 (baris 70) yang saat ini hanya menyuruh menjalankan `supabase/schema.sql`, padahal tabel `push_subscriptions` dan sebagian kolom `pengaturan_situs` hanya ada di `migrasi-fase-8/9/10.sql`.
  6. Rilis perdana (`v1.0.0`) ke repo *public* dilakukan sebagai **1 commit awal bersih** (tanpa berkas rencana/catatan internal seperti `DOKUMENTASI-GO-LIVE.md` dan `docs/RENCANA-*.md`) serta selaraskan `version` di `package.json` menjadi `1.0.0`.
  7. **SOP Rilis Lanjutan (`v1.0.1+`):** Jangan pernah melakukan `git push public main` langsung dari histori branch private; sinkronkan perubahan ke branch rilis publik melalui *clean copy* / *squash release commit* dan jalankan pemindaian secret sebelum push.
  8. Kelengkapan wajib di repo *public*: `LICENSE`, `NOTICE`, `README.md` (termasuk tombol *Deploy with Vercel* & peringatan atribusi), serta `.env.example`.

---

## 2. Akun Demo Admin (*Read-Only*)

Digunakan di situs demo publik agar calon pengguna bisa mengeksplorasi seluruh halaman Admin tanpa risiko merusak data:

- **Isolasi Project & Data Dummy (Wajib):** Situs demo **wajib** berjalan di **project Supabase terpisah** yang hanya berisi data palsu/dummy (bukan database produksi) agar mode *read-only* tidak membocorkan data nyata (daftar pengguna, email, hasil ujian, maupun kunci jawaban). Nonaktifkan juga fitur ekspor data dan pengiriman Web Push pada mode demo.
- **Identifikasi Akun Demo:** Gunakan peran **`demo_admin`** langsung di database (bukan env `DEMO_ADMIN_EMAIL`, karena kebijakan RLS PostgreSQL tidak dapat membaca env Vercel). Pilihan *fail-closed*: peran asing tidak otomatis mendapat hak tulis. Rancang sejak skema SQL installer.
- **Titik sentuh kode yang harus diubah saat peran `demo_admin` ditambahkan** (hasil audit kode):
  - `supabase/schema.sql`: `CHECK` pada `profil.peran` (baris 18) dan `penugasan_peran_email.peran` (baris 27) hanya mengizinkan `admin`/`editor_soal`/`peserta`; `CREATE TABLE IF NOT EXISTS` tidak mengubah constraint lama sehingga perlu `ALTER TABLE ... DROP CONSTRAINT / ADD CONSTRAINT` dalam migrasi.
  - `src/types/database.ts` (`PeranPengguna`) dan seluruh perbandingan peran di kode.
  - Guard API: route di `src/app/api/admin/*` memakai `sesi.profil.peran !== "admin"` (mis. `hasil`, `hasil/anulir`, `hasil/ekspor`, `hasil/pelanggaran`, `pengaturan`, `pengguna`) atau `apakahStaf(...)` (mis. `ujian`); `api/leaderboard` dan `api/sertifikat/unduh` memeriksa `admin || editor_soal`. Tanpa penyesuaian, `demo_admin` akan ditolak (403) bahkan untuk **GET** (baca). Perlu satu helper terpusat, mis. `bolehBacaAdmin()` vs `bolehTulisAdmin()`.
  - `src/app/page.tsx` dan `src/app/login/page.tsx` hanya mengarahkan `admin`/`editor_soal` ke `/admin` (peran lain ke `/ujian`); `src/middleware.ts` hanya memblokir `peserta` dan membatasi `editor_soal`, jadi `demo_admin` lolos ke seluruh `/admin` (sesuai tujuan, tetapi harus disengaja).
  - RLS: kebijakan `admin` saat ini memakai `get_my_role()` dan banyak yang `FOR ALL`; `demo_admin` tidak otomatis termasuk. Tambahkan kebijakan **`SELECT` saja** untuk `demo_admin` pada tabel yang perlu dibaca dasbor admin.
  - **Penting:** hampir seluruh penulisan admin berjalan lewat route handler dengan klien **`service_role`** (`buatKlienSupabaseAdmin()`), yang **melewati RLS**. Jadi RLS hanyalah pertahanan tambahan terhadap pemanggilan langsung memakai anon key; **penjaga di route handler adalah garis pertahanan utama**.
- **Akses Tampilan (UI):**
  - Diizinkan membuka seluruh halaman Admin (`/admin`, `/admin/ujian`, `/admin/hasil`, `/admin/leaderboard`, `/admin/sertifikat`, `/admin/pengguna`, `/admin/pengaturan`).
  - Menampilkan *banner* info tipis di atas halaman admin: *"Mode Demo Admin (Hanya Baca) — Anda dapat melihat seluruh fitur tanpa mengubah data."*
  - Opsional: Tombol *"Masuk sebagai Demo Admin"* di halaman `/login` khusus pada situs demo (dianjurkan membuat sesi lewat server / menyiapkan reset akun berkala agar pengunjung tidak bisa mengambil alih akun demo lewat `supabase.auth.updateUser()` untuk mengganti email/kata sandi).
- **Penjagaan Ketat di Server, Database (RLS), & Storage (Wajib):**
  - Seluruh *endpoint* tulis (`POST`, `PUT`, `PATCH`, `DELETE`) di `/api/admin/*` (11 route saat ini) dan *endpoint* tulis non-admin yang bisa dipanggil akun login (`api/profil`, `api/push/subscribe`, `api/ujian/*`, dst.), serta *endpoint* `GET` yang memiliki efek samping (mis. `api/admin/hasil/ekspor`), wajib mengecek di baris teratas: jika pengakses adalah `demo_admin`, tolak dengan **HTTP `403`** dan pesan: *"Mode Demo: Akun uji coba tidak diizinkan mengubah atau menghapus data."*
  - **RLS Database & RPC:** Blokir operasi tulis (`INSERT`, `UPDATE`, `DELETE`) untuk peran `demo_admin` di **seluruh tabel** database dan **RPC `SECURITY DEFINER`**, bukan hanya di Storage.
  - **Supabase Storage:** Blokir operasi tulis/hapus dari akun `demo_admin` ke bucket `media-soal`, `aset-situs`, dan `template-sertifikat` (mencegah manipulasi langsung dari browser/DevTools).
  - Saat ini **tidak ada Server Actions** (`"use server"` = 0 berkas); bila nanti ditambahkan, wajib memakai penjaga yang sama.
  - Klien browser juga memanggil `supabase.auth.updateUser` (`atur-ulang-kata-sandi/page.tsx`), `signUp`, dan `resetPasswordForEmail` (`LoginForm.tsx`) langsung ke Supabase Auth, sehingga pengunjung demo bisa mengganti kata sandi/email akun demo tanpa melewati API kita. Mitigasi: project Supabase demo terpisah + reset akun/data berkala (mis. Vercel Cron) + sesi demo dibuat dari server.
  - Tidak cukup hanya menonaktifkan tombol di UI agar aman dari permintaan API maupun Supabase Client langsung.

---

## 3. Lisensi: Bebas Dimodifikasi, Credit Wajib Tetap Ada

Pengguna *open source* bebas mengubah kode, tampilan, warna, maupun menambah fitur untuk kebutuhan lembaganya, **kecuali menghapus atau menyembunyikan atribusi/credit pembuat asli**.

### Pilihan Lisensi
1. **Opsi 1 — MIT + Klausul Atribusi UI Wajib *(Sudah Diterapkan di `LICENSE` & `NOTICE`)*:**
   - Menggunakan teks lisensi MIT yang familiar, ditambah 1 klausul khusus (*Mandatory UI Attribution*): *"Pengguna bebas memodifikasi dan menggunakan perangkat lunak ini, namun dilarang menghapus, menyembunyikan, atau memalsukan pemberitahuan atribusi/credit yang tampil pada antarmuka aplikasi maupun berkas NOTICE."*
   - *Catatan:* Karena ada klausul tambahan UI, GitHub akan menampilkannya sebagai *"View license"* (bukan badge MIT standar OSI); hal ini normal dan sah secara hukum.
2. **Opsi 2 — CPAL-1.0 (*Common Public Attribution License*):**
   - Alternatif lisensi resmi yang disetujui OSI (*Open Source Initiative*) bila ke depan ingin menggunakan teks lisensi standar OSI khusus atribusi UI.

### Peringatan di `README.md` & `NOTICE`
Tambahkan bagian khusus di `README.md` dan file `NOTICE` yang menegaskan:
> **Peringatan Atribusi:** Aplikasi ini boleh dimodifikasi dan disesuaikan untuk lembaga Anda, namun **atribusi/credit kecil di footer, halaman masuk, dan panel verifikasi tidak boleh dihapus atau disembunyikan**. Penghapusan atribusi merupakan pelanggaran ketentuan lisensi.

---

## 4. Perlindungan Teknis Atribusi (Anti-Hapus Tidak Sengaja oleh AI/Pengguna)

Secara teknis di dunia *open source*, tidak ada kode yang 100% mustahil dihapus, tetapi kita bisa membuatnya **cukup sulit untuk dihapus sembarangan** sekaligus **langsung menggagalkan build** jika dihapus:

1. **Komponen Terpusat (`<KreditArkana />`):**
   - Satu komponen kecil, rapi, dan elegan (*"Made by Azul (Andika Zulfa Saputra)"*), tidak mengganggu estetika.
   - Teks dan tautan dirakit melalui *helper* dan konstanta di `src/lib/atribusi.ts` (bukan string mentah yang mudah dicari-hapus di satu baris).
2. **Tersebar di Banyak Titik Kritis:**
   - Dipasang di footer `LandingBawaan.tsx`, halaman `/login` (`LoginForm.tsx`), sidebar desktop `AdminSidebar.tsx`, footer `PengaturanSitus.tsx`, portal peserta `AppShellPeserta.tsx` (desktop & mobile), halaman publik `/verify/[kode]`, fallback `app/page.tsx`, serta metadata aplikasi (`authors` & `creator` di `src/app/layout.tsx`).
   - Jika salah satu titik dihapus atau disembunyikan, komponen lain tetap menampilkan atribusi.
3. **Pemeriksaan Integritas Saat Build (`prebuild` script):**
   - Menjalankan skrip `scripts/cek-atribusi.mjs` otomatis sebelum `next build` (`"prebuild": "node scripts/cek-atribusi.mjs"`).
   - Memverifikasi SHA-256 `src/lib/atribusi.ts` dan `src/components/KreditArkana.tsx`, keberadaan atribusi di `LICENSE` & `NOTICE`, aturan CSS di `globals.css`, serta seluruh titik render `<KreditArkana />` (7 berkas pada daftar `titikWajib`: `LandingBawaan.tsx`, `LoginForm.tsx`, `AdminSidebar.tsx`, `PengaturanSitus.tsx`, `AppShellPeserta.tsx` min. 2x, `verify/[kode]/page.tsx`, `app/page.tsx`). Pemeriksaan metadata `layout.tsx` **belum ada** di skrip dan baru direncanakan di Tahap 1.
   - Perlu penguatan pola deteksi penyembunyian tambahan: selain `hidden`, `sr-only`, `opacity-0`, `invisible`, `scale-0`, `display:none`, `visibility:hidden`, tambahkan deteksi `text-[0px]`, `h-0`, `w-0`, `text-transparent`, serta pemeriksaan pembungkus `hidden` bertingkat.
   - Jika AI atau pengguna menghapus/menyembunyikan credit, proses `npm run build` / deploy Vercel akan **otomatis gagal** dengan pesan jelas yang merujuk ke `LICENSE`.
4. **Pemeriksaan di CI (GitHub Actions):**
   - Menjalankan `cek-atribusi` (`.github/workflows/atribusi.yml`) pada setiap *Push* & *Pull Request* ke `main` agar kontribusi yang menghapus credit otomatis ditolak.
5. **Batasan Sehat (Yang Tidak Dilakukan):**
   - Tidak menggunakan *kill-switch*, *phone-home* pelacak diam-diam, ataupun *obfuscation* berat yang merusak kepercayaan komunitas *open source* serta menyulitkan pemeliharaan kode sendiri.

---

## 5. Urutan Pengerjaan & Status Saat Ini

- [x] **Fondasi Atribusi & Hukum:** `src/lib/atribusi.ts`, `src/components/KreditArkana.tsx`, `scripts/cek-atribusi.mjs`, hook `prebuild`, CI `.github/workflows/atribusi.yml`, `LICENSE`, `NOTICE`, dan peringatan atribusi di `README.md`.
- [x] **Sanitasi URL & Domain Dinamis:** `src/lib/situs.ts` (`ambilOriginSitus`), pembersihan hardcode `arkana-lms.vercel.app` & `NEXT_PUBLIC_APP_URL`, serta pembaruan `.env.example` dan jalur manual `README.md`.
- [x] **1-Klik Installer `/install` & Rilis Awal `v1.0.0`:** wizard `/install`, auto-VAPID DB, tombol *Deploy with Vercel*, dan clean initial push ke `https://github.com/azulzulzul/arkanacbt`.
- [ ] **Penguatan Metadata & Atribusi (Lanjutan):** tambahkan metadata `authors`/`creator` di `src/app/layout.tsx`, selaraskan `version` di `package.json` (`1.0.0`), dan sederhanakan `vercel.json` jika perlu.
- [ ] **Migration Runner & Update User (`v1.1.0`):** bangun runner migrasi di `/admin` (`schema_migrations`), tambah panduan jalur Fork di `README.md`, dan siapkan workflow sinkronisasi berbasis tag + PR (mengecualikan `.github/workflows/`) sesuai `docs/RENCANA-INSTALLER-1-KLIK.md`.
- [ ] **Akun Demo Admin (*Read-Only*):** rancang peran `demo_admin` di migrasi DB bernomor (`ALTER TABLE ... CHECK`) & RLS *read-only*, UI & alur login `demo_admin` (di project Supabase demo terpisah berisi data dummy), banner mode demo, penjagaan `403` di seluruh endpoint tulis, nonaktifkan ekspor & push, serta proteksi anti-ambil-alih akun demo.
