# PRD: Arkana Hub — Dashboard Telemetri Anonim & Notifikasi Instalasi

- **Versi Dokumen:** 1.0 (Draft Awal)
- **Status:** Menunggu Review & Persetujuan
- **Target Sistem:**
  1. **Arkana Hub** (Aplikasi privat baru — Repositori Privat, Vercel Free + Supabase Free)
  2. **ArkanaCBT / Arkana-LMS** (Integrasi pengirim ping anonim ringan — Repositori Publik)
- **Prinsip Utama:** *Privacy-First, Zero-PII, Transparent Open-Source Telemetry*

---

## 1. Latar Belakang & Tujuan

### 1.1 Masalah
Sebagai proyek *open-source* yang di-*deploy* mandiri (*self-hosted*) oleh lembaga pendidikan ke akun Vercel dan Supabase masing-masing, pengembang ArkanaCBT saat ini tidak memiliki visibilitas mengenai:
- Berapa banyak lembaga yang telah memasang dan menggunakan ArkanaCBT.
- Persebaran wilayah geografis (kota/negara) pengguna.
- Distribusi versi aplikasi yang aktif dipakai (penting untuk mengetahui apakah rilis perbaikan *bug* sudah diadopsi).

### 1.2 Tujuan (Goals)
1. **Visibilitas Adopsi:** Menyediakan dashboard privat (**Arkana Hub**) bagi pengembang untuk memantau total instalasi, pertumbuhan bulanan, persebaran kota/negara, dan adopsi versi.
2. **Notifikasi Real-Time Opsional:** Mengirim notifikasi ke Telegram pengembang setiap kali ada instalasi baru yang unik (bukan duplikat).
3. **Menjaga Kepercayaan Komunitas Open-Source:** Menerapkan telemetri yang 100% transparan, anonim, dapat dimatikan dengan mudah (*opt-out*), dan **tidak pernah** mengganggu jalannya proses instalasi maupun operasional aplikasi pengguna.

### 1.3 Bukan Tujuan (Non-Goals & Batasan Privasi Mutlak)
Sistem ini **DILARANG KERAS** mengumpulkan, mengirim, atau menyimpan data berikut:
- ❌ Alamat domain / URL situs pengguna (misal `ujian.sekolah.sch.id`).
- ❌ Alamat IP mentah pengguna atau peserta.
- ❌ Email, nama lengkap, nomor WhatsApp, atau kata sandi admin/peserta.
- ❌ Data ujian, soal, nilai, jumlah peserta, atau kredensial API/Supabase/VAPID.
- ❌ Pelacakan aktivitas login peserta (hanya *event* instalasi awal dan pembaruan versi dari sisi admin).

---

## 2. Prinsip Privasi & Etika Open-Source

Agar kode di repositori publik tetap terpercaya oleh pengguna maupun auditor teknis:
1. **Transparansi Penuh:** Seluruh kode pengirim ping di `ArkanaCBT` ditulis secara terbuka, bersih, dan singkat (~40 baris) di `src/lib/telemetri.ts`, serta dijelaskan secara terang-terangan di `README.md`.
2. **Opt-Out 3 Lapis:**
   - **Checkbox di Wizard Instalasi (`/install`):** Dicentang secara default dengan penjelasan jujur: *"Kirim statistik instalasi anonim (hanya nama situs, versi, dan kota/negara — tanpa domain, email, atau data peserta) untuk membantu pengembangan ArkanaCBT."* Pengguna dapat langsung menghapus centang sebelum klik selesai.
   - **Environment Variable (`NONAKTIFKAN_TELEMETRI=true`):** Jika diatur `true` di Vercel/env, seluruh pengiriman ping dimatikan permanen sejak awal.
   - **Toggle di Pengaturan Situs (`/admin/pengaturan`):** Admin dapat mematikan pelaporan pembaruan versi kapan saja setelah instalasi.
