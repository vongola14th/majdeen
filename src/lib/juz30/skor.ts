import { ambilAturanUkuranLevel } from "./level";
import type { ModeJuz30, ProgresLevelBaris } from "./tipe";

export function hitungMultiplierCombo(combo: number): {
  multiplier: number;
  label: string | null;
} {
  if (combo >= 20) return { multiplier: 3.0, label: "Istiqamah!" };
  if (combo >= 10) return { multiplier: 2.0, label: "Mantap!" };
  if (combo >= 5) return { multiplier: 1.5, label: "Lancar!" };
  return { multiplier: 1.0, label: null };
}

/**
 * Validasi batas durasi minimum wajar server-side (deterrent anti-cheat).
 */
export function validasiDurasiWajar(totalKata: number, durasiDetik: number): boolean {
  const minDetik = Math.max(2, totalKata * 0.35);
  return durasiDetik >= minDetik;
}

/**
 * Menghitung perolehan Bintang (100% murni akurasi & kemandirian, tanpa tekanan kecepatan!)
 * serta XP (memanfaatkan kecepatan & combo sebagai bonus keseruan).
 */
export function hitungBintangDanXp(params: {
  totalKata: number;
  jumlahSalah: number;
  jumlahHint: number;
  jumlahCepat: number;
  comboMaks: number;
  pakaiCheckpoint: boolean;
  mode: ModeJuz30;
}): {
  bintang: 1 | 2 | 3;
  akurasiPersen: number;
  xp: number;
  gelarMutqin: boolean;
} {
  const {
    totalKata,
    jumlahSalah,
    jumlahHint,
    jumlahCepat,
    comboMaks,
    pakaiCheckpoint,
    mode,
  } = params;

  const kataAman = Math.max(1, totalKata);
  const salahAman = Math.max(0, jumlahSalah);
  const hintAman = Math.max(0, jumlahHint);
  const cepatAman = Math.max(0, Math.min(kataAman, jumlahCepat));

  const akurasi = kataAman / (kataAman + salahAman);
  const akurasiPersen = Math.round(akurasi * 100);
  const aturan = ambilAturanUkuranLevel(kataAman);

  let bintang: 1 | 2 | 3 = 1;

  if (!pakaiCheckpoint) {
    // Syarat ketat 3 Bintang: 0 salah di semua level, 0 hint di semua mode,
    // dan khusus Murojaah minimal 50% kata dijawab cepat (lancar tanpa jeda ragu).
    const memenuhiBintang3Akurasi = salahAman <= aturan.batasSalahBintang3;
    const memenuhiBintang3Hint = hintAman === 0;
    const memenuhiBintang3Kecepatan =
      mode === "menghafal" ? true : cepatAman >= Math.ceil(kataAman * 0.5);

    if (
      memenuhiBintang3Akurasi &&
      memenuhiBintang3Hint &&
      memenuhiBintang3Kecepatan
    ) {
      bintang = 3;
    } else if (
      salahAman <= aturan.batasSalahBintang2 ||
      memenuhiBintang3Akurasi
    ) {
      bintang = 2;
    } else {
      bintang = 1;
    }
  } else {
    // Jika memakai checkpoint pada surat panjang, maksimal 1 bintang (latihan tuntas)
    bintang = 1;
  }

  // XP: basis jumlah kata + bonus bintang + bonus kecepatan/combo (Mode Murojaah ×1.5)
  const { multiplier } = hitungMultiplierCombo(comboMaks);
  const xpDasar = kataAman * 2;
  const bonusBintang = bintang * 15;
  const bonusKelancaran = Math.round((cepatAman * 1.2 + comboMaks * 0.8) * multiplier);
  const pengaliMode = mode === "murojaah" ? 1.5 : 1.0;
  const xp = Math.max(
    10,
    Math.round((xpDasar + bonusBintang + bonusKelancaran) * pengaliMode)
  );

  return {
    bintang,
    akurasiPersen,
    xp,
    gelarMutqin: mode === "murojaah" && bintang === 3,
  };
}

/**
 * Menghitung statistik ringkasan per peserta dengan aturan ANTI-DOUBLE-COUNTING:
 * Untuk setiap surat, bobot kata & XP yang dihitung adalah MAX(total sub-level, Level Full Surat),
 * sehingga An-Naba' (173 kata) tidak pernah terhitung ganda menjadi 346 kata!
 */
export function hitungRingkasanStatistikAntiGanda(
  semuaProgres: ProgresLevelBaris[],
  petaJumlahSubLevelPerSurat: Record<number, number>
): {
  surat_tuntas_emas: number;
  poin_bobot_emas: number;
  surat_tuntas_biru: number;
  poin_bobot_biru: number;
  total_xp_terbaik: number;
} {
  const hitungUntukMode = (mode: ModeJuz30) => {
    const perSurat = new Map<number, ProgresLevelBaris[]>();
    for (const row of semuaProgres) {
      if (row.mode !== mode) continue;
      if (!perSurat.has(row.nomor_surat)) perSurat.set(row.nomor_surat, []);
      perSurat.get(row.nomor_surat)!.push(row);
    }

    let suratTuntas = 0;
    let poinBobot = 0;
    let totalXp = 0;

    for (const [nomorSurat, rows] of perSurat.entries()) {
      const barisFull = rows.find((r) => r.adalah_full_surat);
      const barisSub = rows.filter((r) => !r.adalah_full_surat);
      const jmlSubDiharapkan = petaJumlahSubLevelPerSurat[nomorSurat] ?? 0;

      // 1. Cek Surat Tuntas (>= 2 bintang pada Full Surat ATAU semua sub-levelnya)
      const tuntasViaFull = Boolean(barisFull && barisFull.bintang >= 2);
      const tuntasViaSub =
        jmlSubDiharapkan > 0 &&
        barisSub.filter((r) => r.bintang >= 2).length >= jmlSubDiharapkan;
      if (tuntasViaFull || tuntasViaSub) {
        suratTuntas += 1;
      }

      // 2. Poin bobot kata anti-ganda: MAX(jumlah sub-level, Full Surat)
      const bobotFull = barisFull ? barisFull.bintang * barisFull.jumlah_kata : 0;
      const bobotSub = barisSub.reduce(
        (acc, r) => acc + r.bintang * r.jumlah_kata,
        0
      );
      poinBobot += Math.max(bobotFull, bobotSub);

      // 3. XP terbaik anti-ganda: MAX(jumlah XP sub-level, XP Full Surat)
      const xpFull = barisFull ? barisFull.xp_terbaik : 0;
      const xpSub = barisSub.reduce((acc, r) => acc + r.xp_terbaik, 0);
      totalXp += Math.max(xpFull, xpSub);
    }

    return { suratTuntas, poinBobot, totalXp };
  };

  const emas = hitungUntukMode("murojaah");
  const biru = hitungUntukMode("menghafal");

  return {
    surat_tuntas_emas: emas.suratTuntas,
    poin_bobot_emas: emas.poinBobot,
    surat_tuntas_biru: biru.suratTuntas,
    poin_bobot_biru: biru.poinBobot,
    total_xp_terbaik: emas.totalXp + biru.totalXp,
  };
}
