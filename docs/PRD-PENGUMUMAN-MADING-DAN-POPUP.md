# PRD: Sistem Pengumuman, Mading (Berita & Kegiatan) & Popup Carousel

- **Versi Dokumen:** 2.0 (Keputusan Final Diskusi + Self-Audit Kritis)
- **Status:** Siap Review Final / Implementasi
- **Target Aplikasi:**
  - **Panel Admin:** Menu terpisah `/admin/pengumuman` (khusus peran `admin`)
  - **Portal Peserta:** Slideshow & Popup di `/ujian` + Halaman Mading `/pengumuman` & Detail `/pengumuman/[id]`
- **Prinsip Utama:** *Pola Hybrid Awwwards + LMS, Ringkas di Mobile, Poster `1:1`/`4:5` Anti-Crop, WYSIWYG Aman (TipTap), Pengingat `H-n` Gratis di Vercel Hobby*

---

## 1. Latar Belakang & Tujuan

### 1.1 Masalah
Pengelola membutuhkan ruang informasi resmi di dalam aplikasi untuk menyampaikan **pengumuman biasa (himbauan/berita)** maupun **pengumuman kegiatan (jadwal kajian/acara)** yang sering disertai poster `1:1`/`4:5`:
- Push notifikasi saja bersifat sementara (hilang setelah di-swipe peserta).
- Menumpuk seluruh pengumuman langsung di `/ujian` akan membuat scroll halaman peserta terlalu panjang.
- Kegiatan terjadwal (seperti kajian rutin) membutuhkan pengingat otomatis `H-n` tanpa admin harus mengirim broadcast manual berkali-kali.

### 1.2 Tujuan (Goals)
1. **Pola Hybrid 3 Lapis (Awwwards + Modern LMS):**
   - **Popup Carousel 1×** di `/ujian` untuk pengumuman penting yang wajib segera terbaca.
   - **Slideshow Card Split (`1:1` kiri + ringkasan kanan)** tepat di bawah Hero `/ujian` (maks 5 aktif teratas) agar selalu terlihat tanpa memperpanjang scroll.
   - **Halaman Khusus Mading (`/pengumuman`) & Detail (`/pengumuman/[id]`)** sebagai rumah resmi arsip berita/kajian, target *deep-link* Push Notifikasi, dan URL permanen yang mudah dibagikan ke WhatsApp.
2. **Dua Tipe Pengumuman:** **Pengumuman Biasa** dan **Pengumuman Kegiatan** (dengan `waktu_kegiatan`, `lokasi_kegiatan`, hitung mundur, serta **Pengingat Push Otomatis `H-n`** maks 1× sehari).
3. **Penulisan WYSIWYG:** Menggunakan **TipTap** yang sudah terpasang di proyek (`bold`, `italic`, `underline`, daftar poin/angka, heading, perataan teks, dukungan teks Arab/RTL) dilengkapi sanitasi HTML sisi server.

### 1.3 Bukan Tujuan (Non-Goals)
- Tidak ada kolom komentar di bawah pengumuman (pertanyaan tetap diarahkan ke fitur *Tanya Ustadz*).
- Tidak menampilkan Slideshow/Popup di dalam panel `/admin` maupun di layar pengerjaan ujian (`/ujian/[id]`).

---

## 2. Hasil Self-Audit Kritis & Solusi Arsitektur

