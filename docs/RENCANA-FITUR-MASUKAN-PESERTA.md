# Rencana Fitur: Pesan Peserta Pasca-Ujian (Pertanyaan, Kritik & Saran, Mode Anonim, & Balasan Admin)

Dokumen ini merangkum arsitektur, alur UX, aturan privasi/peran, skema basis data, perbaikan teknis hasil audit codebase, serta tahapan implementasi fitur **Pesan Peserta** (`/admin/pesan`) pada **ArkanaCBT**.

---

## 1. Tujuan & Keputusan Produk

- Memberi ruang terstruktur bagi peserta pasca-ujian untuk mengirim **Pertanyaan** (materi/soal) maupun **Kritik & Saran**.
- **Penamaan & Rute:**
  - Menu sidebar: **Pesan** (ikon `MessageSquareText` + badge jumlah belum dibaca).
  - Rute panel: **`/admin/pesan`** (bukan `/admin/masukan`).
  - API: `/api/ujian/pesan` (peserta) dan `/api/admin/pesan` + `/api/admin/pesan/ekspor` (admin/editor).
- **Saklar ON/OFF per Ujian:** Dapat diaktifkan atau dimatikan oleh **Admin** maupun **Editor Soal** pada form Buat/Edit Ujian, dengan nilai bawaan (**default**) **OFF** (`aktif_pesan_peserta = false`).
- **Mode Anonim yang Tetap Bisa Dibalas:**
  - Peserta dapat mengaktifkan opsi **"Kirim sebagai Anonim"** (`anonim = true`).
  - Saat anonim aktif, `peserta_id` tetap disimpan secara privat di database **hanya untuk routing balasan**, namun **tidak pernah dikirim ke klien/API/CSV** (ditampilkan sebagai `"Peserta Anonim"` tanpa email, WhatsApp, maupun nilai).
  - Dengan demikian, Admin tetap dapat membalas pesan anonim secara langsung di dalam aplikasi, dan balasan tersebut tetap tampil ke peserta pengirimnya tanpa membocorkan identitas peserta.
- **Balasan In-App (Dua Arah):**
  - Admin (dan Editor Soal) dapat menulis balasan langsung dari modal detail pesan di `/admin/pesan`.
  - Peserta dapat melihat pesan yang pernah dikirim beserta balasan dari Admin/Pengajar di halaman hasil ujian (`/ujian/[id]/hasil`).
- **Batasan Hak Akses Peran (`admin` vs `editor_soal`):**
  - **Admin:** Melihat identitas lengkap peserta (nama, email, WhatsApp, nilai percobaan) **hanya pada pesan non-anonim**, melihat pesan anonim sebagai `"Peserta Anonim"`, dapat menandai status baca, membalas semua pesan, mengekspor CSV, dan menghapus pesan secara permanen.
  - **Editor Soal:** Dapat membuka `/admin/pesan`, membaca isi pesan, menandai status baca, dan membalas pesan, **tetapi TIDAK dapat melihat identitas detail peserta** (email, nomor WhatsApp, nilai percobaan, maupun nama lengkap disembunyikan lewat proyeksi ketat di server/API — tampil generik `"Peserta"` atau `"Peserta Anonim"`), tidak melihat tombol WhatsApp, dan tidak memiliki aksi hapus permanen.
- **Batas Cakupan v1 (Non-Goal):** Tidak mengirim Web Push Notification ke Admin pada v1 (karena utilitas `kirimPushKeSemua` saat ini bersifat broadcast ke semua subscriber, bukan khusus role admin). Pemberitahuan menggunakan badge angka `belum_dibaca` di sidebar.

---

## 2. Alur UX Peserta (Setelah Submit, Sebelum Lihat Nilai)

### Alasan Pemilihan Posisi
- Jawaban sudah tersimpan aman (`POST /api/ujian/kumpul`), timer berhenti, dan mode anti-cheat/fullscreen sudah nonaktif → **nol risiko mengganggu pengerjaan ujian**.
- *Response rate* jauh lebih tinggi karena peserta sedang menunggu skor, dan masukan lebih objektif sebelum melihat nilai.

