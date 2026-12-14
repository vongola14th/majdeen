import {
  hapusTandaWaqaf,
  harakatAkhir,
  kerangkaHuruf,
  normalisasiKunciHarakat,
} from "./normalisasi";
import type {
  IndeksKataJuz30,
  ItemKataIndeks,
  ModeJuz30,
  OpsiUbinKata,
} from "./tipe";

function acakArray<T>(arr: T[], rng: () => number = Math.random): T[] {
  const salinan = [...arr];
  for (let i = salinan.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [salinan[i], salinan[j]] = [salinan[j], salinan[i]];
  }
  return salinan;
}

/**
 * Skor kemiripan Tier-2 (morfologi & fawasel):
 * +3 jika 2 huruf dasar akhir (rima/fawasel) sama
 * +2 jika huruf dasar pertama sama
 * +2 jika selisih panjang huruf dasar <= 1
 * +1 jika harakat vokal akhir sama
 */
function hitungSkorKemiripan(
  kandidat: ItemKataIndeks,
  kerangkaTarget: string,
  harakatTarget: string
): number {
  let skor = 0;
  const rK = kandidat.r;
  if (
    rK.length >= 2 &&
    kerangkaTarget.length >= 2 &&
    rK.slice(-2) === kerangkaTarget.slice(-2)
  ) {
    skor += 3;
  } else if (
    rK.length >= 1 &&
    kerangkaTarget.length >= 1 &&
    rK.slice(-1) === kerangkaTarget.slice(-1)
  ) {
    skor += 1;
  }
  if (rK.length > 0 && kerangkaTarget.length > 0 && rK[0] === kerangkaTarget[0]) {
    skor += 2;
  }
  if (Math.abs(rK.length - kerangkaTarget.length) <= 1) {
    skor += 2;
  }
  if (harakatTarget && kandidat.h === harakatTarget) {
    skor += 1;
  }
  return skor;
}

/**
 * Menghasilkan tepat 6 ubin kata acak (Grid 3×2) dengan deduplikasi ketat berdasarkan
 * normalisasi harakat penuh (عَلِمَ !== عُلِمَ) & menyembunyikan tanda waqaf pada label ubin.
 *
 * - Mode Menghafal: 1 target + 5 pengecoh dari surat yang sama (fallback surat tetangga untuk surat pendek).
 * - Mode Murojaah: 1 target + 5 pengecoh 3-Tier lintas surat Juz 30 (Kontekstual -> Skor Kemiripan -> Acak),
 *   100% unik (tidak ada kata yang sama antar ubin maupun sama dengan target).
 */
