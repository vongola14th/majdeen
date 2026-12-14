# PRD — Fitur Share Prestasi & Papan Peringkat via Gambar

**Status:** Draft Siap Review  
**Target Repo:** Arkana-LMS & ArkanaCBT  
**Tanggal:** 12 Desember 2026  

---

## 1. Tujuan & Latar Belakang
Menyediakan tombol **Bagikan Poster** di halaman **Papan Peringkat** (`/leaderboard` & `/admin/leaderboard`) agar Admin maupun Peserta dapat menghasilkan gambar poster beresolusi tinggi (`1080×1350 px`, PNG) secara otomatis sesuai data peringkat aktual.

Tujuannya adalah memudahkan berbagi pencapaian ke grup WhatsApp / Telegram / Story dengan tampilan yang rapi, estetik, dan penuh semangat *fastabiqul khairat* — sehingga mendorong rekan lain ikut murojaah dan mengerjakan soal tanpa perlu *screenshot* manual yang terpotong atau buram.

---

## 2. Dua Mode Poster

| Mode | Pengirim | Isi Utama Poster | Kegunaan |
| :--- | :--- | :--- | :--- |
| **A. Poster Podium Klasemen** *(Top 5 / Top 10)* | Admin & Peserta | Podium Top 3 (Emas, Perak, Perunggu) + daftar peringkat #4–#5 (atau #4–#10 khusus Admin) + judul ujian/periode + total peserta aktif. | Admin/peserta membagikan rekap klasemen ke grup agar suasana belajar makin hidup. |
| **B. Kartu Prestasi Pribadi** *(Achievement Card)* | Peserta (yang memiliki peringkat di filter aktif) | Peringkat besar (`#3`), Nama Peserta (*Title Case*), Nilai (`95`), Predikat (`Mumtaz`), durasi pengerjaan, dan konteks ujian/periode. | Peserta membagikan progres belajarnya ke grup/Story dengan adab yang baik. |

---

## 3. Penanganan Kombinasi Filter Leaderboard (Semua, Per Ujian, Mingguan, Bulanan)

Prinsip utama: **"What You Filter Is What You Share"** — poster otomatis mewarisi filter yang sedang aktif di halaman (`ujian_id`, `periode`, `mode_nilai`) sehingga pengguna tidak perlu memilih ulang dari awal.

### 3.1. Matriks Tampilan Header Poster

| Filter Ujian | Filter Periode | Badge Atas Poster | Judul Utama Poster | Sub-Info |
| :--- | :--- | :--- | :--- | :--- |
| **Semua Ujian** | **Mingguan** | `PEKAN INI • 7–13 DES 2026` | `Papan Peringkat Pekanan` | `Semua Ujian • Nilai [Terbaru / Rata-rata]` |
| **Semua Ujian** | **Bulanan** | `BULAN INI • DESEMBER 2026` | `Papan Peringkat Bulanan` | `Semua Ujian • Nilai [Terbaru / Rata-rata]` |
| **Semua Ujian** | **Semua Waktu** | `SEPANJANG MASA` | `Papan Peringkat Utama` | `Semua Ujian • Nilai [Terbaru / Rata-rata]` |
| **Per Ujian / Per Soal** | **Mingguan / Bulanan / Semua** | `PERINGKAT UJIAN • [PERIODE]` | **`[Judul Ujian]`** *(maks 2 baris, auto-clamp)* | `[N] Peserta Selesai • [Rentang Tanggal jika Mingguan/Bulanan]` |