### Perbaikan Navigasi & Kondisi Munculnya Gate (`/ujian/[id]/hasil`)
1. `LayarUjian.tsx` mengarahkan peserta ke `/ujian/${ujian.id}/hasil?percobaan_id=${percobaanId}&baru=1` setelah submit berhasil.
2. `src/app/ujian/[id]/hasil/page.tsx` diperbarui agar **menghormati `searchParams.percobaan_id`** (tidak selalu mengambil percobaan terakhir saja, sekaligus memperbaiki tautan riwayat dari `AreaMember.tsx` dan `HalamanKatalogDanRiwayat.tsx`).
3. **Layar Transisi (Pre-Score Gate)** hanya muncul jika **semua** kondisi berikut terpenuhi:
   - Query `baru=1` ada di URL (tidak muncul saat peserta membuka ulang riwayat lama),
   - `ujian.aktif_pesan_peserta === true`,
   - `percobaan.pesan_dilewati === false`,
   - Belum ada pesan yang dikirim untuk `percobaan_id` tersebut,
   - Status percobaan bukan `'dianulir'` dan bukan `'auto_submit_pelanggaran'` (agar peserta yang terkena pelanggaran langsung melihat status hasil tanpa terhalang form).

### Desain Layar Transisi (`FormPesanPascaUjian.tsx`)
1. **Badge penenang di atas:** `✓ Jawaban berhasil disimpan`
2. **Judul & subjudul singkat:** Menampilkan `ujian.prompt_pesan_peserta` jika diisi, atau bawaan: *"Ada pertanyaan atau pesan? Sampaikan dulu sebelum melihat nilai (opsional)."*
3. **Segmented Control 50/50 (Ikon + Teks):**
   - Tab 1: **Pertanyaan**
   - Tab 2: **Kritik & Saran**
   - **State Preservation:** Teks di kedua tab disimpan terpisah sehingga tidak hilang saat berpindah tab; peserta dapat mengisi **keduanya sekaligus** (ditandai indikator titik pada tab terisi) dan mengirim dalam 1 kali klik.
4. **Input Teks Minimal Friksi:**
   - Placeholder dinamis sesuai tab, batas seragam **maksimal 1.000 karakter** per tab (UI & database), dan dukungan `Ctrl + Enter` di desktop.
5. **Toggle Privasi Anonim:**
   - Checkbox / switch ringkas: **"Kirim sebagai Anonim"** dengan keterangan kecil *"Identitas Anda disembunyikan dari Admin, namun Anda tetap bisa menerima balasan di halaman hasil."*
6. **Hierarki Tombol Ramah Mobile (Thumb-Zone):**
   - Tombol utama (filled biru): **Kirim & Lihat Nilai**
   - Tombol lewati (ghost/netral, 1-tap): **Lewati, Langsung Lihat Nilai** → memanggil `POST /api/ujian/pesan` dengan `{ aksi: 'lewati', percobaan_id }` untuk menyimpan `pesan_dilewati = true` di server (plus fallback `sessionStorage` agar transisi instan), sehingga tidak muncul lagi meski peserta membuka dari perangkat lain.
7. **Kartu Pesan & Balasan di Halaman Hasil (`/ujian/[id]/hasil`):**
   - Jika peserta sebelumnya klik *Lewati* dan `ujian.aktif_pesan_peserta === true`, di bagian bawah halaman hasil tetap tersedia 1 kartu kecil opsional (*"Ada pertanyaan setelah melihat pembahasan?"*) yang dapat diisi maksimal 1 kali per kategori untuk percobaan tersebut.
   - Jika peserta sudah mengirim pesan (baik biasa maupun anonim), bagian bawah halaman hasil menampilkan **Riwayat Pesan & Balasan Anda** untuk percobaan tersebut, lengkap dengan badge *Anonim* (jika anonim) dan kotak balasan resmi dari Admin/Pengajar begitu pesan dijawab.

---

## 3. Desain Database & Perbaikan Sistem Migrasi

