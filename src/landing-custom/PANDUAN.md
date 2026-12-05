# Panduan Mengganti Landing Page Khusus (Untuk Non-Teknis)

Panduan ini menjelaskan cara membuat atau mengganti halaman depan (landing page) ArkanaCBT menggunakan folder khusus `src/landing-custom/` — termasuk jika Anda meminta bantuan AI untuk mendesainkannya.

---

## 1. Di Mana Berkas Harus Ditaruh?

- **Kode tampilan utama**: `src/landing-custom/index.tsx`
- **Aset gambar / foto / ilustrasi**: `public/landing-custom/` (misalnya `public/landing-custom/hero.webp`, lalu di kode dipanggil sebagai `/landing-custom/hero.webp`).
- **Format wajib**: Harus berupa komponen React **TSX** (`index.tsx`), **BUKAN** `index.html`. Aplikasi Next.js tidak membaca `index.html` dari folder ini.

---

## 2. Data yang Diterima dari Server (Kontrak Props)

Komponen `LandingCustom` otomatis menerima data berikut dari server (Anda tidak perlu mengambil data dari database sendiri):

```ts
{
  namaSitus: string;          // Nama situs dari Pengaturan Admin
  logoUrl: string | null;     // Alamat logo situs (jika ada)
  teksSambutan: string | null;// Teks sambutan dari Pengaturan Admin
  sudahLogin: boolean;        // true jika pengunjung sudah masuk
  urlLogin: "/login";         // Tautan menuju halaman masuk/daftar
  urlUjian: "/ujian";         // Tautan menuju daftar ujian peserta
  urlLeaderboard: "/leaderboard" | null; // null jika papan peringkat tidak publik
  ujianPublik: Array<{
    id: string;
    judul: string;
    deskripsi: string | null;
  }>;
  leaderboardPublik: Array<{
    nama: string;
    nilaiTerakhir: number;
    rataRata: number;
  }> | null;
}
```

---

## 3. Aturan Wajib agar Tetap Aman dan Berjalan Lancar

1. **Berbahasa Indonesia penuh** dan **nyaman dibuka di HP** (mobile-first / responsif).
2. **Harus punya minimal satu tombol ajakan yang jelas**: arahkan ke `urlLogin` jika `sudahLogin === false`, atau ke `urlUjian` jika `sudahLogin === true`.
3. **Gunakan Tailwind CSS** yang sudah terpasang di proyek dan `next/image` untuk gambar.
4. **DILARANG** mengakses database langsung, memakai `SUPABASE_SERVICE_ROLE_KEY`, atau membaca variabel lingkungan rahasia apa pun.
5. **DILARANG** menambah layanan berbayar atau skrip pelacak eksternal tanpa izin pemilik proyek.
6. **JANGAN** mengubah rute aplikasi lain (`/login`, `/ujian`, `/admin`, `/leaderboard`, `/verify`, `/api`).

---

## 4. Contoh Prompt untuk Meminta Bantuan AI

Jika Anda ingin meminta AI membuatkan desain landing page baru, salin dan tempel instruksi ini:

> "Buatkan komponen React Next.js TypeScript + Tailwind CSS untuk berkas `src/landing-custom/index.tsx` dengan `export default function LandingCustom(props: LandingCustomProps)`. Gunakan tipe `LandingCustomProps` dari `@/types/database`. Desain harus modern, bersih, mobile-first, seluruh teks berbahasa Indonesia, warna utama biru dengan kontras tinggi agar mudah dibaca. Wajib ada tombol ajakan menuju `props.sudahLogin ? props.urlUjian : props.urlLogin`. Tampilkan juga daftar `props.ujianPublik` dan `props.leaderboardPublik` jika tidak null. Jangan mengakses database atau variabel lingkungan rahasia."

---

## 5. Cara Mengaktifkan & Cara Membatalkan

1. **Mengaktifkan**:
   - Simpan berkas baru ke `src/landing-custom/index.tsx` (dan gambar jika ada ke `public/landing-custom/`).
   - Commit ke Git dan deploy ulang ke Vercel.
   - Buka **Admin -> Pengaturan Situs**, ubah **Mode Beranda** menjadi `Landing Page` dan **Sumber Landing Page** menjadi `Folder Khusus`.
2. **Membatalkan (Kembali ke Bawaan)**:
   - Jika tampilan baru bermasalah atau ingin kembali ke versi standar, buka **Admin -> Pengaturan Situs** dan ubah **Sumber Landing Page** kembali ke `Bawaan`. Anda tidak perlu menghapus berkas di folder ini.
   - Jika berkas `src/landing-custom/index.tsx` rusak atau hilang, sistem otomatis kembali menampilkan Landing Page Bawaan agar situs tidak pernah kosong atau error.
