# PRD v7 — Modul Rekaman Materi, Kelas, Jalur Belajar Bertingkat & Koneksi Soal (Arkana-LMS)

- **Dokumen:** Product Requirements Document (PRD) — **Revisi v7**
- **Status:** **Draf, menunggu persetujuan** (v5 dibuka kembali karena ada kebutuhan baru dan temuan audit kode)
- **Riwayat Revisi:**
  - `v1`: Konsep dasar Seri → Materi → Evaluasi + YouTube + Progres.
  - `v2`–`v5`: Penutupan temuan empat putaran audit (lihat [AUDIT-PRD-MODUL-MATERI.md](AUDIT-PRD-MODUL-MATERI.md), yang menilai v4).
  - `v6`: Struktur dua tingkat **Kelas → Materi** (kelas bebas dibuat admin), aturan wajib menyimak, **jalur belajar bertingkat opsional** dengan gerbang lulus KKM, ujian terikat vs bebas, serta penyesuaian dengan kode saat ini (RLS `ujian`, peran `demo_admin`, nomor migrasi, versi rilis).
  - `v7` (dokumen ini): *Tanya Ustadz* per materi dan catatan gaya *Notes* dengan penanda menit opsional (Bagian 2D). Bagian ini belum diimplementasikan.
- **Target Rilis:** `v1.3.0` (aplikasi saat ini `1.2.1`)
- **Prinsip Utama:** *Backward-compatible* — seluruh ujian mandiri (`ujian.kelas_id IS NULL`) tetap berjalan untuk semua peserta login tanpa perubahan perilaku.

---

## 1. Kamus Istilah Tunggal

- **Kelas** (`kelas`): Mata pelajaran sekaligus wadah keanggotaan, mis. *Aqidah* atau *Akhlak*; bebas dibuat admin. Menentukan `mode_alur` (`'bebas'` atau `'bertingkat'`) dan `mode_akses`:
  - `'publik'`: Terbuka bagi seluruh peserta login.
  - `'tertutup'` (di tampilan disebut **Kelas Privat**): Hanya untuk peserta di `anggota_kelas` (lewat **Kode Gabung** 8 karakter non-ambigu atau ditambahkan Admin).
- **Materi** (`materi`): Satu sesi belajar di dalam Kelas (`video` YouTube dengan transkrip dan audio mode hemat opsional, `teks`/PDF, atau `audio` saja). `kelas_id` wajib, dan tidak dapat dipindahkan bila sudah terhubung ke ujian.
- **Evaluasi** (`ujian`): Ujian CBT. Jenisnya dijelaskan di Bagian 2A.B.
- **"Kelas terbit"**: Kelas dengan `status = 'terbit'`.

---

## 2. Tujuan, Metrik Sukses & Non-Goals

### A. Tujuan Produk
1. Siklus belajar utuh dalam 1 PWA: **Gabung Kelas → Simak Materi → Catat/Bookmark → Kerjakan Soal Materi → Lulus KKM → Materi Berikutnya Terbuka → Raih Sertifikat**.
2. Mengaktifkan slot navigasi **"Materi Belajar"** di `AppShellPeserta.tsx` (sidebar desktop & bottom nav HP, aktif saat `pathname === "/materi" || pathname.startsWith("/materi/")`). Placeholder `RekamanMateriNonaktif.tsx` (dipakai di `HalamanKatalogDanRiwayat.tsx` dan `AreaMember.tsx`) diganti tautan nyata.
3. Infrastruktur hemat biaya & aman: video via **YouTube Embed** (`youtube-nocookie.com`) dan PDF via **Supabase Storage privat (`materi-aset`)** dengan *on-demand signed redirect*.

### B. Metrik Sukses
- ≥ 70% peserta yang memulai sebuah materi menyelesaikannya.
- 0 materi yang bisa dibuka atau soal gerbang yang bisa dimulai melewati urutan pada Kelas `bertingkat`.
- 0 kebocoran PDF, audio, transkrip, metadata ujian, maupun soal Kelas tertutup ke publik/non-anggota lewat aplikasi. **Batas yang diterima:** video YouTube tidak bisa dikunci. Anggota yang sah bisa menyalin dan membagikan link-nya, jadi gunakan video *unlisted* (video *private* tidak bisa di-embed).
- 0 notifikasi push (otomatis maupun manual) salah sasaran.
- 0 regresi pada installer 1-klik (`/install`) maupun ujian mandiri.

### C. Non-Goals (`v1.3.0`)
1. Satu materi hanya milik satu Kelas (tidak dibagi/disalin antar Kelas).
2. Tidak ada prasyarat **antar Kelas** (Akhlak tidak menunggu Aqidah selesai) dan tidak ada ujian gabungan lintas Kelas.
3. Tidak ada pemutaran video/audio offline di Service Worker.
4. Tidak ada unggah `.mp4` mentah atau DRM video.
5. Tidak ada pengambilan atau konversi audio/transkrip otomatis dari YouTube.
6. Impor Excel/CSV soal belum mencakup kolom tautan materi di Fase 1–2.

---

## 2A. Struktur Belajar & Jalur Bertingkat

### A. Struktur

```text
Kelas: Aqidah   (mode_alur = bertingkat)
├── Materi 1 ── Soal Materi 1 (gerbang, KKM 70)
├── Materi 2 ── Soal Materi 2 (gerbang)   ← terkunci sampai lulus Soal Materi 1
└── Materi 3                              ← tanpa soal

Kelas: Akhlak   (mode_alur = bebas)
├── Materi 1
└── Materi 2
```

### B. Jenis Ujian

| Jenis | Cara disimpan | Syarat memulai | Efek pada jalur |
|---|---|---|---|
| **Bebas mandiri** | `ujian.kelas_id IS NULL` | Login saja | Tidak ada |
| **Bebas di Kelas** | `ujian.kelas_id` terisi, tanpa baris `ujian_materi` | Anggota Kelas | Tidak ada |
| **Berprasyarat** (mis. ujian akhir Aqidah) | `ujian_materi.wajib = true` | Semua materi prasyarat selesai disimak | Tidak mengunci materi |
| **Soal materi (gerbang)** | `ujian_materi.gerbang = true` (otomatis `wajib`) | Materi itu terbuka dan selesai disimak | Harus lulus KKM agar materi berikutnya terbuka |

Satu ujian hanya boleh menjadi gerbang bagi **satu** materi. Satu materi boleh punya beberapa soal gerbang, dan **semuanya** harus lulus.

### C. Aturan Membuka Materi

Jalur bertingkat **opsional**, diatur per Kelas. Default `'bebas'`: semua materi yang sudah rilis langsung terbuka, dan `gerbang` diabaikan (syarat `wajib` tetap berlaku).

Pada `'bertingkat'`:
1. Urutan materi: `ORDER BY urutan ASC, created_at ASC, id ASC`, hanya materi `terbit`.
2. Sebuah materi **tuntas** bila selesai disimak (`progres_materi.selesai`) **dan** seluruh ujian gerbangnya sudah lulus. Materi tanpa soal cukup selesai disimak.
3. Materi ke-N terbuka bila seluruh materi sebelumnya tuntas. Materi yang `jadwal_rilis`-nya belum tiba tetap menahan materi sesudahnya.
4. **Lulus** = ada `percobaan_ujian` milik peserta dengan `lulus = true` dan `status IN ('selesai', 'auto_submit_waktu')`. Percobaan `dianulir` dan `auto_submit_pelanggaran` tidak dihitung. KKM memakai `ujian.nilai_kelulusan` yang sudah ada.