### 3.1 Perbaikan Wajib `scripts/gabung-sql.mjs` (Temuan Audit)
Saat ini `scripts/gabung-sql.mjs` menggabungkan file di `supabase/migrations/` ke dalam `SQL_INSTALASI_LENGKAP`, namun hanya `migrasi-installer.sql` yang mencatat `0001_skema_awal` ke `public.schema_migrations`.
- **Perbaikan:** Perbarui `scripts/gabung-sql.mjs` agar setiap file migrasi yang dibundel ke `SQL_INSTALASI_LENGKAP` otomatis diikuti pernyataan `INSERT INTO public.schema_migrations (version, description) VALUES (...) ON CONFLICT (version) DO NOTHING;`. Dengan begitu, pengguna instalasi baru tidak akan melihat banner migrasi palsu di `/admin`.
- Pastikan `supabase/migrations/0002_pesan_peserta.sql` diawali komentar deskripsi pada **baris 1** (mis. `-- Tambah fitur pesan peserta pasca-ujian, mode anonim, dan balasan admin`) karena `src/lib/migrasi.ts` membaca baris pertama sebagai deskripsi migrasi.
- Seluruh DDL di `0002_pesan_peserta.sql` wajib **idempoten penuh** (`IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `DROP POLICY IF EXISTS`).

### 3.2 Skema `supabase/migrations/0002_pesan_peserta.sql`

1. **Perubahan tabel `public.ujian`:**
   - `aktif_pesan_peserta boolean NOT NULL DEFAULT false`
   - `prompt_pesan_peserta text` *(opsional, kalimat pengantar khusus dari pembuat ujian)*

2. **Perubahan tabel `public.percobaan_ujian`:**
   - `pesan_dilewati boolean NOT NULL DEFAULT false` *(persistensi server-side untuk tombol Lewati)*

3. **Tabel baru `public.pesan_peserta`:**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `ujian_id uuid REFERENCES public.ujian(id) ON DELETE SET NULL`
   - `percobaan_id uuid REFERENCES public.percobaan_ujian(id) ON DELETE SET NULL`
   - `peserta_id uuid REFERENCES public.profil(id) ON DELETE SET NULL` *(privat saat `anonim = true`, dipakai untuk routing balasan ke peserta)*
   - `kategori text NOT NULL CHECK (kategori IN ('pertanyaan', 'kritik_saran'))`
   - `isi text NOT NULL CHECK (char_length(trim(isi)) BETWEEN 1 AND 1000)`
   - `anonim boolean NOT NULL DEFAULT false`
   - `status_baca text NOT NULL DEFAULT 'belum_dibaca' CHECK (status_baca IN ('belum_dibaca', 'sudah_dibaca', 'selesai'))`
   - `balasan text CHECK (balasan IS NULL OR char_length(trim(balasan)) BETWEEN 1 AND 2000)`
   - `dibalas_oleh uuid REFERENCES public.profil(id) ON DELETE SET NULL`
   - `dibalas_pada timestamptz`
   - `judul_ujian_snapshot text` *(snapshot agar riwayat pesan tetap terbaca meski ujian dihapus)*
   - `nama_peserta_snapshot text` *(hanya diisi jika `anonim = false`; selalu `NULL` jika `anonim = true`)*
   - `nilai_snapshot numeric(5,2)` *(opsional snapshot nilai percobaan; disembunyikan dari `editor_soal` & pesan anonim)*
   - `created_at timestamptz NOT NULL DEFAULT now()`
   - **Constraint & Indeks:**
     - `UNIQUE (percobaan_id, kategori)` *(partial/standard unique: setiap percobaan maksimal mengirim 1 Pertanyaan dan 1 Kritik & Saran; karena `percobaan_id` bisa `NULL` setelah `ON DELETE SET NULL`, nilai `NULL` di PostgreSQL tidak saling konflik)*.
     - `CREATE INDEX IF NOT EXISTS idx_pesan_peserta_status_baca ON public.pesan_peserta (status_baca, created_at DESC);`
     - `CREATE INDEX IF NOT EXISTS idx_pesan_peserta_percobaan ON public.pesan_peserta (percobaan_id);`
     - `CREATE INDEX IF NOT EXISTS idx_pesan_peserta_peserta ON public.pesan_peserta (peserta_id, created_at DESC);`

4. **Keamanan & RLS (Temuan Audit `ALTER DEFAULT PRIVILEGES`):**
   - Karena `supabase/schema.sql` memberikan `ALTER DEFAULT PRIVILEGES ... GRANT ALL ... TO anon, authenticated, service_role`, tabel `public.pesan_peserta` **wajib** menerapkan penguncian ketat mengikuti pola `public.rahasia_sistem`:
     ```sql
     ALTER TABLE public.pesan_peserta ENABLE ROW LEVEL SECURITY;
     REVOKE ALL ON TABLE public.pesan_peserta FROM anon, authenticated;
     GRANT ALL ON TABLE public.pesan_peserta TO service_role;
     ```
   - Seluruh operasi baca/tulis dilakukan melalui API Next.js (`buatKlienSupabaseAdmin()`), sehingga proyeksi data anonim dan pembatasan peran `editor_soal` terjamin 100% di sisi server.

---

## 4. Kontrak API & Validasi Server

### 4.1 API Peserta (`/api/ujian/pesan`)
- **`GET /api/ujian/pesan?percobaan_id=...`**
  - Memverifikasi sesi login & kepemilikan `percobaan.peserta_id === user.id`.
  - Mengembalikan daftar pesan milik peserta untuk `percobaan_id` tersebut beserta `balasan`, `dibalas_pada`, dan status `pesan_dilewati`.
- **`POST /api/ujian/pesan`**
  - Memverifikasi sesi login, kepemilikan `percobaan.peserta_id === user.id`, `ujian.aktif_pesan_peserta === true`, dan `percobaan.status !== 'berlangsung'`.
  - Mendukung 2 aksi:
    1. `{ aksi: 'lewati', percobaan_id }` → update `percobaan_ujian.pesan_dilewati = true`.
    2. `{ percobaan_id, anonim, pesan: [{ kategori, isi }, ...] }` → validasi `1..1000` karakter per item, simpan ke `public.pesan_peserta` (set `nama_peserta_snapshot = null` jika `anonim === true`). Jika melanggar `UNIQUE (percobaan_id, kategori)`, kembalikan **HTTP `409`** dengan pesan ramah (*"Anda sudah mengirim pesan untuk kategori ini pada percobaan tersebut."*).
  - Semua teks dirender sebagai plain text di React (anti-XSS).

### 4.2 API Admin & Editor (`/api/admin/pesan` & `/api/admin/pesan/ekspor`)
- **`GET /api/admin/pesan`**
  - Hanya untuk `admin` dan `editor_soal`. Mendukung filter `kategori`, `ujian_id`, `status_baca`, pencarian `q`, serta mengembalikan ringkasan hitungan (`belum_dibaca`, `pertanyaan`, `kritik_saran`).
  - **Proyeksi Privasi Ketat di Server:**
    - Jika `row.anonim === true`: **baik Admin maupun Editor Soal** hanya menerima `pengirim_label: "Peserta Anonim"`, `email: null`, `whatsapp: null`, `nilai: null`, `peserta_id: null`.
    - Jika `peran === 'editor_soal'` (meski `anonim === false`): server tetap menyembunyikan detail identitas (`pengirim_label: "Peserta"`, `email: null`, `whatsapp: null`, `nilai: null`, `peserta_id: null`).
    - Jika `peran === 'admin'` dan `row.anonim === false`: server menyertakan nama peserta, email, nomor WhatsApp, dan nilai percobaan.
- **`PATCH /api/admin/pesan`**
  - Hanya untuk `admin` dan `editor_soal`.
  - Dipakai untuk:
    1. Mengubah `status_baca` (`belum_dibaca` / `sudah_dibaca` / `selesai`) — **penandaan sudah dibaca wajib lewat `PATCH`, bukan efek samping di `GET`**.
    2. Menyimpan atau memperbarui `balasan` (`1..2000` karakter), mengisi `dibalas_oleh = sesi.user.id` dan `dibalas_pada = now()`, serta otomatis menandai `status_baca = 'selesai'` (kecuali ditentukan lain).
- **`DELETE /api/admin/pesan`**
  - **Khusus `admin`** (menolak `editor_soal` dengan HTTP `403`).
- **`GET /api/admin/pesan/ekspor`**
  - Ekspor CSV (UTF-8 BOM, siap buka di Excel) mengikuti aturan privasi peran yang sama (identitas kosong untuk pesan anonim dan untuk `editor_soal`).
  - **Keamanan CSV Formula Injection:** Setiap sel teks yang diawali karakter `=`, `+`, `-`, `@`, `\t`, atau `\r` wajib diawali tanda petik tunggal (`'`) sebelum di-quote. *(Sekalian perbaiki `escapeCsvCell` di `src/app/api/admin/hasil/ekspor/route.ts`.)*

---

## 5. Desain Panel Admin & Editor Soal (`/admin/pesan`)

- **Navigasi & Middleware:**
  - Tambah menu **"Pesan"** (ikon `MessageSquareText`) di `src/components/AdminSidebar.tsx` (desktop + drawer mobile) dengan badge jumlah `belum_dibaca`.
  - Izinkan `pathname.startsWith("/admin/pesan")` untuk `editor_soal` di `src/middleware.ts`.
- **Tata Letak Gaya Inbox (Mobile-First):**
  - **Stat Card 3 kolom ringkas:** `Belum Dibaca`, `Pertanyaan`, `Kritik & Saran`.
  - **Tab pemisah tegas:** `Semua` | `Pertanyaan (n)` | `Kritik & Saran (n)`.
  - **Filter ringkas:** per Ujian, Status Baca (`Belum Dibaca` / `Sudah Dibaca` / `Selesai`), dan Pencarian.
  - **Daftar Pesan:**
    - Titik biru indikator untuk pesan `belum_dibaca` (memanggil `PATCH` saat modal detail dibuka).
    - Badge warna pembeda (**Biru** = Pertanyaan, **Oranye/Teal** = Kritik & Saran), badge kecil **Anonim** bila `anonim = true`, dan badge hijau **Dibalas** bila `balasan` sudah terisi.
  - **Modal Detail & Balasan:**
    - Menampilkan isi lengkap pesan, judul ujian, waktu kirim, dan identitas sesuai hak akses (Admin pada pesan non-anonim melihat nama, email, nilai, & tombol **Hubungi via WhatsApp** jika ada nomor WA; pesan anonim tampil `"Peserta Anonim"`; `editor_soal` tidak melihat identitas detail).
    - **Form Balasan In-App:** Textarea (maks. 2.000 karakter) + tombol **Kirim Balasan** (atau **Perbarui Balasan** jika sudah pernah dibalas), berlaku baik untuk pesan biasa maupun pesan anonim.
    - Tombol **Tandai Selesai** / **Tandai Belum Dibaca**, serta tombol **Hapus** (khusus Admin).
  - **Ekspor CSV:** Tombol unduh rekap CSV di header panel.

---

## 6. Urutan Implementasi (Saat Siap Dieksekusi)

- [ ] **Tahap 1 — Migrasi & Tipe:**
  - Perbaiki `scripts/gabung-sql.mjs` agar instalasi baru mencatat semua versi migrasi ke `public.schema_migrations`.
  - Buat `supabase/migrations/0002_pesan_peserta.sql` (idempoten, RLS + `REVOKE ALL`, komentar deskripsi di baris 1).
  - Jalankan `node scripts/gabung-sql.mjs` dan perbarui `src/types/database.ts` (`Ujian`, `PercobaanUjian`, `PesanPeserta`).
- [ ] **Tahap 2 — Pengaturan per Ujian:**
  - Tambah `aktif_pesan_peserta` (default `false`) dan `prompt_pesan_peserta` ke whitelist `POST`/`PATCH` di `src/app/api/admin/ujian/route.ts` serta saklar UI di `src/components/DasborUjian.tsx`.
- [ ] **Tahap 3 — Alur Peserta & Balasan di Halaman Hasil:**
  - Buat `src/app/api/ujian/pesan/route.ts` (`GET` & `POST`).
  - Perbarui `LayarUjian.tsx` (redirect dengan `?percobaan_id=...&baru=1`) dan `src/app/ujian/[id]/hasil/page.tsx` (hormati `?percobaan_id=`, kondisi gate, dan tampilkan balasan).
  - Buat komponen `FormPesanPascaUjian.tsx` (tab Pertanyaan & Kritik/Saran, toggle Anonim, tombol Lewati) serta kartu **Pesan & Balasan Anda** di halaman hasil.
- [ ] **Tahap 4 — Panel `/admin/pesan` & Middleware:**
  - Buat `src/app/api/admin/pesan/route.ts` (`GET`/`PATCH`/`DELETE` dengan proyeksi privasi ketat) dan `src/app/api/admin/pesan/ekspor/route.ts` (CSV anti-formula injection; sekalian perbaiki `src/app/api/admin/hasil/ekspor/route.ts`).
  - Buat `src/app/admin/pesan/page.tsx` dan `src/components/DasborPesanAdmin.tsx`.
  - Tambah menu **"Pesan"** + badge `belum_dibaca` di `src/components/AdminSidebar.tsx` dan izinkan `/admin/pesan` untuk `editor_soal` di `src/middleware.ts`.
- [ ] **Tahap 5 — Verifikasi:**
  - Jalankan `node scripts/gabung-sql.mjs --cek`, `node scripts/cek-atribusi.mjs`, `npx tsc --noEmit`, dan `npm run build`.
  - Uji tombol 1-klik **Perbarui Database** di `/admin`, alur pesan biasa & anonim, balasan Admin ke peserta anonim, serta pembatasan identitas saat login sebagai `editor_soal`.
