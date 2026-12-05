# Landing Page Khusus (`src/landing-custom/`)

Folder ini berisi komponen React (`.tsx`) untuk **Sumber Landing Page: Folder Khusus** yang dapat dipilih Admin di halaman `/admin/pengaturan`.

- **Pembuat**: Kerangka awal ArkanaCBT (Fase 1)
- **Bagian di dalamnya**:
  - Header navigasi sederhana (`namaSitus`, tautan papan peringkat jika publik, tombol masuk/dasbor).
  - Banner penanda kerangka (`KERANGKA LANDING CUSTOM — BOLEH DIGANTI`).
  - Bagian Hero dengan tombol ajakan utama menuju `/login` atau `/ujian`.
  - Daftar ringkas ujian yang sedang dibuka (`ujianPublik`).
- **Aset yang dipakai**: Belum ada aset eksternal. Jika ingin menambahkan gambar atau ikon lokal, letakkan di `public/landing-custom/` dan rujuk sebagai `/landing-custom/<nama-berkas>`.

Untuk panduan lengkap cara mengganti tampilan ini (termasuk dengan bantuan AI), baca berkas `PANDUAN.md` di folder yang sama.
