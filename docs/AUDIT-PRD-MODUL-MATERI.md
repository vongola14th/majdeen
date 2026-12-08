# Audit Kritis Keras Putaran 4 (Red-Team) — Terhadap PRD v4

- **Objek audit:** [PRD-MODUL-MATERI-DAN-KONEKSI-SOAL.md](PRD-MODUL-MATERI-DAN-KONEKSI-SOAL.md) (**Revisi v4** → seluruh temuan di bawah ini **TELAH DITUTUP pada Revisi v5 Final Lock**)
- **Pendekatan:** *Adversarial / Red-Team Audit* — menganggap klaim "matang" pada PRD v4 tidak dapat dipercaya sebelum dibuktikan gagal atau bertahan terhadap eksploitasi matematika, konkurensi MVCC PostgreSQL, batas platform Vercel Hobby, dan berkas kode yang belum disentuh di Putaran 1–3 (`scripts/gabung-sql.mjs:63`, `supabase/migrasi-installer.sql:18`, `src/app/leaderboard/page.tsx`, `src/app/ujian/[id]/opengraph-image.tsx`, `src/app/ujian/[id]/page.tsx:166-232`, `src/components/ProfilForm.tsx:108-112`).

---

## Vonis Red-Team Putaran 4

Meskipun PRD v4 sudah jauh lebih kuat daripada v1–v3, **klaim "sudah matang & siap rilis" masih RUNTUH di 6 titik kritis (E1–E6)** dan **5 celah operasional/privasi (Q1–Q5)**. Tiga di antaranya berada **di dalam kode SQL & rumus yang baru ditulis di PRD v4 sendiri**, dan satu di antaranya adalah **bom waktu di `scripts/gabung-sql.mjs` repo saat ini** yang akan meledakkan installer 1-klik begitu migrasi `0005` ditambahkan.

---

## 🔴 6 Blocker Keras yang Membobol PRD v4 (E1–E6)

### E1. Bom Waktu Installer Repo: `scripts/gabung-sql.mjs:63` vs `migrasi-installer.sql:18` Akan Crash SQL!
- **Bukti kode nyata:**
  - `supabase/migrasi-installer.sql:18-21` & `src/lib/migrasi.ts:142-146` membuat tabel `public.schema_migrations` dengan kolom **`(versi, deskripsi, dijalankan_pada)`**.
  - Namun `scripts/gabung-sql.mjs:63` membangkitkan `SQL_INSTALASI_LENGKAP` dengan perintah:
    ```sql
    INSERT INTO public.schema_migrations (version, description) ... ON CONFLICT (version) DO NOTHING;
    ```
- **Dampak:** Begitu `0005_modul_materi.sql` digabung dengan `node scripts/gabung-sql.mjs`, migrasi incremental via `/api/admin/migrasi` memang jalan, **tetapi setiap instalasi baru 1-klik (`/install`) yang mengeksekusi `SQL_INSTALASI_LENGKAP` akan gagal total dengan `ERROR: column "version" of relation "schema_migrations" does not exist`**!
- **Solusi wajib:** Perbaiki `scripts/gabung-sql.mjs:63-64` menjadi `(versi, deskripsi)` dan `ON CONFLICT (versi)` di Fase 1a.

### E2. Soal #1 Lengkap + Pilihan A–D Bocor di `PratinjauUjianTamu` & `opengraph-image.tsx`, Serta Jalur ke-10 (`leaderboard/page.tsx`) Terlewat!
PRD v4 Bagian 3.A.2 mengklaim seluruh **9 jalur** sudah tertutup, padahal:
1. **Bukan cuma metadata yang bocor — ISI SOAL #1 + GAMBAR + PILIHAN A–D DIRENDER PUBLIK:**
   - `src/app/ujian/[id]/page.tsx:166-232` merender `<PratinjauUjianTamu />` berisi HTML lengkap Soal #1 dan opsi A–D kepada pengunjung tanpa login!
   - `src/app/ujian/[id]/opengraph-image.tsx:125-156` (file konvensi Next.js, bukan `route.tsx`) mengambil soal pertama + opsi A–D lalu merendernya menjadi gambar PNG `1200×630` publik (bahkan saat ini tidak mengecek `ujian.status === 'terbit'`). Jika tidak diblokir untuk Seri `tertutup` (dan ujian non-terbit), seluruh isi soal pertama ujian rahasia tetap bisa diintip publik lewat URL gambar OG!
2. **Jalur ke-10 yang Terlewat Total — `src/app/leaderboard/page.tsx:17-24`:**
   - PRD v4 Bagian 3.A.2 #7 hanya menyebut `/api/leaderboard/route.ts`.
   - Padahal Server Component `src/app/leaderboard/page.tsx` melakukan query langsung `adminDb.from("ujian").select("id, judul").eq("status", "terbit")` dan menyuntikkannya ke HTML awal `daftarUjianAwal`! Judul seluruh ujian Kelas Tertutup tetap bocor 100% ke publik/non-anggota meskipun API-nya sudah difilter.
