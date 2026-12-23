<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/screenshots/banner-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/screenshots/banner-light.svg" />
  <img alt="ArkanaCBT" src="./docs/screenshots/banner-light.svg" width="480" />
</picture>

### Platform Ujian Online, Evaluasi Kajian & Hafalan Juz 30

<p>
  <a href="https://arkana-lms.vercel.app">Demo</a> &middot;
  <a href="#tampilan-desktop">Tampilan</a> &middot;
  <a href="#fitur--alur-utama">Fitur</a> &middot;
  <a href="#instalasi-cepat">Instalasi</a> &middot;
  <a href="#pembaruan">Update</a> &middot;
  <a href="./DOKUMENTASI-GO-LIVE.md">Go-Live</a> &middot;
  <a href="./CHANGELOG.md">Changelog</a>
</p>

<p>
  <img src="https://img.shields.io/badge/versi-v1.2.0-2563EB?style=flat-square" alt="Versi v1.2.0" />
  <img src="https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=nextdotjs" alt="Next.js 15" />
  <img src="https://img.shields.io/badge/Supabase-Postgres%20%2B%20RLS-10B981?style=flat-square&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/Node.js-20%2B-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js 20+" />
  <img src="https://img.shields.io/badge/PWA-Mobile--First-6366F1?style=flat-square" alt="PWA Mobile-First" />
</p>

<br />

<a href="https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fazulzulzul%2Farkanacbt&products=%5B%7B%22type%22%3A%22integration%22%2C%22protocol%22%3A%22storage%22%2C%22productSlug%22%3A%22supabase%22%2C%22integrationSlug%22%3A%22supabase%22%7D%5D&env=INSTALL_TOKEN&envDescription=Buat%20Kode%20Keamanan%20Instalasi%20%28min.%205%20karakter%3A%20huruf%2C%20angka%2C%20-%2C%20_%20tanpa%20spasi%29%20dan%20ingat%20kode%20ini%20untuk%20halaman%20%2Finstall">
  <img src="./docs/screenshots/btn-deploy-vercel.svg" alt="Install 1-Klik di Vercel · Wizard" width="340" />
</a>

</div>

---

**ArkanaCBT** adalah platform ujian online, evaluasi kajian, dan pendamping belajar berbasis **Next.js 15 + Supabase + Vercel** yang dirancang *mobile-first* dalam Bahasa Indonesia. Mencakup ujian terjadwal anti-curang, analisis butir soal tersulit, desainer sertifikat visual WYSIWYG ber-QR verifikasi, ruang **Tanya Ustadz anonim**, mading pengumuman & push notifikasi, hingga **Mini-Game Hafalan Juz 30** — siap pakai di paket gratis Vercel & Supabase lewat wizard 1-klik `/install`.