| # | Temuan Kritis | Solusi yang Dikunci di PRD |
| :-: | :--- | :--- |
| 1 | **Poster Base64 di DB membengkakkan payload `/ujian`** | Poster **wajib diunggah ke Supabase Storage** (bucket publik `pengumuman-gambar`, auto-create seperti `push-gambar`). DB hanya menyimpan `gambar_url` & `gambar_path`. Saat pengumuman dihapus, file di Storage ikut dihapus. |
| 2 | **Poster `1:1` / `4:5` terpotong jika dijadikan banner lebar** | Slideshow memakai **Layout Split** (thumbnail kotak `1:1` di kiri + ringkasan di kanan). Di `/pengumuman/[id]` dan Popup, poster tampil utuh (`object-contain`, anti-crop). |
| 3 | **Risiko XSS dari editor WYSIWYG (`isi_html`) & `tautan_url`** | Server wajib melakukan sanitasi HTML ketat (hanya izinkan tag aman: `p, br, strong, b, em, i, u, s, ul, ol, li, h2, h3, blockquote, a, span`; hapus `<script>`, `<iframe>`, atribut `on*`, dan skema `javascript:`). `tautan_url` hanya boleh `https://`, `http://`, atau path internal `/`. |
| 4 | **Pengingat `H-n` terkirim dobel atau butuh cron berbayar** | Menumpang pada cron harian `/api/cron/notifikasi` (08:00 WIB) yang sudah aktif di Vercel Free. Kolom `terakhir_pengingat_tanggal` (`date` WIB) menjamin **maksimal 1× kirim per hari** per kegiatan. |
| 5 | **Slideshow terlalu banyak dot & beban riwayat** | Slideshow di `/ujian` dibatasi **maks 5 item aktif teratas** (`disematkan DESC, created_at DESC`). Sisanya & arsip lama tampil di halaman `/pengumuman` dengan pagination (*Muat Lebih Banyak*). |
| 6 | **Benturan Popup & beban DB untuk status baca** | Beberapa pengumuman baru digabung menjadi **1 Popup Carousel**. Status tutup disimpan di `localStorage` (`arkana_popup_dilihat_v1`) dengan pembersihan otomatis entri > 90 hari. |
| 7 | **Selisih zona waktu WIB vs UTC** | Semua `datetime-local` dikonversi ke ISO-8601 UTC (`toISOString()`) sebelum disimpan. Penghitungan selisih hari `H-n` menggunakan tanggal kalender **WIB (`Asia/Jakarta`)**. |

---

## 3. Desain UX di Sisi Peserta (Khusus Portal Peserta)

### 3.1 Pemadatan Hero `/ujian` + Slideshow Card Split
- Subteks panjang pada Hero `/ujian` dipadatkan sehingga tinggi Hero berkurang ~40–50 px.
- Tepat di bawah Hero `/ujian`, tampil **Slideshow Card Ringkas** (auto-hilang `0 px` jika tidak ada pengumuman aktif):
  ```text
  ┌────────────────────────────────────────────────────────────────────┐
  │ ┌────────┐  [🟢 Kegiatan • 3 hari lagi]                   < • • > │
  │ │ Poster │  Kajian Rutin Kitabul Iman: Bab Keutamaan Tauhid        │
  │ │  1:1   │  Ahad, 20 Des • 08.00 WIB — Zoom & YouTube...           │
  │ └────────┘  [Baca Selengkapnya →]                 [Semua Info (4)] │
  └────────────────────────────────────────────────────────────────────┘
  ```
- **Thumbnail kiri:** `72×72 px` (HP) / `92×92 px` (Desktop), `rounded-xl`. Jika tanpa poster, tampil ikon kategori berwarna.
- **Interaksi:** Auto-slide **6,5 detik** (otomatis pause saat disentuh/hover), mendukung *swipe* jari, panah `< >`, dan klik card menuju `/pengumuman/[id]`. Tombol `Semua Info` menuju `/pengumuman`.

### 3.2 Popup Carousel 1× di `/ujian`
- Hanya muncul di `/ujian` (jeda `600 ms` setelah render) untuk pengumuman aktif dengan `tampilkan_popup = true` sesuai aturan frekuensi (`sekali` / `harian` / `selalu`) yang dicek terhadap `localStorage`.
- Jika ada beberapa pengumuman popup sekaligus → digabung dalam **1 Modal Carousel** (`1 / N`, bisa swipe, poster tampil utuh `object-contain`, tombol *"Lihat Detail"* ke `/pengumuman/[id]` dan tombol *"Tutup"*).