### D. Kasus Tepi (Wajib Ditangani)

- **Jatah percobaan:** `maks_percobaan` bawaan aplikasi adalah 1, sehingga sekali gagal peserta terkunci selamanya. Saat ujian dijadikan gerbang, form admin mengisi `maks_percobaan = NULL` (tak terbatas). Jika admin membatasinya, tampilkan peringatan; peserta yang jatahnya habis melihat pesan "Hubungi pengajar". Anulir mengembalikan jatah (percobaan `dianulir` tidak dihitung di `/api/ujian/mulai`).
- **Menghafal kunci:** dengan percobaan berulang, pembahasan `'langsung'` membocorkan jawaban. Default soal gerbang `tampilkan_pembahasan = 'tidak_pernah'`; admin boleh mengubahnya.
- **Coba-coba sampai lulus:** setelah gagal ada jeda `ujian_materi.jeda_ulang_menit` (bawaan 30, 0–1440), ditegakkan `/api/ujian/mulai` dari waktu percobaan terakhir yang tidak dianulir; peserta melihat hitung mundur. Acak soal dan pilihan dinyalakan, dan admin diperingatkan bila bank soal kurang dari 2× `jumlah_soal_tampil`.
- **Status ujian gerbang:** `draf`/`arsip` diabaikan (tidak mengunci). `ditutup` atau jadwal yang sudah lewat tetap mengunci bagi yang belum lulus, jadi admin diberi peringatan sebelum menutup ujian gerbang.
- **Perubahan kurikulum:** materi yang sudah pernah dibuka peserta (ada baris `progres_materi`) tetap terbuka walau admin menyisipkan materi baru, mengubah urutan, atau menambah gerbang. Menaikkan KKM tidak membatalkan `lulus` yang sudah tercatat.
- **Ganti mode** `bertingkat` → `bebas` membuka semuanya seketika, tanpa migrasi data.

### E0. Di Mana Soal Materi (Gerbang) Muncul

| Tempat | Tampil? |
|---|---|
| Halaman materi terkait | Ya |
| **Papan peringkat** (daftar ujian dan skor) | **Ya**, ujian Kelas tertutup hanya untuk anggotanya |
| Riwayat dan sertifikat peserta | Ya |
| Katalog `/ujian` dan landing page | Tidak |
| Push "ujian terbit" dan pengingat harian | Tidak |
| Pratinjau tamu dan gambar OG | Tanpa soal |

Ujian bebas dan berprasyarat (mis. ujian akhir) tetap tampil seperti biasa.

### E. Penegakan di Server

Status terbuka/terkunci **dihitung saat diminta**, tidak disimpan, oleh satu fungsi murni di `src/lib/jalur-belajar.ts` (dengan unit test). Fungsi ini dipakai oleh `/materi`, `/materi/[id]`, `POST /api/materi/progres`, `GET /api/materi/[id]/pdf`, halaman persiapan ujian, dan `POST /api/ujian/mulai`. Ujian yang materinya masih terkunci ditolak `403` dengan daftar yang harus diselesaikan dulu. Percobaan yang sudah `berlangsung` boleh dilanjutkan.

### F. Tampilan
- **Peserta:** daftar Kelas dengan persentase tuntas; tiap materi berstatus Terkunci 🔒 / Belum disimak / Kerjakan soal / Belum lulus (nilai terakhir, KKM, tombol ulangi) / Tuntas ✅.
- **Admin:** saklar "Jalur bertingkat" per Kelas, urutan materi, dan pilihan "Soal materi ini" per materi.

---

## 2B. Konten Kelas: Video, Transkrip & Mode Hemat

### A. Kelas Bebas Dibuat Admin
Tidak ada daftar mata pelajaran bawaan. Admin bebas membuat, menamai, mengurutkan, dan mengarsipkan Kelas apa pun (Aqidah, Akhlak, Fiqih, dan seterusnya).

### B. Tiga Cara Menyimak Satu Materi

| Cara | Sumber | Keterangan |
|---|---|---|
| **Video** | YouTube Embed | Cara utama. |
| **Transkrip** | Teks yang ditempel admin (`materi.transkrip`) | Opsional. |
| **Mode hemat (audio saja)** | File MP3/M4A yang diunggah admin (`materi.audio_path`) | Opsional. Tombolnya hanya muncul bila file ada. |

- **Audio tidak boleh diambil dari YouTube.** Ketentuan YouTube API melarang memisahkan audio dari video dan menyembunyikan pemutarnya. Menutup video dengan CSS juga tidak menghemat kuota, karena video tetap diunduh. Karena itu audio diunggah terpisah dari rekaman asli milik penyelenggara.
- Audio harus berasal dari rekaman yang sama dengan videonya, agar `bab_json`, catatan, dan `timestamp_detik` tetap cocok. Selisih durasi lebih dari 2 detik ditolak saat unggah.
- **Durasi tidak diketik manual.** Form admin mengambilnya dari pemutar YouTube (`getDuration()`) atau metadata file audio; bila tidak terbaca, materi tidak bisa diterbitkan.
- Saat mode hemat aktif, iframe YouTube **tidak dimuat sama sekali**. Pilihan peserta diingat di perangkat, dan posisi putar berpindah mulus antara video dan audio.
- Progres audio dihitung sama dengan video (RPC dan ambang yang sama).
- Ukuran yang disarankan: mono 32–64 kbps (sekitar 14–29 MB per jam), maksimal 50 MB per file. Kuota penyimpanan dan transfer Supabase ikut terpakai, jadi cek batas paket yang dipakai.

### C. Transkrip
- Teks polos, dirender tanpa HTML. Baris berawalan `[mm:ss]` menjadi tautan lompat ke menit tersebut.
- Sumbernya diisi manual, mis. disalin dari YouTube Studio milik kanal sendiri lalu dirapikan.
- Ikut dihapus dari payload bila materi terkunci atau belum rilis.

---

## 2C. Wajib Menyimak

Sistem tidak bisa membuktikan peserta benar-benar memperhatikan. Yang bisa dipaksa: materi diputar penuh secara berurutan, lalu pemahamannya diuji.

| Aturan | Perilaku |
|---|---|
| **Tidak bisa lompat ke depan** | Selama materi belum selesai, **geseran** melewati posisi terjauh di perangkat dikembalikan. Pemutaran biasa tidak pernah ditarik mundur. Mundur bebas. |
| **Progres = posisi terjauh** | Mengulang bagian yang sama tidak menambah persentase. Dihitung server. |
| **Kecepatan maksimal 1,5×** | Kecepatan lebih tinggi diturunkan otomatis. |
| **Ambang selesai 90%** | Bawaan; admin bisa mengubah per materi (50–100%). |
| **Jeda saat layar ditinggal** | Video berhenti saat tab disembunyikan. Tidak berlaku untuk mode hemat audio, yang memang untuk didengar di latar. |
| **Cek kehadiran** (opsional per Kelas) | Khusus video: tiap `cek_hadir_menit` muncul tombol "Saya masih menyimak"; pemutaran berhenti sampai ditekan. |
| **Soal materi** | Penjaga utama pemahaman: gerbang lulus KKM (Bagian 2A). |

