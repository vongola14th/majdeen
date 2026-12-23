# Changelog ArkanaCBT

Semua pembaruan penting pada **ArkanaCBT** dicatat pada berkas ini.

## [v1.3.0] - 2026-12-23
### Fitur Baru & Peningkatan
- **Modul Materi, Kelas Privat & Jalur Bertingkat (`0014_modul_materi.sql`):**
  - Menambahkan manajemen kelas & materi di panel Admin (`/admin/materi`) lengkap dengan dukungan video YouTube, audio, teks/modul, lampiran PDF, editor WYSIWYG untuk ringkasan, durasi otomatis YouTube/audio, serta perapi transkrip otomatis.
  - Mendukung **Kelas Privat** (kode akses/keanggotaan), jalur belajar bertingkat dengan gerbang KKM (evaluasi wajib lulus sebelum membuka materi berikutnya dengan indikator gembok), serta koneksi soal/kuis langsung dari halaman materi.
  - Menyediakan tampilan peserta (`/materi`, `/materi/[id]`) yang dipadatkan untuk layar mobile, pelacakan progres simak atomik anti-fraud, dan kartu evaluasi terhubung tepat di bawah ringkasan/materi.
- **Tanya Ustadz per Materi & Catatan ala Notes (`0015_tanya_catatan_materi.sql`):**
  - Menambahkan saklar **Izinkan Tanya Ustadz** per materi di panel Admin; peserta dapat bertanya langsung di menit video/audio tertentu (jeda otomatis, opsi anonim, batas 1000 karakter) dan melihat riwayat balasan Ustadz.
  - Panel Admin (`/admin/pesan`) menampilkan `Judul materi • mm:ss` beserta pemutar pop-up di dalam modal balasan (mulai 15 detik sebelum timestamp, tombol *Ulangi dari mm:ss*, cuplikan transkrip, tautan buka materi, dan penyimpanan draf balasan per pesan).
  - Fitur **Catatanku** ala Notes dengan editor teks kaya (`EditorTeksKaya`), penanda menit di dalam catatan, *autosave* + notifikasi toast, video mini yang mengikuti layar saat menulis catatan, serta *fallback* teks polos untuk catatan lama.
  - Menyesuaikan label tab `Ringkasan` menjadi `Materi` saat terdapat lampiran PDF dan menyembunyikan teks kosong ringkasan bila PDF sudah terlampir.
- **Landing Page, SEO & Open Graph:**
  - Memisahkan `og:description` landing page (fokus SEO) dari teks sambutan login, mengompres thumbnail `/opengraph-image` ke format JPEG (<150 KB) agar tampil baik di WhatsApp, menggunakan ikon GitHub pada tombol **Install Gratis**, serta memperbarui CTA navbar/hero ke **Lihat Demo** dan **Coba Sistem Evaluasi**.

## [v1.2.1] - 2026-12-18
### Peningkatan UI/UX & Dokumentasi
- **Pembaruan Landing Page & Thumbnail Share:**
  - Mengganti latar Hero dengan video animasi `latar.webm` (beserta *fallback* gambar statis), latar Section 02 dengan `story-jiping.webp`, dan mengubah arah *parallax* Section 02 menjadi horizontal.
  - Menambahkan kartu `03.02 · Tanya Ustadz Privat` dan `03.05 · Mini-Game Hafalan Juz 30` pada tumpukan kartu Bab 03 (sekaligus menengahkan posisi *sticky* seluruh kartu di layar).
  - Menambahkan tombol **Install Gratis (GitHub)** di navbar, hero, epilog, dan footer, memakai fallback logo bawaan `/arkana.webp` berlatar biru-indigo, serta merombak thumbnail *Open Graph* utama (`/opengraph-image`) menampilkan narasi Section 02 (*Mengapa Ini Dibutuhkan*).
  - Menyembunyikan banner/pop-up ajakan *Install Aplikasi (PWA)* pada halaman Landing Page dan Login agar hanya muncul setelah masuk ke portal.
