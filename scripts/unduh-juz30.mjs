/**
 * Mengunduh teks Al-Qur'an Rasm Utsmani resmi (verbatim) dari Tanzil Project (CC BY 3.0)
 * untuk Juz 30 (Surah 78 An-Naba' s.d. Surah 114 An-Nas) dan menyimpannya ke src/data/juz30/.
 *
 * Jalankan: node scripts/unduh-juz30.mjs
 */
import crypto from "crypto";
import fs from "fs";
import path from "path";

const URL_TANZIL =
  "https://tanzil.net/pub/download/index.php?quranType=uthmani&outType=txt-2&agree=true";

const META_JUZ30 = [
  { nomor: 78, nama_arab: "النبإ", nama_latin: "An-Naba'", arti: "Berita Besar" },
  { nomor: 79, nama_arab: "النازعات", nama_latin: "An-Nazi'at", arti: "Malaikat yang Mencabut" },
  { nomor: 80, nama_arab: "عبس", nama_latin: "'Abasa", arti: "Bermuka Masam" },
  { nomor: 81, nama_arab: "التكوير", nama_latin: "At-Takwir", arti: "Penggulungan" },
  { nomor: 82, nama_arab: "الإنفطار", nama_latin: "Al-Infithar", arti: "Terbelah" },
  { nomor: 83, nama_arab: "المطففين", nama_latin: "Al-Muthaffifin", arti: "Orang-Orang Curang" },
  { nomor: 84, nama_arab: "الإنشقاق", nama_latin: "Al-Insyiqaq", arti: "Terbelah" },
  { nomor: 85, nama_arab: "البروج", nama_latin: "Al-Buruj", arti: "Gugusan Bintang" },
  { nomor: 86, nama_arab: "الطارق", nama_latin: "Ath-Thariq", arti: "Yang Datang di Malam Hari" },
  { nomor: 87, nama_arab: "الأعلى", nama_latin: "Al-A'la", arti: "Yang Paling Tinggi" },
  { nomor: 88, nama_arab: "الغاشية", nama_latin: "Al-Ghasyiyah", arti: "Hari Kiamat" },
  { nomor: 89, nama_arab: "الفجر", nama_latin: "Al-Fajr", arti: "Fajar" },
  { nomor: 90, nama_arab: "البلد", nama_latin: "Al-Balad", arti: "Negeri" },
  { nomor: 91, nama_arab: "الشمس", nama_latin: "Asy-Syams", arti: "Matahari" },
  { nomor: 92, nama_arab: "الليل", nama_latin: "Al-Lail", arti: "Malam" },
  { nomor: 93, nama_arab: "الضحى", nama_latin: "Ad-Dhuha", arti: "Waktu Dhuha" },
  { nomor: 94, nama_arab: "الشرح", nama_latin: "Al-Insyirah", arti: "Kelapangan" },
  { nomor: 95, nama_arab: "التين", nama_latin: "At-Tin", arti: "Buah Tin" },
  { nomor: 96, nama_arab: "العلق", nama_latin: "Al-'Alaq", arti: "Segumpal Darah" },
  { nomor: 97, nama_arab: "القدر", nama_latin: "Al-Qadr", arti: "Kemuliaan" },
  { nomor: 98, nama_arab: "البينة", nama_latin: "Al-Bayyinah", arti: "Bukti Nyata" },
  { nomor: 99, nama_arab: "الزلزلة", nama_latin: "Az-Zalzalah", arti: "Kegoncangan" },
  { nomor: 100, nama_arab: "العاديات", nama_latin: "Al-'Adiyat", arti: "Kuda Perang yang Berlari" },
  { nomor: 101, nama_arab: "القارعة", nama_latin: "Al-Qari'ah", arti: "Hari Kiamat" },
  { nomor: 102, nama_arab: "التكاثر", nama_latin: "At-Takatsur", arti: "Bermegah-megahan" },
  { nomor: 103, nama_arab: "العصر", nama_latin: "Al-'Ashr", arti: "Masa" },
  { nomor: 104, nama_arab: "الهمزة", nama_latin: "Al-Humazah", arti: "Pengumpat" },
  { nomor: 105, nama_arab: "الفيل", nama_latin: "Al-Fil", arti: "Gajah" },
  { nomor: 106, nama_arab: "قريش", nama_latin: "Quraisy", arti: "Suku Quraisy" },
  { nomor: 107, nama_arab: "الماعون", nama_latin: "Al-Ma'un", arti: "Barang Berguna" },
  { nomor: 108, nama_arab: "الكوثر", nama_latin: "Al-Kautsar", arti: "Nikmat yang Banyak" },
  { nomor: 109, nama_arab: "الكافرون", nama_latin: "Al-Kafirun", arti: "Orang-Orang Kafir" },
  { nomor: 110, nama_arab: "النصر", nama_latin: "An-Nashr", arti: "Pertolongan" },
  { nomor: 111, nama_arab: "المسد", nama_latin: "Al-Lahab", arti: "Gejolak Api" },
  { nomor: 112, nama_arab: "الإخلاص", nama_latin: "Al-Ikhlas", arti: "Ikhlas" },
  { nomor: 113, nama_arab: "الفلق", nama_latin: "Al-Falaq", arti: "Waktu Subuh" },
  { nomor: 114, nama_arab: "الناس", nama_latin: "An-Nas", arti: "Manusia" },
];