### Sinyal Lemah & Layar Terkunci
- Pemutar menyimpan posisi terjauh di perangkat dan mengirim heartbeat tiap 15 detik. Bila gagal (sinyal putus, atau browser menidurkan skrip saat layar terkunci), posisi dikirim menyusul begitu bisa.
- Server mengakui jarak maju sampai 1,7× waktu nyata sejak heartbeat terakhir yang diterima, sehingga satu kiriman susulan cukup untuk mengejar.
- **Konsekuensi yang diterima:** orang yang sengaja membuka sesi lalu menunggu tanpa mendengar bisa mengklaim progres, tetapi tetap harus menunggu minimal durasi ÷ 1,7. Penjaga pemahaman tetap soal materi.

Setelah materi selesai, semua pembatasan dicabut agar bisa diulang dengan bebas. Untuk materi teks, baris progres dicatat saat materi dibuka (agar tidak terkunci lagi), dan tombol *"Tandai Selesai"* aktif setelah peserta menggulir sampai akhir.

---

## 2D. Tanya Ustadz & Catatan di Halaman Materi

### A. Tanya Ustadz per Materi
Memakai fitur *Tanya Ustadz* yang sudah ada (`pesan_peserta`, `/admin/pesan`, balasan, dan Web Push dua arah).

- **Saklar per materi:** *"Izinkan Tanya Ustadz"* di form materi, **bawaan aktif** untuk materi baru. Saklar ini berdiri sendiri, terpisah dari `pengaturan_situs.tanya_ustadz_aktif` yang mengatur tombol umum. Bila saklar materi aktif, tombol melayang *Tanya Ustadz* disembunyikan di halaman materi itu; bila mati, tombol melayang tampil mengikuti pengaturan umum.
- **Peserta:** tombol *"Tanya Ustadz di menit 12:34"*. Posisi diambil saat tombol ditekan dan pemutar dijeda. Penanda menit boleh dilepas (pertanyaan umum tentang materi). Maksimal 1.000 karakter, boleh anonim, dengan batas 5 pertanyaan per 10 menit yang sama dengan sekarang.
- Di bawahnya daftar pertanyaan **milik sendiri** untuk materi itu beserta jawabannya.
- **Ustadz/admin:** pesan tampil sebagai `Judul materi • 12:34`. Menitnya membuka **pop-up pemutar di `/admin/pesan`**, tanpa pindah halaman:
  - Video mulai 15 detik sebelum menit yang ditandai agar konteksnya terdengar, dengan tombol *"Ulangi dari 12:34"*. Staf bebas menggeser dan mengatur kecepatan.
  - **Pertanyaan dan kotak balasan ada di pop-up yang sama**, sehingga ustadz bisa menjawab sambil menonton. Draf balasan tidak hilang saat pop-up ditutup.
  - Bila materi punya transkrip, tampilkan potongan di sekitar menit itu.
  - Materi audio memakai pemutar audio (`/api/materi/[id]/audio`). Pertanyaan tanpa penanda menit tidak menampilkan tombol menit.
  - Menutup pop-up menghentikan pemutaran. Di HP, pop-up penuh layar dengan video di atas.
  - Bila video tidak bisa diputar (privat atau dihapus), tampilkan pesannya; pertanyaan tetap bisa dibalas. Bila materinya sudah dihapus, tampilkan `judul_materi_snapshot` saja.
  - Tautan *"Buka halaman materi"* (`/materi/[id]?t=754`) tetap tersedia.
- **Privasi:** pertanyaan hanya terlihat oleh penanya dan staf. Bukan forum.
- **Server:** `POST /api/ujian/pesan` (`sumber = 'tanya_ustadz'`) menerima `materi_id` dan `timestamp_detik`, lalu memeriksa materi terbit, saklar aktif, serta akses kelas dan kunci jalur peserta. `judul_materi_snapshot` diisi server.

### B. Catatan (Gaya Notes, Penanda Menit Opsional)
Satu jenis catatan saja, selalu aktif.

- **Catatan baru** membuka editor WYSIWYG (tebal, subjudul, daftar, teks Arab). Baris pertama menjadi judul di daftar.
- **Penanda menit di dalam tulisan, opsional:** tombol *"Tandai menit 12:34"* menyisipkan penanda **di posisi kursor**. Satu catatan boleh berisi banyak penanda atau tidak sama sekali. Penanda bisa diklik untuk melompat (tetap tunduk pada aturan wajib menyimak) dan dihapus seperti teks biasa.
- **Penyimpanan penanda:** teks `[▶ 12:34]` di dalam `isi`. Tanda `▶` membedakannya dari rujukan ayat seperti `[12:34]`. Kolom `detik` diisi penanda pertama dan hanya dipakai untuk mengurutkan.
- **Urutan:** catatan bermenit menurut penanda pertamanya, lalu catatan tanpa menit menurut waktu dibuat. Daftar menampilkan menit pertama dan jumlah sisanya (`▶ 03:50 +2`).
- **Simpan otomatis** beberapa detik setelah berhenti mengetik, dengan status *"Menyimpan…"*, *"Tersimpan"*, atau *"Gagal, coba lagi"*. Catatan kosong tidak disimpan. Peringatkan bila halaman ditutup saat belum tersimpan.
- Video tidak dijeda saat mengetik; sediakan tombol jeda di dekat editor. Di HP, editor berada di bawah video.
- **Privasi:** hanya pemiliknya yang dapat membaca lewat aplikasi.
- **Server:** HTML wajib melewati `sanitize-html`. Batas 20.000 karakter HTML per catatan, kuota 50 per materi tetap berlaku.

### C. Migrasi `supabase/migrations/0015_tanya_catatan_materi.sql`
Migrasi `0014` sudah dipakai, jadi perubahan masuk ke berkas baru. Kolom `materi_id`, `timestamp_detik`, dan `judul_materi_snapshot` pada `pesan_peserta` **sudah ada** di `0014`.

1. `materi`: tambah `tanya_ustadz_aktif boolean NOT NULL DEFAULT false`.
2. `catatan_materi`: `detik` boleh `NULL` dan tanpa nilai bawaan.
3. `catatan_materi`: tambah `format text NOT NULL DEFAULT 'teks' CHECK (format IN ('teks','html'))`. Catatan lama tetap teks biasa (ditampilkan tanpa dirender sebagai HTML); menyimpannya lewat editor mengubahnya menjadi `html`.
4. Ganti constraint `catatan_materi_isi_valid_check`: catatan maksimal 20.000 karakter, aturan `bookmark` tidak berubah.
5. Jalankan `node scripts/gabung-sql.mjs` agar SQL instalasi ikut diperbarui.

Menit pada catatan lama tampil sebagai penanda di awal tulisan saat dibuka. Bookmark lama tampil sebagai catatan singkat bermenit.