- **Desain Sertifikat Bawaan Baru:** Menggunakan `sertifikat-default.jpg` (A4 Landscape `1754×1240`) dan tata letak baru yang ringkas sebagai template standar hingga diubah oleh Admin.
- **Perbaikan Bank Soal Admin:** Mempertahankan posisi *scroll* dan menyorot kartu soal yang baru disimpan/diduplikat agar tidak melompat kembali ke soal `#1`.
- **Pembaruan `README.md`:** Merombak tampilan dokumentasi utama dengan banner logo asli, galeri screenshot *Light Mode* (Desktop & Mobile), tombol besar *Install 1-Klik di Vercel · Wizard*, serta panduan update via GitHub Actions dan Vercel Cron.

## [v1.2.0] - 2026-12-14
### Fitur Baru & Peningkatan
- **Mini-Game Hafalan Juz 30 (`/hafalan`, `0013_minigame_juz30.sql`):**
  - Menambahkan mode **Menghafal** (dengan bayangan huruf tipis 10% sebagai panduan) dan **Murojaah** (tanpa bayangan huruf dengan tata letak mushaf utuh) berbasis teks Utsmani resmi Tanzil v1.1 (37 surat, 564 ayat, 2.316 kata) dengan pemeriksaan SHA-256 otomatis saat build (`scripts/cek-juz30.mjs`).
  - Sistem progresi 5 surat awal berurutan (*An-Nas* s.d. *An-Nashr*) sebelum membuka seluruh 32 surat lainnya, lengkap dengan pemecahan level berbasis kata, checkpoint surat panjang, SFX opsional, tombol Hint, dan lapor teks mushaf.
  - **Papan Peringkat Juz 30** terpisah untuk mode Murojaah & Menghafal dengan perhitungan anti-ganda, opsi anonim *Hamba Allah*, saklar admin ON/OFF mini-game & leaderboard publik, serta tombol melayang (*FAB*) dengan efek *sparkling* di portal peserta.
  - **Penilaian Ketat 3 Bintang & Pop-up Combo Kecepatan:** Syarat 3 bintang membutuhkan 0 salah di semua level, 0 hint di semua mode, serta minimal 50% kata dijawab cepat pada mode Murojaah; disertai stiker animasi *"MasyaAllah!"* setiap kelipatan 5× jawab cepat.
  - **Deduplikasi Ubin Kata Ketat:** Mencegah kemunculan kata ganda maupun kata dasar yang sama dengan beda harakat pada pilihan 6 ubin.
- **Peningkatan Desainer Sertifikat & Nama Peserta:**
  - Menambahkan *drag-to-resize* area teks & QR langsung di canvas, editor teks WYSIWYG (TipTap) dengan format *Bold*, *Italic*, `***` *Bold+Italic*, serta pemilih warna kustom berbasis kode Hex.
  - Membuat prefix kode verifikasi QR sertifikat otomatis dari nama situs dan merapikan penulisan nama peserta menjadi *Title Case* secara otomatis.

## [v1.1.2] - 2026-12-12
### Fitur Baru & Perbaikan
- **Saklar Sertifikat ON/OFF per Ujian (`0012_sertifikat_per_ujian.sql`):** Admin kini dapat mengatur apakah sertifikat aktif per ujian (ujian lama otomatis **ON**, sedangkan ujian baru bawaannya **OFF**). Jika sertifikat OFF, peserta hanya melihat nilai tanpa tombol unduh/kartu sertifikat (termasuk di `/ujian`, `/ujian/[id]/hasil`, `/sertifikat`, dan `/api/sertifikat/unduh`), sementara *Uji PDF Real* di panel Admin tetap berfungsi.
- **Unggah Desain Latar Sertifikat Kustom:** Menambahkan fitur unggah latar sertifikat sendiri di Desainer Sertifikat (`/api/admin/template-sertifikat/latar`) lengkap dengan guardrail orientasi *landscape* A4 (`1754×1240`), validasi *magic-bytes* PNG/JPEG maks 2 MB, tombol *Ganti Latar* & *Reset Latar*, serta penyimpanan `latar_path` dan dimensi asli agar tidak kembali ke bawaan.
- **Perapihan Countdown Pembahasan & UI Portal:** Merapikan layout kartu `CountdownPembahasan` di mobile dan desktop agar simetris 4 kolom + pill jadwal 1 baris WIB, menyamakan tombol *Mulai* ujian terjadwal dengan ikon jam, memperbaiki favicon Admin & Peserta (menghapus `favicon.ico` usang & SVG berbasis PNG), serta membatasi pop-up pengumuman mode *"selalu"* agar hanya tampil 1× per sesi buka aplikasi.