### 3.2. Penanganan Kasus Khusus (*Edge Cases*)
1. **Belum ada peserta (`0 data`) pada filter terpilih:** Tombol **Bagikan Poster** dinonaktifkan dengan keterangan *"Belum ada data peringkat pada filter ini"* agar tidak menghasilkan poster kosong.
2. **Peserta baru 1–2 orang (kurang dari 3):** Podium beradaptasi otomatis (*graceful podium*) — hanya menampilkan peringkat yang benar-benar terisi tanpa kotak kosong yang janggal.
3. **Peserta belum punya nilai di filter aktif (Mode Pribadi):** Jika peserta membuka modal share pada ujian/periode yang belum ia kerjakan, tab **Prestasiku** otomatis nonaktif dengan info singkat (*"Anda belum memiliki nilai pada filter ini"*) dan langsung menampilkan tab **Podium Klasemen**.
4. **Judul ujian sangat panjang:** Dibatasi maksimal 2 baris dengan elipsis (`...`) agar tidak mendorong area podium ke bawah.
5. **Nama file unduhan otomatis kontekstual:**
   - Per ujian: `Peringkat_[Judul-Ujian]_[Periode].png`
   - Semua ujian: `Peringkat_Semua-Ujian_[Periode].png`
   - Pribadi: `Prestasi_[Nama-Peserta]_[Periode].png`

---

## 4. Desain Visual & Copywriting

### 4.1. Dimensi & Tema
- **Ukuran:** `1080 × 1350 px` (rasio `4:5` Portrait, PNG) — optimal untuk pratinjau penuh di chat WhatsApp, Status WA, dan Instagram Feed/Story.
- **3 Pilihan Tema Visual** (bisa diganti 1 klik di sheet pratinjau):
  1. **Midnight Champion (Default):** Navy gelap (`#0B1221` → `#1E3A8A`) + aksen emas podium & kartu *glassmorphism*.
  2. **Emerald Murojaah:** Hijau zamrud elegan (`#064E3B` → `#0F766E`) + aksen emas lembut.
  3. **Clean Editorial:** Latar terang bersih (`#F8FAFC`) + tipografi tegas gelap & aksen biru.