const REGEX_WAQAF = /[\u06D6-\u06DC\u06DE\u06E9]/g;
const REGEX_HARAKAT = /[\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF]/g;

function bersihkanWaqaf(teks) {
  return teks.replace(REGEX_WAQAF, "").trim();
}

function normalisasiKunciHarakat(teks) {
  return bersihkanWaqaf(teks)
    .normalize("NFC")
    .replace(/\u0640/g, "")
    .replace(/([\u064B-\u0650\u0652\u0670])\u0651/g, "\u0651$1");
}

function kerangkaHuruf(teks) {
  return bersihkanWaqaf(teks)
    .normalize("NFC")
    .replace(/\u0640/g, "")
    .replace(REGEX_HARAKAT, "")
    .replace(/\u0671/g, "\u0627");
}

function harakatAkhir(teks) {
  const bersih = bersihkanWaqaf(teks);
  const m = bersih.match(/([\u064B-\u0652])[^\u0621-\u064A\u0671]*$/);
  return m ? m[1] : "";
}

function sha256(str) {
  return crypto.createHash("sha256").update(str, "utf8").digest("hex");
}

async function main() {
  console.log("Mengunduh teks Utsmani resmi dari Tanzil Project...");
  const res = await fetch(URL_TANZIL);
  if (!res.ok) {
    throw new Error(`Gagal mengunduh Tanzil: HTTP ${res.status}`);
  }
  const raw = await res.text();
  const lines = raw.split(/\r?\n/);

  const barisBasmalah = lines.find((l) => l.startsWith("1|1|"));
  if (!barisBasmalah) {
    throw new Error("Format Tanzil tidak valid: baris 1|1| tidak ditemukan.");
  }
  const basmalah = barisBasmalah.slice(4).trim();

  const petaAyat = new Map();
  for (const line of lines) {
    const m = line.match(/^(\d+)\|(\d+)\|(.+)$/);
    if (!m) continue;
    const nomorSurat = Number(m[1]);
    const nomorAyat = Number(m[2]);
    if (nomorSurat < 78 || nomorSurat > 114) continue;
    let teks = m[3].trim();
    if (nomorAyat === 1 && teks.startsWith(`${basmalah} `)) {
      teks = teks.slice(basmalah.length + 1);
    }
    if (!petaAyat.has(nomorSurat)) petaAyat.set(nomorSurat, []);
    petaAyat.get(nomorSurat).push({ nomor: nomorAyat, teks });
  }

  const outDir = path.join(process.cwd(), "src", "data", "juz30");
  fs.mkdirSync(outDir, { recursive: true });

  const daftarSurat = [];
  const checksumMap = {};
  const petaKataUnik = new Map(); // kunciHarakat -> { t, k, s: number[], h }
  const petaTransisi = new Map(); // kerangkaPrev -> Set(kunciHarakat)

  let totalAyat = 0;
  let totalKata = 0;

  for (const meta of META_JUZ30) {
    const ayatRaw = petaAyat.get(meta.nomor) || [];
    if (ayatRaw.length === 0) {
      throw new Error(`Ayat untuk surah ${meta.nomor} kosong.`);
    }

    let kataSurat = 0;
    const ayatList = [];
    let kataTerakhirSebelumnya = null;

    for (const a of ayatRaw) {
      const kata = a.teks.split(" ").filter(Boolean);
      // Pastikan verbatim: join(" ") === a.teks
      if (kata.join(" ") !== a.teks) {
        throw new Error(`Mismatch verbatim di ${meta.nomor}:${a.nomor}`);
      }
      ayatList.push({
        nomor: a.nomor,
        teks: a.teks,
        kata,
      });
      kataSurat += kata.length;

      // Indeks untuk pengecoh 3-tier
      for (let i = 0; i < kata.length; i++) {
        const tampil = bersihkanWaqaf(kata[i]);
        const kunci = normalisasiKunciHarakat(kata[i]);
        const ker = kerangkaHuruf(kata[i]);
        const hk = harakatAkhir(kata[i]);

        if (!petaKataUnik.has(kunci)) {
          petaKataUnik.set(kunci, {
            t: tampil,
            k: kunci,
            r: ker,
            h: hk,
            s: new Set([meta.nomor]),
          });
        } else {
          petaKataUnik.get(kunci).s.add(meta.nomor);
        }

        const prevKer =
          i > 0
            ? kerangkaHuruf(kata[i - 1])
            : kataTerakhirSebelumnya
            ? kerangkaHuruf(kataTerakhirSebelumnya)
            : null;
        if (prevKer) {
          if (!petaTransisi.has(prevKer)) petaTransisi.set(prevKer, new Set());
          petaTransisi.get(prevKer).add(kunci);
        }
      }
      kataTerakhirSebelumnya = kata[kata.length - 1] || null;
    }

    totalAyat += ayatList.length;
    totalKata += kataSurat;

    const kodeFile = String(meta.nomor).padStart(3, "0");
    const isiSurat = {
      sumber: "Tanzil Project (Uthmani v1.1, CC BY 3.0 — https://tanzil.net)",
      nomor: meta.nomor,
      nama_arab: meta.nama_arab,
      nama_latin: meta.nama_latin,
      arti: meta.arti,
      basmalah,
      jumlah_ayat: ayatList.length,
      jumlah_kata: kataSurat,
      ayat: ayatList,
    };

    const jsonSurat = JSON.stringify(isiSurat, null, 2) + "\n";
    fs.writeFileSync(path.join(outDir, `${kodeFile}.json`), jsonSurat, "utf8");
    checksumMap[`${kodeFile}.json`] = sha256(jsonSurat);

    daftarSurat.push({
      nomor: meta.nomor,
      nama_arab: meta.nama_arab,
      nama_latin: meta.nama_latin,
      arti: meta.arti,
      jumlah_ayat: ayatList.length,
      jumlah_kata: kataSurat,
    });
  }

  // Simpan daftar-surat.json (diurutkan dari An-Nas [114] -> An-Naba' [78] untuk urutan pendek->panjang)
  const daftarSuratJson =
    JSON.stringify(
      {
        sumber: "Tanzil Project (Uthmani v1.1, CC BY 3.0 — https://tanzil.net)",
        basmalah,
        total_surat: daftarSurat.length,
        total_ayat: totalAyat,
        total_kata: totalKata,
        total_kata_unik: petaKataUnik.size,
        surat: daftarSurat,
      },
      null,
      2
    ) + "\n";
  fs.writeFileSync(path.join(outDir, "daftar-surat.json"), daftarSuratJson, "utf8");
  checksumMap["daftar-surat.json"] = sha256(daftarSuratJson);

  // Simpan indeks-kata.json (ringkas untuk generator pengecoh 3-tier)
  const daftarKataUnik = Array.from(petaKataUnik.values()).map((item) => ({
    t: item.t,
    k: item.k,
    r: item.r,
    h: item.h,
    s: Array.from(item.s).sort((a, b) => a - b),
  }));
  const transisiObj = {};
  for (const [prevKer, setNext] of petaTransisi.entries()) {
    if (setNext.size >= 2) {
      transisiObj[prevKer] = Array.from(setNext);
    }
  }
  const indeksKataJson =
    JSON.stringify(
      {
        kata: daftarKataUnik,
        transisi: transisiObj,
      },
      null,
      0
    ) + "\n";
  fs.writeFileSync(path.join(outDir, "indeks-kata.json"), indeksKataJson, "utf8");
  checksumMap["indeks-kata.json"] = sha256(indeksKataJson);

  // Simpan checksum.json
  const checksumJson =
    JSON.stringify(
      {
        sumber: "Tanzil Project (Uthmani v1.1, CC BY 3.0)",
        total_surat: daftarSurat.length,
        total_ayat: totalAyat,
        total_kata: totalKata,
        total_kata_unik: daftarKataUnik.length,
        files: checksumMap,
      },
      null,
      2
    ) + "\n";
  fs.writeFileSync(path.join(outDir, "checksum.json"), checksumJson, "utf8");

  console.log(
    `✓ Berhasil menghasilkan dataset Juz 30 Tanzil Uthmani: ${daftarSurat.length} surat, ${totalAyat} ayat, ${totalKata} kata (${daftarKataUnik.length} kata unik).`
  );
}

main().catch((err) => {
  console.error("[unduh-juz30] Gagal:", err);
  process.exit(1);
});
