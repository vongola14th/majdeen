import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import {
  buatDaftarLevelSurat,
  DAFTAR_SURAT_JUZ30,
  muatDataSuratJuz30,
} from "@/lib/juz30";
import type { ItemAyatRawan } from "@/lib/juz30/tipe";

let cachePetaSubLevel: Record<number, number> | null = null;

export async function ambilPetaJumlahSubLevel(): Promise<Record<number, number>> {
  if (cachePetaSubLevel) return cachePetaSubLevel;
  const peta: Record<number, number> = {};
  for (const meta of DAFTAR_SURAT_JUZ30.surat) {
    const data = await muatDataSuratJuz30(meta.nomor);
    if (!data) continue;
    const levels = buatDaftarLevelSurat(data);
    peta[meta.nomor] = levels.filter((l) => !l.adalah_full_surat).length;
  }
  cachePetaSubLevel = peta;
  return peta;
}

/**
 * Graceful Migration Guard: mendeteksi apakah migrasi 0013_minigame_juz30 sudah dijalankan.
 */
export async function cekSkemaJuz30Tersedia(
  adminDb: ReturnType<typeof buatKlienSupabaseAdmin>
): Promise<boolean> {
  try {
    const { error } = await adminDb
      .from("progres_juz30")
      .select("id")
      .limit(1);
    if (error && (error.code === "42P01" || /progres_juz30/i.test(error.message))) {
      return false;
    }
    return !error;
  } catch {
    return false;
  }
}

export function tanggalHariIniWib(now = new Date()): string {
  const wib = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return wib.toISOString().slice(0, 10);
}

export function hitungStreakWib(
  streakLama: number,
  terakhirAktif: string | null | undefined,
  hariIniWib: string
): number {
  if (!terakhirAktif) return 1;
  if (terakhirAktif === hariIniWib) return Math.max(1, streakLama);

  const dLama = new Date(`${terakhirAktif}T00:00:00Z`);
  const dBaru = new Date(`${hariIniWib}T00:00:00Z`);
  const selisihHari = Math.round(
    (dBaru.getTime() - dLama.getTime()) / (24 * 60 * 60 * 1000)
  );
  if (selisihHari === 1) return Math.max(1, streakLama) + 1;
  return 1;
}

export function sensorNamaPublikJuz30(
  nama: string | null | undefined,
  tampilAnonim: boolean,
  adalahDiriSendiri: boolean,
  adalahStaf: boolean
): string {
  if (tampilAnonim && !adalahDiriSendiri && !adalahStaf) {
    return "Hamba Allah";
  }
  if (!nama || !nama.trim()) return "Peserta";
  if (adalahDiriSendiri || adalahStaf) return nama.trim();

  const bagian = nama.trim().split(/\s+/);
  if (bagian.length === 1) {
    const kata = bagian[0];
    if (kata.length <= 2) return `${kata}*`;
    return `${kata.slice(0, 2)}${"*".repeat(Math.min(4, Math.max(1, kata.length - 2)))}`;
  }
  const depan = bagian[0];
  const sisa = bagian
    .slice(1)
    .map((k) => `${k[0]}${"*".repeat(Math.max(3, k.length - 1))}`)
    .join(" ");
  return `${depan} ${sisa}`;
}

/**
 * Memperbarui daftar ayat_rawan_json (maks 25 ayat terbaru):
 * - Ayat yang mengalami kesalahan dicatat/ditambah jumlah_salah dan reset benar_berturut = 0.
 * - Pada mode Murojaah, ayat dalam level yang selesai tanpa salah menaikkan benar_berturut;
 *   jika mencapai 2x berturut-turut tanpa salah, ayat otomatis dihapus dari daftar rawan (auto-pruning).
 */
export function perbaruiAyatRawan(params: {
  lama: ItemAyatRawan[];
  nomorSurat: number;
  ayatLevel: number[];
  ayatSalah: number[];
  mode: "menghafal" | "murojaah";
  waktuIso: string;
}): ItemAyatRawan[] {
  const { lama, nomorSurat, ayatLevel, ayatSalah, mode, waktuIso } = params;
  const setSalah = new Set(ayatSalah);
  const peta = new Map<string, ItemAyatRawan>();

  for (const item of Array.isArray(lama) ? lama : []) {
    if (item && typeof item.nomor_surat === "number" && typeof item.nomor_ayat === "number") {
      peta.set(`${item.nomor_surat}:${item.nomor_ayat}`, { ...item });
    }
  }

  for (const noAyat of setSalah) {
    const kunci = `${nomorSurat}:${noAyat}`;
    const ada = peta.get(kunci);
    if (ada) {
      ada.jumlah_salah += 1;
      ada.benar_berturut = 0;
      ada.terakhir_salah = waktuIso;
    } else {
      peta.set(kunci, {
        nomor_surat: nomorSurat,
        nomor_ayat: noAyat,
        jumlah_salah: 1,
        benar_berturut: 0,
        terakhir_salah: waktuIso,
      });
    }
  }

  if (mode === "murojaah") {
    for (const noAyat of ayatLevel) {
      if (setSalah.has(noAyat)) continue;
      const kunci = `${nomorSurat}:${noAyat}`;
      const ada = peta.get(kunci);
      if (ada) {
        ada.benar_berturut = (ada.benar_berturut || 0) + 1;
        if (ada.benar_berturut >= 2) {
          peta.delete(kunci);
        }
      }
    }
  }

  return Array.from(peta.values())
    .sort((a, b) => (b.terakhir_salah || "").localeCompare(a.terakhir_salah || ""))
    .slice(0, 25);
}
