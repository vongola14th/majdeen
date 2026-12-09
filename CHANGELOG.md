# Changelog ArkanaCBT

Semua pembaruan penting pada **ArkanaCBT** dicatat pada berkas ini.

## [v1.0.7] - 2026-12-09
### Fitur Baru & Perbaikan
- **Cache-Buster Ikon Push Notifikasi:** Ikon notifikasi besar (`icon`) kini menyertakan versi `updated_at` dari Pengaturan Situs sehingga langsung diperbarui di Android Chrome tanpa tersangkut cache ikon lama.
- **Slot Badge Notifikasi Kustom (Opsional):** Menambahkan opsi centang tersembunyi di Pengaturan Situs untuk mengunggah ikon kecil *status bar* Android (`badge_url` PNG transparan `96×96`), lengkap dengan pratinjau latar gelap dan fallback otomatis ke ikon lonceng putih transparan.
- **Migrasi Skema (`0005_badge_notifikasi.sql`):** Menambahkan kolom `badge_url` pada tabel `pengaturan_situs`.

## [v1.0.6] - 2026-12-09
### Fitur Baru & Perbaikan
- **Update 1-Klik via GitHub Actions (Tanpa Terminal):** Menambahkan tombol pintasan otomatis (*A. Pasang Update Otomatis 1× Saja* dan *B. Jalankan Update Sekarang*) pada modal panduan update Admin bagi pengguna jalur *Deploy with Vercel*, serta menyederhanakan perintah cadangan Codespaces menjadi 1 baris anti-error.
- **Ikon PWA Full-Bleed Tanpa Bingkai Biru:** Ikon kustom yang diunggah di Pengaturan Situs kini tampil penuh (*full-bleed*) di layar utama HP dan splash screen tanpa bingkai/padding biru bawaan.
- **Nama & Metadata Aplikasi 100% Dinamis:** Judul tab browser, `appleWebApp.title`, `manifest.webmanifest`, dan judul pratinjau web kini bersih mengikuti *Nama Situs* & *Deskripsi Singkat* tanpa teks bawaan *Sistem Ulangan Online* yang ter-hardcode.

## [v1.0.5] - 2026-12-09
### Perbaikan & Peningkatan
- **Pembaruan Logo Tengah QR Code:** Menghapus cache permanen pada `/pwa-icon/192`, menambahkan *cache-buster* pada QR bagikan, dan mengubah fallback kompresi ikon situs ke JPEG/PNG agar logo baru langsung ikut tampil di QR sertifikat maupun QR bagikan.
- **Favicon Member vs Admin:** Favicon tab browser di halaman Member & Publik kini otomatis mengikuti ikon dari Pengaturan Situs (`/pwa-icon/192`), sedangkan panel Admin tetap menggunakan favicon asli bawaan (`/admin-icon.svg`).
- **Floating Toast di Pengaturan Situs:** Mengganti notifikasi simpan statis menjadi *floating glassmorphism toast* di pojok kanan atas yang otomatis menyesuaikan tema gelap/terang tanpa perlu scroll ke atas.
- **Tombol Pintasan GitHub Codespaces:** Menambahkan tombol & tautan langsung ke daftar GitHub Codespaces (`github.com/codespaces`) beserta penyesuaian alur panduan update di modal versi Admin.
- **Deteksi Banner Install PWA di HP:** Menghapus deteksi keliru `display-mode: fullscreen` dan memperpendek jeda tutup banner menjadi 24 jam.

## [v1.0.4] - 2026-12-08
### Fitur Baru
- **Menu Khusus Push Notifikasi (`/admin/notifikasi`):** Dipindahkan dari Pengaturan Situs ke sidebar & menu pop-up HP, lengkap dengan statistik perangkat, template 1-klik, target pintar (*Semua*, *Peserta*, *Belum Mengerjakan*, *Belum Lulus*, *Tes ke HP Saya*), Smart Link Picker, dan Pratinjau Live di layar HP.
- **Dukungan Gambar Banner Push + Kompresi Otomatis:** Unggah gambar (JPG/PNG/WebP maks 5 MB) yang otomatis diubah & dikompres menjadi 1 format seragam (`image/jpeg` ≤ 300 KB) dengan panduan rasio 2:1 (`1200×600`) serta opsi 1-klik *Pakai Poster Ujian*.
- **Pengingat Otomatis Harian & Notifikasi Pembahasan:** Cron harian `08:00 WIB` (`/api/cron/notifikasi`) untuk mengingatkan peserta yang belum mengerjakan ujian aktif (custom jam kirim, interval, batas hari, & template), serta notifikasi otomatis yang mengarah ke `/ujian/[id]/hasil` saat pembahasan ujian terbuka.
- **Countdown Pembahasan di Halaman Nilai:** Hitung mundur live (Hari / Jam / Menit / Detik) menuju waktu terbukanya pembahasan pada ujian mode *Setelah Ujian Ditutup*, dengan auto-refresh saat waktu habis.
- **Modal & Bottom-Sheet Install Aplikasi (PWA):** Ajakan *Install Aplikasi* otomatis di `/`, `/login`, `/ujian`, dan `/admin`, lengkap dengan **Rich Install UI** (`pwa-screenshot`), deteksi *In-App Browser* (*Buka di Chrome* / *Salin Link*), serta panduan iOS Safari.