### D. Kriteria Penerimaan
- Saklar mati: tombol tidak tampil dan server menolak kiriman langsung.
- Pertanyaan menampilkan materi dan menit yang benar; pop-up memutar bagian tersebut dan balasan terkirim tanpa meninggalkan `/admin/pesan`.
- Peserta lain tidak bisa membaca pertanyaan atau catatan orang lain, termasuk lewat ID langsung.
- Catatan bisa dibuat tanpa menit atau dengan beberapa penanda di tengah paragraf; semuanya tetap ada setelah halaman dimuat ulang.
- Catatan lama yang berisi `<script>` tampil sebagai teks, dan HTML berbahaya pada catatan baru dibuang server.
- Koneksi putus saat mengetik: status gagal terlihat dan isi tidak hilang dari editor.

---

## 3. Arsitektur Keamanan, Privasi & Aturan Server

### A. Isolasi Kelas Tertutup di 11 Jalur Sistem
1. **Aturan Status Kelas & Konsistensi Database:**
   - Jika sebuah Kelas berstatus **`draf` atau `arsip`** (`kelas.status !== 'terbit'`), maka seluruh materi di dalamnya, seluruh ujian yang terikat padanya (`ujian.kelas_id`), dan proses `POST /api/materi/gabung` **otomatis tertutup** bagi peserta (hanya dapat dilihat staf).
   - Trigger PostgreSQL `validasi_konsistensi_kelas_ujian_materi()` menjamin setiap baris `ujian_materi` hanya menghubungkan `ujian` dan `materi` dengan `kelas_id` yang sama dan tidak `NULL`.
2. **Helper Terpusat `src/lib/akses-kelas.ts` Wajib Dipakai di Jalur Berikut:**
   1. **Landing Page Publik (`src/app/page.tsx`):** Hanya menampilkan ujian `terbit` dengan `kelas_id IS NULL` atau ujian milik Kelas `publik` yang terbit. Soal gerbang tidak ditampilkan (Bagian 2A.E0).
   2. **Katalog Ujian Peserta (`src/app/ujian/page.tsx`):** Menyembunyikan ujian yang Kelasnya non-terbit atau Kelas `tertutup` bagi non-anggota.
   3. **Layar & Pratinjau Tamu Ujian (`src/app/ujian/[id]/page.tsx`):**
      - Jika ujian terikat Kelas `tertutup` atau Kelas non-terbit: `generateMetadata` hanya menampilkan judul generik *"Ujian Kelas Tertutup — {namaSitus}"*, dan blok tamu (`!sesi`) **dilarang meng-query `soal` pertama maupun merender `<PratinjauUjianTamu />`** (langsung arahkan ke `/login?lanjut=...`).
      - Jika sudah login namun bukan anggota Kelas `tertutup`, arahkan ke `/materi` dengan pesan butuh gabung kelas.
   4. **Generator Gambar OG Ujian (`src/app/ujian/[id]/opengraph-image.tsx`):** Wajib memeriksa `ujian.status === 'terbit'` serta status/akses Kelas (saat ini status tidak dicek sama sekali, sehingga soal ujian draf pun bisa terlihat). Untuk ujian non-terbit atau milik Kelas `tertutup`/non-terbit, **jangan query tabel `soal`** — render kartu poster generik terkunci tanpa teks pertanyaan maupun opsi A–D.
   5. **Ruang Persiapan Ujian (`src/app/ujian/[id]/persiapan/page.tsx`):** Wajib mengecek `ujian.status === 'terbit'` (kecuali staf), `kelas.status === 'terbit'`, **dan** keanggotaan kelas sebelum merender detail ujian.
   6. **Mulai Sesi Ujian (`POST /api/ujian/mulai`):** Menolak jika Kelas non-terbit (`403`), menolak non-anggota Kelas `tertutup` (`403`), dan menolak peserta yang belum memenuhi syarat Bagian 2A (materi `wajib` belum selesai, atau materinya masih terkunci di jalur bertingkat) dengan `403` + daftar yang harus diselesaikan.
   7. **Halaman Hasil & Sertifikat (`src/app/ujian/[id]/hasil/page.tsx`):** Pemilik `percobaan_ujian` yang sah tetap diizinkan membuka halaman hasil untuk melihat nilai & mengunduh Sertifikat miliknya meskipun telah dikeluarkan dari `anggota_kelas`; namun bila ia bukan lagi anggota aktif Kelas `tertutup`, server memaksa `bolehTampilPembahasan = false` (butir soal, kunci, pembahasan, dan tombol remedial disembunyikan).
   8. **Papan Peringkat SSR & API (`src/app/leaderboard/page.tsx` DAN `src/app/api/leaderboard/route.ts`):** **Kedua file** wajib menyaring daftar dropdown ujian & perhitungan skor agar ujian Kelas `tertutup` hanya muncul bagi anggota kelas tersebut (dan tidak pernah bocor di HTML awal maupun ke publik anonim).
   9. **Push Terbit Ujian (`PATCH /api/admin/ujian`) & Broadcast Manual (`POST /api/admin/push`):** Untuk ujian milik Kelas `tertutup` (termasuk target `"belum_mengerjakan"` dan `"belum_lulus"` di `/admin/notifikasi`), himpunan kandidat penerima wajib dibatasi pada `anggota_kelas`.
   10. **Cron Pengingat Harian 08:00 WIB & Pembahasan (`src/lib/notif-otomatis.ts`):** Untuk ujian milik Kelas `tertutup`, pengingat hanya dikirim ke `anggota_kelas` yang belum mengerjakan (dengan syarat Kelas berstatus `terbit`).
   11. **API Supabase Langsung (RLS):** Kebijakan `"Ujian: peserta baca ujian terbit"` (`supabase/schema.sql`) mengizinkan pemegang anon key membaca semua ujian terbit tanpa lewat aplikasi. Migrasi `0014` menggantinya menjadi `status = 'terbit' AND kelas_id IS NULL`. Aplikasi membaca ujian peserta lewat `service_role`, jadi tidak terdampak.

### B. Matriks Peran & Perlindungan PII Peserta (Solusi P9 & Q1)
- `src/middleware.ts` menambahkan `"/materi"` ke `RUTE_TERLINDUNGI` dan mengizinkan `editor_soal` mengakses `/admin/materi`.
- **Pemisahan Wewenang Staf di `/admin/materi` (Konsisten dengan `/admin/pengguna`):**
  - **`admin` & `editor_soal`:** Membuat/mengedit Materi, mengatur daftar Bab, menulis Ringkasan HTML, mengunggah PDF dan audio, menyalin Kode Gabung/link undangan, dan melihat Pratinjau Materi.
  - **`demo_admin`:** Hanya baca. Sandinya publik (`src/lib/auth.ts`), jadi server **tidak pernah mengirim** `kode_gabung` maupun nama/email anggota ke peran ini, dan semua mutasi ditolak. Jangan memakai `bolehBacaAdmin`/`bolehBacaStaf` untuk dua data tersebut.
  - **Khusus `admin`:** Membuat dan mengatur Kelas (termasuk jalur bertingkat, cek kehadiran, dan Kode Gabung), melihat daftar anggota kelas (yang memuat nama/email peserta), menambah/mengeluarkan anggota `anggota_kelas` secara manual, serta menghapus permanen Kelas kosong. Ini mencegah kebocoran PII seluruh peserta ke akun `editor_soal`.