### 3.3 Halaman Khusus Mading (`/pengumuman`)
- Dapat diakses dari tombol `Semua Info` di `/ujian` serta menu navigasi peserta (**Info / Mading** di sidebar desktop `AppShellPeserta`).
- Fitur:
  - Tab **Aktif** (pengumuman biasa aktif + kegiatan mendatang/hari ini) dan **Riwayat** (pengumuman yang sudah lewat masa tayang atau kegiatan yang sudah selesai).
  - Filter chip: `Semua`, `Kegiatan`, `Himbauan`, `Berita`, `Penting` + kotak pencarian judul/isi.
  - Grid kartu rapi (1 kolom di HP, 2 kolom di Desktop) dengan thumbnail `1:1` + badge countdown untuk kegiatan.

### 3.4 Halaman Detail Pengumuman (`/pengumuman/[id]`)
- Menjadi target **Deep-Link Push Notifikasi** dan **URL permanen** (bisa disalin & dibagikan ke grup WhatsApp).
- Konten yang tampil:
  1. Tombol kembali (`← Semua Pengumuman` / ke `/ujian`) + tombol **Salin Tautan**.
  2. **Poster ukuran penuh** (`object-contain`, anti-crop) + tombol *"Buka Gambar Penuh"*.
  3. **Kartu Info Kegiatan** *(khusus `tipe = 'kegiatan'`)*: Tanggal & Jam WIB, Hitung Mundur / Status (*3 hari lagi* / *Hari ini* / *Sudah selesai*), dan Lokasi/Platform.
  4. **Isi Berita WYSIWYG** yang dirender rapi (`prose` + dukungan `dir="auto"` untuk teks Arab).
  5. **Tombol Aksi CTA** *(opsional, misal "Gabung Zoom" / "Tonton YouTube")*.

---

## 4. Desain Panel Admin (`/admin/pengumuman` — Menu Terpisah)

- **Letak:** Menu tersendiri **Pengumuman** (ikon `Megaphone`) di Sidebar Desktop & Grid Hamburger Mobile Admin (khusus peran `admin`).
- **Daftar Pengumuman:** Menampilkan status otomatis (`Aktif`, `Terjadwal`, `Selesai/Riwayat`, `Nonaktif`), badge tipe (`Biasa` / `Kegiatan`), indikator `Pin`, `Popup`, dan status pengingat `H-n` (misal *"Pengingat: H-3, H-1, H-0"*), beserta tombol Edit, Pin/Unpin, Aktif/Nonaktif, dan Hapus (dengan modal konfirmasi + Toast via `ToastNotifikasi.tsx`).

### 4.1 Form Buat / Edit Pengumuman
1. **Pilihan Tipe Pengumuman (2 Tab/Segmented Button):**
   - **Pengumuman Biasa** (`tipe = 'biasa'`) → Kategori: `Himbauan`, `Berita`, `Penting`.
   - **Pengumuman Kegiatan** (`tipe = 'kegiatan'`) → Kategori otomatis `Kajian / Kegiatan`, membuka blok khusus:
     - **Waktu Kegiatan (`waktu_kegiatan`)** *(wajib untuk kegiatan)* — `datetime-local`.
     - **Lokasi / Platform (`lokasi_kegiatan`)** *(opsional, misal: "Zoom Meeting / Masjid Al-Falah")*.
     - **Pengingat Push Otomatis `H-n` (Opsional):**
       - Toggle *Aktifkan Pengingat Otomatis Sebelum Kegiatan*.
       - Multi-select chip hari pengingat: **`H-7`**, **`H-3`**, **`H-2`**, **`H-1`**, **`Hari-H (H-0)`** (plus input angka hari kustom opsional, misal `14`).
       - Info transparan: *"Dikirim otomatis maksimal 1× sehari pada pukul 08.00 WIB sesuai hari yang dipilih."*
2. **Judul** (wajib, maks 120 karakter).
3. **Isi Pengumuman (Editor WYSIWYG — TipTap):**
   - Toolbar ringkas & mobile-friendly: **Bold**, **Italic**, **Underline**, **Heading**, **Bullet List**, **Numbered List**, **Align**, **Link**, dan **Arah Teks (LTR/RTL Arab)**.
   - Tidak perlu install library baru (memakai `@tiptap/*` yang sudah ada di `package.json`).
   - Server otomatis menghasilkan `isi_ringkas` (plain text maks 220 karakter) dari `isi_html` untuk teaser slideshow & isi push notifikasi.