3. **Seri `draf`/`arsip` dengan Ujian `terbit`:**
   - PRD v4 belum menegaskan bahwa jika induk `seri_materi.status != 'terbit'` (mis. Seri diarsipkan), maka seluruh ujian & Kode Gabung milik Seri tersebut otomatis ikut tertutup bagi peserta.

### E3. Dua Bug Serius di Kode SQL PRD v4 Sendiri (Bypass Kuota `FOR SHARE` & Eksploitasi Kecepatan 4,5×)
Bedah langsung SQL di PRD v4 Bagian 4:
1. **`FOR SHARE` pada `cek_kuota_catatan_materi` (Bagian 4.5) TIDAK Mencegah Race Condition!**
   ```sql
   PERFORM 1 FROM public.materi WHERE id = NEW.materi_id FOR SHARE;
   SELECT COUNT(*) INTO v_jumlah FROM public.catatan_materi ...
   ```
   - Di PostgreSQL, kunci **`FOR SHARE` kompatibel dengan `FOR SHARE` lainnya**! Dua puluh request `INSERT` paralel dari peserta yang sama **semuanya lolos memegang `FOR SHARE` secara serentak**, semuanya membaca `COUNT(*) = 49` pada snapshot `READ COMMITTED` yang sama, dan semuanya berhasil menulis melampaui kuota 50!
   - **Solusi yang benar:** Gunakan transactional advisory lock spesifik pasangan peserta+materi:
     `PERFORM pg_advisory_xact_lock(hashtextextended(NEW.peserta_id::text || ':' || NEW.materi_id::text, 0));` — serialisasi 100% akurat per peserta tanpa mengunci baris `materi` milik peserta lain.
2. **Eksploitasi *Rapid-Ping 4,5× Speed* pada RPC `catat_progres_materi` (Bagian 4.9):**
   ```sql
   IF v_selisih < 2 THEN v_delta_sah := 0;
   ELSE
     v_batas := LEAST(45, CEIL(v_selisih * 2.0)::integer + 5);
   ```
   - Karena bonus toleransi flat **`+ 5 detik`** diberikan **pada setiap request**, client yang menembak heartbeat setiap **2,01 detik** mendapat `CEIL(2.01 * 2) + 5 = 10 detik` tonton setiap 2 detik nyata = **kecepatan 5× lipat** (video 60 menit tamat dalam 12 menit)!
   - **Solusi matematis:** Hapus bonus flat per-request; gunakan margin proporsional **`CEIL(v_selisih * 2.1)::integer`** (dengan minimum interval `v_selisih >= 5` detik kecuali saat `p_selesai_putar`/pause, dan plafon `LEAST(45, ...)`). Tidak peduli seberapa rapat frekuensi ping, laju akumulasi **mustahil menembus 2,1×**!

### E4. Penghapusan File PDF Cross-Materi (*Storage Reference Hijacking*) di `materi-aset`
Lihat PRD v4 Bagian 3.F:
- Admin/Editor mengunggah PDF ke `materi-aset`, lalu mengirim `lampiran_pdf_path` saat `POST/PATCH /api/admin/materi`. Saat materi dihapus atau PDF diganti, server menghapus `lampiran_pdf_path` dari Storage.
- **Skenario serangan/bug:** Kolom `materi.lampiran_pdf_path` di SQL Bagian 4.3 **tidak memiliki constraint `UNIQUE`** dan belum divalidasi format path-nya. Jika sebuah request `POST /api/admin/materi` (atau fitur duplikasi materi di masa depan) menyalin `lampiran_pdf_path` milik Materi A ke Materi B, lalu Materi B dihapus, server akan **menghapus objek PDF di Storage yang masih dipakai aktif oleh Materi A**! Selain itu, tanpa validasi regex ketat `^pdf/[0-9a-f-]{36}\.pdf$`, input `lampiran_pdf_path` berbahaya dapat menarget objek lain di dalam bucket.
- **Solusi:** Pasang `UNIQUE` pada `materi.lampiran_pdf_path` + validasi regex ketat `^pdf/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$`.

### E5. Bahaya Auto-Join pada `GET /materi?kode=XXXXXX` & Balapan `router.refresh()` di `ProfilForm.tsx`
1. **Jangan Mutasi DB pada `GET /materi?kode=XXXXXX`:** Jika tautan undangan langsung mengeksekusi proses gabung saat `GET` halaman `/materi`, maka prefetch Next.js atau *refresh* berulang pada kode yang salah/kedaluwarsa akan langsung menghabiskan kuota 5× gagal di `log_percobaan_gabung` dan mengunci peserta (`429`) selama 15 menit!
   - **Solusi:** `GET /materi?kode=XXXXXX` hanya **membuka modal Gabung Kelas dengan kode terisi otomatis**; eksekusi mutasi & pencatatan rate-limit hanya terjadi saat peserta menekan tombol konfirmasi (`POST /api/materi/gabung`).