### C. Penyaringan Payload Materi Terkunci (Solusi B5 & M1)
- Urutan dan aturan kunci mengikuti Bagian 2A.C.
- Untuk materi `draf`/`arsip`, belum mencapai `jadwal_rilis`, atau terkunci di jalur bertingkat, server **menghapus total (`omit`)** `youtube_video_id`, `audio_path`, `transkrip`, `ringkasan_html`, `bab_json`, dan indikator PDF dari payload JSON/RSC.
- `kode_gabung` tidak pernah dikirim dalam respons peserta.

### D. Gabung Kelas Aman Tanpa Mutasi `GET` & Rate-Limit DB (Solusi C6, N4, E5.1)
- `kode_gabung` sepanjang **8 karakter** dari alfabet non-ambigu (`ABCDEFGHJKLMNPQRSTUVWXYZ23456789`), wajib `NULL` saat `mode_akses = 'publik'`.
- **Aturan Tautan Undangan `/materi?kode=XXXXXX`:** Permintaan `GET /materi?kode=XXXXXX` **dilarang melakukan mutasi database** (agar aman dari prefetch browser & tidak menghabiskan kuota gagal saat refresh). Parameter `?kode=` hanya membuka **Modal Konfirmasi Gabung Kelas** dengan input kode terisi otomatis; proses gabung hanya dieksekusi saat peserta menekan tombol konfirmasi (`POST /api/materi/gabung`).
- `POST /api/materi/gabung` menolak jika `kelas.status !== 'terbit'`, dan memeriksa `log_percobaan_gabung`: bila `peserta_id` gagal `>= 5 kali` dalam `15 menit`, langsung tolak HTTP `429`.

### E. Rantai Redirect `?lanjut=` Utuh & Bebas Race Navigation (Solusi C5, D5, N6, E5.2)
Kondisi saat ini: `?lanjut=` sudah dikirim oleh middleware, tetapi belum dibaca oleh halaman login maupun profil.

1. `src/middleware.ts`:
   - Redirect ke `/login` (dua tempat): set `lanjut = pathname + search`.
   - Redirect ke `/profil` bagi user login yang `profil_lengkap = false`: arahkan ke `/profil?lengkapi=1&lanjut=${encodeURIComponent(pathname + search)}`.
