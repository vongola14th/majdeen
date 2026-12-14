import daftarSuratRaw from "@/data/juz30/daftar-surat.json";
import indeksKataRaw from "@/data/juz30/indeks-kata.json";
import type {
  DaftarSuratJuz30,
  DataSuratJuz30,
  IndeksKataJuz30,
} from "./tipe";

export const DAFTAR_SURAT_JUZ30 = daftarSuratRaw as DaftarSuratJuz30;
export const INDEKS_KATA_JUZ30 = indeksKataRaw as IndeksKataJuz30;

const cacheSurat = new Map<number, DataSuratJuz30>();

const IMPORT_MAP: Record<number, () => Promise<{ default: DataSuratJuz30 }>> = {
  78: () => import("@/data/juz30/078.json"),
  79: () => import("@/data/juz30/079.json"),
  80: () => import("@/data/juz30/080.json"),
  81: () => import("@/data/juz30/081.json"),
  82: () => import("@/data/juz30/082.json"),
  83: () => import("@/data/juz30/083.json"),
  84: () => import("@/data/juz30/084.json"),
  85: () => import("@/data/juz30/085.json"),
  86: () => import("@/data/juz30/086.json"),
  87: () => import("@/data/juz30/087.json"),
  88: () => import("@/data/juz30/088.json"),
  89: () => import("@/data/juz30/089.json"),
  90: () => import("@/data/juz30/090.json"),
  91: () => import("@/data/juz30/091.json"),
  92: () => import("@/data/juz30/092.json"),
  93: () => import("@/data/juz30/093.json"),
  94: () => import("@/data/juz30/094.json"),
  95: () => import("@/data/juz30/095.json"),
  96: () => import("@/data/juz30/096.json"),
  97: () => import("@/data/juz30/097.json"),
  98: () => import("@/data/juz30/098.json"),
  99: () => import("@/data/juz30/099.json"),
  100: () => import("@/data/juz30/100.json"),
  101: () => import("@/data/juz30/101.json"),
  102: () => import("@/data/juz30/102.json"),
  103: () => import("@/data/juz30/103.json"),
  104: () => import("@/data/juz30/104.json"),
  105: () => import("@/data/juz30/105.json"),
  106: () => import("@/data/juz30/106.json"),
  107: () => import("@/data/juz30/107.json"),
  108: () => import("@/data/juz30/108.json"),
  109: () => import("@/data/juz30/109.json"),
  110: () => import("@/data/juz30/110.json"),
  111: () => import("@/data/juz30/111.json"),
  112: () => import("@/data/juz30/112.json"),
  113: () => import("@/data/juz30/113.json"),
  114: () => import("@/data/juz30/114.json"),
};

/**
 * Memuat data 1 surat Juz 30 secara dinamis (hanya ~2-15 KB per surat) dengan cache memori.
 */
export async function muatDataSuratJuz30(
  nomorSurat: number
): Promise<DataSuratJuz30 | null> {
  if (cacheSurat.has(nomorSurat)) {
    return cacheSurat.get(nomorSurat)!;
  }
  const loader = IMPORT_MAP[nomorSurat];
  if (!loader) return null;
  const mod = await loader();
  cacheSurat.set(nomorSurat, mod.default);
  return mod.default;
}