export function buatOpsiUbinKata(params: {
  kataTarget: string;
  kataSebelumnya: string | null;
  nomorSurat: number;
  mode: ModeJuz30;
  indeks: IndeksKataJuz30;
  jumlahUbin?: number;
  rng?: () => number;
}): OpsiUbinKata[] {
  const {
    kataTarget,
    kataSebelumnya,
    nomorSurat,
    mode,
    indeks,
    jumlahUbin = 6,
    rng = Math.random,
  } = params;

  const labelTarget = hapusTandaWaqaf(kataTarget);
  const kunciTarget = normalisasiKunciHarakat(kataTarget);
  const kerangkaTarget = kerangkaHuruf(kataTarget);
  const harakatTarget = harakatAkhir(kataTarget);

  const petaKataByKunci = new Map<string, ItemKataIndeks>();
  for (const item of indeks.kata) {
    petaKataByKunci.set(item.k, item);
  }

  const terpilih: OpsiUbinKata[] = [
    {
      id: `target-${kunciTarget}`,
      label: labelTarget,
      kunci: kunciTarget,
      adalahBenar: true,
    },
  ];
  const kunciTerpakai = new Set<string>([kunciTarget]);
  const labelTerpakai = new Set<string>([labelTarget]);
  const kerangkaTerpakai = new Set<string>([kerangkaTarget]);

  const tambahJikaUnik = (item: ItemKataIndeks | undefined): boolean => {
    if (!item || !item.t) return false;
    const labelItem = hapusTandaWaqaf(item.t);
    const kunciItem = normalisasiKunciHarakat(item.t);
    const kerangkaItem = kerangkaHuruf(item.t);
    if (
      !labelItem ||
      kunciTerpakai.has(kunciItem) ||
      labelTerpakai.has(labelItem) ||
      (kerangkaItem && kerangkaTerpakai.has(kerangkaItem))
    ) {
      return false;
    }
    kunciTerpakai.add(kunciItem);
    labelTerpakai.add(labelItem);
    if (kerangkaItem) kerangkaTerpakai.add(kerangkaItem);
    terpilih.push({
      id: `opt-${terpilih.length}-${kunciItem}`,
      label: labelItem,
      kunci: kunciItem,
      adalahBenar: false,
    });
    return true;
  };

  if (mode === "menghafal") {
    // 1. Prioritas kata dari surat yang sama
    const kataSuratIni = acakArray(
      indeks.kata.filter(
        (item) => item.s.includes(nomorSurat) && !kunciTerpakai.has(item.k)
      ),
      rng
    );
    for (const item of kataSuratIni) {
      if (terpilih.length >= jumlahUbin) break;
      tambahJikaUnik(item);
    }

    // 2. Fallback surat tetangga Juz 30 (khusus surat sangat pendek spt Al-Kautsar)
    if (terpilih.length < jumlahUbin) {
      const tetangga = acakArray(
        indeks.kata.filter(
          (item) =>
            !kunciTerpakai.has(item.k) &&
            item.s.some((s) => Math.abs(s - nomorSurat) <= 4)
        ),
        rng
      );
      for (const item of tetangga) {
        if (terpilih.length >= jumlahUbin) break;
        tambahJikaUnik(item);
      }
    }
  } else {
    // MODE MUROJAAH: Pengecoh 3-Tier Lintas Surat Juz 30 (tanpa kata sama!)

    // Tier 1: Mutasyabihat Kontekstual (penerus kata sebelumnya / kata terakhir ayat sebelumnya)
    if (kataSebelumnya) {
      const prevKer = kerangkaHuruf(kataSebelumnya);
      const daftarPenerus = indeks.transisi[prevKer] || [];
      const kandidatTier1 = acakArray(
        daftarPenerus
          .map((k) => petaKataByKunci.get(k))
          .filter((x): x is ItemKataIndeks => Boolean(x && !kunciTerpakai.has(x.k))),
        rng
      );
      // Ambil maks 2 dari Tier 1 agar tetap bervariasi lintas surat
      let ambilT1 = 0;
      for (const item of kandidatTier1) {
        if (terpilih.length >= jumlahUbin || ambilT1 >= 2) break;
        if (tambahJikaUnik(item)) ambilT1 += 1;
      }
    }

    // Tier 2: Skor Kemiripan Morfologi & Fawasel (utamakan kata dari surat lain di Juz 30)
    if (terpilih.length < jumlahUbin) {
      const kandidatSkor: Array<{ item: ItemKataIndeks; skor: number }> = [];
      for (const item of indeks.kata) {
        if (kunciTerpakai.has(item.k)) continue;
        const skorDasar = hitungSkorKemiripan(item, kerangkaTarget, harakatTarget);
        // Bonus +1.5 untuk kata dari surat lain agar benar-benar mencampur lintas Juz 30
        const lintasSurat = !item.s.includes(nomorSurat) ? 1.5 : 0;
        if (skorDasar >= 2) {
          kandidatSkor.push({
            item,
            skor: skorDasar + lintasSurat + rng() * 0.75,
          });
        }
      }
      kandidatSkor.sort((a, b) => b.skor - a.skor);
      const batasTier2 = Math.min(jumlahUbin - 1, terpilih.length + 3);
      for (const { item } of kandidatSkor) {
        if (terpilih.length >= batasTier2) break;
        tambahJikaUnik(item);
      }
    }

    // Tier 3: Acak lintas surat Juz 30 untuk melengkapi hingga 6 ubin unik
    if (terpilih.length < jumlahUbin) {
      const lintasAcak = acakArray(
        indeks.kata.filter(
          (item) => !kunciTerpakai.has(item.k) && !item.s.includes(nomorSurat)
        ),
        rng
      );
      for (const item of lintasAcak) {
        if (terpilih.length >= jumlahUbin) break;
        tambahJikaUnik(item);
      }
    }
  }

  // Fallback pengaman terakhir dari seluruh kamus bila masih kurang
  if (terpilih.length < jumlahUbin) {
    const semuaAcak = acakArray(
      indeks.kata.filter((item) => !kunciTerpakai.has(item.k)),
      rng
    );
    for (const item of semuaAcak) {
      if (terpilih.length >= jumlahUbin) break;
      tambahJikaUnik(item);
    }
  }

  return acakArray(terpilih, rng);
}
