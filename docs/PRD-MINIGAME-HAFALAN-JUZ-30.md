# PRD — Mini-Game Hafalan Juz 30 (*Susun Kata Mushaf*)

**Status:** Spesifikasi Final v3.0 (Terverifikasi Data Aktual & Arsitektur Repo — Siap Eksekusi)  
**Target Repo:** Arkana-LMS & ArkanaCBT *(sumber teks tunggal Tanzil CC BY 3.0; lihat Bagian 9.2)*  
**Tanggal:** 14 Desember 2026  

---

## 1. Visi Produk, Non-Goals, & Metrik Keberhasilan

### 1.1. Visi Produk
Menghadirkan **Mini-Game Hafalan Juz 30** di dalam portal peserta sebagai sarana menghafal dan murojaah Al-Qur'an (**37 surat, 564 ayat, 2.308 kata, 1.448 kata unik**) yang menyenangkan, terasa seperti **"menghidupkan halaman mushaf kata demi kata"**, ramah 1 jempol di HP/PWA, akurat secara rasm/harakat, dan tetap menjaga adab terhadap Kalamullah.

### 1.2. Fondasi Riset Global & Referensi Visual
*Al Qur'an Play* dijadikan **referensi dasar tata letak visual** (kertas mushaf, sorotan kuning kata aktif, lobby grid 3 kolom, tombol hint lampu, dan pop-up kemenangan personal), sementara **mesin permainan, psikologi belajar, dan progresinya** diperkaya dari riset lintas game & EdTech global:

1. **Active Spatial Recall (*Quran Word-Order* & *Duolingo Word Bank*):** Mengubah hafalan pasif menjadi rekonstruksi urutan kata aktif (melatih *awa'il al-ayat* dan *fawasel*) tanpa friksi mengetik keyboard Arab di HP, memakai **Word Bank 6 Ubin Acak Terdeduplikasi (Grid 3×2)** yang diacak ulang di setiap langkah.
2. **Ghost-Text Scaffolding & Fade-Out Learning (*Drops* & Game Memori Kanji Jepang):** Menjembatani jarak antara "melihat mushaf penuh" dan "hafalan buta 100%" lewat bayangan huruf tipis (*ghost text*) di Mode **Menghafal**, lalu beralih ke *Progressive Reveal* tanpa bayangan di Mode **Murojaah** — dilengkapi *Graceful Peek* saat tergelincir 2× berturut-turut.
3. **Arcade Game Feel, Combo, & 3-Star Mastery (*Candy Crush*, *Cytus*, *Duolingo*):** Respons sentuhan instan (*ink reveal* + *spring pop*), *combo multiplier* berbasis kecepatan sebagai bonus keseruan XP (bukan syarat bintang, agar pembaca yang tenang/tartil tetap bisa meraih 3 bintang penuh), serta sistem **3 Bintang** yang memanfaatkan *Zeigarnik Effect*.
4. **Constructive Failure Loop & Habit Tracking (*Duolingo*, *Quranly*, *Tarteel*):** Sistem nyawa (*Hearts*) memberi bobot tantangan agar tidak asal klik, tetapi saat gagal tidak menghukum dengan *paywall* atau *timer* tunggu — melainkan menunjukkan ayat/kata yang keliru, menyediakan *checkpoint* pada surat panjang, dan mencatatnya ke *Ayat Rawan* (SRS ringan).

### 1.3. Non-Goals (Batasan Ruang Lingkup)
- Pengenalan suara AI (*Speech-to-Text* / penilaian tajwid berbasis mikrofon seperti Tarteel).
- Cakupan Juz 1–29 (fokus penuh memvalidasi dan memoles Juz 30 terlebih dahulu).
- Duel *multiplayer real-time* (WebSocket) antar peserta.
- Mode *full-offline* navigasi PWA (selaras `public/sw.js` yang *network-only* untuk navigasi; lihat Bagian 7.3).
- Terjemahan Indonesia pada Fase 1 (ditunda ke Fase 2 setelah audit lisensi & fokus Fase 1 pada hafalan teks Arab murni).
- Monetisasi, *paywall*, atau mekanik *timer* tunggu nyawa.

### 1.4. Metrik Keberhasilan (*Success Metrics*)
- **Aktivasi:** ≥ 40% peserta aktif membuka `/hafalan` dan menyelesaikan minimal 1 surat (An-Nas) dalam 7 hari pertama rilis.
- **Konversi Scaffolding → Active Recall:** ≥ 35% peserta yang meraih ≥ 2 Bintang di Mode Menghafal mencoba Mode Murojaah pada surat yang sama.
- **Kualitas *Micro-Session*:** Tingkat *drop-off* di tengah sub-level < 20% dan durasi median penyelesaian 1 sub-level berada di rentang 1–2,5 menit.
- **Retensi:** ≥ 25% pemain kembali bermain minimal 2 hari dalam 7 hari (*7-day return rate*).
- **Integritas Teks:** 0 laporan kesalahan huruf/harakat mushaf setelah verifikasi otomatis `cek-juz30.mjs` & tinjauan ustadz.

---

## 2. Pintu Masuk, Arsitektur FAB Bersama, & Aksesibilitas

### 2.1. Kontainer Tumpukan FAB Bersama di `AppShellPeserta.tsx`
Saat ini di [AppShellPeserta.tsx](file:///d:/Arkana-LMS/src/components/AppShellPeserta.tsx), pojok kanan bawah (`fixed right-4 bottom-20 lg:right-6 lg:bottom-6 z-40`) sudah dipakai oleh `TombolTanyaUstadzMelayang` (untuk non-staf, yang mengambil status aktif sendiri di dalam komponen) dan pill `Switch-to-Admin` (untuk staf di mobile).

Agar tidak saling menumpuk/bertabrakan maupun mengalami *layout shift* (CLS):
- **Satu Kontainer Flex Vertikal Bersama:** Seluruh tombol melayang di pojok kanan bawah disatukan dalam satu wadah `fixed right-4 bottom-20 lg:right-6 lg:bottom-6 z-40 flex flex-col items-end gap-2.5`:
  - **Untuk Peserta (`!adalahStaf`):** FAB **Mini-Game Juz 30** (ukuran ringkas `44–48px`) berada di slot atas, dan `TombolTanyaUstadzMelayang` di slot bawah. Status `tanya_ustadz_aktif` dan `aktif_minigame_juz30` dikirim langsung sebagai prop dari server `AppShellPeserta` agar posisi stabil sejak render awal (jika Tanya Ustadz OFF, FAB Mini-Game otomatis menempati posisi bawah).
  - **Untuk Staf (`adalahStaf`):** FAB **Mini-Game Juz 30** berada di atas pill `Switch-to-Admin` (khusus mobile `lg:hidden`) sehingga tidak tumpang tindih.
  - **Desktop Sidebar:** Ditambahkan pintasan ringkas **Hafalan Juz 30** pada sidebar desktop agar peserta & staf desktop punya akses langsung selain FAB.
- **Ruang Scroll Aman:** Padding bawah `<main>` pada mobile ditingkatkan (`pb-28` / `pb-32`) agar tombol terbawah (mis. tombol *Mulai* di kartu ujian) tidak pernah tertutup tumpukan FAB saat di-scroll mentok.
- **Auto-Hide Anti-Distraksi & *Graceful Migration Guard*:** FAB otomatis disembunyikan saat di dalam ujian aktif (`/ujian/[id]/mulai`), di rute `/hafalan/*`, saat `aktif_minigame_juz30 = false`, atau saat **migrasi `0013` belum dijalankan** (mencegah error runtime pada instalasi yang belum klik migrasi).
- **Perilaku Peran Staf:**
  - `demo_admin`: tetap *read-only* (`POST /api/juz30/*` ditolak `403`; hanya bisa mencoba bermain di state lokal browser).
  - `admin` & `editor_soal`: boleh menguji penuh, namun skor staf **otomatis dikecualikan dari Papan Peringkat peserta**.

### 2.2. Aksesibilitas & Adab Ruang Publik (Kelas / Masjid)
- **SFX & Audio Murattal Default OFF:** Karena aplikasi sering dibuka di masjid, halaqah, atau ruang kelas, baik **SFX (Web Audio API)** maupun **Audio Murattal** berstatus **OFF secara bawaan**, dan dapat dinyalakan 1 tap lewat ikon speaker (disimpan di `localStorage`).
- **Reduced Motion:** Menghormati `prefers-reduced-motion: reduce` (menonaktifkan animasi *shake*, *bounce*, dan konfeti).
- **Kontras WCAG AA:** Sorotan kata aktif & teks Arab memenuhi rasio kontras ≥ 4.5:1 di Light Mode maupun Dark Mode.

---

## 3. Tipografi Arab & Gaya Visual

### 3.1. Font Arab Utama (*Scoped Loading* & Uji Render 1.448 Kata Unik)
- **Font Utama:** **`Scheherazade New`** (`wght@400;700`), dimuat **secara *scoped* hanya pada layout `/hafalan`** agar tidak membebani halaman ujian/landing lain.
- **Uji Render Wajib Sebelum Rilis Fase 1a:**
  - Seluruh **1.448 kata unik Juz 30** — termasuk kata terpanjang 17–18 karakter Unicode (`وَٱلْمَلَـٰٓئِكَةُ`, `وَلِأَنْعَـٰمِكُمْ`, `ٱلْمُتَنَـٰفِسُونَ`, `فَٱلْمُدَبِّرَٰتِ`) — wajib diuji render pada Android Chrome, iOS Safari, dan Windows Edge.
  - Jika bobot `700` menyebabkan tabrakan harakat pada perangkat tertentu, tersedia fallback terukur ke bobot `600`/Regular berukuran sedikit lebih besar atau **`Amiri Quran`**.
- **Ukuran Responsif:**
  - Halaman mushaf: `24px–28px` (`leading-[2.35]`) agar harakat atas/bawah tidak menyentuh garis titik-titik mushaf.
  - Ubin pilihan kata bawah: `20px–25px` (`font-bold`, *auto-scale* halus untuk kata ≥ 12 karakter agar tetap muat lega di HP `360px`).

### 3.2. Palet & Harmonisasi Tema (Light & Dark Mode)
- **Light Mode:** Kertas mushaf krem hangat `#FFFDF7` (`border-[#E7E0D0]`), banner nama surat emerald/olive (`#15803D`), sorotan kata aktif `#FEF08A`, dan ubin krem gading `#FFFBEB` (`border-b-4 border-amber-200/90`).
- **Dark Mode:** Kertas mushaf slate/sepia gelap `#131A29`, teks Arab `#F8FAFC`, sorotan kata aktif `bg-amber-400/25 ring-1 ring-amber-400/50`, dan ubin slate gelap (`border-b-4 border-slate-700`).

---

## 4. Desain Layar, Rute Imersif, & Lifecycle PWA

### 4.1. Layar 1 — Lobby Peta Surat Juz 30 (`/hafalan`, di dalam `AppShellPeserta`)
- **Top HUD Bar:** Pill profil peserta (kiri) • Total Surat Tuntas Emas & Bintang (tengah) • Tombol mute/unmute SFX `🔇/🔊` & ikon Info/Lisensi (kanan).
- **Tab Navigasi Ringkas:** `Peta Surat` | `Peringkat` *(ditambah kartu `Ayat Rawan` pada Fase 2)*.
- **Header Ringkas:** Subjudul ramah (*"Pilih surat yang kamu mau di sini 👇"*) + toggle mode default **Menghafal / Murojaah** + toggle urutan (**Pendek → Panjang** vs **Mushaf 78 → 114** setelah 5 surat awal terbuka).
- **Grid Kartu Surat (3 kolom di HP ≥ 380px / tablet, 2 kolom di HP ekstra sempit):** Nomor urut besar (`1–37`), Nama Surat, progress bar tipis, hitungan `X/Y level`, indikator bintang, dan gembok lembut khusus surat ke-2 s.d. ke-5 sebelum surat sebelumnya lulus.

### 4.2. Layar 2 — Layar Bermain Imersif (`/hafalan/[surat]/[level]`, DI LUAR `AppShellPeserta`)
> [!IMPORTANT]
> Rute bermain **wajib dirender sebagai layar penuh imersif (`h-dvh flex flex-col`, `pb-[env(safe-area-inset-bottom)]`) di luar `AppShellPeserta`** agar bebas dari fixed top header (`h-14`) dan bottom navbar (`h-16 z-40`). Dengan begitu, area 6 ubin di bawah 100% aman di *thumb-zone* tanpa pernah tertutup navbar.

```text
┌─────────────────────────────────────────────┐
│  [←]  An-Naba' • Lv. 1 (Ayat 1–7)     [🔇]  │  ← Top Bar Ringkas (SFX default OFF)
│  ❤️❤️❤️   ⭐━━━⭐⭐━━━⭐⭐⭐   🔥 x5 (×1.5) │  ← Live HUD: Nyawa, Target Bintang, Combo
├─────────────────────────────────────────────┤
│  ╔═══════════════════════════════════════╗  │
│  ║         [   سورة النبإ   ]            ║  │  ← Banner Nama Surat (Emerald/Olive)
│  ║   Lv.1/Full: بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ   ║  ← Basmalah HANYA di Lv.1 & Full Surat
│  ║   (Lv.2+: "Lanjutan Ayat 8–14")       ║     (bukan di tengah surat!)
│  ║                                       ║  │
│  ║  • Menghafal: ░bayangan tipis░ + [sorot] ║  ← Mode Menghafal: Ghost-Text Ink-Reveal
│  ║  • Murojaah : kata terjawab + [ ___ ]    ║  ← Mode Murojaah : Progressive Reveal
│  ║    ┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄    ║     (0 layout shift, tanpa bocor panjang kata)
│  ╚═══════════════════════════════════════╝  │
├─────────────────────────────────────────────┤
│  👆 Ketuk kata berikutnya           [💡 3]  │  ← Instruksi + Hint Lampu (kuota adaptif)
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  │
│  │ يَتَسَاءَلُونَ │  │  النَّبَإِ  │  │  الَّذِي  │  │  ← Word Bank Grid 3×2 (6 Ubin 3D Tactile)
│  └──────────┘  └──────────┘  └──────────┘  │     Tetap 3 kolom di HP (anti fat-finger!)
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  │     Diacak ulang tiap kata; 6 kata 100% unik
│  │   عَمَّ   │  │ الْعَظِيمِ │  │   عَنِ   │  │     Tanda waqaf disembunyikan di ubin!
│  └──────────┘  └──────────┘  └──────────┘  │
└─────────────────────────────────────────────┘
```

#### Detail Interaksi & Lifecycle Layar Bermain:
1. **Halaman Mushaf Mengalir (RTL) & Kaidah Basmalah:**
   - **Basmalah** hanya tampil di **Level 1 (mulai Ayat 1)** dan **Level Full Surat**. Pada **Level 2+** tampil label *"Lanjutan Ayat X–Y"*.
   - **Mode Menghafal (*Ghost-Text Ink-Reveal*):** Ayat tampil sebagai bayangan tipis (~20% opasitas) di atas garis titik-titik mushaf + bulatan nomor ayat Arab (`١`, `٢`, `٣`); kata aktif disorot kuning dan berubah tegas saat dijawab benar.
   - **Mode Murojaah (*Progressive Reveal* — 0 *Layout Shift*):** Hanya kata terjawab yang mengalir dari kanan ke kiri, diikuti tepat **1 blok sorotan kuning `___`** di ujung bacaan saat ini.
2. **Penanganan 19 Kata Bertanda Waqaf (`ۖ`, `ۗ`, `ۚ`, `ۛ`, `ۙ`):**
   - Pada **baris mushaf**, kata ditampilkan *verbatim* lengkap dengan tanda waqafnya.
   - Pada **label ubin Word Bank** dan **pencocokan jawaban**, tanda waqaf (`[\u06D6-\u06DC]`) disembunyikan/diabaikan agar ubin tidak membocorkan posisi jeda bacaan.
3. **Word Bank Grid 3×2 (6 Ubin Acak, Diacak Ulang Tiap Kata):**
   - Dikunci pada **3 kolom × 2 baris (6 ubin)** di kedua mode. Setiap kali 1 kata terjawab benar, 6 ubin diperbarui dan **posisinya diacak ulang (*re-shuffle*)**.
   - **Deduplikasi 2-Tingkat:** Pembanding keunikan & jawaban mempertahankan **harakat lengkap dengan normalisasi urutan diakritik Unicode** (mengabaikan tanda waqaf & tatwil non-struktural), sehingga `عَلِمَ` dan `عُلِمَ` tetap dianggap **2 kata berbeda** (bisa menjadi pasangan pengecoh *mutasyabihat*), sementara kata yang benar-benar identik tidak pernah muncul kembar di 6 ubin.
   - **Mode Menghafal:** 1 kata target + 5 pengecoh dari **surat yang sama** (fallback surat tetangga untuk surat sangat pendek seperti Al-Kautsar 10 kata).
   - **Mode Murojaah (Algoritma Pengecoh 3-Tier Konkret, Lintas Surat Juz 30):**
     1. **Tier 1 (*Mutasyabihat Kontekstual*):** Mencari kata penerus dari kata sebelumnya yang sama di tempat lain Juz 30 (dengan normalisasi longgar untuk memperluas cakupan hingga ~60% posisi). Khusus **posisi kata pertama ayat (`indeks = 0`, 564 posisi)**, konteks yang dipakai adalah **kata terakhir ayat sebelumnya** di surat tersebut (melatih sambung antar-ayat!).
     2. **Tier 2 (*Skor Kemiripan Morfologi & Fawasel* — Penentu Utama Kesulitan):** Karena 79% kata unik Juz 30 hanya muncul 1×, Tier 2 memilih kandidat terbaik dari kamus 1.448 kata unik Juz 30 berdasarkan skor:
        - `+3` jika **2 huruf akhir / rima (*fawasel*) sama** (`-ون`, `-ين`, `-ات`, `-ها`, dll.).
        - `+2` jika **huruf dasar pertama sama**.
        - `+2` jika **selisih panjang huruf dasar ≤ 1**.
        - `+1` jika **harakat vokal akhir sama**.
     3. **Tier 3 (*Acak Lintas Surat Juz 30*):** Melengkapi sisa slot hingga tepat 6 kata unik.
4. **Aturan Hint Lampu (`💡`) & *Graceful Peek*:**
   - **Kuota Hint Adaptif:** `3×` (Level ≤ 60 kata), `4×` (61–100 kata), `5×` (> 100 kata).
   - **Efek Hint:** Di Menghafal menyorot ubin benar (tidak membatasi bintang); di Murojaah mengintip bayangan tipis 1,2 dtk (penggunaan Hint ≥ 1 di Murojaah membatasi maks. **2 Bintang Emas**).
   - **Graceful Peek (Murojaah):** Salah 2× berturut-turut di slot sama → kilasan kata benar 0,8 dtk; jawaban tepat setelahnya tidak mendapat *speed bonus* dan memulai combo dari `0`.
5. **Lifecycle PWA (Pause, Back Guard, & Tombol Lapor):**
   - **Konfirmasi Keluar / Back Guard:** Menekan tombol `[←]` atau tombol Back HP/PWA di tengah sesi memunculkan dialog konfirmasi *"Keluar dari level ini? Progres sesi belum tersimpan."*
   - **Auto-Pause saat App ke Background (`visibilitychange`):** Jika peserta pindah aplikasi lalu kembali, sesi otomatis terjeda (*overlay* singkat *"Lanjutkan"*) sehingga timer *speed bonus* kata aktif ikut berhenti sementara.
   - **Tombol "Laporkan Kesalahan Teks":** Tautan kecil di modal info layar bermain yang mengirim laporan ke tabel khusus **`public.laporan_teks_juz30`** (tidak menumpang ke `pesan_peserta`!).

### 4.3. Layar 3 — Modal Kemenangan Personal (*Victory Pop-up*)
- Avatar/inisial peserta + sapaan personal nama depan (*"Hebat, Aisyah!"* / *"Mantap, Aisyah!"* / *"Lulus, Aisyah!"*).
- Gelar **`Mutqin`** hanya diberikan pada pencapaian **3 Bintang Emas (Mode Murojaah)**.
- 3 Bintang besar melengkung + ringkasan 1 baris (`Akurasi • Combo Max • +XP`) + 2 tombol tactile **`Lanjut >`** & **`Ulangi`** (+ tautan **"Coba Mode Murojaah →"** setelah selesai Menghafal ≥ 2 Bintang).

---

## 5. Aturan Akses Surat & Pembagian Level (Tersimulasi pada Data Aktual)

### 5.1. Progresi Hybrid: 5 Surat Pertama Berurutan → 32 Surat Sisanya Bebas Pilih
1. **An-Nas (114)** (20 kata) — Terbuka sejak awal
2. **Al-Falaq (113)** (23 kata) — Terbuka setelah lulus An-Nas
3. **Al-Ikhlas (112)** (15 kata) — Terbuka setelah lulus Al-Falaq
4. **Al-Lahab / Al-Masad (111)** (23 kata) — Terbuka setelah lulus Al-Ikhlas
5. **An-Nashr (110)** (19 kata) — Terbuka setelah lulus Al-Lahab
- Begitu ke-5 surat pertama tuntas, seluruh **32 surat sisanya (Al-Kafirun [109] s.d. An-Naba' [78]) otomatis terbuka bebas**.

### 5.2. Algoritma Pemotongan Level Realistis (Berbasis Jumlah Kata & Batas Ayat)
- **Aturan Pemotongan:** Target **`30–45 kata`** per sub-level, selalu berhenti di akhir ayat utuh, dengan **batas keras maksimal `55 kata`** (menampung ayat panjang seperti Al-Bayyinah 21 kata & Al-Fajr/Al-Ghasyiyah 49–50 kata). Jika ekor sub-level terakhir **`< 15 kata`**, otomatis digabung ke sub-level sebelumnya.
- **Hasil Simulasi Data Aktual (37 Surat = ~83 Level Total):**

| Kategori Surat (Berdasar Total Kata) | Total Kata | Pembagian Level | Contoh Surat (Jumlah Kata Aktual) |
| :--- | :--- | :--- | :--- |
| **Pendek** | ≤ 45 kata | **1 Level** (Full Surat) | Al-Kautsar (10), Al-Ikhlas (15), An-Nas (20), Al-Qadr (30), Al-Zalzalah (36), **Al-Adiyat (40)**, Ad-Dhuha (40) |
| **Menengah** | 46 – 100 kata | **1–3 Sub-Level** + **1 Level Full Surat** | Asy-Syams (54), Ath-Thariq (61), Al-Lail (71), Al-A'la (72), Al-'Alaq (72), Al-Infithar (80), Al-Balad (82), Al-Ghasyiyah (92), Al-Bayyinah (94) |
| **Panjang** | > 100 kata | **3–5 Sub-Level** + **1 Level Full Surat** *(dengan Checkpoint)* | At-Takwir (104), Al-Insyiqaq (107), Al-Buruj (109), 'Abasa (133), Al-Fajr (137), Al-Muthaffifin (169), **An-Naba' (173)**, An-Nazi'at (179) |

### 5.3. Ambang Ukuran Level Kontinu (Tanpa Celah!) & *Checkpoint*
Menutup seluruh celah (termasuk 5 surat 61–80 kata: Ath-Thariq 61, Al-Lail 71, Al-A'la 72, Al-'Alaq 72, Al-Infithar 80):

| Kelas Ukuran Level | Rentang Kata | Nyawa (Hafal / Murojaah) | Kuota Hint (`💡`) | Checkpoint |
| :--- | :--- | :--- | :--- | :--- |
| **Standar** | ≤ 60 kata | **5** / **3** | **3×** | Tidak |
| **Menengah-Panjang** | 61 – 100 kata | **6** / **4** | **4×** | Ya (khusus > 80 kata, tiap ~40 kata) |
| **Full Panjang** | > 100 kata | **7** / **5** | **5×** | Ya (tiap blok ~40 kata di akhir ayat) |

- Bila nyawa habis pada level ber-checkpoint, peserta dapat memilih **Lanjut dari Checkpoint Terakhir** (latihan tuntas, dibatasi maks. **1 Bintang**) atau **Ulang dari Awal** (untuk mengejar 2–3 Bintang).

---

## 6. Perbandingan Lengkap: Mode Menghafal vs Mode Murojaah

| Aspek | Mode 1: **Menghafal** (*Scaffolding*) | Mode 2: **Murojaah** (*Active Recall*) |
| :--- | :--- | :--- |
| **Tampilan Mushaf** | **Bayangan tipis (*Ghost Text*)** ~20% opasitas + sorotan kuning kata aktif. | ***Progressive Reveal* (0% bayangan, 0 *layout shift*)** — kata terjawab + 1 blok sorotan kuning `___`. |
| **Word Bank** | **6 ubin (`3×2`)**, re-shuffle tiap kata, 100% unik, tanda waqaf disembunyikan di ubin. | **6 ubin (`3×2`)**, re-shuffle tiap kata, 100% unik, tanda waqaf disembunyikan di ubin. |
| **Strategi Pengecoh** | Dari **surat yang sama** (fallback surat tetangga untuk surat sangat pendek). | **3-Tier Lintas Surat Juz 30** (Kontekstual/sambung ayat → Skor kemiripan rima/rasm/panjang → Acak lintas surat). |
| **Hint Lampu (`💡`)** | Sorot ubin benar; tidak membatasi bintang. | Intip bayangan 1,2 dtk; pakai Hint ≥ 1 membatasi maks. 2 Bintang Emas. |
| **Graceful Peek** | — *(bayangan sudah tampil)*. | Salah 2× di slot sama → kilasan 0,8 dtk (tanpa *speed bonus*, combo mulai 0). |
| **Speed Bonus (Untuk Combo & XP)** | ≤ **3,5 detik** per kata *(tidak memengaruhi bintang)*. | ≤ **2,5 detik** per kata *(tidak memengaruhi bintang)*. |
| **Audio Murattal (Fase 2)** | **Default OFF** — *on-demand* 1 ayat utuh (*single-track*), tanpa penalti bintang. | **Default OFF** — tersedia di layar review/selesai agar khusyuk. |
| **Reward & Gelar** | **Bintang Biru / Perak** (`XP ×1.0`). | **Bintang Emas** (`XP ×1.5`, gelar **`Mutqin`** pada 3 Bintang). |

---

## 7. Syarat 3 Bintang Murni Akurasi, Combo, & Anti-Cheat

### 7.1. Syarat 3 Bintang (100% Murni Akurasi & Kemandirian — Tanpa Tekanan Waktu!)

| Perolehan Bintang | Level ≤ 80 kata | Level > 80 kata | Keterangan |
| :--- | :--- | :--- | :--- |
| **⭐⭐⭐ 3 Bintang** | **0 salah** & *(di Murojaah)* **0 Hint** | **Maks. 1 salah** (akurasi ≥ 98%), tanpa Checkpoint, & *(di Murojaah)* **0 Hint** | Sempurna & teliti (*Mutqin* di Murojaah). |
| **⭐⭐ 2 Bintang** | **Maks. 1 salah** *(atau 0 salah dengan Hint di Murojaah)* | **Maks. 2 salah** tanpa Checkpoint | Hafalan kuat, tinggal pemantapan kecil. |
| **⭐ 1 Bintang** | Tuntas level sebelum nyawa habis | Tuntas level *(termasuk jika memakai Checkpoint)* | Lulus dasar (membuka surat berikutnya pada 5 surat pertama). |

### 7.2. Combo & Kecepatan (Khusus Keseruan & Bonus XP)
- Tidak ada *countdown timer* yang memaksa kalah.
- Menjawab benar & cepat beruntun memicu multiplier XP: `Combo 1–4` (`×1.0`) → `Combo 5–9` (`×1.5` *"Lancar!"*) → `Combo 10–19` (`×2.0` *"Mantap!"*) → `Combo 20+` (`×3.0` *"Istiqamah!"*).

### 7.3. Sesi Anti-Cheat Server, Hardening, & Kebijakan Online-First PWA
1. **Alur Sesi 2-Langkah + Hardening `sesi_juz30`:**
   - `POST /api/juz30/mulai`: membuka 1 sesi aktif per peserta (sesi lama yang masih menggantung otomatis dibatalkan), menetapkan `kadaluarsa_pada = now() + 45 menit`, dan menerapkan *rate limit* maks. **20 sesi selesai / jam / peserta**.
   - `POST /api/juz30/selesai`: menolak jika sesi tidak ditemukan, sudah terpakai, atau kedaluwarsa; menghitung `durasi_detik` asli dari selisih timestamp server (`durasi_detik >= total_kata * 0.35`); menghitung resmi `bintang` & `xp` di server; serta memblokir `demo_admin` (`403`).
   - *Catatan Kejujuran Teknis:* Karena validasi tap terjadi di client demi responsivitas 0 ms, mekanisme ini berfungsi sebagai **penghalang kecurangan wajar (*deterrent*)**, bukan jaminan kriptografis anti-manipulasi klien 100%.
2. **Kebijakan Online-First (Selaras `public/sw.js`):**
   - [sw.js](file:///d:/Arkana-LMS/public/sw.js) sengaja menghapus cache saat `activate` dan menjalankan navigasi *network-only* agar terbebas dari bug cache versi lama. Oleh karena itu, `/hafalan` bersifat **online-first saat dibuka**; namun selama sesi bermain berjalan, 0 request jaringan dibutuhkan karena data surat dimuat dari bundle JSON lokal.
   - Jika koneksi terputus tepat saat menekan Selesai, payload sesi masuk antrean `localStorage` dan otomatis dikirim ulang begitu koneksi kembali (dalam batas TTL sesi 45 menit).

---

## 8. Game Feel, Adab Audio, & Papan Peringkat Beradab

### 8.1. Kebijakan Adab Audio & SRS Ringan
- **SFX & Audio Murattal Default OFF** (menghormati adab ruang kelas/masjid dan mencegah lantunan ayat bertabrakan saat combo).
- Audio murattal (`EveryAyah 64kbps`, *single-track* 1 ayat utuh, fallback `cdn.islamic.network`) hanya hadir di Fase 2 sebagai **hint audio *on-demand*** (Mode Menghafal) atau di **layar review / *Ayat Rawan***.
- **`ayat_rawan_json` (Fase 2):** Maks. 25 ayat terbaru; sebuah ayat otomatis keluar dari daftar rawan setelah dijawab benar **2× berturut-turut tanpa salah** di Mode Murojaah.

### 8.2. Papan Peringkat Juz 30 (Anti-Double-Counting, Jalur Pemula, & Adab)
1. **Aturan Anti-Hitung-Ganda (*No Double Counting* Sub-Level vs Full Surat):**
   - Untuk surat pendek (1 level): bobotnya = jumlah kata surat tersebut.
   - Untuk surat menengah/panjang (sub-level + Level Full Surat): **bobot kata & XP surat yang masuk ke peringkat adalah `MAX(total sub-level surat, nilai Level Full Surat)`** — sehingga 1 surat (mis. An-Naba' 173 kata) tidak pernah dihitung ganda menjadi 346 kata!
2. **Definisi Eksplisit "Surat Tuntas Emas":**
   - Surat pendek (1 level): Level 1 selesai di Mode Murojaah dengan **≥ 2 Bintang Emas**.
   - Surat menengah/panjang: **Level Full Surat** selesai di Mode Murojaah dengan **≥ 2 Bintang Emas** *(atau seluruh sub-level surat tersebut selesai dengan ≥ 2 Bintang Emas)*.
3. **Formula Peringkat yang Tegas untuk Kedua Filter:**
   - **Cakupan `Semua Juz 30` (Tab `Murojaah` / Tab `Menghafal`):**
     1. **Prioritas #1:** Jumlah **Surat Tuntas** (pada mode terpilih — memberi jalur persaingan terpisah yang ramah pemula di tab `Menghafal`!).
     2. **Prioritas #2:** **Poin Bobot Kata** (anti-ganda: $\sum \text{bobot terbaik per surat}$).
     3. **Prioritas #3:** **Total XP Terbaik** (anti-ganda & anti-*XP grinding*).
   - **Cakupan `Per Surat` (spesifik 1 surat):**
     1. **Prioritas #1:** **Bintang Terbaik Surat Tersebut** (nilai bintang Level Full Surat, atau jumlah bintang sub-level jika Full belum tuntas).
     2. **Prioritas #2:** **Kesalahan Terkecil** pada surat tersebut.
     3. **Prioritas #3:** **XP Terbaik Surat Tersebut** *(sehingga 100% mampu meranking peserta secara tajam di 1 surat!)*.
4. **Sensitivitas Budaya & Keselarasan Default:**
   - **Saklar Admin `leaderboard_juz30_publik boolean NOT NULL DEFAULT false`** — **100% selaras** dengan default `leaderboard_publik` pada [schema.sql](file:///d:/Arkana-LMS/supabase/schema.sql#L61)! Admin secara sadar mengaktifkannya jika menginginkan papan peringkat di lembaganya.
   - **Mode Anonim Peserta (`tampil_anonim`):** Opsi tampil sebagai **"Hamba Allah"** di Papan Peringkat untuk menjaga keikhlasan dan menghindari riya'.
   - Nama peserta lain mengikuti `sensorNamaPublik`; akun Admin & Editor dikecualikan dari papan peringkat peserta.

---

## 9. Arsitektur Data, Sumber Kanonik Tunggal, Lisensi, & Skema DB

### 9.1. Sumber Teks Kanonik Tunggal: Tanzil Uthmani (`CC BY 3.0`)
Menghilangkan kontradiksi dua sumber (di mana audit menunjukkan 8 ayat seperti `79:20`, `79:25`, `80:25` berbeda antara Quran.com dan Tanzil):
- **1 Sumber Kanonik Tunggal:** Script `scripts/unduh-juz30.mjs` mengambil **teks Utsmani *verbatim* resmi dari Tanzil Project (`quran-uthmani.txt`)**, lalu memecah kata secara deterministik berdasarkan batas spasi asli Tanzil **tanpa mengubah, menambah, atau menghapus 1 huruf/harakat pun**, dan menghasilkan:
  - 37 berkas `src/data/juz30/078.json` s.d. `114.json` (~2–15 KB/surat, dimuat via *dynamic import*).
  - `src/data/juz30/indeks-kata.json` (kamus 1.448 kata unik + indeks transisi konteks untuk Tier-1 & fitur morfologi untuk Tier-2).
- **Verifikasi Otomatis (`scripts/cek-juz30.mjs` — Terpasang di `prebuild`):**
  - Memastikan `ayat.kata.join(" ") === teks_asli_tanzil` untuk seluruh **564 ayat** (100% *verbatim* eksak!) + checksum SHA-256 dataset.
  - Ditambah **tinjauan manual 1× oleh pengajar/ustadz** sebelum rilis produksi, khususnya pada 19 kata bertanda waqaf dan ayat-ayat berharakat kompleks.

### 9.2. Kepatuhan Lisensi & Distribusi Repo (`LMS` & `ArkanaCBT`)
- **Teks Arab Tanzil Uthmani (`CC BY 3.0`):** Salinan *verbatim*, mencantumkan `NOTICE-QURAN-DATA.md` di root repo serta modal **"Info & Sumber Data"** di halaman `/hafalan` berisi:
  - Notice hak cipta resmi Tanzil Project + lisensi Creative Commons Attribution 3.0 + tautan aktif `https://tanzil.net`.
- **Terjemahan Kemenag RI:** Ditunda ke Fase 2 (dan bila nanti ditambahkan, wajib menyertakan atribusi resmi Kementerian Agama RI tanpa modifikasi).
- **Audio Murattal (Fase 2 — EveryAyah 64kbps ~52 KB/ayat, fallback Islamic Network):** Terverifikasi `200 OK` (14 Des 2026), bebas *paywall*, mencantumkan kredit Qari Syekh Misyari Rasyid Alafasy & EveryAyah; bila kelak digunakan pada layanan berbayar, seluruh 564 ayat (~29 MB total) di-*self-host* di object storage sendiri.

### 9.3. Skema Database Supabase (`supabase/migrations/0013_minigame_juz30.sql`)
1. **`public.sesi_juz30`:** `id uuid PK`, `peserta_id uuid FK`, `nomor_surat smallint`, `nomor_level smallint`, `mode text`, `total_kata smallint`, `waktu_mulai timestamptz DEFAULT now()`, `kadaluarsa_pada timestamptz NOT NULL`, `selesai_pada timestamptz`, `dibatalkan boolean NOT NULL DEFAULT false`.
2. **`public.progres_juz30`:** `id uuid PK`, `peserta_id uuid FK`, `nomor_surat smallint (78–114)`, `nomor_level smallint`, `adalah_full_surat boolean NOT NULL DEFAULT false`, `mode text ('menghafal'|'murojaah')`, `jumlah_kata smallint`, `bintang smallint (0–3)`, `xp_terbaik integer`, `combo_terbaik integer`, `kesalahan_terkecil integer`, `jumlah_selesai integer`, `terakhir_main timestamptz`, `UNIQUE (peserta_id, nomor_surat, nomor_level, mode)`.
   - Indeks: `idx_progres_juz30_rank ON (mode, nomor_surat, bintang DESC, kesalahan_terkecil ASC, xp_terbaik DESC)`.
3. **`public.statistik_juz30`:** `peserta_id uuid PK FK`, `surat_tuntas_emas smallint DEFAULT 0`, `poin_bobot_emas integer DEFAULT 0`, `surat_tuntas_biru smallint DEFAULT 0`, `poin_bobot_biru integer DEFAULT 0`, `total_xp_terbaik integer DEFAULT 0`, `streak_hari integer DEFAULT 0`, `terakhir_aktif_tanggal date`, `tampil_anonim boolean DEFAULT false`, `ayat_rawan_json jsonb DEFAULT '[]'::jsonb`, `updated_at timestamptz`.
4. **`public.laporan_teks_juz30` (Terpisah dari `pesan_peserta`!):** `id uuid PK`, `pelapor_id uuid FK`, `nomor_surat smallint`, `nomor_ayat smallint`, `kata_indeks smallint`, `catatan text CHECK (char_length(trim(catatan)) BETWEEN 3 AND 500)`, `status text DEFAULT 'baru' CHECK (status IN ('baru','ditinjau','selesai'))`, `created_at timestamptz DEFAULT now()`.
5. **`public.pengaturan_situs`:**
   - `aktif_minigame_juz30 boolean NOT NULL DEFAULT true`
   - `leaderboard_juz30_publik boolean NOT NULL DEFAULT false` *(selaras `leaderboard_publik`)*.
6. **Keamanan RLS:** Peserta hanya akses baris miliknya (`auth.uid()`), staf boleh `SELECT`, `demo_admin` diblokir pada seluruh mutasi (`403`), dan `laporan_teks_juz30` memiliki rate-limit maks. 5 laporan/jam/peserta.

### 9.4. API Endpoints
- `GET /api/juz30/progres` — Progres 37 surat (~83 level), status kunci 5 surat awal, statistik, preferensi anonim, dan `ayat_rawan`.
- `POST /api/juz30/mulai` — Buka sesi 45 menit (batalkan sesi gantung sebelumnya, blokir `demo_admin`, rate-limit).
- `POST /api/juz30/selesai` — Verifikasi `sesi_id` + TTL + durasi server, hitung bintang (murni akurasi+hint) & XP anti-ganda, update `progres_juz30` + `statistik_juz30`.
- `GET /api/juz30/leaderboard` — Peringkat Juz 30 (hanya aktif jika `leaderboard_juz30_publik = true` atau diminta staf), mendukung tab `Murojaah` & `Menghafal`, cakupan `Semua Juz 30` & `Per Surat`, eksklusi staf, `sensorNamaPublik` / *"Hamba Allah"*.
- `POST /api/juz30/lapor-teks` — Mencatat laporan kesalahan teks ke `laporan_teks_juz30`.

---

## 10. Daftar Risiko & Mitigasi

| Risiko | Dampak | Mitigasi |
| :--- | :--- | :--- |
| Kesalahan huruf/harakat mushaf | Sangat Tinggi | Sumber tunggal **Tanzil Uthmani *verbatim*** + `scripts/cek-juz30.mjs` di `prebuild` + tinjauan 1× ustadz + tombol lapor ke `laporan_teks_juz30`. |
| Harakat bertabrakan / kata panjang meluap di HP `360px` | Sedang | Uji render seluruh 1.448 kata unik (termasuk kata 18 char) pada `Scheherazade New` + *auto-scale* + fallback `Amiri Quran`. |
| Tabrakan posisi FAB / tertutup bottom navbar | Sedang | 1 kontainer flex FAB bersama di `AppShellPeserta` + layar bermain imersif di luar `AppShellPeserta` (`100dvh`). |
| Migrasi `0013` belum dijalankan di instance lama | Tinggi | *Graceful Migration Guard*: cek ketersediaan kolom/tabel; sembunyikan FAB dengan aman tanpa error. |
| Manipulasi skor dari browser | Rendah–Sedang | Sesi `mulai`/`selesai` berbasis timestamp server + TTL 45 menit + rate-limit + anti-double-counting XP (berfungsi sebagai *deterrent* proporsional). |

---

## 11. Peta Jalan Implementasi Bertahap (*Phased Rollout*)

- **Fase 1a — Core Playable MVP:**
  1. Script `scripts/unduh-juz30.mjs` (sumber tunggal Tanzil Uthmani *verbatim* + `indeks-kata.json` + `NOTICE-QURAN-DATA.md`) & `scripts/cek-juz30.mjs` di `prebuild`.
  2. Fungsi murni teruji di `src/lib/juz30/` (pemotong level 30–45 kata maks 55 & gabung ekor < 15, normalisasi harakat + sembunyi waqaf di ubin, generator pengecoh 3-tier konkret, kalkulator bintang murni akurasi & anti-ganda XP).
  3. Migrasi `0013_minigame_juz30.sql` (+ `sesi_juz30`, `progres_juz30`, `statistik_juz30`, `laporan_teks_juz30`, RLS, indeks, `aktif_minigame_juz30`, `leaderboard_juz30_publik DEFAULT false`, *Graceful Migration Guard*).
  4. Lobby `/hafalan` (Grid 3 kolom, 5 surat awal berurutan → 32 bebas) & Layar Bermain Imersif `/hafalan/[surat]/[level]` di luar `AppShellPeserta` (`Scheherazade New` *scoped*, Basmalah khusus Lv.1/Full, Menghafal *Ghost-Text* + Murojaah *Progressive Reveal*, Grid 3×2 re-shuffle, Hint `💡` adaptif, Checkpoint, Pause + Back Guard, Modal Kemenangan Personal, tombol *Laporkan Kesalahan Teks*).
  5. API `GET /progres`, `POST /mulai`, `POST /selesai`, `POST /lapor-teks` + offline retry queue (online-first).

- **Fase 1b — Papan Peringkat, Combo Juice, & Kontainer FAB Bersama:**
  1. **Tab Peringkat Juz 30** (Tab `Murojaah` & `Menghafal`, cakupan `Semua Juz 30` & `Per Surat`, anti-double-counting, opsi *Hamba Allah*, saklar `leaderboard_juz30_publik`, eksklusi staf).
  2. Efek *Combo Juice* (multiplier XP `×1.0`–`×3.0`, Web Audio SFX **default OFF**, haptic feedback, `prefers-reduced-motion`).
  3. **Kontainer FAB Bersama** di `AppShellPeserta` (menyatukan FAB Mini-Game + Tanya Ustadz / Switch-to-Admin tanpa tumpang tindih + `pb-28`/`pb-32` + pintasan sidebar desktop).

- **Fase 2 — Retensi, Riwayat Pekanan, Audio Beradab, & Terjemahan Opsional:**
  1. Tabel log `riwayat_juz30` untuk filter leaderboard **Pekan Ini / Bulan Ini** & Streak harian WIB.
  2. Hint/Review Audio murattal 1 ayat utuh (*default OFF*, EveryAyah 64kbps + fallback Islamic Network).
  3. Sesi kilat **"Ayat yang Sering Lupa"** (`ayat_rawan_json` maks. 25 ayat + *auto-pruning* 2× benar Murojaah).
  4. Opsi terjemahan Indonesia Kemenag (setelah verifikasi atribusi & toggle di Mode Menghafal).

- **Fase 3 — Sosial & Pantauan Admin:**
  1. Integrasi **Share Poster Capaian Juz 30** ke grup WA (`PRD-SHARE-POSTER-LEADERBOARD.md`).
  2. Dasbor pantauan progres hafalan & kelola `laporan_teks_juz30` di `/admin/hafalan`.

---

## 12. Kriteria Penerimaan (*Acceptance Criteria*) & Rencana Uji
1. **Unit Test Fungsi Murni (`src/lib/juz30/`):**
   - Pemotong level memotong 37 surat (~83 level), selalu berhenti di akhir ayat, tidak pernah melebihi 55 kata pada sub-level, dan menggabungkan ekor < 15 kata.
   - Generator 6 ubin selalu menghasilkan 6 kata unik, menyembunyikan waqaf pada label tombol, mempertahankan perbedaan harakat bermakna (`عَلِمَ` ≠ `عُلِمَ`), dan memakai konteks akhir ayat sebelumnya untuk kata pertama ayat.
   - Kalkulator bintang memberi 3 Bintang meskipun durasi lambat (asalkan salah & hint memenuhi syarat), bebas celah 61–80 kata, dan tidak menghitung ganda bobot sub-level vs Full Surat.
2. **Verifikasi Teks (`node scripts/cek-juz30.mjs`):**
   - `ayat.kata.join(" ") === teks_tanzil` lolos 100% pada seluruh 564 ayat (2.308 kata, 1.448 kata unik).
3. **Uji UX Mobile (`360px` & `390px`):**
   - Kata 18 karakter Unicode (`وَٱلْمَلَـٰٓئِكَةُ`, `وَلِأَنْعَـٰمِكُمْ`, `ٱلْمُتَنَـٰفِسُونَ`) terbaca utuh di Grid `3×2`.
   - Layar bermain imersif 100% bebas dari bottom navbar, memiliki Pause saat *background* & konfirmasi Back, dan 0 *layout shift* di Mode Murojaah.
   - Kontainer FAB bersama tidak bertabrakan pada akun Peserta maupun Staf (`Switch-to-Admin`) dan tidak menutupi kartu terbawah.
4. **Uji Keamanan & Peran:**
   - `sesi_juz30` kedaluwarsa (> 45 menit), dipakai ulang, atau durasi `< total_kata * 0.35` ditolak server.
   - `demo_admin` mendapat HTTP `403`; skor staf tidak tampil di Leaderboard; `leaderboard_juz30_publik` bawaan `false`.
   - Jika migrasi `0013` belum dijalankan, portal peserta berjalan normal tanpa error dan FAB tersembunyi rapi.