2. **Balapan Navigasi di `src/components/ProfilForm.tsx:108-112` & Redirect `ujian/[id]/page.tsx:237`:**
   - Di `ProfilForm.tsx:108-112`, kode saat ini memanggil `router.refresh()` tepat sebelum `router.push(...)` — di Next.js 15 App Router ini memicu balapan RSC refresh `/profil` vs navigasi keluar. Saat `wajibLengkapi && lanjutAwal`, panggil `router.replace(tujuan)` langsung (atau `window.location.assign(tujuan)` agar cookie/state middleware 100% segar).
   - Selain itu, `src/app/ujian/[id]/page.tsx:237` juga memiliki `redirect('/profil?lengkapi=1')` manual yang membuang `lanjut`.

### E6. Risiko Timeout 10 Detik Vercel Hobby pada `/api/cron/notifikasi`
- Di paket Vercel Hobby, fungsi tanpa konfigurasi `maxDuration` dibatasi default **10 detik** (maksimal dapat dinaikkan ke 60 detik dengan `export const maxDuration = 60`).
- PRD v4 menumpuk **6 pekerjaan** (pembahasan ujian + loop pengingat ujian N+1 + rilis materi + pengingat lanjut belajar + hapus `log_percobaan_gabung` + *list & diff* seluruh bucket Storage `materi-aset`) ke dalam 1 cron `/api/cron/notifikasi`. Saat jumlah ujian/materi/file tumbuh, fungsi akan mati timeout sebelum pekerjaan bawah selesai!
- **Solusi:** Wajib pasang `export const maxDuration = 60;` di `/api/cron/notifikasi/route.ts`, hilangkan N+1 query `percobaan_ujian` (ambil sekaligus dengan `.in('ujian_id', ids)`), dan batasi sapu bersih Storage yatim maksimal 50 file per eksekusi harian.

---

## 🟠 5 Celah Privasi & Teknis Lainnya (Q1–Q5)

1. **Q1 — Kebocoran PII (Email/WhatsApp Peserta) ke Peran `editor_soal`:**
   - Di arsitektur Arkana (`middleware.ts:118-124`), `editor_soal` dilarang membuka `/admin/pengguna` agar tidak bisa memanen daftar email & nomor WhatsApp seluruh peserta. Jika fitur *"kelola anggota kelas manual"* di `/admin/materi` dibuka penuh untuk `editor_soal`, maka `editor_soal` dapat mencari/melihat daftar seluruh peserta situs!
   - **Solusi:** Pisahkan wewenang di `/admin/materi`: `editor_soal` boleh mengelola konten Seri & Materi, tetapi **manajemen anggota kelas manual (`anggota_seri`) dan penghapusan permanen Seri khusus `admin`**.
2. **Q2 — Konfigurasi `allowedStyles` di `sanitize-html`:**
   - Harus mendefinisikan regex `allowedStyles` secara eksplisit (`color` hex/rgb & `text-align` left/right/center/justify) agar tidak membuka celah CSS `url(...)` sekaligus tidak memblokir output warna/rata teks Tiptap, serta menyertakan `@types/sanitize-html`.
3. **Q3 — Parameter `origin` YouTube IFrame Harus dari `window.location.origin` Client:**
   - Jangan menyuntikkan `origin` dari env server jika domain preview Vercel berbeda dengan `NEXT_PUBLIC_SITE_URL`, karena ketidakcocokan `origin` membuat YouTube IFrame API (`postMessage` untuk `getDuration`/`getCurrentTime`) gagal diam-diam.
4. **Q4 — Clamp `?t=<detik>` Remedial di Client Pemutar:**
   - Jika video materi diganti dengan durasi lebih pendek setelah soal ditautkan ke `timestamp_detik` lama, pemutar wajib meng-clamp `seekTo(Math.min(t, Math.max(0, durasi - 3)))`.
5. **Q5 — Highlight Menu Aktif `/materi/[id]` di `AppShellPeserta.tsx`:**
   - Pastikan kondisi aktif memakai `pathname === "/materi" || pathname.startsWith("/materi/")` baik di sidebar desktop maupun bottom nav mobile.

---

## Status Konvergensi Audit

Perhatikan pola konvergensi dari 4 putaran audit:
- **Putaran 1:** Menemukan fondasi yang hilang (RLS belum ada, upload mentok 4,5 MB, gating hanya UI).
- **Putaran 2:** Menemukan *blast radius* penambahan fitur Kelas Tertutup (Opsi A) ke modul CBT.
- **Putaran 3:** Menemukan interaksi level infrastruktur Postgres (`ALTER DEFAULT PRIVILEGES`, `SECURITY DEFINER`, bucket limits).
- **Putaran 4 (ini):** Menemukan bug mikro di rumus matematika/locking (`FOR SHARE` vs advisory lock, bonus `+5s` rapid-ping), 1 file SSR yang terlewat (`leaderboard/page.tsx` & `PratinjauUjianTamu`), pemisahan PII `editor_soal`, serta 1 bug eksisting di `scripts/gabung-sql.mjs:63`.

Artinya arsitektur utamanya **sudah konvergen** — tidak ada lagi perubahan tabel atau perombakan desain, hanya penajaman rumus RPC, lock, dan daftar file yang disentuh.