3. **Fire-and-Forget (Non-Blocking):**
   - Timeout maksimal `3000 ms` (`AbortSignal.timeout(3000)`).
   - Semua error jaringan ditelan secara diam-diam (`try/catch` tanpa melempar error). Jika **Arkana Hub** sedang *down* atau diblokir firewall, instalasi `ArkanaCBT` tetap berjalan 100% normal.
4. **Zero Secret Leakage:** Token Telegram Bot, kredensial Supabase Hub, dan kunci login dashboard **hanya** berada di environment variable milik **Arkana Hub** (repo privat). Repo publik `ArkanaCBT` hanya menyimpan satu URL publik: `https://hub.arkana.id/api/ping` (atau URL Vercel Hub Anda).

---

## 3. Arsitektur Sistem

Sistem dipisah menjadi 2 repositori agar rahasia dan data dashboard tidak pernah ikut ter-*clone* oleh pengguna publik.

```mermaid
flowchart LR
    subgraph Public["ArkanaCBT / LMS (Instance Pengguna - Repo Publik)"]
        A["Wizard /install\n(Admin Submit)"] --> B["POST /api/install/selesai"]
        C["Admin Buka /admin\n(Versi Baru Terdeteksi)"] --> D["GET /api/admin/versi"]
        B -->|"Baca x-vercel-ip-city & country\n(Bukan IP!)"| E["src/lib/telemetri.ts\n(Opt-out check, timeout 3s)"]
        D --> E
    end

    subgraph Private["Arkana Hub (Milik Pengembang - Repo Privat)"]
        E -->|"POST /api/ping\n(JSON Anonim <= 1KB)"| F["API Receiver\n(Validasi + Rate Limit)"]
        F --> G[("Supabase Hub\n(tabel instalasi_arkana)")]
        F -->|"Hanya jika install_id BARU"| H["Telegram Bot API\n(Notifikasi Opsional)"]
        I["Pengembang Login"] --> J["Dashboard Privat\n(KPI, Kota, Versi, Tabel)"]
        J --> G
    end
```

### Catatan Teknis Penting tentang Lokasi (`negara` & `kota`)
- Jika `Arkana Hub` membaca header IP langsung dari permintaan server-to-server (`fetch`), lokasi yang terbaca adalah **lokasi datacenter Vercel** (misalnya Singapura `SIN` atau Washington `IAD`), bukan lokasi admin.
- **Solusi:** Endpoint di `ArkanaCBT` (`/api/install/selesai` dan `/api/admin/versi`) membaca header bawaan Vercel dari *request browser admin*:
  - `request.headers.get("x-vercel-ip-country")` (kode ISO-2, misal `ID`, `MY`, `SG`)
  - `request.headers.get("x-vercel-ip-city")` (di-*decode* dengan `decodeURIComponent`, misal `Jakarta`, `Bandung`, `Surabaya`)
- Hanya string `negara` dan `kota` yang diteruskan ke **Arkana Hub**. Alamat IP admin **tidak pernah** dikirim ke luar server pengguna. Jika pengguna menjalankan di luar Vercel (misal VPS/localhost), nilainya otomatis fallback menjadi `"Tidak diketahui"`.

---

## 4. Kontrak API (`POST /api/ping`)

### 4.1 Request Payload
- **Endpoint:** `POST https://<domain-hub>/api/ping`
- **Content-Type:** `application/json`
- **Batas Ukuran Body:** Maksimal `1024 bytes` (1 KB).

```json
{
  "install_id": "550e8400-e29b-41d4-a716-446655440000",
  "nama_situs": "SMA Nusantara Cendekia",
  "versi": "1.0.7",
  "produk": "arkanacbt",
  "negara": "ID",
  "kota": "Bandung",
  "event": "install"
}
```

