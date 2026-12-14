import type {
  AturanUkuranLevel,
  AyatJuz30,
  DataSuratJuz30,
  DefinisiLevelJuz30,
} from "./tipe";

/**
 * 5 surat pertama yang wajib diselesaikan berurutan sebelum 32 surat lainnya terbuka bebas:
 * An-Nas (114) -> Al-Falaq (113) -> Al-Ikhlas (112) -> Al-Lahab (111) -> An-Nashr (110).
 */
export const URUTAN_WAJIB_AWAL = [114, 113, 112, 111, 110] as const;

/**
 * Ambang ukuran level kontinu tanpa celah (menutup rentang 61–80 kata).
 */
export function ambilAturanUkuranLevel(jumlahKata: number): AturanUkuranLevel {
  if (jumlahKata <= 60) {
    return {
      kelas: "standar",
      nyawaMenghafal: 5,
      nyawaMurojaah: 5,
      kuotaHint: 3,
      pakaiCheckpoint: false,
      batasSalahBintang3: 0,
      batasSalahBintang2: 1,
    };
  }
  if (jumlahKata <= 100) {
    return {
      kelas: "menengah_panjang",
      nyawaMenghafal: 6,
      nyawaMurojaah: 6,
      kuotaHint: 4,
      pakaiCheckpoint: jumlahKata > 80,
      batasSalahBintang3: 0,
      batasSalahBintang2: jumlahKata > 80 ? 2 : 1,
    };
  }
  return {
    kelas: "full_panjang",
    nyawaMenghafal: 7,
    nyawaMurojaah: 7,
    kuotaHint: 5,
    pakaiCheckpoint: true,
    batasSalahBintang3: 0,
    batasSalahBintang2: 2,
  };
}

/**
 * Menghitung posisi indeks kata (0-based) untuk checkpoint otomatis tiap blok ~40 kata
 * yang selalu jatuh tepat di akhir ayat utuh (khusus level > 80 kata).
 */
export function hitungCheckpointIndeks(
  ayatList: AyatJuz30[],
  totalKata: number
): number[] {
  if (totalKata <= 80) return [];
  const checkpoints: number[] = [];
  let akumulasiSejakTerakhir = 0;
  let indeksGlobal = 0;

  for (let i = 0; i < ayatList.length; i++) {
    indeksGlobal += ayatList[i].kata.length;
    akumulasiSejakTerakhir += ayatList[i].kata.length;
    const sisaKata = totalKata - indeksGlobal;
    if (akumulasiSejakTerakhir >= 38 && sisaKata >= 20) {
      checkpoints.push(indeksGlobal);
      akumulasiSejakTerakhir = 0;
    }
  }
  return checkpoints;
}

/**
 * Memotong surat menjadi level-level berbasis jumlah kata (~30-45 kata, batas keras 55 kata,
 * selalu berhenti di akhir ayat utuh, gabung ekor < 15 kata).
 * - Surat <= 45 kata: 1 Level (Full Surat).
 * - Surat > 45 kata: Sub-level + 1 Level Full Surat di akhir.
 */
