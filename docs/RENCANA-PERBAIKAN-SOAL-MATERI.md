# Rencana: Perbaikan Tautan Soal, Editor Ringkasan, dan Tombol Soal di Materi

Disusun dari pembacaan kode pada commit `700eae2`. Belum ada yang dijalankan atau diuji. Nomor baris bisa bergeser setelah ada perubahan.

Urutan kerja: **A (bug) → B (editor ringkasan) → C (tombol soal) → D (pengaturan kuis) → E (durasi & transkrip)**. C bergantung pada A, D pada A dan C. B dan E berdiri sendiri. Kerjakan E1 lebih awal bila sudah ada peserta yang menyimak. Tidak perlu migrasi database.

---

## A. Perbaikan Bug

### A1. Tombol Terbit/Tutup cepat melepas ujian dari kelasnya (kerjakan pertama)
- **Penyebab:** tombol status cepat di `src/components/DasborUjian.tsx` (±baris 440–475) mengirim PATCH tanpa `kelas_id`, `aktif_sertifikat`, `aktif_pesan_peserta`, dan `prompt_pesan_peserta`. `validasiPayloadUjian` (`src/app/api/admin/ujian/route.ts`) menganggap yang tidak dikirim sebagai `null`/`false`.
- **Akibat:**
  - Ujian kelas tanpa tautan materi menjadi ujian mandiri, sehingga **terbuka untuk semua peserta**.
  - Ujian yang punya tautan materi gagal diubah statusnya (ditolak trigger "Lepaskan tautan materi").
  - Sertifikat dan pesan peserta ikut mati.
- **Perbaikan:** di handler PATCH, bila body hanya berisi `id` dan `status`, perbarui kolom `status` saja (tetap dengan pemeriksaan minimal 1 soal aktif dan push terbit). Tombol cepat cukup mengirim dua kolom itu.
- **Cek data:** lihat ujian yang seharusnya milik kelas atau bersertifikat tetapi sekarang tidak, lalu atur ulang.

### A2. Membuka lalu menyimpan Edit menghapus gerbang
- **Penyebab:** `bukaModalEdit` selalu mengisi `materi_gerbang_id: ""` (±baris 290), lalu simpan mengirim `ujian_materi: []`.
- **Perbaikan:**
  1. `GET /api/admin/ujian` ikut mengembalikan baris `ujian_materi` tiap ujian.
  2. `bukaModalEdit` mengisi materi, `wajib`, `gerbang`, dan `jeda_ulang_menit` dari data itu.
  3. Kirim `ujian_materi` **hanya bila admin mengubah bagian koneksi** (simpan penanda `tautanDiubah`), atau bila kelasnya diganti.
  4. Bila ujian punya lebih dari satu baris (ujian akhir dengan banyak prasyarat), form satu pilihan tidak boleh menimpanya. Tampilkan daftarnya sebagai baca saja.

### A3. Tautan tidak tersimpan saat membuat ujian baru
- **Penyebab:** handler `POST` di `route.ts` tidak membaca `body.ujian_materi`.
- **Perbaikan:** pindahkan blok sinkronisasi dari PATCH ke fungsi `sinkronTautanMateri(adminDb, ujianId, kelasId, daftar)` dan panggil dari keduanya. Periksa juga error dari `delete`. Bila insert tautan gagal pada ujian baru, hapus ujian itu agar tidak yatim.

### A4. Hanya satu soal gerbang per materi yang dihitung
- **Penyebab:** `petaGerbang` di `src/lib/jalur-belajar.ts` (±baris 160) menyimpan satu relasi per materi, sehingga yang lain tertimpa.
- **Perbaikan:** kumpulkan sebagai array. `tuntas` bila **semua** lulus. Untuk field `gerbang` yang dipakai UI, isi dengan gerbang pertama yang belum lulus (atau yang terakhir bila semua lulus), sehingga tipe data tidak perlu berubah.

### A5. Lulus karena pelanggaran masih dianggap sah
- **Perbaikan:** pada perhitungan `sudahLulus` (file yang sama), terima hanya `status` `selesai` atau `auto_submit_waktu`.

### Uji bagian A
- [ ] Terbit/Tutup cepat: kelas, sertifikat, dan pesan peserta tidak berubah.
- [ ] Buat ujian baru dengan gerbang: tautannya tersimpan.
- [ ] Edit lalu simpan tanpa menyentuh koneksi: tautan tetap ada.
- [ ] Dua gerbang di satu materi: lulus satu saja masih terkunci.
- [ ] Percobaan `auto_submit_pelanggaran` dengan nilai tinggi: tetap terkunci.