> **Atribusi Wajib:** Anda bebas memodifikasi dan menyesuaikan **ArkanaCBT** untuk lembaga Anda, namun kredit kecil *"Made by Azul (Andika Zulfa Saputra)"* beserta tautan [instagram.com/andika.zulfa](https://instagram.com/andika.zulfa) tidak boleh dihapus atau disembunyikan. Lihat [NOTICE](./NOTICE).

---

## Tampilan Desktop

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./docs/screenshots/tanya-ustadz.jpg" alt="Tanya Ustadz Privat & Anonim" />
      <br />
      <sub><strong>Tanya Ustadz Privat</strong> — Mode anonim menjaga privasi penanya, balasan terarsip rapi</sub>
    </td>
    <td align="center" width="50%">
      <img src="./docs/screenshots/desainer-sertifikat.jpg" alt="Template Sertifikat WYSIWYG" />
      <br />
      <sub><strong>Template Sertifikat</strong> — Drag-to-resize, warna Hex inline, latar kustom &amp; QR</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="./docs/screenshots/admin-dasbor.jpg" alt="Dasbor Utama Admin ArkanaCBT" />
      <br />
      <sub><strong>Dasbor Utama Admin</strong> — Metrik kelulusan, sesi selesai &amp; modul manajemen</sub>
    </td>
    <td align="center" width="50%">
      <img src="./docs/screenshots/peserta-lobi.jpg" alt="Lobi Portal Peserta ArkanaCBT" />
      <br />
      <sub><strong>Lobi Portal Peserta</strong> — Katalog ulangan, riwayat nilai &amp; pintasan Juz 30</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="./docs/screenshots/admin-bank-soal.jpg" alt="Panel Admin & Bank Soal" />
      <br />
      <sub><strong>Bank Soal &amp; Impor Excel/CSV</strong> — Editor Arab-Latin (RTL), filter &amp; duplikasi cepat</sub>
    </td>
    <td align="center" width="50%">
      <img src="./docs/screenshots/analisis-butir-soal.jpg" alt="Analisis Butir Soal Tersulit" />
      <br />
      <sub><strong>Analisis Butir Soal</strong> — Deteksi otomatis materi tersulit berdasarkan persentase benar</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="./docs/screenshots/minigame-juz30.png" alt="Mini-Game Hafalan Juz 30" />
      <br />
      <sub><strong>Mini-Game Hafalan Juz 30</strong> — Mode Menghafal &amp; Murojaah (37 surat Tanzil v1.1)</sub>
    </td>
    <td align="center" width="50%">
      <img src="./docs/screenshots/landing-fitur.jpg" alt="Landing Page Editorial ArkanaCBT" />
      <br />
      <sub><strong>Landing Page Editorial</strong> — Preview ruang baca offline, tanya ustadz &amp; mini-game</sub>
    </td>
  </tr>
</table>

## Tampilan Mobile (PWA)

<div align="center">
  <table>
    <tr>
      <td align="center">
        <img src="./docs/screenshots/mobile-peserta-lobi.jpg" alt="Lobi Portal Peserta Mobile" width="180" />
        <br />
        <sub><strong>Lobi Peserta</strong></sub>
      </td>
      <td align="center">
        <img src="./docs/screenshots/mobile-peringkat.jpg" alt="Papan Peringkat Mobile" width="180" />
        <br />
        <sub><strong>Papan Peringkat</strong></sub>
      </td>
      <td align="center">
        <img src="./docs/screenshots/mobile-tanya-ustadz.jpg" alt="Tanya Ustadz Anonim Mobile" width="180" />
        <br />
        <sub><strong>Tanya Ustadz Anonim</strong></sub>
      </td>
      <td align="center">
        <img src="./docs/screenshots/mobile-juz30-peta.jpg" alt="Peta Surat Juz 30 Mobile" width="180" />
        <br />
        <sub><strong>Peta Surat Juz 30</strong></sub>
      </td>
      <td align="center">
        <img src="./docs/screenshots/mobile-juz30-light.jpg" alt="Arena Hafalan Juz 30 Mobile" width="180" />
        <br />
        <sub><strong>Arena Juz 30</strong></sub>
      </td>
    </tr>
  </table>
</div>

---

## Fitur & Alur Utama

| Modul | Kemampuan & Alur Terbaru |
| :--- | :--- |
| **Ujian & Anti-Curang** | Mode dadakan/terjadwal/berulang, **Ruang Tunggu dengan countdown live** (otomatis terbuka 30 detik sebelum jadwal), fullscreen wajib, deteksi pindah tab & *window blur*, pengacakan soal & opsi unik per peserta, *auto-save* cadangan offline, & *auto-submit*. |
| **Hasil & Analisis Soal** | **Analisis Butir Soal Tersulit** otomatis untuk mendeteksi materi yang belum dikuasai, pantau sesi *live* + reset 1 klik oleh pengajar, inspeksi log pelanggaran, anulir nilai (otomatis membatalkan sertifikat), papan peringkat (Mingguan/Bulanan/Semua), & ekspor CSV UTF-8 siap Excel. |
| **Bank Soal & Impor** | Pilihan ganda tunggal & multi-jawaban, teks Arab **RTL**, kompresi otomatis gambar soal ke **WebP**, embed YouTube, impor massal **Excel (`.xlsx`) & CSV**, jejak pembuat/pengedit soal, & posisi scroll tetap terjaga setelah simpan edit. |
| **Tanya Ustadz (Anonim)** | Ruang konsultasi peserta dengan **Mode Anonim** agar tidak sungkan bertanya persoalan pribadi/materi — identitas disembunyikan, balasan ustadz diterima privat & terarsip rapi dengan notifikasi balasan belum dibaca. |
| **Template Sertifikat** | Editor visual *drag-to-resize* teks & QR langsung di canvas, teks WYSIWYG (Bold, Italic, `***` Bold+Italic, pemilih warna + input Hex), latar bawaan A4 Landscape & unggah latar kustom sendiri, **saklar aktif/nonaktif per ujian**, prefix kode otomatis dari nama situs, generator PDF server (`pdf-lib`), & verifikasi publik `/verify/[kode]`. |
| **Mini-Game Juz 30** | Selingan bermanfaat saat waktu luang: 37 surat verbatim *Tanzil Uthmani v1.1* (`CC BY 3.0`, cek SHA-256 saat build), mode **Menghafal** (bayangan 10%) & **Murojaah**, progresi 5 surat awal berurutan, penilaian ketat 3 bintang (0 salah, 0 hint, ≥50% cepat di Murojaah), combo *MasyaAllah!*, papan peringkat + opsi anonim *Hamba Allah*, & generator thumbnail share medsos (`1200×630`). |
| **Pengumuman, Push & PWA** | Mading & pop-up carousel editorial (*Auto Edge-Color Gradient*, tampil 1× per sesi buka aplikasi), pengingat Web Push VAPID ujian terjadwal via cron 5 menit, slot screenshot *Richer Install UI*, badge notifikasi kustom, & kustomisasi landing page (`src/landing-custom`). |
| **Wizard Instalasi (`/install`)** | Pemasangan otomatis tanpa SQL manual: cek koneksi database, inisialisasi skema & kunci Web Push VAPID otomatis, pembuatan akun Admin pertama, penguncian permanen setelah selesai, & banner **Perbarui Database 1-Klik** di `/admin` saat upgrade versi. |
| **Autentikasi & Privasi** | Login Email + Sandi & Google OAuth (tautkan Gmail), nama peserta otomatis *Title Case*, **nomor WhatsApp opsional**, opsi **Anonim** di Tanya Ustadz & papan peringkat Juz 30, peran berjenjang (*Admin*, *Editor Soal*, *Peserta*) berbasis Supabase RLS, saklar **Tutup Pendaftaran Akun Baru**, & hapus akun permanen. |

---

## Instalasi Cepat

### 1. Jalur 1-Klik Vercel + Wizard `/install` *(Direkomendasikan)*
1. Klik **Deploy with Vercel** di atas — atau **Fork** repo ini lalu *Import* di Vercel *(jalur Fork direkomendasikan agar bisa update 1-klik lewat Sync fork)*.
2. Hubungkan **Supabase Integration** dan isi `INSTALL_TOKEN` (kode rahasia minimal 5 karakter, ingat kode ini).
3. Setelah deploy selesai, buka `https://<domain-anda>/install` → masukkan `INSTALL_TOKEN` → klik **Siapkan Sekarang** → isi nama lembaga & buat akun Admin pertama (kunci Web Push VAPID dibuat otomatis dan `/install` langsung terkunci permanen).

### 2. Jalur Manual (Unduh dari Releases / Upload ke Vercel atau VPS)
1. Unduh paket versi stabil terbaru dari halaman **[Releases](https://github.com/azulzulzul/arkanacbt/releases)** (file *Source code (zip)*), lalu ekstrak atau unggah ke repo GitHub Anda sendiri.
2. Buat proyek baru di [Supabase](https://supabase.com) → buka **SQL Editor** → jalankan `supabase/schema.sql`, lalu jalankan semua file di `supabase/migrations/` secara berurutan (`0002` s.d. `0013`) *(atau langsung pakai wizard `/install` bila variabel `POSTGRES_URL_NON_POOLING` diisi)*.
3. Salin `.env.example` menjadi `.env.local` (atau isi di *Environment Variables* Vercel / VPS) dengan `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL`, dan `ADMIN_EMAILS`.
4. Jalankan di komputer/VPS dengan Node.js 20+:
   ```bash
   npm install
   npm run build
   npm start
   ```
   *(Untuk mode pengembangan lokal, cukup `npm run dev`.)*

### 3. Aktifkan Login Google *(Opsional)*
Di Supabase **Authentication → Providers → Google**, masukkan *Client ID* & *Client Secret* dari Google Cloud Console, lalu atur **Authentication → URL Configuration**:
- **Site URL:** `https://<domain-anda>`
- **Redirect URLs:** `https://<domain-anda>/auth/callback`

---

## Pembaruan

Saat versi baru dirilis, banner **"Pembaruan ArkanaCBT tersedia"** otomatis muncul di halaman `/admin`:
- **Jalur Fork GitHub:** Buka repo fork Anda → klik **Sync fork → Update branch** (Vercel otomatis deploy ulang).
- **Jalur *Deploy with Vercel* (Update via GitHub Actions — Tanpa Terminal, Ramah HP):**
  1. **Khusus pertama kali:** dari banner update di `/admin`, klik **A. Pasang Update Otomatis (1× Saja)** — file `.github/workflows/update-arkanacbt.yml` sudah terisi otomatis → klik **Commit changes**.
  2. **Setiap kali ada update:** klik **B. Jalankan Update Sekarang** → **Run workflow** → **Run workflow** (Vercel otomatis deploy ulang dalam ~1 menit).
- **Pembaruan Database Otomatis:** Jika versi baru membawa perubahan skema database, cukup klik **Perbarui Database Sekarang** pada banner di `/admin` *(tanpa perlu menjalankan SQL manual)*.

---

## Anti-Tidur Supabase Free & Go-Live

- **Otomatis di Vercel (`vercel.json`):** Vercel Cron sudah dikonfigurasi bawaan untuk memanggil **`GET /api/health`** setiap 3 hari sekali (mencegah proyek Supabase Free *auto-pause* setelah 7 hari tanpa aktivitas) serta **`GET /api/cron/notifikasi`** harian.
- *(Opsional)* Jika Anda menjalankan aplikasi di luar Vercel (mis. VPS) atau ingin pengingat push notifikasi ujian terjadwal berjalan lebih rapat tiap 5 menit, Anda dapat memanggil endpoint tersebut lewat cron eksternal gratis seperti `cron-job.org`.
- Panduan lengkap produksi & checklist verifikasi tersedia di **[DOKUMENTASI-GO-LIVE.md](./DOKUMENTASI-GO-LIVE.md)**.

---

## Lisensi & Atribusi

- **Kode Aplikasi:** Lihat [LICENSE](./LICENSE) dan ketentuan atribusi di [NOTICE](./NOTICE).
- **Teks Al-Qur'an Juz 30:** Menggunakan teks Utsmani verbatim *Tanzil Project v1.1* (`CC BY 3.0`) — lihat [NOTICE-QURAN-DATA.md](./NOTICE-QURAN-DATA.md).