4. **Poster / Gambar (Opsional):**
   - Upload JPG/PNG/WebP maks 5 MB → auto-kompres di client ke JPEG maks `1080px` (≤ 350 KB) → simpan ke Supabase Storage `pengumuman-gambar`.
   - Menampilkan pratinjau ganda: bagaimana tampilannya sebagai thumbnail `1:1` di slideshow dan ukuran penuh di detail.
5. **Tombol Aksi CTA (Opsional):** Label tombol + URL aman.
6. **Pengaturan Tampilan & Masa Tayang:**
   - `mulai_tayang` (default sekarang) & `berakhir_pada` (opsional; untuk kegiatan default otomatis berakhir 24 jam setelah `waktu_kegiatan` jika dikosongkan).
   - Toggle `Sematkan di Urutan Teratas (Pin)`.
   - Toggle `Tampilkan sebagai Popup 1× di /ujian` → pilihan frekuensi (`Sekali saja`, `Sekali sehari`, `Setiap kunjungan`).
   - Checkbox *(saat buat baru)*: **`Sekalian kirim Push Notifikasi sekarang`** → langsung kirim push dengan poster (jika ada) dan deep-link ke `/pengumuman/[id]`.

---

## 5. Logika Cron Pengingat Kegiatan `H-n` (Maks 1× Sehari)

Terintegrasi langsung ke `src/app/api/cron/notifikasi/route.ts` (berjalan 1× sehari pukul `08:00 WIB`):
1. Ambil tanggal hari ini dalam zona waktu **WIB (`Asia/Jakarta`)**, format `YYYY-MM-DD` (misal `2026-12-17`).
2. Query `pengumuman` dengan syarat:
   - `aktif = true`
   - `tipe = 'kegiatan'`
   - `pengingat_aktif = true`
   - `waktu_kegiatan IS NOT NULL`
   - `terakhir_pengingat_tanggal IS DISTINCT FROM <hari_ini_wib>` *(guardrail anti-dobel 1× sehari)*
3. Untuk setiap kegiatan, hitung `selisihHari = tanggalKegiatanWIB - hariIniWIB` (dalam satuan hari kalender bulat):
   - Jika `selisihHari >= 0` dan `pengingat_hari_sebelum` (array integer, misal `[3, 1, 0]`) mengandung `selisihHari`:
     - Susun judul otomatis yang natural:
       - `selisihHari === 0` → `🔔 Hari Ini ({jamWib} WIB): {judul}`
       - `selisihHari === 1` → `📅 Besok ({jamWib} WIB): {judul}`
       - `selisihHari > 1` → `📅 {selisihHari} Hari Lagi: {judul}`
     - Kirim push ke semua peserta dengan `url: "/pengumuman/${item.id}"` dan `image: item.gambar_url || undefined`.
     - Update `terakhir_pengingat_tanggal = <hari_ini_wib>` di DB.

---

## 6. Skema Database (Migrasi `0009_pengumuman_mading.sql`)