## [v1.0.3] - 2026-12-06
### Fitur Baru
- **Masukan & Pertanyaan Peserta (`/admin/pesan`) + Tanya Ustadz:** Form pasca-ujian opsional per ujian (Pertanyaan / Kritik & Saran), tombol melayang **Tanya Ustadz** khusus peserta non-admin (2-tap di mobile, bisa ON/OFF di `/admin/pesan`), mode **Anonim** yang tetap bisa dibalas, balasan in-app mencantumkan nama admin/ustadz pembalas, hapus pertanyaan di sisi peserta, serta pembatasan identitas detail untuk peran `editor_soal`.
- **Web Push Notifikasi Dua Arah & Auto-Refresh:** Notifikasi push otomatis ke Admin/Editor saat ada pesan atau pertanyaan baru, dan ke Peserta saat pertanyaannya dijawab (termasuk pesan anonim), dilengkapi auto-refresh badge merah di Admin & badge hijau di Peserta.
- **Soal Multi-Jawaban (Pilihan Ganda Kompleks):** Saklar `Multi-Jawaban` per soal di Editor Soal (bawaan OFF), dukungan impor Excel/CSV (`A,C`), petunjuk jumlah jawaban benar di layar ujian, serta penilaian **All-or-Nothing** yang kompatibel dengan acak pilihan.
- **QR Sertifikat Terenkripsi (AES-256-GCM) & Berlogo Situs:** Data QR sertifikat dienkripsi & ditandatangani server agar anti-palsu, verifikasi publik wajib scan QR (token disembunyikan dari address bar setelah dibuka), QR berlogo situs dari Pengaturan Situs (`errorCorrectionLevel: H`), dan sertifikat langsung terbit otomatis di `/sertifikat` saat lulus.
- **Bagikan Website Utama + OG Image Dinamis (`1200×630`):** Tombol *Bagikan Web* di Admin & *Ajak Murojaah* di portal peserta dengan thumbnail pratinjau WhatsApp otomatis, pemisahan share link OG vs lampiran QR pada *Bagikan Ujian*, dan deteksi domain produksi otomatis.
- **Color Picker & Eyedropper (Pipet) di Desainer Sertifikat:** Pemilihan warna teks sertifikat lebih mudah dengan color picker spektrum, tombol pipet ambil warna langsung dari layar, dan palet warna cepat.

### Perbaikan & Peningkatan
- **Status `Lulus Mepet`:** Nilai lulus dalam rentang ≤ 5 poin di atas KKM kini menampilkan kartu & badge oranye `Lulus Mepet`, sedangkan > 5 poin di atas KKM tampil hijau `Lulus KKM`.
- **PWA `start_url`:** Diarahkan ke `/login` agar Admin yang membuka aplikasi PWA langsung masuk ke `/admin` (tanpa diarahkan ke Landing Page atau Portal Peserta).
- **Cron Anti-Tidur Supabase Free:** Penjadwalan otomatis `vercel.json` setiap 3 hari ke `/api/health` agar database Supabase Free tidak *pause*.
- **Perbaikan UI:** Penghapusan kotak gelap di area hijau hasil ujian lulus, perbaikan nama file PDF sertifikat (`Nama_Ujian.pdf`), perbaikan modal share di mobile (`createPortal` + kunci scroll), dan penyederhanaan header Peringkat Peserta.

## [v1.0.1] - 2026-12-05
### Fitur Baru & Peningkatan
- **Panduan Aktivasi Login Google:** Pop-up panduan langkah demi langkah di panel Admin jika Google Auth belum diaktifkan di Supabase, sekaligus menonaktifkan tombol Login Google secara rapi di halaman masuk.
- **Pemberitahuan Update & Changelog:** Pengecekan versi rilis terbaru bebas rate-limit GitHub API lengkap dengan indikator versi di topbar, changelog, dan panduan update 100% online via GitHub Codespaces.
- **Migration Runner 1-Klik:** Deteksi pembaruan skema database otomatis di panel Admin (`/api/admin/migrasi`).
- **Tampilan Mobile Admin:** Perbaikan stat card, filter ringkas, tab horizontal, dan modal detail pada menu Pengguna & Peran.

## [v1.0.0] - 2026-12-05
### Rilis Awal Open Source
- **1-Klik Installer (`/install`):** Setup wizard untuk inisialisasi database, akun Admin pertama, dan auto-generate kunci Web Push (VAPID) secara otomatis.
- **Modul Lengkap Ujian Online:** Manajemen ujian, bank soal (teks Arab RTL, gambar, YouTube, impor Excel/CSV), anti-cheat fullscreen, papan peringkat, dan desainer sertifikat PDF/PNG dengan QR verifikasi publik.