export function buatDaftarLevelSurat(surat: DataSuratJuz30): DefinisiLevelJuz30[] {
  const totalKata = surat.ayat.reduce((acc, a) => acc + a.kata.length, 0);

  if (totalKata <= 45) {
    return [
      {
        nomor_level: 1,
        judul: `Full Surat (Ayat 1–${surat.jumlah_ayat})`,
        ayat_mulai: 1,
        ayat_akhir: surat.jumlah_ayat,
        jumlah_kata: totalKata,
        adalah_full_surat: true,
        tampilkan_basmalah: true,
        ayat: surat.ayat,
        checkpoint_indeks: [],
      },
    ];
  }

  const kelompok: AyatJuz30[][] = [];
  let aktif: AyatJuz30[] = [];
  let kataAktif = 0;

  for (const ayat of surat.ayat) {
    const len = ayat.kata.length;
    if (
      aktif.length > 0 &&
      ((kataAktif >= 30 && kataAktif + len > 45) || kataAktif + len > 55)
    ) {
      kelompok.push(aktif);
      aktif = [];
      kataAktif = 0;
    }
    aktif.push(ayat);
    kataAktif += len;
  }
  if (aktif.length > 0) {
    kelompok.push(aktif);
  }

  // Gabungkan ekor < 15 kata ke sub-level sebelumnya bila masih masuk batas keras <= 55 kata
  if (kelompok.length > 1) {
    const terakhir = kelompok[kelompok.length - 1];
    const kataTerakhir = terakhir.reduce((a, x) => a + x.kata.length, 0);
    const sebelum = kelompok[kelompok.length - 2];
    const kataSebelum = sebelum.reduce((a, x) => a + x.kata.length, 0);
    if (kataTerakhir < 15 && kataSebelum + kataTerakhir <= 58) {
      kelompok.pop();
      kelompok[kelompok.length - 1] = [...sebelum, ...terakhir];
    }
  }

  // Jika setelah pemotongan ternyata hanya 1 kelompok (mis. surat 54 kata Asy-Syams),
  // jadikan 2 sub-level seimbang + 1 Level Full Surat agar tetap ada micro-session
  if (kelompok.length === 1 && surat.ayat.length >= 4) {
    const setengah = Math.ceil(totalKata / 2);
    const kiri: AyatJuz30[] = [];
    const kanan: AyatJuz30[] = [];
    let kKiri = 0;
    for (const a of surat.ayat) {
      if (kKiri < setengah && kiri.length < surat.ayat.length - 1) {
        kiri.push(a);
        kKiri += a.kata.length;
      } else {
        kanan.push(a);
      }
    }
    if (kiri.length > 0 && kanan.length > 0) {
      kelompok.length = 0;
      kelompok.push(kiri, kanan);
    }
  }

  const hasil: DefinisiLevelJuz30[] = kelompok.map((bagian, idx) => {
    const jmlKata = bagian.reduce((a, x) => a + x.kata.length, 0);
    const mulai = bagian[0].nomor;
    const akhir = bagian[bagian.length - 1].nomor;
    return {
      nomor_level: idx + 1,
      judul: `Level ${idx + 1} (Ayat ${mulai}–${akhir})`,
      ayat_mulai: mulai,
      ayat_akhir: akhir,
      jumlah_kata: jmlKata,
      adalah_full_surat: false,
      tampilkan_basmalah: mulai === 1,
      ayat: bagian,
      checkpoint_indeks: hitungCheckpointIndeks(bagian, jmlKata),
    };
  });

  // Tambah Level Full Surat sebagai tantangan puncak surat
  hasil.push({
    nomor_level: hasil.length + 1,
    judul: `Ujian Full Surat (Ayat 1–${surat.jumlah_ayat})`,
    ayat_mulai: 1,
    ayat_akhir: surat.jumlah_ayat,
    jumlah_kata: totalKata,
    adalah_full_surat: true,
    tampilkan_basmalah: true,
    ayat: surat.ayat,
    checkpoint_indeks: hitungCheckpointIndeks(surat.ayat, totalKata),
  });

  return hasil;
}

/**
 * Menentukan apakah sebuah surat sudah terbuka bagi peserta:
 * - 5 surat pertama (114, 113, 112, 111, 110) terbuka berurutan.
 * - Setelah ke-5 surat pertama tuntas (min. 1 bintang di Menghafal atau Murojaah),
 *   seluruh 32 surat sisanya (109 s.d. 78) langsung terbuka bebas.
 */
export function cekSuratTerbuka(
  nomorSurat: number,
  setSuratLulus: Set<number>
): { terbuka: boolean; alasanTerkunci?: string } {
  const idxWajib = URUTAN_WAJIB_AWAL.indexOf(
    nomorSurat as (typeof URUTAN_WAJIB_AWAL)[number]
  );

  if (idxWajib === 0) {
    return { terbuka: true };
  }

  if (idxWajib > 0) {
    const suratSebelumnya = URUTAN_WAJIB_AWAL[idxWajib - 1];
    if (setSuratLulus.has(suratSebelumnya)) {
      return { terbuka: true };
    }
    return {
      terbuka: false,
      alasanTerkunci: `Selesaikan surat sebelumnya (min. 1 bintang) terlebih dahulu.`,
    };
  }

  // Surat ke-6 s.d. ke-37: cek apakah 5 surat awal sudah lulus semua
  const limaAwalTuntas = URUTAN_WAJIB_AWAL.every((s) => setSuratLulus.has(s));
  if (limaAwalTuntas) {
    return { terbuka: true };
  }
  return {
    terbuka: false,
    alasanTerkunci: "Tuntaskan 5 surat pertama (An-Nas s.d. An-Nashr) untuk membuka seluruh Juz 30.",
  };
}