### 4.2 Aturan Validasi Ketat (Server Arkana Hub)
| Field | Tipe | Wajib | Validasi & Sanitasi |
| :--- | :--- | :---: | :--- |
| `install_id` | `string` | Ya | Wajib format UUID v4 valid (`/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i`). Digunakan sebagai *primary key* deduplikasi. |
| `nama_situs` | `string` | Ya | Trim, hapus karakter kontrol/HTML, panjang 2–80 karakter. |
| `versi` | `string` | Ya | Format SemVer (`^\d+\.\d+\.\d+(-[a-zA-Z0-9.]+)?$`), maks 24 karakter. |
| `produk` | `string` | Opsional | Enum: `"arkanacbt"` \| `"arkana-lms"` (default `"arkanacbt"`). |
| `negara` | `string` | Opsional | Kode ISO-2 huruf kapital (`^[A-Z]{2}$`) atau `"UNKNOWN"`. |
| `kota` | `string` | Opsional | Trim, maks 60 karakter, karakter alfanumerik + spasi/tanda hubung. Default `"Tidak diketahui"`. |
| `event` | `string` | Ya | Enum: `"install"` \| `"update"`. |

### 4.3 Perilaku Deduplikasi (Upsert)
1. Server mengecek apakah `install_id` sudah ada di tabel `instalasi_arkana`.
2. **Jika belum ada (Instalasi Baru):**
   - `INSERT` baris baru dengan `created_at = now()`, `last_seen_at = now()`, `versi_awal = versi`, `versi_terkini = versi`.
   - Jika `TELEGRAM_BOT_TOKEN` & `TELEGRAM_CHAT_ID` terkonfigurasi, kirim 1 notifikasi Telegram (non-blocking, timeout 3 detik).
3. **Jika sudah ada (Update / Ping Ulang):**
   - `UPDATE` hanya `nama_situs`, `versi_terkini`, `kota`, `negara`, dan `last_seen_at = now()`.
   - **Tidak** mengirim notifikasi Telegram ulang (mencegah spam notifikasi).

### 4.4 Response
- `200 OK`: `{ "ok": true }` (tidak membocorkan status internal apakah baru/lama atau status Telegram).
- `400 Bad Request`: `{ "error": "Payload tidak valid" }`
- `429 Too Many Requests`: `{ "error": "Terlalu banyak permintaan" }`

---

## 5. Skema Database

### 5.1 Database **Arkana Hub** (Supabase Privat)

```sql
-- Tabel utama penyimpan instalasi anonim ArkanaCBT/LMS
CREATE TABLE IF NOT EXISTS public.instalasi_arkana (
  install_id UUID PRIMARY KEY,
  nama_situs TEXT NOT NULL,
  produk TEXT NOT NULL DEFAULT 'arkanacbt',
  versi_awal TEXT NOT NULL,
  versi_terkini TEXT NOT NULL,
  negara TEXT NOT NULL DEFAULT 'UNKNOWN',
  kota TEXT NOT NULL DEFAULT 'Tidak diketahui',
  ditandai_spam BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indeks untuk performa analitik dashboard
CREATE INDEX IF NOT EXISTS idx_instalasi_created_at
  ON public.instalasi_arkana (created_at DESC)
  WHERE ditandai_spam = false;

CREATE INDEX IF NOT EXISTS idx_instalasi_versi
  ON public.instalasi_arkana (versi_terkini)
  WHERE ditandai_spam = false;

CREATE INDEX IF NOT EXISTS idx_instalasi_lokasi
  ON public.instalasi_arkana (negara, kota)
  WHERE ditandai_spam = false;

-- Tabel ringan untuk rate limiting tanpa Redis (berbasis hash SHA-256 IP + salt harian)
-- IP asli TIDAK PERNAH disimpan; baris kedaluwarsa otomatis dibersihkan saat insert
CREATE TABLE IF NOT EXISTS public.rate_limit_ping (
  kunci_hash TEXT NOT NULL,
  jendela_menit BIGINT NOT NULL,
  jumlah INT NOT NULL DEFAULT 1,
  PRIMARY KEY (kunci_hash, jendela_menit)
);

-- Kunci penuh RLS: hanya service_role (backend Next.js Hub) yang bisa akses
ALTER TABLE public.instalasi_arkana ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_limit_ping ENABLE ROW LEVEL SECURITY;
```