```sql
CREATE TABLE IF NOT EXISTS public.pengumuman (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tipe text NOT NULL DEFAULT 'biasa'
    CHECK (tipe IN ('biasa', 'kegiatan')),
  kategori text NOT NULL DEFAULT 'himbauan'
    CHECK (kategori IN ('kajian', 'himbauan', 'berita', 'penting')),
  judul text NOT NULL,
  isi_html text NOT NULL,
  isi_ringkas text NOT NULL DEFAULT '',
  gambar_url text,
  gambar_path text,
  tautan_label text,
  tautan_url text,
  waktu_kegiatan timestamptz,
  lokasi_kegiatan text,
  pengingat_aktif boolean NOT NULL DEFAULT false,
  pengingat_hari_sebelum integer[] NOT NULL DEFAULT '{}'::integer[],
  terakhir_pengingat_tanggal date,
  disematkan boolean NOT NULL DEFAULT false,
  tampilkan_popup boolean NOT NULL DEFAULT false,
  frekuensi_popup text NOT NULL DEFAULT 'sekali'
    CHECK (frekuensi_popup IN ('sekali', 'harian', 'selalu')),
  aktif boolean NOT NULL DEFAULT true,
  mulai_tayang timestamptz NOT NULL DEFAULT now(),
  berakhir_pada timestamptz,
  dibuat_oleh uuid REFERENCES public.profil(id) ON DELETE SET NULL,
  diubah_oleh uuid REFERENCES public.profil(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pengumuman_aktif_tayang
  ON public.pengumuman (aktif, disematkan DESC, mulai_tayang DESC);

CREATE INDEX IF NOT EXISTS idx_pengumuman_cron_kegiatan
  ON public.pengumuman (aktif, tipe, pengingat_aktif, waktu_kegiatan)
  WHERE aktif = true AND tipe = 'kegiatan' AND pengingat_aktif = true;

ALTER TABLE public.pengumuman ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.pengumuman FROM anon, authenticated;
GRANT ALL ON TABLE public.pengumuman TO service_role;
```

---

## 7. Kontrak API

### Sisi Peserta (Wajib Login)
- `GET /api/pengumuman?mode=aktif|riwayat&kategori=...&cari=...&limit=20&offset=0`
- `GET /api/pengumuman/[id]` (atau Server Component langsung di `/pengumuman/[id]/page.tsx`)

### Sisi Admin (Khusus Peran `admin`)
- `GET /api/admin/pengumuman` — daftar seluruh pengumuman + nama pembuat/pengedit.
- `POST /api/admin/pengumuman` — sanitasi `isi_html`, generate `isi_ringkas`, simpan ke DB, opsional kirim push langsung ke `/pengumuman/[id]`.
- `PATCH /api/admin/pengumuman` — perbarui pengumuman (sanitasi ulang `isi_html`, catat `diubah_oleh`).
- `DELETE /api/admin/pengumuman?id=<uuid>` — hapus baris DB + hapus file `gambar_path` di Supabase Storage.
- `POST /api/admin/pengumuman/gambar` — validasi magic-bytes (JPEG/PNG/WebP, maks 400 KB) & upload ke bucket publik `pengumuman-gambar`.

---

## 8. Rencana Implementasi Bertahap

1. **Fase 1 — Database, Sanitasi HTML & API:**
   - Migrasi `0009_pengumuman_mading.sql` + `node scripts/gabung-sql.mjs`.
   - Helper `src/lib/sanitasi-html.ts` (whitelist tag aman + ekstraktor `isi_ringkas`).
   - API `/api/admin/pengumuman`, `/api/admin/pengumuman/gambar`, `/api/pengumuman`, dan integrasi pengingat `H-n` di `/api/cron/notifikasi`.
2. **Fase 2 — Panel Admin `/admin/pengumuman`:**
   - Menu baru `Pengumuman` di `AdminSidebar.tsx` + komponen `KelolaPengumumanAdmin.tsx` lengkap dengan **Editor WYSIWYG TipTap**, pilihan `Biasa` vs `Kegiatan`, chip pengingat `H-n`, upload poster, dan `ToastNotifikasi.tsx`.
3. **Fase 3 — Portal Peserta (`/ujian`, `/pengumuman`, `/pengumuman/[id]`):**
   - Pemadatan Hero `/ujian` + `SlideshowPengumuman.tsx` (Layout Split `1:1`) + `PopupPengumumanCarousel.tsx`.
   - Halaman `/pengumuman` (Mading: Aktif & Riwayat, filter, cari) dan `/pengumuman/[id]` (Detail lengkap + poster utuh + tombol salin link WA + deep-link Push).
4. **Fase 4 — Verifikasi:**
   - Uji WYSIWYG (bold, list, link, teks Arab RTL, & uji keamanan XSS).
   - Uji poster `1:1`, `4:5`, dan tanpa poster di HP & Desktop.
   - Uji logika cron `H-n` (anti-dobel 1× sehari) serta `tsc --noEmit` & `npm run build`.