2. `src/app/ujian/[id]/page.tsx` (`redirect('/profil?lengkapi=1')`): Ubah redirect manual profil belum lengkap agar ikut menyertakan `&lanjut=${encodeURIComponent(`/ujian/${ujian.id}`)}`.
3. `validasiPathLanjut(raw, peran)`: tolak bila `raw` tidak diawali `/`, atau memuat `\` atau karakter kontrol (tab, baris baru). Lalu urai dengan `new URL(raw, origin)` dan terima hanya bila `origin`-nya sama dengan situs; yang dipakai adalah `pathname + search` hasil urai (`/\evil.example` lolos pemeriksaan awalan saja). Tolak juga `/login`, `/profil?lengkapi=1`, dan `/admin/*` untuk `peserta`.
4. `src/app/login/page.tsx` & `src/app/profil/page.tsx`: Membaca `searchParams.lanjut` di Server Component dan meneruskannya sebagai prop `lanjutAwal` ke `<LoginForm />` serta `<ProfilForm />` (nol `useSearchParams()` CSR bailout).
5. `ProfilForm.tsx`: Saat `wajibLengkapi` selesai disimpan, langsung navigasi menggunakan `window.location.assign(tujuan)` (tanpa memanggil `router.refresh()` bersamaan dengan `router.push()` yang memicu balapan RSC di Next.js 15).

### F. Progres Simak Atomik, `SECURITY INVOKER` & Margin Proporsional (Solusi B2, C4, D1, D4, N3, E3.2)
- `POST /api/materi/progres` menerima `application/json` maupun `text/plain` JSON (`sendBeacon`), mengabaikan pencatatan bila `peran !== 'peserta'` atau `?pratinjau=1`, dan memvalidasi hak akses peserta atas materi (termasuk kunci jalur bertingkat) sebelum memanggil RPC.
- Fungsi SQL `public.catat_progres_materi(...)` berjalan sebagai **`SECURITY INVOKER`**:
  - Mulai sesi (`p_delta_tonton <= 0`, hanya saat pemutaran dimulai): `detak_tonton_terakhir = now()`, sehingga waktu menganggur sebelumnya tidak bisa diklaim. Klien mengirim dulu posisi yang tertunda sebelum memulai sesi baru. Jeda dan tutup halaman memakai heartbeat biasa.
  - `detik_ditonton` = **posisi terjauh yang sah**. Ia hanya maju ke `p_posisi_detik`, paling banyak sejauh `batas` per heartbeat (lompatan dan putar ulang tidak menambah progres). `p_delta_tonton` hanya menandai sedang memutar.
  - Heartbeat tonton (`p_delta_tonton > 0`):
    - Jika `detak_tonton_terakhir IS NULL`: plafon maksimal **`5 detik`** (menutup *First-Heartbeat Exploit*) dan set `detak_tonton_terakhir = now()`.
    - Jika `selisih_detik < 3`: `delta_sah = 0` (abaikan ping terlalu rapat tanpa mereset `detak_tonton_terakhir`).
    - Jika `selisih_detik >= 3`: **`batas = CEIL(selisih_detik * 1.7)`** (margin proporsional tanpa bonus per request dan tanpa plafon, agar kiriman susulan diterima), lalu perbarui `detak_tonton_terakhir = now()`.
  - Materi `video`/`audio` hanya selesai saat `persen_simak >= ambang_selesai_persen`; tombol manual *"Tandai Selesai"* hanya untuk `jenis_media = 'teks'`.

### G. Storage Privat `materi-aset` & Anti Reference Hijacking (Solusi B4, C3, N1, N2, E4)
- Bucket `materi-aset` dikunci di level PostgreSQL `storage.buckets`: `public = false`, `file_size_limit = 52428800` (50 MB), `allowed_mime_types = ARRAY['application/pdf', 'audio/mpeg', 'audio/mp4', 'audio/x-m4a']`. Batas 10 MB untuk PDF diperiksa di server.
- `materi.audio_path` wajib `UNIQUE` dan berpola `^audio/<uuid>\.(mp3|m4a)$`; server memeriksa tanda berkas MP3/M4A. Akses lewat `GET /api/materi/[id]/audio` dengan pemeriksaan yang sama seperti PDF, lalu signed URL berumur **3 jam** agar pemutaran panjang dan geser posisi tidak terputus.
- Kolom `materi.lampiran_pdf_path` wajib **`UNIQUE`** dan dijaga constraint regex `^pdf/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$` (mencegah dua materi menunjuk objek Storage yang sama sehingga hapus Materi B tidak pernah bisa menghapus PDF Materi A).
- Saat simpan materi, server memverifikasi ukuran `<= 10 MB` dan magic bytes **`%PDF-`**.
- Akses baca peserta menggunakan **`GET /api/materi/[id]/pdf`** → verifikasi sesi + keanggotaan kelas + status rilis → redirect `302` (`Cache-Control: no-store`) ke `createSignedUrl(..., 120)` berumur **2 menit**.

### H. Sanitasi HTML, Pemutar YouTube Client-Origin, Kuota Catatan & Cron Efisien (Solusi E3.1, E6, Q2–Q4)
- **Sanitasi `ringkasan_html`:** Memakai `sanitize-html` (+ `@types/sanitize-html`), sekaligus menggantikan sanitasi regex di `src/lib/sanitasi-html.ts` agar hanya ada satu pembersih HTML, dengan `allowedTags` Tiptap, `allowedAttributes: { '*': ['dir', 'style'], a: ['href', 'target', 'rel'] }`, `allowedSchemes: ['http', 'https']` (tautan relatif tetap boleh, `//` ditolak), dan `allowedStyles` ketat:
  - `color`: `[/^#[0-9a-fA-F]{3,6}$/, /^rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)$/]`
  - `'text-align'`: `[/^(left|right|center|justify)$/]`
- **YouTube IFrame & Remedial Clamp:** Parameter `origin` wajib diambil dari `window.location.origin` di browser saat mount (aman di preview URL Vercel). Lompatan remedial `?t=<detik>` di-clamp `Math.min(t, Math.max(0, durasi - 3))`.
- **Kuota 50 Catatan Atomik:** Trigger `cek_kuota_catatan_materi()` menggunakan **`pg_advisory_xact_lock(hashtextextended(NEW.peserta_id::text || ':' || NEW.materi_id::text, 0))`** (bukan `FOR SHARE`) sehingga 100% kebal spam paralel per peserta tanpa mengunci peserta lain.
- **Cron Harian Anti-Timeout (`/api/cron/notifikasi`):** Wajib menyertakan `export const maxDuration = 60;`, menggabungkan query `percobaan_ujian` dengan batch `.in('ujian_id', ids)` (bebas N+1), menghapus `log_percobaan_gabung` > 7 hari, dan membatasi sapu bersih file yatim `materi-aset` (> 24 jam) maksimal 50 objek per eksekusi.
- **Perbaikan Prasyarat Installer Repo (Fase 0):** Perbaiki `scripts/gabung-sql.mjs:63-64` dari `(version, description) ... ON CONFLICT (version)` menjadi `(versi, deskripsi) ... ON CONFLICT (versi)` agar `SQL_INSTALASI_LENGKAP` tidak gagal pada instalasi baru `/install`.

---

## 4. Rancangan Skema Database Final (`supabase/migrations/0014_modul_materi.sql`)

```sql
-- Tambah modul materi, kelas tertutup, jalur bertingkat, progres atomik anti-fraud, catatan, dan isolasi ujian_materi

-- 1. Kelas
CREATE TABLE IF NOT EXISTS public.kelas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  judul text NOT NULL CHECK (char_length(trim(judul)) BETWEEN 1 AND 200),
  deskripsi text,
  sampul_url text,
  urutan integer NOT NULL DEFAULT 0,
  mode_akses text NOT NULL DEFAULT 'publik' CHECK (mode_akses IN ('publik', 'tertutup')),
  kode_gabung text UNIQUE CHECK (kode_gabung IS NULL OR kode_gabung ~ '^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$'),
  mode_alur text NOT NULL DEFAULT 'bebas' CHECK (mode_alur IN ('bebas', 'bertingkat')),
  cek_hadir_menit integer CHECK (cek_hadir_menit IS NULL OR cek_hadir_menit BETWEEN 3 AND 60),
  status text NOT NULL DEFAULT 'draf' CHECK (status IN ('draf', 'terbit', 'arsip')),
  dibuat_oleh uuid REFERENCES public.profil(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT kelas_kode_publik_null_check CHECK (mode_akses = 'tertutup' OR kode_gabung IS NULL)
);

-- 2. Anggota Kelas Tertutup & Log Anti Brute-Force
CREATE TABLE IF NOT EXISTS public.anggota_kelas (
  kelas_id uuid NOT NULL REFERENCES public.kelas(id) ON DELETE CASCADE,
  peserta_id uuid NOT NULL REFERENCES public.profil(id) ON DELETE CASCADE,
  sumber text NOT NULL DEFAULT 'kode' CHECK (sumber IN ('kode', 'admin')),
  bergabung_pada timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (kelas_id, peserta_id)
);

CREATE TABLE IF NOT EXISTS public.log_percobaan_gabung (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  peserta_id uuid NOT NULL REFERENCES public.profil(id) ON DELETE CASCADE,
  berhasil boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Materi (kelas_id NOT NULL RESTRICT + lampiran_pdf_path UNIQUE & tervalidasi regex UUID)
CREATE TABLE IF NOT EXISTS public.materi (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kelas_id uuid NOT NULL REFERENCES public.kelas(id) ON DELETE RESTRICT,
  judul text NOT NULL CHECK (char_length(trim(judul)) BETWEEN 1 AND 200),
  urutan integer NOT NULL DEFAULT 0,
  jenis_media text NOT NULL DEFAULT 'video' CHECK (jenis_media IN ('video', 'audio', 'teks')),
  youtube_video_id text CHECK (youtube_video_id IS NULL OR youtube_video_id ~ '^[A-Za-z0-9_-]{11}$'),
  audio_path text UNIQUE CHECK (
    audio_path IS NULL OR
    audio_path ~ '^audio/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(mp3|m4a)$'
  ),
  transkrip text CHECK (transkrip IS NULL OR char_length(transkrip) <= 200000),
  durasi_detik integer CHECK (durasi_detik IS NULL OR durasi_detik >= 1),
  ambang_selesai_persen integer NOT NULL DEFAULT 90 CHECK (ambang_selesai_persen BETWEEN 50 AND 100),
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
    (jenis_media = 'audio' AND audio_path IS NOT NULL AND durasi_detik IS NOT NULL) OR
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

-- 6. Relasi Ujian <-> Kelas & Materi + Trigger Konsistensi Kelas
ALTER TABLE public.ujian
  ADD COLUMN IF NOT EXISTS kelas_id uuid REFERENCES public.kelas(id) ON DELETE RESTRICT;

CREATE TABLE IF NOT EXISTS public.ujian_materi (
  ujian_id uuid NOT NULL REFERENCES public.ujian(id) ON DELETE CASCADE,
  materi_id uuid NOT NULL REFERENCES public.materi(id) ON DELETE RESTRICT,
  wajib boolean NOT NULL DEFAULT false,
  gerbang boolean NOT NULL DEFAULT false,
  jeda_ulang_menit integer NOT NULL DEFAULT 30 CHECK (jeda_ulang_menit BETWEEN 0 AND 1440),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (ujian_id, materi_id),
  CONSTRAINT ujian_materi_gerbang_wajib_check CHECK (NOT gerbang OR wajib)
);

-- Satu ujian hanya boleh menjadi gerbang bagi satu materi
CREATE UNIQUE INDEX IF NOT EXISTS uq_ujian_materi_gerbang
  ON public.ujian_materi (ujian_id) WHERE gerbang;

-- Tutup pembacaan langsung ujian milik Kelas lewat anon key (jalur 11)
DROP POLICY IF EXISTS "Ujian: peserta baca ujian terbit" ON public.ujian;
CREATE POLICY "Ujian: peserta baca ujian terbit"
  ON public.ujian FOR SELECT
  USING (status = 'terbit' AND kelas_id IS NULL);

CREATE OR REPLACE FUNCTION public.validasi_konsistensi_kelas_ujian_materi()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_kelas_ujian uuid;
  v_kelas uuid;
BEGIN
  IF TG_TABLE_NAME = 'ujian_materi' THEN
    SELECT kelas_id INTO v_kelas_ujian FROM public.ujian WHERE id = NEW.ujian_id;
    SELECT kelas_id INTO v_kelas FROM public.materi WHERE id = NEW.materi_id;
    IF v_kelas_ujian IS NULL OR v_kelas_ujian IS DISTINCT FROM v_kelas THEN
      RAISE EXCEPTION 'Ujian dan materi yang dihubungkan wajib berada dalam Kelas yang sama.';
    END IF;
    RETURN NEW;
  ELSIF TG_TABLE_NAME = 'ujian' THEN
    IF NEW.kelas_id IS DISTINCT FROM OLD.kelas_id THEN
      IF EXISTS (
        SELECT 1
          FROM public.ujian_materi um
          JOIN public.materi m ON m.id = um.materi_id
         WHERE um.ujian_id = NEW.id
           AND (NEW.kelas_id IS NULL OR m.kelas_id IS DISTINCT FROM NEW.kelas_id)
      ) THEN
        RAISE EXCEPTION 'Lepaskan tautan materi pada ujian ini terlebih dahulu sebelum mengubah Kelas.';
      END IF;
    END IF;
    RETURN NEW;
  ELSIF TG_TABLE_NAME = 'materi' THEN
    IF NEW.kelas_id IS DISTINCT FROM OLD.kelas_id THEN
      IF EXISTS (SELECT 1 FROM public.ujian_materi WHERE materi_id = NEW.id) THEN
        RAISE EXCEPTION 'Materi yang sudah terhubung ke ujian tidak dapat dipindahkan ke Kelas lain.';
      END IF;
    END IF;
    RETURN NEW;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validasi_ujian_materi_kelas ON public.ujian_materi;
CREATE TRIGGER trg_validasi_ujian_materi_kelas
  BEFORE INSERT OR UPDATE ON public.ujian_materi
  FOR EACH ROW EXECUTE FUNCTION public.validasi_konsistensi_kelas_ujian_materi();

DROP TRIGGER IF EXISTS trg_validasi_ujian_ubah_kelas ON public.ujian;
CREATE TRIGGER trg_validasi_ujian_ubah_kelas
  BEFORE UPDATE OF kelas_id ON public.ujian
  FOR EACH ROW EXECUTE FUNCTION public.validasi_konsistensi_kelas_ujian_materi();

DROP TRIGGER IF EXISTS trg_validasi_materi_ubah_kelas ON public.materi;
CREATE TRIGGER trg_validasi_materi_ubah_kelas
  BEFORE UPDATE OF kelas_id ON public.materi
  FOR EACH ROW EXECUTE FUNCTION public.validasi_konsistensi_kelas_ujian_materi();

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

-- 8. Bucket Storage Privat Materi (Maks 50 MB, Hanya PDF & Audio di Level Bucket)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('materi-aset', 'materi-aset', false, 52428800, ARRAY['application/pdf', 'audio/mpeg', 'audio/mp4', 'audio/x-m4a'])
ON CONFLICT (id) DO UPDATE
  SET public = false,
      file_size_limit = 52428800,
      allowed_mime_types = ARRAY['application/pdf', 'audio/mpeg', 'audio/mp4', 'audio/x-m4a'];

-- 9. Fungsi RPC Atomik Pencatat Progres Materi (SECURITY INVOKER + Margin Proporsional 1.7x)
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
    -- Mulai sesi putar: waktu menganggur sebelumnya tidak bisa diklaim
    v_detak_baru := v_sekarang;
  ELSE
    IF v_lama.detak_tonton_terakhir IS NULL THEN
      -- Tanpa init sebelumnya: batasi ketat maks 5 detik (cegah first-heartbeat exploit)
      v_delta_sah := 5;
      v_detak_baru := v_sekarang;
    ELSE
      v_selisih := EXTRACT(EPOCH FROM (v_sekarang - v_lama.detak_tonton_terakhir));
      IF v_selisih < 3 THEN
        -- Abaikan ping terlalu rapat tanpa mereset detak terakhir
        v_delta_sah := 0;
      ELSE
        -- Margin proporsional 1.7x tanpa bonus per request; tanpa plafon agar kiriman susulan diterima
        v_batas := CEIL(v_selisih * 1.7)::integer;
        v_delta_sah := v_batas;  -- jarak maju maksimal yang sah
        v_detak_baru := v_sekarang;
      END IF;
    END IF;
  END IF;

  -- detik_ditonton = posisi terjauh yang sah: lompatan dan putar ulang tidak menambah progres
  v_ditonton_baru := LEAST(
    GREATEST(1, v_durasi),
    GREATEST(v_lama.detik_ditonton, LEAST(COALESCE(p_posisi_detik, 0), v_lama.detik_ditonton + v_delta_sah))
  );
  v_persen_baru := LEAST(100, ROUND((v_ditonton_baru::numeric / GREATEST(1, v_durasi)) * 100)::integer);
  v_selesai_baru := v_lama.selesai OR (v_persen_baru >= v_ambang);

  UPDATE public.progres_materi
     SET posisi_detik = LEAST(
           CASE WHEN v_selesai_baru THEN GREATEST(1, v_durasi) ELSE v_ditonton_baru END,
           GREATEST(0, COALESCE(p_posisi_detik, v_lama.posisi_detik))
         ),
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
CREATE INDEX IF NOT EXISTS idx_kelas_status_urutan ON public.kelas (status, urutan);
CREATE INDEX IF NOT EXISTS idx_anggota_kelas_peserta ON public.anggota_kelas (peserta_id, bergabung_pada DESC);
CREATE INDEX IF NOT EXISTS idx_log_gabung_peserta_waktu ON public.log_percobaan_gabung (peserta_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_materi_kelas_urutan ON public.materi (kelas_id, urutan, created_at);
CREATE INDEX IF NOT EXISTS idx_materi_status_rilis ON public.materi (status, jadwal_rilis);
CREATE INDEX IF NOT EXISTS idx_progres_materi_peserta ON public.progres_materi (peserta_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_catatan_materi_peserta ON public.catatan_materi (peserta_id, materi_id, detik);
CREATE INDEX IF NOT EXISTS idx_ujian_kelas ON public.ujian (kelas_id) WHERE kelas_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_ujian_materi_materi ON public.ujian_materi (materi_id);
CREATE INDEX IF NOT EXISTS idx_soal_materi ON public.soal (materi_id) WHERE materi_id IS NOT NULL;

-- 11. Trigger updated_at
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['kelas', 'materi', 'progres_materi', 'catatan_materi']
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%s_updated_at ON public.%I;', t, t);
    EXECUTE format(
      'CREATE TRIGGER trg_%s_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      t, t
    );
  END LOOP;
END $$;

-- 12. RLS & Pencabutan Hak Akses (Wajib di paling bawah setelah semua tabel & fungsi dibuat)
ALTER TABLE public.kelas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.anggota_kelas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.log_percobaan_gabung ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.materi ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.progres_materi ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.catatan_materi ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ujian_materi ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
  public.kelas,
  public.anggota_kelas,
  public.log_percobaan_gabung,
  public.materi,
  public.progres_materi,
  public.catatan_materi,
  public.ujian_materi
FROM anon, authenticated;

GRANT ALL ON TABLE
  public.kelas,
  public.anggota_kelas,
  public.log_percobaan_gabung,
  public.materi,
  public.progres_materi,
  public.catatan_materi,
  public.ujian_materi
TO service_role;

REVOKE ALL ON FUNCTION public.catat_progres_materi(uuid, uuid, integer, integer, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cek_kuota_catatan_materi() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.validasi_konsistensi_kelas_ujian_materi() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.catat_progres_materi(uuid, uuid, integer, integer, boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.cek_kuota_catatan_materi() TO service_role;
GRANT EXECUTE ON FUNCTION public.validasi_konsistensi_kelas_ujian_materi() TO service_role;
```

---

## 5. Roadmap Bertahap & Kriteria Penerimaan

### Fase 0 — Perbaikan Bug yang Sudah Ada (Rilis Terpisah, Tidak Menunggu Modul)
- `scripts/gabung-sql.mjs:63-64`: `(version, description)` → `(versi, deskripsi)`, lalu bangkitkan ulang `install-sql.generated.ts`. Saat ini instalasi baru lewat `/install` diperkirakan gagal (hasil baca kode).
- `opengraph-image.tsx` ujian: jangan tampilkan soal untuk ujian non-terbit.

### Fase 1a — Core MVP, Kelas & Pemutar YouTube Aman
- Tulis `0014_modul_materi.sql` dan jalankan `node scripts/gabung-sql.mjs`.
- Perbaiki rantai `?lanjut=` utuh (`middleware.ts`, `ujian/[id]/page.tsx`, `login/page.tsx`, `LoginForm.tsx`, `auth/callback`, `profil/page.tsx`, dan `ProfilForm.tsx` dengan `window.location.assign`).
- Update `middleware.ts` (`/materi` terlindungi, `editor_soal` diizinkan ke `/admin/materi`), `AdminSidebar.tsx`, `AdminTopbar.tsx`, dan aktifkan menu **Materi Belajar** di `AppShellPeserta.tsx` (`pathname === "/materi" || pathname.startsWith("/materi/")`).
- CRUD Kelas (admin) & Materi di `/admin/materi` (konten oleh `admin` & `editor_soal`; kelola anggota manual `anggota_kelas` & hapus permanen Kelas kosong **khusus `admin`**).
- Halaman `/materi` & `/materi/[id]` (Modal Konfirmasi Gabung Kelas dari `?kode=` tanpa mutasi `GET`, `POST /api/materi/gabung` ber-rate-limit DB, YouTube Player API dengan `window.location.origin`, kecepatan maksimal 1,5×, auto-resume, RPC `catat_progres_materi` `SECURITY INVOKER` margin `1.7x`, isolasi staf, `sendBeacon`).
- Jalur bertingkat berdasarkan **selesai disimak** (`src/lib/jalur-belajar.ts`).
- **Wajib menyimak** (Bagian 2C): kunci lompat, batas 1,5×, jeda saat tab disembunyikan, cek kehadiran.
- Unit test fungsi murni via `node --test`.

### Fase 1b — Soal Materi, Gerbang KKM & Isolasi Jalur CBT
- Manajemen `ujian.kelas_id` & `ujian_materi` (`wajib`, `gerbang`) di `/admin/ujian` + perlindungan materi wajib aktif.
- **Gerbang lulus KKM** beserta seluruh kasus tepi Bagian 2A.D. Jeda ulang dan aturan tampil Bagian 2A.E0 termasuk di sini. **Fase 1a dan 1b dirilis bersama sebagai `v1.3.0`.**
- Penerapan `src/lib/akses-kelas.ts` di seluruh **11 jalur sistem** (termasuk memblokir query Soal #1 di `PratinjauUjianTamu` & `opengraph-image.tsx` serta menyaring SSR `leaderboard/page.tsx` + `api/leaderboard/route.ts`).
- Kartu Evaluasi di `/materi/[id]`, tombol *"Pelajari Materinya"* di `/ujian`, serta `soal.materi_id` + `timestamp_detik` & tombol remedial ter-clamp di `/ujian/[id]/hasil`.

### Fase 2 — Active Learning (Ringkasan, PDF Privat & Catatan)
- Editor Ringkasan HTML (Tiptap RTL) + sanitasi server-side `sanitize-html` dengan regex `allowedStyles` ketat.
- Upload PDF ke bucket privat `materi-aset` via Signed Upload URL + constraint `UNIQUE` regex UUID `lampiran_pdf_path` + verifikasi `%PDF-` + endpoint `GET /api/materi/[id]/pdf` (Signed Redirect 2 menit) + pembersihan file lama.
- **Transkrip** (Bagian 2B.C) dan **mode hemat audio**: unggah MP3/M4A, `GET /api/materi/[id]/audio`, saklar Video/Audio di pemutar.
- Catatan Pribadi & Bookmark Bertimestamp (`catatan_materi`, kuota 50/materi dengan `pg_advisory_xact_lock`, klik lompat ke menit). Bentuk catatan ini diperbarui oleh Bagian 2D.B (migrasi `0015`).

### Fase 3 — Tanya Ustadz Materi, Push Materi, Analitik
- *Tanya Ustadz* per materi dengan saklar, menit, dan `/admin/pesan` (Bagian 2D.A).
- Optimasi `/api/cron/notifikasi` (`maxDuration = 60`, batch query anti-N+1, sapu bersih `log_percobaan_gabung` > 7 hari & maks 50 file yatim `materi-aset` > 24 jam) + push otomatis rilis materi, target broadcast per Kelas, & pengingat *"Lanjutkan belajar"*.
- Analitik peserta belum menyimak + tombol *"Kirim Push ke yang Belum Menyimak"* + ekspor CSV/Excel.

---

## 6. Uji Regresi & Rilis (`v1.3.0`)
1. `node scripts/cek-atribusi.mjs` & `node scripts/gabung-sql.mjs --cek` lolos.
2. `node --test` unit test fungsi murni lolos.
3. `npx tsc --noEmit` & `npm run build` lolos.
4. Uji installer `/install` (validasi kolom `versi, deskripsi`), uji regresi CBT mandiri (`ujian.kelas_id IS NULL`), dan uji penetrasi non-anggota Kelas `tertutup` di seluruh 11 jalur (termasuk query langsung dengan anon key).
5. Uji jalur bertingkat: gagal KKM tetap terkunci, lulus membuka materi berikutnya, anulir, materi sisipan, mode `bebas`, dan akses URL langsung ke materi/ujian terkunci.
6. Uji wajib menyimak: geser ke depan, ulang bagian sama, kecepatan 2×, dan heartbeat palsu dengan posisi lompat tidak menambah progres; sinyal putus dan layar terkunci tidak menghilangkan progres. Uji jeda ulang soal gerbang, tampil di papan peringkat tetapi tidak di katalog/push, dan `?lanjut=/\evil.example` ditolak.
7. Uji `demo_admin` tidak menerima `kode_gabung` maupun data anggota.
8. Bump `package.json` ke `1.3.0` & perbarui `CHANGELOG.md`.