## [v1.1.1] - 2026-12-11
### Peningkatan UI/UX & Perbaikan
- **Header Sub-Menu Admin & Peserta Seragam & Ringkas:** Menyeragamkan seluruh sub-menu Admin dan halaman konten Peserta (`/pengumuman`, `/leaderboard`, `/sertifikat`) menggunakan komponen `HeaderHalamanAdmin` (*glass-card* + *badge pill* ringkas), merapikan judul (*Ujian & Soal*, *Ubah Tampilan Sertifikat*), serta mengganti diksi *"Kritik & Saran"* menjadi **Masukan**.
- **Pop-up Pengumuman Peserta *Edge-to-Edge Editorial Sheet*:** Merancang ulang pop-up pengumuman dengan poster *full-bleed*, latar gradien otomatis sesuai warna tepi poster bebas CORS (`/api/pengumuman/warna`), gesture *swipe* carousel + *dot indicator*, 1 CTA utama lebar penuh di *thumb-zone*, dan portal di atas navbar mobile.
- **Composer Pengumuman Admin *Mobile-First*:** Menempatkan tombol `Batal` & `Terbitkan` di *sticky top bar*, meringkas form dengan 4 chip toggle + accordion *Opsi Tambahan*, serta menambahkan *auto-save* draf lokal, penahan tap luar, dan pengaman tombol *Back* HP.
- **Perapihan Mobile Hasil Admin & Penjaga Back PWA:** Merapikan tombol *Pantau Live* + *Ekspor* & grid statistik 3+2 kompak di HP pada Dasbor Hasil Admin, serta menambahkan `PenjagaBackPwa` agar setelah login Google/Email di PWA tidak terpental mundur ke halaman login.

## [v1.1.0] - 2026-12-11
### Fitur Baru & Perbaikan
- **Sistem Pengumuman, Mading, Slideshow & Pop-up Carousel (`/admin/pengumuman`, `/pengumuman`):** Admin dapat menerbitkan pengumuman biasa maupun pengumuman kegiatan terjadwal dengan editor teks kaya (TipTap WYSIWYG), poster 1:1, pin/sematkan, pop-up carousel otomatis di portal peserta, serta pengingat push H-n otomatis.
- **Countdown Ujian Terjadwal di Ruang Persiapan:** Tombol mulai pada ujian terjadwal menampilkan hitung mundur *live* dan otomatis aktif 30 detik sebelum `jadwal_mulai` (didukung toleransi server 30 detik di `/api/ujian/mulai` serta tautan *Ruang Tunggu* di katalog ujian).
- **Push Notifikasi Ujian Terjadwal & Cron 5 Menit:** Menambahkan pengingat otomatis sebelum ujian terjadwal dimulai (`0010_notif_ujian_terjadwal.sql`) beserta auto-generate `cron_notif_token` di Pengaturan Notifikasi.
- **Logo Utama Baru & Pembaruan Ikon QR/OG/PWA:** Menggunakan `arkana.webp` dan `arkana-icon.svg` sebagai logo utama/fallback pada header, sidebar, favicon admin & peserta, logo tengah QR Code, Apple Icon, dan Open Graph thumbnail.
- **Penyempurnaan UI & Stabilitas:** Menyelaraskan ukuran & bentuk tombol ikon header mobile (`h-8 w-8 rounded-xl`), memadatkan hero portal peserta dengan badge hijau *Ajak Teman Murojaah*, merapikan sidebar admin dengan divider tipis, serta memperbaiki *React Hydration Error #418* pada tampilan jadwal WIB.