> Uji kunci materi harus memakai **akun peserta**. `admin`, `editor_soal`, dan `demo_admin` sengaja melewati semua kunci (`src/lib/akses-kelas.ts`).

---

## B. Ringkasan Materi dengan Editor WYSIWYG

Sekarang kolom ringkasan adalah `<textarea>` berisi HTML mentah (`src/components/admin/KelolaKelasDanMateri.tsx` ±baris 1256).

1. **Jadikan editor pengumuman reusable.** Ganti nama `EditorTeksPengumuman.tsx` menjadi `EditorTeksKaya.tsx` (perbarui impor di `KelolaPengumumanAdmin.tsx`). Tidak perlu dependensi baru, TipTap sudah terpasang.
2. **Simpan arah teks.** Sekarang tombol RTL hanya state lokal. Tambahkan prop opsional `arah` dan `onUbahArah`, lalu sambungkan ke `mRingkasanDir`.
3. **Warna teks (opsional).** Tambahkan `TextStyle` dan `Color` seperti di `EditorSoal.tsx`. Sanitasi server sudah mengizinkan `color`.
4. **Pasang di form materi.** Ganti textarea dengan `<EditorTeksKaya nilaiAwal={mRingkasanHtml} onChange={setMRingkasanHtml} ... />`. Beri `key={materiEditId ?? "baru"}` agar isi dan riwayat undo tidak terbawa antar materi.
5. **Editor kosong.** TipTap menghasilkan `<p></p>` saat kosong. Ubah menjadi `""` sebelum disimpan agar peserta melihat pesan "Belum ada ringkasan".
6. **Perbaiki tampilan hasil.** Proyek ini tidak memasang `@tailwindcss/typography`, jadi kelas `prose` tidak berefek dan daftar serta subjudul tampil polos. Tambahkan gaya `.konten-html` (`ul`, `ol`, `h2`, `h3`, `blockquote`, `a`, `p`) di `src/app/globals.css`, lalu pakai di:
   - `PemutarMateriInteraktif.tsx` (±baris 845),
   - `DetailPengumumanClient.tsx` (±baris 144),
   - area ketik editor itu sendiri.

### Uji bagian B
- [ ] Tebal, daftar, subjudul, tautan, rata tengah, dan teks Arab tampil sama di editor dan di halaman peserta.
- [ ] Edit materi lama: isinya termuat.
- [ ] Ringkasan yang dikosongkan tersimpan sebagai kosong.
- [ ] Editor pengumuman tetap berfungsi.

---

## C. Buat Soal Langsung dari Materi

### C1. Tampilan (tiap baris materi di `/admin/materi`)

| Keadaan | Yang tampil |
|---|---|
| Belum ada soal | **Buat soal** dan **Pakai ujian yang ada** |
| Draf | Jumlah soal, **Isi soal**, **Terbitkan**, **Lepas** |
| Terbit | Label "Gerbang KKM aktif", **Isi soal**, **Lepas** |

Bila kelas bermode `bebas`, beri keterangan bahwa gerbang belum mengunci apa pun sampai kelas diubah ke `bertingkat`.

### C2. API baru: `src/app/api/admin/materi/[id]/soal/route.ts`
Semua metode memakai `bolehTulisStaf`.

- `POST {}`: buat ujian lalu tautkan, kembalikan `ujian_id`. Nilai awal:

  | Kolom | Nilai |
  |---|---|
  | `judul` | `Soal: {judul materi}` |
  | `kelas_id` | dari materi |
  | `status` | `draf` |
  | `maks_percobaan` | `null` |
  | `tampilkan_pembahasan` | `tidak_pernah` |
  | `acak_soal`, `acak_pilihan` | `true` |
  | `nilai_kelulusan` | bawaan pengaturan situs |
  | `aktif_sertifikat` | `false` |
  | tautan | `gerbang` dan `wajib` `true`, `jeda_ulang_menit` 30 |

- `POST { ujian_id }`: tautkan ujian yang sudah ada. Hanya ujian dari kelas yang sama dan belum menjadi gerbang materi lain.
- `PATCH { ujian_id, status }`: terbitkan atau tarik ke draf (wajib minimal 1 soal aktif untuk terbit).
- `DELETE ?ujian_id=`: hapus tautannya saja, ujiannya tetap ada.

Ujian gerbang tidak mengirim push, jadi terbit dari sini tidak perlu logika notifikasi.