> **Catatan Retensi:** `rate_limit_ping` hanya menyimpan hash satu arah (`SHA-256(ip + salt_harian)`) dan baris yang lebih tua dari 15 menit dihapus berkala, sehingga tidak pernah menyimpan IP mentah.

### 5.2 Database **ArkanaCBT** (Migrasi `0006_telemetri_anonim.sql`)

Menambahkan 3 kolom ringan di tabel `pengaturan_situs` (baris tunggal `id = 1`):

```sql
ALTER TABLE public.pengaturan_situs
  ADD COLUMN IF NOT EXISTS install_id UUID DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS telemetri_aktif BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS versi_terakhir_ping TEXT;
```

- `install_id`: UUID acak unik per instalasi, dibuat otomatis di database pengguna.
- `telemetri_aktif`: Menyimpan pilihan *opt-out* admin saat instalasi atau di Pengaturan Situs.
- `versi_terakhir_ping`: Mencatat versi terakhir yang sudah dilaporkan (misal `"1.0.7"`), sehingga ping `event: "update"` **hanya dikirim 1 kali** setiap kali admin meng-upgrade versi aplikasi (bukan setiap kali admin membuka halaman).

---

## 6. Spesifikasi Dashboard Privat (**Arkana Hub**)

### 6.1 Autentikasi Pemilik Tunggal
- Halaman dashboard (`/`) dilindungi middleware login (`/login`).
- Opsi login sederhana & aman untuk 1 pemilik:
  - Password/passphrase privat di env `HUB_ADMIN_PASSWORD` + cookie sesi bertanda tangan HMAC-SHA256 (`HttpOnly`, `Secure`, `SameSite=Lax`, kedaluwarsa 7 hari), **atau** Supabase Auth dengan whitelist 1 email pemilik.
- Rekomendasi MVP: **Cookie sesi HMAC-SHA256 + `HUB_ADMIN_PASSWORD`** (nol konfigurasi tambahan, langsung jalan di Vercel).

### 6.2 Komponen UI Dashboard
1. **4 Kartu KPI Utama:**
   - **Total Instalasi:** Total baris `ditandai_spam = false`.
   - **Instalasi Bulan Ini:** Pertumbuhan 30 hari terakhir (+ persentase tren dibanding 30 hari sebelumnya).
   - **Versi Terbaru Teradopsi:** Jumlah & persentase instalasi yang sudah di versi rilis terakhir.
   - **Cakupan Wilayah:** Jumlah negara & kota unik.
2. **Grafik Pertumbuhan Instalasi:**
   - Grafik batang/area per bulan (6–12 bulan terakhir).
3. **Distribusi Wilayah (Top 10 Kota & Negara):**
   - Daftar berurutan + *progress bar* (misal: `Bandung, ID — 14`, `Jakarta, ID — 11`, `Surabaya, ID — 8`).
4. **Distribusi Versi:**
   - Breakdown jumlah instance per versi (`v1.0.7`, `v1.0.6`, dst.) untuk memantau efektivitas fitur *1-Click Update*.
5. **Tabel Daftar Instalasi:**
   - Kolom: `Nama Situs`, `Produk`, `Versi` (badge), `Lokasi (Kota, Negara)`, `Terpasang Pada`, `Terakhir Aktif`.
   - Fitur: Pencarian nama situs/kota, filter versi, filter negara, tombol **Tandai Spam / Hapus** (untuk membersihkan data uji coba atau ping palsu), dan tombol **Ekspor CSV**.

### 6.3 Format Notifikasi Telegram (Opsional)
Aktif otomatis hanya jika `TELEGRAM_BOT_TOKEN` dan `TELEGRAM_CHAT_ID` diisi di Vercel Env milik **Arkana Hub**:

```text
🚀 Instalasi Baru ArkanaCBT!

🏫 Situs   : SMA Nusantara Cendekia
📍 Lokasi  : Bandung, ID
📦 Versi   : v1.0.7
🕒 Waktu   : 10 Des 2026, 09:30 WIB
```

---

## 7. Spesifikasi Integrasi di **ArkanaCBT** (Sisi Pengirim)

### 7.1 Modul `src/lib/telemetri.ts`
- Mengecek `process.env.NONAKTIFKAN_TELEMETRI === "true"` → langsung `return`.
- Membaca URL target dari konstanta default (bisa di-*override* lewat `ARKANA_TELEMETRI_URL` untuk keperluan *testing* lokal).
- Mengekstrak `negara` & `kota` secara aman dari `NextRequest.headers` (`x-vercel-ip-country`, `x-vercel-ip-city`).
- Menjalankan `fetch(url, { method: "POST", ..., signal: AbortSignal.timeout(3000) })` di dalam `try/catch` tanpa melempar error.

### 7.2 Titik Pemicu (Trigger Points)
1. **Saat Instalasi Selesai (`POST /api/install/selesai`):**
   - Menerima `telemetri_aktif?: boolean` dari `WizardInstalasi.tsx` (default `true`).
   - Menyimpan `telemetri_aktif` dan `versi_terakhir_ping: pkg.version` ke `pengaturan_situs` serta mengambil `install_id`.
   - Jika `telemetri_aktif === true`, kirim ping `event: "install"` (menggunakan `await` dengan timeout pendek atau `after()` dari `next/server` agar tidak terpotong oleh siklus *serverless* Vercel).
2. **Saat Pembaruan Versi (`GET /api/admin/versi`):**
   - Ketika admin membuka dashboard/cek versi dan `pengaturan_situs.telemetri_aktif === true` serta `versi_terakhir_ping !== pkg.version`:
   - Perbarui `versi_terakhir_ping = pkg.version` di DB, lalu kirim 1 ping `event: "update"` (membawa `nama_situs`, `versi` terbaru, serta `kota`/`negara` dari header request admin).
   - **Efeknya:** Pengguna yang sudah terlanjur menginstal versi lama (`v1.0.7`) dan nanti melakukan *update* ke `v1.0.8` akan tetap tercatat masuk ke dashboard **Arkana Hub**!

### 7.3 Perubahan UI di `ArkanaCBT`
- **`src/components/WizardInstalasi.tsx` (Langkah 2/3):** Tambahkan 1 *checkbox* opt-out yang rapi di bagian bawah form dengan teks transparan.
- **`src/components/PengaturanSitus.tsx`:** Tambahkan 1 *toggle* kecil di bagian Privasi: *"Statistik Instalasi Anonim"* agar admin bisa mematikan/menyalakan ulang kapan saja.
- **`README.md`:** Tambahkan sub-bagian **"Privasi & Telemetri Anonim"** yang menjelaskan persis 6 field yang dikirim, apa yang tidak pernah dikirim, dan cara menonaktifkan lewat `NONAKTIFKAN_TELEMETRI=true`.

---

## 8. Keamanan & Mitigasi Penyalahgunaan

| Risiko | Dampak | Mitigasi |
| :--- | :--- | :--- |
| **Spam / Flood ke `/api/ping`** (karena endpoint publik) | Database penuh atau spam notifikasi Telegram | 1) Rate limit maks **10 request / menit** per hash-IP.<br>2) Batas payload maks **1 KB**.<br>3) Telegram hanya dikirim untuk `install_id` baru dan dibatasi maks **20 pesan / jam** (global circuit breaker). |
| **Data Palsu / Sampah dari Bot** | Statistik dashboard tercemar | Validasi ketat UUID v4 & SemVer, sanitasi teks `nama_situs`, serta tombol **Tandai Spam / Hapus** di dashboard. |
| **Arkana Hub sedang Down / Lambat** | Instalasi pengguna ikut gagal atau melambat | Timeout ketat `3000 ms`, `try/catch` penuh, dan eksekusi menggunakan `next/server` `after()` (non-blocking) sehingga respons `/api/install/selesai` tetap instan. |
| **Kebocoran Rahasia di Repo Publik** | Token Telegram atau DB Hub diambil orang | Pemisahan total 2 repositori. Repo publik `ArkanaCBT` tidak memiliki satu pun *secret* milik Hub. |
| **Kekhawatiran Privasi Pengguna** | Pengguna curiga aplikasi "mata-mata" | Zero PII (tanpa domain/IP/email), opt-out di wizard & env, kode `telemetri.ts` terbuka & mudah diaudit, serta dokumentasi jelas di `README.md`. |