## [v1.0.10] - 2026-12-10
### Perbaikan
- **Ikon Situs Kustom di Portal Peserta:** Header mobile dan sidebar desktop pada seluruh halaman peserta (`/ujian`, `/leaderboard`, `/profil`, `/sertifikat`, dan `/ujian/[id]/hasil`) kini menampilkan logo kustom dari Pengaturan Situs (`logo_url`), dengan fallback ke ikon default bila belum diatur.
- **Kontras Angka Nilai Dark Mode:** Memperbaiki warna angka nilai dan jumlah benar pada tabel Dasbor Hasil Admin (`DasborHasilAdmin`) agar tampil jelas berwarna putih saat *dark mode* aktif.

## [v1.0.9] - 2026-12-10
### Fitur Baru & Perbaikan
- **Tutup Pendaftaran Akun Baru & Hapus Akun Terdaftar:** Menambahkan saklar *Pendaftaran Akun Baru (Terbuka / Ditutup)* di halaman Kelola Pengguna (`/admin/pengguna`) dengan penjagaan *server-side* penuh (blokir Google/email yang belum terdaftar saat ditutup, tetap izinkan undangan staf), serta tombol hapus akun permanen (beserta pengaman akun sendiri & admin terakhir).
- **Jejak Pembuat & Pengedit Ujian/Soal:** Menampilkan nama pembuat (`dibuat_oleh`) dan pengedit terakhir (`diubah_oleh` jika berbeda) secara ringkas dan ramah HP pada card daftar ujian admin dan daftar bank soal (termasuk soal hasil impor Excel/CSV).
- **Migrasi Skema (`0007_pendaftaran_terbuka.sql` & `0008_jejak_editor_ujian_soal.sql`):** Menambahkan kolom `pendaftaran_terbuka` pada `pengaturan_situs` serta `diubah_oleh` pada `ujian` dan `soal`.
- **Perbaikan Tabel Kelola Pengguna:** Merapikan kolom tabel Peserta & Staf agar tombol aksi tidak terdorong dan bebas *horizontal scroll*.

## [v1.0.8] - 2026-12-10
### Fitur Baru & Perbaikan
- **Floating Glassmorphism Toast Seragam:** Mengganti seluruh notifikasi sukses/error statis di 9 halaman Admin & Profil (`DasborPesanAdmin`, `DasborUjian`, `DasborHasilAdmin`, `DasborNotifikasiAdmin`, `DesainerSertifikat`, `KelolaBankSoal`, `KelolaPengguna`, `ProfilForm`, dan `BannerMigrasiAdmin`) menjadi *floating toast* melayang di pojok kanan atas melalui komponen `ToastNotifikasi.tsx`.
- **Slot Screenshot Pratinjau Install PWA (Richer Install UI):** Menambahkan opsi centang tersembunyi di Pengaturan Situs untuk mengunggah screenshot real halaman aplikasi versi Mobile (`540×960`) dan Desktop (`1280×720`) dengan *auto-crop & compress*, serta memperbaiki teks mockup bawaan di `/pwa-screenshot/[form]`.
- **Migrasi Skema (`0006_screenshot_pwa.sql`):** Menambahkan kolom `pwa_screenshot_mobile_url` dan `pwa_screenshot_desktop_url` pada tabel `pengaturan_situs`.
- **Smart App Banner Mobile 1 Baris & Ikon Langsung:** Merapikan banner install PWA di layar HP menjadi 1 baris agar tombol **Install** selalu terlihat utuh, serta memakai `logoUrl` langsung pada pratinjau banner install, QR sertifikat, dan pratinjau push.
- **Perbaikan `/pwa-icon/192` & Auto-Purge Cache:** Mengatasi error HTTP 500 pada ikon Data URI WebP/PNG dan menambahkan pembersihan cache otomatis pada server (`revalidatePath`), Service Worker (`activate`), dan browser setelah menyimpan Pengaturan Situs.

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