### C3. Alur admin
`Buat soal` → diarahkan ke `/admin/ujian/{id}/soal` → isi soal → kembali ke materi → **Terbitkan**.

Data `ujian_terhubung` sudah dikirim `GET /api/admin/materi`; tambahkan jumlah soal aktifnya.

### Uji bagian C
- [ ] Buat soal dari materi 1, isi, terbitkan. Akun peserta: materi 2 terkunci sampai materi 1 disimak dan soalnya lulus KKM.
- [ ] Gagal KKM: jeda 30 menit berlaku.
- [ ] Lepas tautan: materi 2 terbuka setelah materi 1 disimak.
- [ ] Soal materi tidak muncul di katalog `/ujian`, tetapi hasilnya masuk papan peringkat.
- [ ] `demo_admin` tidak bisa membuat, menerbitkan, atau melepas.

---

## D. Pengaturan Kuis dari Halaman Materi

Lanjutan bagian C. Membuat soal tetap sekali klik dengan nilai bawaan; pengaturannya diubah lewat tombol **Atur**. Tidak perlu migrasi database.

### D1. Baris soal
Tampilkan ringkasan aturan di bawah judul:

```text
🏅 Soal: Test   [Draf • 1 soal]
   KKM 70 • semua soal • tanpa timer • ulang tanpa batas, jeda 30 mnt
                                  [Atur] [Isi soal] [Terbitkan] [Lepas]
```

### D2. Isi jendela "Atur"

| Pengaturan | Disimpan di | Bawaan |
|---|---|---|
| Nilai lulus (0–100) | `ujian.nilai_kelulusan` | bawaan situs |
| Jumlah soal keluar: **Semua** / angka tertentu | `ujian.jumlah_soal_tampil` | Semua |
| Batas waktu: mati / sekian menit | `ujian.timer_aktif`, `ujian.durasi_menit` | mati |
| Percobaan: tanpa batas / sekian kali | `ujian.maks_percobaan` | tanpa batas |
| Jeda sebelum mengulang (0–1440 menit) | `ujian_materi.jeda_ulang_menit` | 30 |
| Acak soal, acak pilihan | `ujian.acak_soal`, `ujian.acak_pilihan` | nyala |
| Tampilkan pembahasan | `ujian.tampilkan_pembahasan` | tidak pernah |

Di bawahnya ada tautan **Pengaturan lengkap** ke form Edit ujian (jadwal, sertifikat, pesan peserta, batas pelanggaran). Kerjakan A2 lebih dulu agar form itu tidak menghapus tautan.

Peringatan yang ditampilkan:
- Percobaan dibatasi: "Peserta yang jatahnya habis tidak bisa lanjut ke materi berikutnya."
- Pembahasan "langsung" dengan percobaan berulang: "Kunci jawaban bisa dihafal."
- KKM diubah setelah ada yang lulus: kelulusan lama tetap berlaku.

### D3. API (`src/app/api/admin/materi/[id]/soal/route.ts`)
1. PATCH sekarang mewajibkan `status`. Tambahkan cabang `{ ujian_id, pengaturan }` tanpa `status`.
2. Perbarui **hanya kolom yang dikirim**, dari daftar di D2. Jangan memakai `validasiPayloadUjian`, karena kolom yang tidak dikirim akan diisi ulang.
3. Validasi rentang tiap kolom sebelum menyimpan, dan pastikan tautan materi–ujian ada (sama seperti cabang status).
4. `GET /api/admin/materi` menyertakan nilai-nilai ini dan jumlah soal aktif di `ujian_terhubung`.

### D4. "Semua soal"
- Simpan sebagai `jumlah_soal_tampil = 200` (batas atas kolom). `/api/ujian/mulai` sudah mengambil `min(bank, angka)`, jadi tidak perlu diubah.
- Ubah nilai bawaan saat membuat soal dari `10` menjadi `200`. Dengan `10`, bank berisi lebih dari 10 soal hanya keluar sebagian.
- Semua tempat yang menampilkan angka mentah harus menampilkan `min(jumlah_soal_tampil, soal aktif)`, agar tidak tertulis "200 soal": `PemutarMateriInteraktif.tsx`, `PersiapanUjian.tsx`, `KelolaBankSoal.tsx`, `DasborUjian.tsx`, `opengraph-image.tsx` dan `page.tsx` ujian, serta `PratinjauUjianTamu.tsx`.
- Kuis yang sudah dibuat masih bernilai `10`; ubah lewat **Atur**.

