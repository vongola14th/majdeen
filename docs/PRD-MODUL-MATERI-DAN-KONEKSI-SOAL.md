# PRD v5 (Final Lock) — Modul Rekaman Materi, Kelas & Koneksi Soal (Arkana-LMS)

- **Dokumen:** Product Requirements Document (PRD) — **Revisi v5 (Final Lock — Pasca 4 Putaran Audit)**
- **Status:** **Siap Implementasi (Locked)**
- **Riwayat Revisi & Konvergensi Audit:**
  - `v1`: Konsep dasar Seri → Materi → Evaluasi + YouTube + Progres.
  - `v2`: Solusi Audit Putaran 1 (RLS `service_role`, `ujian_materi`, Signed Upload, sanitasi HTML, Fase 1a/1b) + Opsi A (*Seri = Kelas*).
  - `v3`: Solusi Audit Putaran 2 (`seri_id NOT NULL RESTRICT`, `ujian.seri_id`, bucket privat `materi-aset`, RPC progres, rantai `?lanjut=`, rate-limit DB `log_percobaan_gabung`).
  - `v4`: Solusi Audit Putaran 3 (`SECURITY INVOKER`, init detak pertama maks 5s, trigger konsistensi Seri, kuota 50 catatan, bucket `file_size_limit`/`allowed_mime_types`, on-demand PDF redirect 2 menit).
  - `v5` (dokumen ini): Menutup seluruh temuan Red-Team Putaran 4 (E1–E6 & Q1–Q5): perbaikan `scripts/gabung-sql.mjs:63`, seluruh **10 jalur** isolasi kelas (termasuk blokir bocor Soal #1 di `PratinjauUjianTamu`/`opengraph-image.tsx` & SSR `leaderboard/page.tsx`), advisory lock `pg_advisory_xact_lock` pada kuota catatan, margin proporsional `2.1x` tanpa bonus flat `+5s`, `UNIQUE` + regex ketat `lampiran_pdf_path`, modal konfirmasi tanpa mutasi `GET` pada `?kode=`, `maxDuration = 60` + anti-N+1 di cron, dan proteksi PII peserta dari `editor_soal`.
- **Target Rilis:** `v1.1.0`
- **Prinsip Utama:** *Backward-compatible* — seluruh ujian mandiri (`ujian.seri_id IS NULL`) tetap berjalan 100% publik untuk semua peserta login tanpa perubahan perilaku.

---

## 1. Kamus Istilah Tunggal

- **Seri / Kelas** (`seri_materi`): Wadah mata pelajaran sekaligus unit kelas (Opsi A), dengan `mode_akses`:
  - `'publik'`: Terbuka bagi seluruh peserta login selama `seri_materi.status = 'terbit'`.
  - `'tertutup'`: Hanya dapat diakses peserta yang terdaftar di `anggota_seri` (lewat **Kode Gabung** 8 karakter non-ambigu atau ditambahkan Admin) selama `seri_materi.status = 'terbit'`.
- **Materi** (`materi`): Satu unit sesi belajar di dalam Seri (`video` YouTube, `teks` ringkasan/PDF, atau `audio` di Fase 3). Wajib memiliki induk Seri (`seri_id NOT NULL`), dan `seri_id` tidak dapat dipindahkan bila sudah terhubung ke ujian.
- **Evaluasi** (`ujian`): Ujian CBT yang berdiri sendiri (`seri_id IS NULL`) atau terikat ke **maksimal satu Seri** (`ujian.seri_id`), dengan prasyarat materi di `ujian_materi`.

---

## 2. Tujuan, Metrik Sukses & Non-Goals

### A. Tujuan Produk
1. Siklus belajar utuh dalam 1 PWA: **Gabung Kelas / Buka Seri → Simak Materi → Catat/Bookmark → Kerjakan Evaluasi → Review Pembahasan (lompat balik ke menit rekaman bila salah) → Raih Sertifikat**.
2. Mengaktifkan slot navigasi **"Materi Belajar"** di `AppShellPeserta.tsx` (Desktop Sidebar & Bottom Nav HP Slot 1, aktif saat `pathname === "/materi" || pathname.startsWith("/materi/")`).
3. Infrastruktur hemat biaya & aman: video via **YouTube Embed** (`youtube-nocookie.com`) dan PDF via **Supabase Storage Privat (`materi-aset`)** dengan *on-demand Signed Redirect*.

### B. Metrik Sukses
- ≥ 70% peserta menyelesaikan materi wajib sebelum memulai evaluasi terhubung.
- 0 kebocoran materi, PDF, metadata ujian, maupun pratinjau Soal #1 kelas tertutup ke publik/non-anggota.
- 0 notifikasi push (otomatis maupun manual) salah sasaran ke peserta luar kelas tertutup.
- 0 regresi pada installer 1-klik (`/install`) maupun ujian mandiri (`ujian.seri_id IS NULL`).

### C. Non-Goals (`v1.1.0`)
1. Tidak ada struktur multi-mapel per angkatan (Opsi B) — 1 Seri = 1 Kelas.
2. Tidak ada pemutaran video/audio offline di Service Worker.
3. Tidak ada unggah `.mp4` mentah atau DRM video — menggunakan YouTube Embed.
4. Unggah Audio MP3/M4A ditunda ke Fase 3.
5. Impor Excel/CSV soal belum mencakup kolom tautan materi di Fase 1–2.

---

## 3. Arsitektur Keamanan, Privasi & Aturan Server

### A. Isolasi Kelas Tertutup di Seluruh 10 Jalur Sistem (Solusi C1, C2, C7, D2, D3, E2)
1. **Aturan Induk Seri & Konsistensi Database:**
   - Jika sebuah Seri berstatus **`draf` atau `arsip`** (`seri_materi.status !== 'terbit'`), maka seluruh materi di dalamnya, seluruh ujian yang terikat padanya (`ujian.seri_id`), dan proses `POST /api/materi/gabung` **otomatis tertutup** bagi peserta (hanya dapat dilihat staf).
   - Trigger PostgreSQL `validasi_konsistensi_seri_ujian_materi()` menjamin setiap baris `ujian_materi` hanya menghubungkan `ujian` dan `materi` dengan `seri_id` yang sama dan tidak `NULL`.
2. **Helper Terpusat `src/lib/akses-kelas.ts` Wajib Dipakai di 10 Jalur Eksak:**
   1. **Landing Page Publik (`src/app/page.tsx`):** Hanya menampilkan ujian `terbit` dengan `seri_id IS NULL` atau Seri yang `status = 'terbit' AND mode_akses = 'publik'`.
   2. **Katalog Ujian Peserta (`src/app/ujian/page.tsx`):** Menyembunyikan ujian yang Seri induknya non-terbit atau Seri `tertutup` bagi non-anggota.
   3. **Layar & Pratinjau Tamu Ujian (`src/app/ujian/[id]/page.tsx`):**
      - Jika ujian terikat Seri `tertutup` atau Seri non-terbit: `generateMetadata` hanya menampilkan judul generik *"Ujian Kelas Tertutup — {namaSitus}"*, dan blok tamu (`!sesi`) **dilarang meng-query `soal` pertama maupun merender `<PratinjauUjianTamu />`** (langsung arahkan ke `/login?lanjut=...`).
      - Jika sudah login namun bukan anggota Seri `tertutup`, arahkan ke `/materi` dengan pesan butuh gabung kelas.
   4. **Generator Gambar OG Ujian (`src/app/ujian/[id]/opengraph-image.tsx`):** Wajib memeriksa `ujian.status === 'terbit'` serta status/akses `seri_materi`. Untuk ujian non-terbit atau milik Seri `tertutup`/non-terbit, **jangan query tabel `soal`** — render kartu poster generik terkunci tanpa teks pertanyaan maupun opsi A–D.
   5. **Ruang Persiapan Ujian (`src/app/ujian/[id]/persiapan/page.tsx`):** Wajib mengecek `ujian.status === 'terbit'` (kecuali staf), `seri.status === 'terbit'`, **dan** keanggotaan kelas sebelum merender detail ujian.
   6. **Mulai Sesi Ujian (`POST /api/ujian/mulai`):** Menolak jika Seri induk non-terbit (`403`), menolak non-anggota Seri `tertutup` (`403`), dan menolak peserta yang belum menyelesaikan seluruh `ujian_materi` bertanda `wajib = true` (`403` + daftar materi wajib yang belum selesai).
   7. **Halaman Hasil & Sertifikat (`src/app/ujian/[id]/hasil/page.tsx`):** Pemilik `percobaan_ujian` yang sah tetap diizinkan membuka halaman hasil untuk melihat nilai & mengunduh Sertifikat miliknya meskipun telah dikeluarkan dari `anggota_seri`; namun bila ia bukan lagi anggota aktif Seri `tertutup`, server memaksa `bolehTampilPembahasan = false` (butir soal, kunci, pembahasan, dan tombol remedial disembunyikan).
   8. **Papan Peringkat SSR & API (`src/app/leaderboard/page.tsx` DAN `src/app/api/leaderboard/route.ts`):** **Kedua file** wajib menyaring daftar dropdown ujian & perhitungan skor agar ujian Seri `tertutup` hanya muncul bagi anggota kelas tersebut (dan tidak pernah bocor di HTML awal maupun ke publik anonim).
   9. **Push Terbit Ujian (`PATCH /api/admin/ujian`) & Broadcast Manual (`POST /api/admin/push`):** Untuk ujian milik Seri `tertutup` (termasuk target `"belum_mengerjakan"` dan `"belum_lulus"` di `/admin/notifikasi`), himpunan kandidat penerima wajib dibatasi pada `anggota_seri`.
   10. **Cron Pengingat Harian 08:00 WIB & Pembahasan (`src/lib/notif-otomatis.ts`):** Untuk ujian milik Seri `tertutup`, pengingat hanya dikirim ke `anggota_seri` yang belum mengerjakan (dengan syarat Seri berstatus `terbit`).

### B. Matriks Peran & Perlindungan PII Peserta (Solusi P9 & Q1)
- `src/middleware.ts` menambahkan `"/materi"` ke `RUTE_TERLINDUNGI` dan mengizinkan `editor_soal` mengakses `/admin/materi`.
- **Pemisahan Wewenang Staf di `/admin/materi` (Konsisten dengan `/admin/pengguna`):**
  - **`admin` & `editor_soal`:** Membuat/mengedit Seri & Materi, mengatur daftar Bab, menulis Ringkasan HTML, mengunggah PDF, menyalin Kode Gabung/link undangan, dan melihat Pratinjau Materi.
  - **Khusus `admin`:** Melihat daftar anggota kelas (yang memuat nama/email peserta), menambah/mengeluarkan anggota `anggota_seri` secara manual, serta menghapus permanen Seri kosong. Ini mencegah kebocoran PII seluruh peserta ke akun `editor_soal`.

### C. Penyaringan Payload Materi Terkunci (Solusi B5 & M1)
- Urutan deterministik materi dalam Seri: `ORDER BY urutan ASC, created_at ASC, id ASC`.
- Pada `mode_alur = 'berurutan'`, Materi ke-$N$ terkunci bila ada materi sebelumnya (termasuk materi yang `jadwal_rilis`-nya belum tiba) yang belum `selesai = true`.
- Untuk materi `draf`/`arsip`, belum mencapai `jadwal_rilis`, atau terkunci alur berurutan, server **menghapus total (`omit`)** `youtube_video_id`, `audio_url`, `ringkasan_html`, `bab_json`, dan indikator PDF dari payload JSON/RSC.
- `kode_gabung` tidak pernah dikirim dalam respons peserta.

### D. Gabung Kelas Aman Tanpa Mutasi `GET` & Rate-Limit DB (Solusi C6, N4, E5.1)
- `kode_gabung` sepanjang **8 karakter** dari alfabet non-ambigu (`ABCDEFGHJKLMNPQRSTUVWXYZ23456789`), wajib `NULL` saat `mode_akses = 'publik'`.
- **Aturan Tautan Undangan `/materi?kode=XXXXXX`:** Permintaan `GET /materi?kode=XXXXXX` **dilarang melakukan mutasi database** (agar aman dari prefetch browser & tidak menghabiskan kuota gagal saat refresh). Parameter `?kode=` hanya membuka **Modal Konfirmasi Gabung Kelas** dengan input kode terisi otomatis; proses gabung hanya dieksekusi saat peserta menekan tombol konfirmasi (`POST /api/materi/gabung`).
- `POST /api/materi/gabung` menolak jika `seri.status !== 'terbit'`, dan memeriksa `log_percobaan_gabung`: bila `peserta_id` gagal `>= 5 kali` dalam `15 menit`, langsung tolak HTTP `429`.

### E. Rantai Redirect `?lanjut=` Utuh & Bebas Race Navigation (Solusi C5, D5, N6, E5.2)
1. `src/middleware.ts`:
   - Redirect ke `/login` (baris 45 & 83): set `lanjut = pathname + search`.
   - Redirect ke `/profil` bagi user login yang `profil_lengkap = false` (baris 98): arahkan ke `/profil?lengkapi=1&lanjut=${encodeURIComponent(pathname + search)}`.
2. `src/app/ujian/[id]/page.tsx:237`: Ubah redirect manual profil belum lengkap agar ikut menyertakan `&lanjut=${encodeURIComponent(`/ujian/${ujian.id}`)}`.
3. `validasiPathLanjut(raw, peran)`: Hanya mengizinkan path internal (`startsWith("/") && !startsWith("//")`), menolak `/login` atau `/profil?lengkapi=1`, dan mencegah `peserta` diarahkan ke `/admin/*` (agar tidak terjadi ping-pong redirect).
4. `src/app/login/page.tsx` & `src/app/profil/page.tsx`: Membaca `searchParams.lanjut` di Server Component dan meneruskannya sebagai prop `lanjutAwal` ke `<LoginForm />` serta `<ProfilForm />` (nol `useSearchParams()` CSR bailout).
5. `ProfilForm.tsx`: Saat `wajibLengkapi` selesai disimpan, langsung navigasi menggunakan `window.location.assign(tujuan)` (tanpa memanggil `router.refresh()` bersamaan dengan `router.push()` yang memicu balapan RSC di Next.js 15).

### F. Progres Simak Atomik, `SECURITY INVOKER` & Margin Proporsional (Solusi B2, C4, D1, D4, N3, E3.2)
- `POST /api/materi/progres` menerima `application/json` maupun `text/plain` JSON (`sendBeacon`), mengabaikan pencatatan bila `peran !== 'peserta'` atau `?pratinjau=1`, dan memvalidasi hak akses peserta atas materi sebelum memanggil RPC.
- Fungsi SQL `public.catat_progres_materi(...)` berjalan sebagai **`SECURITY INVOKER`**:
  - Init pemutar (`p_delta_tonton <= 0`): menginisialisasi `detak_tonton_terakhir = COALESCE(detak_tonton_terakhir, now())` dan menyimpan `posisi_detik`.
  - Heartbeat tonton (`p_delta_tonton > 0`):
    - Jika `detak_tonton_terakhir IS NULL`: plafon maksimal **`5 detik`** (menutup *First-Heartbeat Exploit*) dan set `detak_tonton_terakhir = now()`.
    - Jika `selisih_detik < 3`: `delta_sah = 0` (abaikan ping terlalu rapat tanpa mereset `detak_tonton_terakhir`).
    - Jika `selisih_detik >= 3`: **`batas = LEAST(45, CEIL(selisih_detik * 2.1)::int)`** (**margin proporsional 2,1× tanpa bonus flat `+5s` per-request**, menutup celah *Rapid-Ping 5× Speed* sekaligus *Idle-Gap Exploit*), lalu perbarui `detak_tonton_terakhir = now()`.
  - Materi `video`/`audio` hanya selesai saat `persen_simak >= ambang_selesai_persen`; tombol manual *"Tandai Selesai"* hanya untuk `jenis_media = 'teks'`.

### G. Storage Privat `materi-aset` & Anti Reference Hijacking (Solusi B4, C3, N1, N2, E4)
- Bucket `materi-aset` dikunci di level PostgreSQL `storage.buckets`: `public = false`, `file_size_limit = 10485760` (10 MB), `allowed_mime_types = ARRAY['application/pdf']`.
- Kolom `materi.lampiran_pdf_path` wajib **`UNIQUE`** dan dijaga constraint regex `^pdf/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$` (mencegah dua materi menunjuk objek Storage yang sama sehingga hapus Materi B tidak pernah bisa menghapus PDF Materi A).
- Saat simpan materi, server memverifikasi ukuran `<= 10 MB` dan magic bytes **`%PDF-`**.
- Akses baca peserta menggunakan **`GET /api/materi/[id]/pdf`** → verifikasi sesi + keanggotaan kelas + status rilis → redirect `302` (`Cache-Control: no-store`) ke `createSignedUrl(..., 120)` berumur **2 menit**.

### H. Sanitasi HTML, Pemutar YouTube Client-Origin, Kuota Catatan & Cron Efisien (Solusi E3.1, E6, Q2–Q4)
- **Sanitasi `ringkasan_html`:** Memakai `sanitize-html` (+ `@types/sanitize-html`) dengan `allowedTags` Tiptap, `allowedAttributes: { '*': ['dir', 'style'] }`, dan `allowedStyles` ketat:
  - `color`: `[/^#[0-9a-fA-F]{3,6}$/, /^rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)$/]`
  - `'text-align'`: `[/^(left|right|center|justify)$/]`
- **YouTube IFrame & Remedial Clamp:** Parameter `origin` wajib diambil dari `window.location.origin` di browser saat mount (aman di preview URL Vercel). Lompatan remedial `?t=<detik>` di-clamp `Math.min(t, Math.max(0, durasi - 3))`.
- **Kuota 50 Catatan Atomik:** Trigger `cek_kuota_catatan_materi()` menggunakan **`pg_advisory_xact_lock(hashtextextended(NEW.peserta_id::text || ':' || NEW.materi_id::text, 0))`** (bukan `FOR SHARE`) sehingga 100% kebal spam paralel per peserta tanpa mengunci peserta lain.
- **Cron Harian Anti-Timeout (`/api/cron/notifikasi`):** Wajib menyertakan `export const maxDuration = 60;`, menggabungkan query `percobaan_ujian` dengan batch `.in('ujian_id', ids)` (bebas N+1), menghapus `log_percobaan_gabung` > 7 hari, dan membatasi sapu bersih file yatim `materi-aset` (> 24 jam) maksimal 50 objek per eksekusi.
- **Perbaikan Prasyarat Installer Repo (Solusi E1):** Perbaiki `scripts/gabung-sql.mjs:63-64` dari `(version, description) ... ON CONFLICT (version)` menjadi `(versi, deskripsi) ... ON CONFLICT (versi)` agar `SQL_INSTALASI_LENGKAP` tidak gagal pada instalasi baru `/install`.

---

## 4. Rancangan Skema Database Final (`supabase/migrations/0005_modul_materi.sql`)

```sql
-- Tambah modul rekaman materi, kelas tertutup, progres atomik anti-fraud, catatan, dan isolasi ujian_materi

-- 1. Seri Materi / Kelas
CREATE TABLE IF NOT EXISTS public.seri_materi (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  judul text NOT NULL CHECK (char_length(trim(judul)) BETWEEN 1 AND 200),
  deskripsi text,
  sampul_url text,
  urutan integer NOT NULL DEFAULT 0,
  mode_akses text NOT NULL DEFAULT 'publik' CHECK (mode_akses IN ('publik', 'tertutup')),
  kode_gabung text UNIQUE CHECK (kode_gabung IS NULL OR kode_gabung ~ '^[A-Z0-9]{6,16}$'),
  mode_alur text NOT NULL DEFAULT 'bebas' CHECK (mode_alur IN ('bebas', 'berurutan')),
  status text NOT NULL DEFAULT 'draf' CHECK (status IN ('draf', 'terbit', 'arsip')),
  dibuat_oleh uuid REFERENCES public.profil(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT seri_materi_kode_publik_null_check CHECK (mode_akses = 'tertutup' OR kode_gabung IS NULL)
);

-- 2. Anggota Kelas Tertutup & Log Anti Brute-Force
CREATE TABLE IF NOT EXISTS public.anggota_seri (
  seri_id uuid NOT NULL REFERENCES public.seri_materi(id) ON DELETE CASCADE,
  peserta_id uuid NOT NULL REFERENCES public.profil(id) ON DELETE CASCADE,
  sumber text NOT NULL DEFAULT 'kode' CHECK (sumber IN ('kode', 'admin')),
  bergabung_pada timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (seri_id, peserta_id)
);

CREATE TABLE IF NOT EXISTS public.log_percobaan_gabung (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  peserta_id uuid NOT NULL REFERENCES public.profil(id) ON DELETE CASCADE,
  berhasil boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Materi (seri_id NOT NULL RESTRICT + lampiran_pdf_path UNIQUE & tervalidasi regex UUID)
CREATE TABLE IF NOT EXISTS public.materi (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seri_id uuid NOT NULL REFERENCES public.seri_materi(id) ON DELETE RESTRICT,
  judul text NOT NULL CHECK (char_length(trim(judul)) BETWEEN 1 AND 200),
  urutan integer NOT NULL DEFAULT 0,
  jenis_media text NOT NULL DEFAULT 'video' CHECK (jenis_media IN ('video', 'audio', 'teks')),
  youtube_video_id text CHECK (youtube_video_id IS NULL OR youtube_video_id ~ '^[A-Za-z0-9_-]{11}$'),
  audio_url text,
  durasi_detik integer CHECK (durasi_detik IS NULL OR durasi_detik >= 1),
  ambang_selesai_persen integer NOT NULL DEFAULT 80 CHECK (ambang_selesai_persen BETWEEN 50 AND 100),
  bab_json jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(bab_json) = 'array'),
  ringkasan_html text,
  ringkasan_dir text NOT NULL DEFAULT 'auto' CHECK (ringkasan_dir IN ('ltr', 'rtl', 'auto')),
  lampiran_pdf_path text UNIQUE CHECK (
    lampiran_pdf_path IS NULL OR
    lampiran_pdf_path ~ '^pdf/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$'
  ),
  lampiran_nama text,
  jadwal_rilis timestamptz,
  notif_rilis_terkirim boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'draf' CHECK (status IN ('draf', 'terbit', 'arsip')),
  dibuat_oleh uuid REFERENCES public.profil(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT materi_media_wajib_check CHECK (
    (jenis_media = 'video' AND youtube_video_id IS NOT NULL AND durasi_detik IS NOT NULL) OR
    (jenis_media = 'audio' AND audio_url IS NOT NULL AND durasi_detik IS NOT NULL) OR
    (jenis_media = 'teks')
  )
);

-- 4. Progres Menyimak Peserta
CREATE TABLE IF NOT EXISTS public.progres_materi (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  materi_id uuid NOT NULL REFERENCES public.materi(id) ON DELETE CASCADE,
  peserta_id uuid NOT NULL REFERENCES public.profil(id) ON DELETE CASCADE,
  posisi_detik integer NOT NULL DEFAULT 0 CHECK (posisi_detik >= 0),
  detik_ditonton integer NOT NULL DEFAULT 0 CHECK (detik_ditonton >= 0),
  persen_simak integer NOT NULL DEFAULT 0 CHECK (persen_simak BETWEEN 0 AND 100),
  selesai boolean NOT NULL DEFAULT false,
  selesai_pada timestamptz,
  detak_tonton_terakhir timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (materi_id, peserta_id)
);

-- 5. Catatan Pribadi & Bookmark Bertimestamp (Kuota Maks 50/Materi dengan Advisory Lock Eksklusif)
CREATE TABLE IF NOT EXISTS public.catatan_materi (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  materi_id uuid NOT NULL REFERENCES public.materi(id) ON DELETE CASCADE,
  peserta_id uuid NOT NULL REFERENCES public.profil(id) ON DELETE CASCADE,
  detik integer NOT NULL DEFAULT 0 CHECK (detik >= 0),
  jenis text NOT NULL DEFAULT 'catatan' CHECK (jenis IN ('catatan', 'bookmark')),
  isi text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT catatan_materi_isi_valid_check CHECK (
    (jenis = 'bookmark' AND (isi IS NULL OR char_length(trim(isi)) BETWEEN 1 AND 200)) OR
    (jenis = 'catatan' AND isi IS NOT NULL AND char_length(trim(isi)) BETWEEN 1 AND 1000)
  )
);

CREATE OR REPLACE FUNCTION public.cek_kuota_catatan_materi()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_jumlah integer;
BEGIN
  PERFORM pg_advisory_xact_lock(
    hashtextextended(NEW.peserta_id::text || ':' || NEW.materi_id::text, 0)
  );

  SELECT COUNT(*) INTO v_jumlah
    FROM public.catatan_materi
   WHERE peserta_id = NEW.peserta_id AND materi_id = NEW.materi_id;

  IF v_jumlah >= 50 THEN
    RAISE EXCEPTION 'Batas maksimal 50 catatan/bookmark untuk materi ini telah tercapai.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_kuota_catatan_materi ON public.catatan_materi;
CREATE TRIGGER trg_kuota_catatan_materi
  BEFORE INSERT ON public.catatan_materi
  FOR EACH ROW EXECUTE FUNCTION public.cek_kuota_catatan_materi();

-- 6. Relasi Ujian <-> Seri & Materi + Trigger Konsistensi Seri
ALTER TABLE public.ujian
  ADD COLUMN IF NOT EXISTS seri_id uuid REFERENCES public.seri_materi(id) ON DELETE RESTRICT;

CREATE TABLE IF NOT EXISTS public.ujian_materi (
  ujian_id uuid NOT NULL REFERENCES public.ujian(id) ON DELETE CASCADE,
  materi_id uuid NOT NULL REFERENCES public.materi(id) ON DELETE RESTRICT,
  wajib boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (ujian_id, materi_id)
);

CREATE OR REPLACE FUNCTION public.validasi_konsistensi_seri_ujian_materi()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_seri_ujian uuid;
  v_seri_materi uuid;
BEGIN
  IF TG_TABLE_NAME = 'ujian_materi' THEN
    SELECT seri_id INTO v_seri_ujian FROM public.ujian WHERE id = NEW.ujian_id;
    SELECT seri_id INTO v_seri_materi FROM public.materi WHERE id = NEW.materi_id;
    IF v_seri_ujian IS NULL OR v_seri_ujian IS DISTINCT FROM v_seri_materi THEN
      RAISE EXCEPTION 'Ujian dan materi yang dihubungkan wajib berada dalam Seri yang sama.';
    END IF;
    RETURN NEW;
  ELSIF TG_TABLE_NAME = 'ujian' THEN
    IF NEW.seri_id IS DISTINCT FROM OLD.seri_id THEN
      IF EXISTS (
        SELECT 1
          FROM public.ujian_materi um
          JOIN public.materi m ON m.id = um.materi_id
         WHERE um.ujian_id = NEW.id
           AND (NEW.seri_id IS NULL OR m.seri_id IS DISTINCT FROM NEW.seri_id)
      ) THEN
        RAISE EXCEPTION 'Lepaskan tautan materi pada ujian ini terlebih dahulu sebelum mengubah Seri.';
      END IF;
    END IF;
    RETURN NEW;
  ELSIF TG_TABLE_NAME = 'materi' THEN
    IF NEW.seri_id IS DISTINCT FROM OLD.seri_id THEN
      IF EXISTS (SELECT 1 FROM public.ujian_materi WHERE materi_id = NEW.id) THEN
        RAISE EXCEPTION 'Materi yang sudah terhubung ke ujian tidak dapat dipindahkan ke Seri lain.';
      END IF;
    END IF;
    RETURN NEW;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validasi_ujian_materi_seri ON public.ujian_materi;
CREATE TRIGGER trg_validasi_ujian_materi_seri
  BEFORE INSERT OR UPDATE ON public.ujian_materi
  FOR EACH ROW EXECUTE FUNCTION public.validasi_konsistensi_seri_ujian_materi();

DROP TRIGGER IF EXISTS trg_validasi_ujian_ubah_seri ON public.ujian;
CREATE TRIGGER trg_validasi_ujian_ubah_seri
  BEFORE UPDATE OF seri_id ON public.ujian
  FOR EACH ROW EXECUTE FUNCTION public.validasi_konsistensi_seri_ujian_materi();

DROP TRIGGER IF EXISTS trg_validasi_materi_ubah_seri ON public.materi;
CREATE TRIGGER trg_validasi_materi_ubah_seri
  BEFORE UPDATE OF seri_id ON public.materi
  FOR EACH ROW EXECUTE FUNCTION public.validasi_konsistensi_seri_ujian_materi();

-- 7. Kolom Opsional pada Soal, Pesan Peserta & Pengaturan Situs
ALTER TABLE public.soal
  ADD COLUMN IF NOT EXISTS materi_id uuid REFERENCES public.materi(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS timestamp_detik integer CHECK (timestamp_detik IS NULL OR timestamp_detik >= 0);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'soal_timestamp_butuh_materi_check'
  ) THEN
    ALTER TABLE public.soal
      ADD CONSTRAINT soal_timestamp_butuh_materi_check
      CHECK (timestamp_detik IS NULL OR materi_id IS NOT NULL);
  END IF;
END $$;

ALTER TABLE public.pesan_peserta
  ADD COLUMN IF NOT EXISTS materi_id uuid REFERENCES public.materi(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS timestamp_detik integer CHECK (timestamp_detik IS NULL OR timestamp_detik >= 0),
  ADD COLUMN IF NOT EXISTS judul_materi_snapshot text;

ALTER TABLE public.pengaturan_situs
  ADD COLUMN IF NOT EXISTS notif_materi_aktif boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS notif_materi_judul text NOT NULL DEFAULT '🎬 Materi Baru: {judul}',
  ADD COLUMN IF NOT EXISTS notif_materi_isi text NOT NULL DEFAULT 'Rekaman materi terbaru sudah tersedia. Yuk simak sekarang!';

-- 8. Bucket Storage Privat Materi (Dikunci Ukuran 10 MB & Hanya PDF di Level Bucket)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('materi-aset', 'materi-aset', false, 10485760, ARRAY['application/pdf'])
ON CONFLICT (id) DO UPDATE
  SET public = false,
      file_size_limit = 10485760,
      allowed_mime_types = ARRAY['application/pdf'];

-- 9. Fungsi RPC Atomik Pencatat Progres Materi (SECURITY INVOKER + Margin Proporsional 2.1x)
CREATE OR REPLACE FUNCTION public.catat_progres_materi(
  p_materi_id uuid,
  p_peserta_id uuid,
  p_posisi_detik integer,
  p_delta_tonton integer,
  p_tandai_selesai_teks boolean DEFAULT false
)
RETURNS public.progres_materi
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_jenis text;
  v_durasi integer;
  v_ambang integer;
  v_lama public.progres_materi;
  v_hasil public.progres_materi;
  v_sekarang timestamptz := now();
  v_selisih numeric;
  v_batas integer;
  v_delta_sah integer := 0;
  v_ditonton_baru integer;
  v_persen_baru integer;
  v_selesai_baru boolean;
  v_detak_baru timestamptz;
BEGIN
  SELECT jenis_media, durasi_detik, ambang_selesai_persen
    INTO v_jenis, v_durasi, v_ambang
    FROM public.materi
   WHERE id = p_materi_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Materi tidak ditemukan';
  END IF;

  INSERT INTO public.progres_materi (materi_id, peserta_id, posisi_detik)
  VALUES (p_materi_id, p_peserta_id, 0)
  ON CONFLICT (materi_id, peserta_id) DO NOTHING;

  SELECT * INTO v_lama
    FROM public.progres_materi
   WHERE materi_id = p_materi_id AND peserta_id = p_peserta_id
   FOR UPDATE;

  IF v_jenis = 'teks' THEN
    v_selesai_baru := v_lama.selesai OR COALESCE(p_tandai_selesai_teks, false);
    v_persen_baru := CASE WHEN v_selesai_baru THEN 100 ELSE v_lama.persen_simak END;

    UPDATE public.progres_materi
       SET posisi_detik = LEAST(100000, GREATEST(0, COALESCE(p_posisi_detik, v_lama.posisi_detik))),
           persen_simak = v_persen_baru,
           selesai = v_selesai_baru,
           selesai_pada = CASE WHEN v_selesai_baru AND v_lama.selesai_pada IS NULL THEN v_sekarang ELSE v_lama.selesai_pada END
     WHERE id = v_lama.id
     RETURNING * INTO v_hasil;

    RETURN v_hasil;
  END IF;

  -- Materi bermedia (video / audio)
  v_detak_baru := v_lama.detak_tonton_terakhir;

  IF COALESCE(p_delta_tonton, 0) <= 0 THEN
    -- Inisialisasi sesi putar / hanya simpan posisi resume
    v_detak_baru := COALESCE(v_lama.detak_tonton_terakhir, v_sekarang);
  ELSE
    IF v_lama.detak_tonton_terakhir IS NULL THEN
      -- Tanpa init sebelumnya: batasi ketat maks 5 detik (cegah first-heartbeat exploit)
      v_delta_sah := LEAST(p_delta_tonton, 5);
      v_detak_baru := v_sekarang;
    ELSE
      v_selisih := EXTRACT(EPOCH FROM (v_sekarang - v_lama.detak_tonton_terakhir));
      IF v_selisih < 3 THEN
        -- Abaikan ping terlalu rapat tanpa mereset detak terakhir
        v_delta_sah := 0;
      ELSE
        -- Margin proporsional 2.1x tanpa bonus flat per-request (cegah rapid-ping exploit) & plafon 45s
        v_batas := LEAST(45, CEIL(v_selisih * 2.1)::integer);
        v_delta_sah := GREATEST(0, LEAST(p_delta_tonton, v_batas));
        v_detak_baru := v_sekarang;
      END IF;
    END IF;
  END IF;

  v_ditonton_baru := LEAST(GREATEST(1, v_durasi), v_lama.detik_ditonton + v_delta_sah);
  v_persen_baru := LEAST(100, ROUND((v_ditonton_baru::numeric / GREATEST(1, v_durasi)) * 100)::integer);
  v_selesai_baru := v_lama.selesai OR (v_persen_baru >= v_ambang);

  UPDATE public.progres_materi
     SET posisi_detik = LEAST(GREATEST(1, v_durasi), GREATEST(0, COALESCE(p_posisi_detik, v_lama.posisi_detik))),
         detik_ditonton = v_ditonton_baru,
         persen_simak = v_persen_baru,
         selesai = v_selesai_baru,
         selesai_pada = CASE WHEN v_selesai_baru AND v_lama.selesai_pada IS NULL THEN v_sekarang ELSE v_lama.selesai_pada END,
         detak_tonton_terakhir = v_detak_baru
   WHERE id = v_lama.id
   RETURNING * INTO v_hasil;

  RETURN v_hasil;
END;
$$;

-- 10. Indeks
CREATE INDEX IF NOT EXISTS idx_seri_materi_status_urutan ON public.seri_materi (status, urutan);
CREATE INDEX IF NOT EXISTS idx_anggota_seri_peserta ON public.anggota_seri (peserta_id, bergabung_pada DESC);
CREATE INDEX IF NOT EXISTS idx_log_gabung_peserta_waktu ON public.log_percobaan_gabung (peserta_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_materi_seri_urutan ON public.materi (seri_id, urutan, created_at);
CREATE INDEX IF NOT EXISTS idx_materi_status_rilis ON public.materi (status, jadwal_rilis);
CREATE INDEX IF NOT EXISTS idx_progres_materi_peserta ON public.progres_materi (peserta_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_catatan_materi_peserta ON public.catatan_materi (peserta_id, materi_id, detik);
CREATE INDEX IF NOT EXISTS idx_ujian_seri ON public.ujian (seri_id) WHERE seri_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_ujian_materi_materi ON public.ujian_materi (materi_id);
CREATE INDEX IF NOT EXISTS idx_soal_materi ON public.soal (materi_id) WHERE materi_id IS NOT NULL;

-- 11. Trigger updated_at
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['seri_materi', 'materi', 'progres_materi', 'catatan_materi']
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%s_updated_at ON public.%I;', t, t);
    EXECUTE format(
      'CREATE TRIGGER trg_%s_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      t, t
    );
  END LOOP;
END $$;

-- 12. RLS & Pencabutan Hak Akses (Wajib di paling bawah setelah semua tabel & fungsi dibuat)
ALTER TABLE public.seri_materi ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.anggota_seri ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.log_percobaan_gabung ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.materi ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.progres_materi ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.catatan_materi ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ujian_materi ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
  public.seri_materi,
  public.anggota_seri,
  public.log_percobaan_gabung,
  public.materi,
  public.progres_materi,
  public.catatan_materi,
  public.ujian_materi
FROM anon, authenticated;

GRANT ALL ON TABLE
  public.seri_materi,
  public.anggota_seri,
  public.log_percobaan_gabung,
  public.materi,
  public.progres_materi,
  public.catatan_materi,
  public.ujian_materi
TO service_role;

REVOKE ALL ON FUNCTION public.catat_progres_materi(uuid, uuid, integer, integer, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cek_kuota_catatan_materi() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.validasi_konsistensi_seri_ujian_materi() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.catat_progres_materi(uuid, uuid, integer, integer, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.cek_kuota_catatan_materi() TO service_role;
GRANT EXECUTE ON FUNCTION public.validasi_konsistensi_seri_ujian_materi() TO service_role;
```

---

## 5. Roadmap Bertahap & Kriteria Penerimaan

### Fase 1a — Core MVP, Kelas & Pemutar YouTube Aman
- Perbaiki `scripts/gabung-sql.mjs:63-64` (`(versi, deskripsi)` + `ON CONFLICT (versi)`), tulis `0005_modul_materi.sql`, dan jalankan `node scripts/gabung-sql.mjs`.
- Perbaiki rantai `?lanjut=` utuh (`middleware.ts:45,83,98`, `ujian/[id]/page.tsx:237`, `login/page.tsx`, `LoginForm.tsx`, `auth/callback`, `profil/page.tsx`, dan `ProfilForm.tsx` dengan `window.location.assign`).
- Update `middleware.ts` (`/materi` terlindungi, `editor_soal` diizinkan ke `/admin/materi`), `AdminSidebar.tsx`, `AdminTopbar.tsx`, dan aktifkan menu **Materi Belajar** di `AppShellPeserta.tsx` (`pathname === "/materi" || pathname.startsWith("/materi/")`).
- CRUD Seri/Kelas & Materi di `/admin/materi` (konten oleh `admin` & `editor_soal`; kelola anggota manual `anggota_seri` & hapus permanen Seri kosong **khusus `admin`**).
- Halaman `/materi` & `/materi/[id]` (Modal Konfirmasi Gabung Kelas dari `?kode=` tanpa mutasi `GET`, `POST /api/materi/gabung` ber-rate-limit DB, YouTube Player API dengan `window.location.origin`, kecepatan dinamis, auto-resume, RPC `catat_progres_materi` `SECURITY INVOKER` margin `2.1x`, isolasi staf, `sendBeacon`).
- Unit test fungsi murni via `node --test`.

### Fase 1b — Active Learning (Ringkasan, PDF Privat & Catatan)
- Editor Ringkasan HTML (Tiptap RTL) + sanitasi server-side `sanitize-html` dengan regex `allowedStyles` ketat.
- Upload PDF ke bucket privat `materi-aset` via Signed Upload URL + constraint `UNIQUE` regex UUID `lampiran_pdf_path` + verifikasi `%PDF-` + endpoint `GET /api/materi/[id]/pdf` (Signed Redirect 2 menit) + pembersihan file lama.
- Catatan Pribadi & Bookmark Bertimestamp (`catatan_materi`, kuota 50/materi dengan `pg_advisory_xact_lock`, klik lompat ke menit).

### Fase 2 — Koneksi 2-Arah Ujian, Isolasi 10 Jalur CBT & Remedial
- Manajemen `ujian.seri_id` & `ujian_materi` di `/admin/ujian` + perlindungan materi wajib aktif.
- Penerapan `src/lib/akses-kelas.ts` di seluruh **10 jalur sistem** (termasuk memblokir query Soal #1 di `PratinjauUjianTamu` & `opengraph-image.tsx` serta menyaring SSR `leaderboard/page.tsx` + `api/leaderboard/route.ts`).
- Kartu Evaluasi di `/materi/[id]`, tombol *"Pelajari Materinya"* di `/ujian`, serta `soal.materi_id` + `timestamp_detik` & tombol remedial ter-clamp di `/ujian/[id]/hasil`.

### Fase 3 — Tanya Ustadz Materi, Push Materi, Analitik & Audio Opsional
- Konteks `materi_id` + `timestamp_detik` di *Tanya Ustadz* & `/admin/pesan`.
- Optimasi `/api/cron/notifikasi` (`maxDuration = 60`, batch query anti-N+1, sapu bersih `log_percobaan_gabung` > 7 hari & maks 50 file yatim `materi-aset` > 24 jam) + push otomatis rilis materi, target broadcast per Seri/Kelas, & pengingat *"Lanjutkan belajar"*.
- Analitik peserta belum menyimak + tombol *"Kirim Push ke yang Belum Menyimak"* + ekspor CSV/Excel + Audio opsional.

---

## 6. Uji Regresi & Rilis (`v1.1.0`)
1. `node scripts/cek-atribusi.mjs` & `node scripts/gabung-sql.mjs --cek` lolos.
2. `node --test` unit test fungsi murni lolos.
3. `npx tsc --noEmit` & `npm run build` lolos.
4. Uji installer `/install` (validasi kolom `versi, deskripsi`), uji regresi CBT mandiri (`ujian.seri_id IS NULL`), dan uji penetrasi non-anggota Seri `tertutup` di seluruh 10 jalur.
5. Bump `package.json` ke `1.1.0` & perbarui `CHANGELOG.md`.
