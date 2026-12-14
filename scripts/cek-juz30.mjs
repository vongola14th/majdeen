/**
 * Verifikasi integritas dataset Juz 30 (Tanzil Uthmani v1.1, CC BY 3.0).
 * Dipasang di prebuild untuk memastikan tidak ada 1 huruf/harakat pun yang berubah atau hilang.
 *
 * Jalankan: node scripts/cek-juz30.mjs
 */
import crypto from "crypto";
import fs from "fs";
import path from "path";

const dirData = path.join(process.cwd(), "src", "data", "juz30");
const fileChecksum = path.join(dirData, "checksum.json");
const fileNotice = path.join(process.cwd(), "NOTICE-QURAN-DATA.md");

function sha256(str) {
  return crypto.createHash("sha256").update(str, "utf8").digest("hex");
}

function gagal(pesan) {
  console.error(`✗ [cek-juz30] ${pesan}`);
  process.exit(1);
}

if (!fs.existsSync(fileNotice)) {
  gagal("Berkas lisensi NOTICE-QURAN-DATA.md wajib ada (CC BY 3.0 Tanzil Project).");
}

if (!fs.existsSync(fileChecksum)) {
  gagal("src/data/juz30/checksum.json tidak ditemukan. Jalankan: node scripts/unduh-juz30.mjs");
}

const checksumData = JSON.parse(fs.readFileSync(fileChecksum, "utf8"));
const REGEX_HURUF_ARAB = /[\u0621-\u063A\u0641-\u064A\u0671]/;

let totalAyat = 0;
let totalKata = 0;

for (const [namaFile, expectedHash] of Object.entries(checksumData.files || {})) {
  const lokasi = path.join(dirData, namaFile);
  if (!fs.existsSync(lokasi)) {
    gagal(`Berkas hilang: src/data/juz30/${namaFile}`);
  }
  const isi = fs.readFileSync(lokasi, "utf8").replace(/\r\n/g, "\n");
  const actualHash = sha256(isi);
  if (actualHash !== expectedHash) {
    gagal(`Checksum SHA-256 tidak cocok untuk ${namaFile}. Jangan ubah teks Al-Qur'an secara manual.`);
  }

  if (/^\d{3}\.json$/.test(namaFile)) {
    const surat = JSON.parse(isi);
    if (!Array.isArray(surat.ayat) || surat.ayat.length === 0) {
      gagal(`Daftar ayat kosong pada ${namaFile}`);
    }
    for (const a of surat.ayat) {
      if (!Array.isArray(a.kata) || a.kata.length === 0) {
        gagal(`Token kata kosong pada ${surat.nomor}:${a.nomor}`);
      }
      if (a.kata.join(" ") !== a.teks) {
        gagal(`Verifikasi verbatim gagal pada ${surat.nomor}:${a.nomor} (kata.join(" ") !== teks).`);
      }
      for (const tok of a.kata) {
        if (!REGEX_HURUF_ARAB.test(tok)) {
          gagal(`Token tanpa huruf Arab ditemukan pada ${surat.nomor}:${a.nomor}: ${tok}`);
        }
      }
      totalAyat += 1;
      totalKata += a.kata.length;
    }
  }
}

if (totalAyat !== 564) {
  gagal(`Total ayat Juz 30 harus 564, ditemukan ${totalAyat}.`);
}
if (totalKata !== checksumData.total_kata) {
  gagal(`Total kata tidak cocok (${totalKata} !== ${checksumData.total_kata}).`);
}

console.log(
  `✓ Pemeriksaan integritas & SHA-256 dataset Juz 30 Tanzil lolos (37 surat, ${totalAyat} ayat, ${totalKata} kata verbatim).`
);