### Uji bagian D
- [ ] Ubah hanya KKM: kolom lain dan kelas ujian tidak berubah.
- [ ] Ubah jeda: berlaku pada percobaan berikutnya.
- [ ] "Semua soal" dengan 5 soal tertulis "5 soal"; tambah soal ke-6, ikut keluar.
- [ ] Nilai di luar rentang ditolak.
- [ ] `demo_admin` tidak bisa menyimpan.

---

## E. Durasi Otomatis & Perapi Transkrip

Tidak perlu API key, dependensi baru, atau migrasi database. Berkas utama: `src/components/admin/KelolaKelasDanMateri.tsx`.

### E1. Durasi video dan audio otomatis
**Masalah:** durasi terisi angka bawaan `600`. Video yang lebih panjang dianggap selesai terlalu cepat. Video yang lebih pendek tidak pernah selesai, sehingga materi berikutnya terkunci terus.

1. Buat `src/lib/durasi-media.ts` (khusus klien):
   - `ambilDurasiYoutube(videoId)`: muat IFrame API (pola yang sama dengan `PemutarMateriInteraktif.tsx` ±baris 300), buat pemutar di elemen tersembunyi sementara, baca `getDuration()` setelah `onReady`, lalu `destroy()`. Bila masih `0`, mulai putar dalam keadaan bisu dan baca ulang. Beri batas waktu 10 detik dan tangani `onError`.
   - `ambilDurasiAudio(file)`: `new Audio(URL.createObjectURL(file))`, baca `duration` pada `loadedmetadata`, lalu lepaskan URL-nya.
2. Di form materi:
   - Ambil ulang tiap kali link YouTube berubah (tunggu ketikan berhenti). Kosongkan durasi lama lebih dulu, dan abaikan hasil dari link sebelumnya.
   - Kolom durasi jadi baca saja, tampil `mm:ss` atau `j:mm:ss`, dengan status "Membaca durasi…".
   - Hapus bawaan `"600"`, dan hapus cadangan `|| 60` saat menyimpan.
   - Bila gagal dibaca (privat, embed dimatikan, siaran langsung), tampilkan sebabnya. Boleh disimpan sebagai draf dengan isian manual, tetapi beri peringatan.
3. Audio mode hemat pada materi video: tolak bila selisih durasinya dengan video lebih dari 2 detik.
4. **Data lama:** buka lalu simpan ulang setiap materi yang durasinya `600`. Peserta yang sudah berstatus selesai tetap selesai, jadi periksa yang selesai pada video berdurasi lebih panjang.

### E2. Perapi transkrip tempelan
Admin menyalin dari "Tampilkan transkrip" di YouTube lalu menempelkannya ke kolom transkrip.

1. Buat fungsi murni `rapikanTranskrip(teks)` di `src/lib/transkrip.ts`:
   - Kenali waktu `m:ss`, `mm:ss`, atau `h:mm:ss`, baik di baris sendiri maupun di awal baris.
   - Gabungkan waktu dengan teks sesudahnya menjadi `[mm:ss] teks`.
   - Buang label baca layar seperti "5 detik" atau "1 minute, 5 seconds" yang muncul tepat sesudah baris waktu.
   - Teks tanpa waktu dibiarkan apa adanya, dan baris yang sudah berformat `[mm:ss]` tidak diubah.
2. Tambahkan tombol **Rapikan** di bawah kolom transkrip, dengan pilihan urungkan. Opsional: gabungkan potongan pendek menjadi satu paragraf per ±30 detik.
3. Pastikan pembaca transkrip (`PemutarMateriInteraktif.tsx` ±baris 493 dan 886) menerima `[mm:ss]` dan `[h:mm:ss]`.

Sebelum menulis regex-nya, salin satu transkrip asli dari YouTube dan jadikan bahan uji. Format salinannya bisa berbeda antara browser dan bahasa antarmuka.

### Uji bagian E
- [ ] Tempel link video panjang dan pendek: durasinya sesuai YouTube.
- [ ] Ganti link: durasi ikut berganti.
- [ ] Video privat: muncul pesan, tidak tersimpan dengan angka asal.
- [ ] Transkrip tempelan menjadi `[mm:ss] teks`, dan klik waktunya melompat dengan benar.
- [ ] Menekan **Rapikan** dua kali tidak mengubah hasil pertama.

> Teks otomatis YouTube untuk bahasa Indonesia bercampur istilah Arab bisa banyak salah. Periksa sebelum diterbitkan.

---

## Sebelum Rilis
```bash
npx tsc --noEmit
npm run build
```