---

## 9. Rencana Implementasi Bertahap

### Fase 1: Pembangunan **Arkana Hub** (Repo Privat Baru)
1. Inisialisasi proyek Next.js ringan (App Router + Tailwind CSS) di folder/repo terpisah (misal `arkana-hub`).
2. Setup proyek Supabase Free baru & jalankan skema `instalasi_arkana` + `rate_limit_ping`.
3. Implementasi `POST /api/ping` lengkap dengan validasi, rate limiting, upsert, dan integrasi Telegram Bot opsional.
4. Implementasi autentikasi pemilik (`/login`) dan halaman Dashboard utama (KPI, grafik bulanan, top kota/negara, distribusi versi, tabel + hapus spam + ekspor CSV).
5. Deploy ke Vercel Free & uji end-to-end dengan `curl` / skrip uji.

### Fase 2: Integrasi Pengirim di **ArkanaCBT / Arkana-LMS**
1. Tambah migrasi `supabase/migrations/0006_telemetri_anonim.sql` + perbarui skema inisialisasi installer (`src/lib/skema-instalasi.ts`).
2. Buat `src/lib/telemetri.ts` dengan dukungan `NONAKTIFKAN_TELEMETRI=true` dan pembacaan `x-vercel-ip-country` / `x-vercel-ip-city`.
3. Hubungkan ke `POST /api/install/selesai` dan `GET /api/admin/versi` (pakai `after()` agar non-blocking).
4. Tambahkan checkbox opt-out di `WizardInstalasi.tsx`, toggle di `PengaturanSitus.tsx`, dan dokumentasi privasi di `README.md`.

### Fase 3: Verifikasi & Rilis
1. Uji instalasi dengan checkbox aktif → data masuk ke dashboard Hub + notifikasi Telegram terkirim 1 kali.
2. Uji instalasi dengan checkbox dimatikan & dengan `NONAKTIFKAN_TELEMETRI=true` → 0 request keluar.
3. Uji simulasi Hub *down* (URL mati) → instalasi tetap berhasil tanpa jeda/error.
4. Uji simulasi update versi → `versi_terkini` di Hub ter-update tanpa memicu notifikasi Telegram ganda.

---

## 10. Kriteria Penerimaan (Acceptance Criteria)
- [ ] Endpoint `POST /api/ping` menolak payload > 1 KB, UUID tidak valid, atau versi non-SemVer.
- [ ] Tidak ada field domain, URL, IP, email, atau data peserta yang dikirim dari `ArkanaCBT` ke `Arkana Hub`.
- [ ] Dashboard **Arkana Hub** tidak dapat diakses tanpa login yang sah.
- [ ] Instalasi baru menghasilkan 1 baris di dashboard dan (jika Telegram aktif) tepat 1 pesan Telegram.
- [ ] Update versi dari `install_id` yang sama memperbarui `versi_terkini` dan `last_seen_at` tanpa membuat baris duplikat atau pesan Telegram baru.
- [ ] Mematikan checkbox di `/install` atau menyetel `NONAKTIFKAN_TELEMETRI=true` benar-benar menghentikan seluruh pengiriman ping.
- [ ] Jika **Arkana Hub** tidak dapat dijangkau, proses `/install` di `ArkanaCBT` tetap selesai dengan status `200 OK`.