### 4.2. Anatomi Poster
1. **Header:** Logo situs otomatis (`logo_url` atau fallback `arkana-logo.png`), Nama Situs, dan Badge Periode/Ujian sesuai matriks di Bagian 3.1.
2. **Konten Utama:**
   - *Mode Klasemen:* Podium Top 3 (posisi #1 di tengah lebih tinggi dengan ikon mahkota, #2 kiri perak, #3 kanan perunggu — masing-masing menampilkan inisial/avatar, nama, nilai, dan predikat) + daftar ringkas #4–#5 (atau #4–#10 untuk Admin).
   - *Mode Pribadi:* Kartu peringkat besar (`#3`), Nama Peserta, Nilai besar, badge Predikat (`Mumtaz` / `Jayyid Jiddan` / `Jayyid`), dan statistik durasi pengerjaan.
3. **Footer (Doa & Ajakan Halus):**
   - Doa: *"Alhamdulillah, semoga ilmunya bermanfaat dan Allah mudahkan dalam mengamalkannya!"*
   - Ajakan: *"Uji kemampuan kalian di **{domain}**"*

### 4.3. Template Caption WhatsApp Otomatis
Saat tombol **Bagikan** atau **Salin Caption** ditekan:

- **Mode Podium Klasemen:**
  > Alhamdulillah, berikut papan peringkat **[Judul Ujian / Pekan Ini]** di **[Nama Situs]**.
  > Semoga ilmunya bermanfaat dan Allah mudahkan dalam mengamalkannya!
  >
  > Uji kemampuan kalian di {domain}

- **Mode Prestasi Pribadi:**
  > Alhamdulillah, peringkat **#[Rank]** (nilai **[Nilai]** — **[Predikat]**) pada **[Judul Ujian / Pekan Ini]**.
  > Semoga ilmunya bermanfaat dan Allah mudahkan dalam mengamalkannya!
  >
  > Uji kemampuan kalian di {domain}

---

## 5. Alur Pengguna (UX Flow)
1. Pengguna (Peserta/Admin) mengatur filter yang diinginkan di `/leaderboard` atau `/admin/leaderboard` (mis. pilih ujian tertentu atau periode pekanan).
2. Klik tombol **Bagikan Poster** (atau **Share Prestasiku** di kartu peringkat pribadi).
3. Terbuka modal/bottom-sheet **Bagikan Poster** (`createPortal`, `z-[75]` di atas navbar mobile):
   - Pratinjau gambar poster live.
   - Pilih Mode (`Prestasiku` / `Podium Klasemen`, jika memenuhi syarat).
   - Pilih Tema (`Midnight` / `Emerald` / `Clean`).
   - Khusus Admin: saklar **Tampilkan Nama Asli** (default OFF/tersensor) & pilihan **Top 5 / Top 10**.
4. Tombol aksi di bagian bawah (*thumb-zone*):
   - **Bagikan ke Grup (Primary):** Web Share API (`navigator.share({ files: [filePng], title, text })`) → langsung kirim gambar + caption ke WhatsApp/Telegram di HP.
   - **Simpan Gambar (Secondary):** Unduh PNG langsung (juga menjadi fallback otomatis di desktop).
   - **Salin Caption:** Salin teks doa & ajakan ke clipboard.

---

## 6. Aturan Privasi & Keamanan
- **Peserta:** Pada Mode Pribadi, nama peserta sendiri tampil utuh (*Title Case*). Pada Mode Klasemen, nama peserta lain otomatis disensor agar aman dibagikan ke grup publik (format ringkas atau bintang sesuai keputusan final), sedangkan nama peserta sendiri tetap boleh tampil utuh.
- **Admin:** Default nama tersensor; tersedia saklar **Tampilkan Nama Asli** (diverifikasi di server: parameter `nama_asli=1` hanya diizinkan bila `bolehBacaStaf(sesi.profil.peran)`).
- **Anti-Manipulasi:** Poster dirender di server langsung dari database Supabase — skor dan peringkat tidak bisa diedit lewat *inspect element*.

---

## 7. Arsitektur Teknis
Menggunakan engine **`next/og` (`ImageResponse` / Satori)** yang sudah terpasang & teruji di proyek ini (bukan `html2canvas`, sehingga bebas bug font/CORS di iOS Safari & Android WebView):

1. **`src/lib/leaderboard-server.ts` (Baru):** Ekstraksi logika query & agregasi peringkat dari `src/app/api/leaderboard/route.ts` agar halaman leaderboard dan generator poster menggunakan 1 sumber kebenaran (*single source of truth*).
2. **`src/app/api/leaderboard/poster/route.tsx` (Baru):**
   - Query params: `mode` (`klasemen` | `pribadi`), `tema` (`midnight` | `emerald` | `clean`), `periode` (`mingguan` | `bulanan` | `semua`), `ujian_id` (`semua` | `<uuid>`), `mode_nilai` (`terbaru` | `rata_rata`), `jumlah` (`5` | `10`), `nama_asli` (`0` | `1`).
   - Memanfaatkan `siapkanGambarUntukSatori()` (`src/lib/ikon-arkana.ts`) untuk menyematkan logo situs bebas crash WebP.
   - Mengembalikan `image/png` `1080×1350` dengan header `Cache-Control: no-store`.
3. **`src/components/ModalBagikanLeaderboard.tsx` (Baru):** Bottom-sheet/modal pratinjau + kontrol tema/mode/privasi + Web Share API & download PNG.
4. **Integrasi UI:**
   - [LeaderboardPublik.tsx](file:///d:/Arkana-LMS/src/components/LeaderboardPublik.tsx)
   - [LeaderboardAdmin.tsx](file:///d:/Arkana-LMS/src/components/LeaderboardAdmin.tsx)
5. **Database:** Tidak memerlukan migrasi SQL baru (0 perubahan skema).

---

## 8. Tahapan Implementasi
1. **Tahap 1:** Ekstrak helper query peringkat ke `src/lib/leaderboard-server.ts` & refactor `src/app/api/leaderboard/route.ts` agar memakainya.
2. **Tahap 2:** Bangun endpoint `GET /api/leaderboard/poster` dengan 2 mode (`klasemen` & `pribadi`) dan 3 tema (`midnight`, `emerald`, `clean`).
3. **Tahap 3:** Buat `src/components/ModalBagikanLeaderboard.tsx` dengan Web Share API + fallback download PNG + salin caption.
4. **Tahap 4:** Pasang tombol pemicu di `LeaderboardPublik.tsx` dan `LeaderboardAdmin.tsx`, lalu uji seluruh kombinasi filter (`semua` / `per ujian` × `mingguan` / `bulanan` / `semua`) + `tsc --noEmit` & `cek-atribusi.mjs`.
