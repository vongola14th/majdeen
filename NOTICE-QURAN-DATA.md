# Pemberitahuan Data Al-Qur'an & Lisensi (Juz 30)

Berkas teks Al-Qur'an Juz 30 (Surah 78 An-Naba' s.d. Surah 114 An-Nas) yang berada di direktori `src/data/juz30/` bersumber langsung secara *verbatim* (tanpa mengubah huruf maupun harakat) dari **Tanzil Project**.

## Lisensi & Hak Cipta Sumber
- **Sumber Teks Arab (Rasm Utsmani):** [Tanzil Project](https://tanzil.net) (Uthmani, Version 1.1)
- **Hak Cipta:** `Tanzil Quran Text Copyright (C) 2007-2026 Tanzil Project`
- **Lisensi:** Creative Commons Attribution 3.0 (`CC BY 3.0`) — https://creativecommons.org/licenses/by/3.0/
- **Ketentuan Penggunaan:** Penyalinan dan distribusi *verbatim* diizinkan dengan menyertakan atribusi dan tautan ke [https://tanzil.net](https://tanzil.net). Dilarang mengubah, menambah, atau mengurangi isi teks Al-Qur'an.

## Integritas Dataset
Setiap pembaruan build aplikasi menjalankan verifikasi otomatis `node scripts/cek-juz30.mjs` untuk memastikan:
1. Seluruh 37 surat (564 ayat) hadir lengkap tanpa kehilangan satu pun ayat atau kata.
2. Penggabungan ulang setiap token kata (`kata.join(" ")`) identik 100% (*verbatim*) dengan teks ayat sumber Tanzil.
3. Checksum SHA-256 seluruh berkas JSON cocok dengan `src/data/juz30/checksum.json`.
