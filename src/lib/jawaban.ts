import type { HurufOpsi, PemetaanPilihan } from "@/types/database";

export const URUTAN_HURUF: HurufOpsi[] = ["A", "B", "C", "D"];

/**
 * Mengurai string/array jawaban (mis. "A", "A,C", "c, a", ["B", "A"])
 * menjadi array huruf unik yang terurut alfabetis (["A", "B"]).
 */
export function parseDaftarJawaban(
  nilai: string | string[] | null | undefined
): HurufOpsi[] {
  if (!nilai) return [];
  const potongan = Array.isArray(nilai)
    ? nilai
    : String(nilai).split(/[,;\s/|]+/);

  const set = new Set<HurufOpsi>();
  for (const item of potongan) {
    const bersih = String(item).trim().toUpperCase();
    if (
      bersih === "A" ||
      bersih === "B" ||
      bersih === "C" ||
      bersih === "D"
    ) {
      set.add(bersih);
    }
  }

  return URUTAN_HURUF.filter((h) => set.has(h));
}

/**
 * Menormalkan input kunci/jawaban ke format simpan database ("A" atau "A,C").
 * Mengembalikan null jika tidak ada huruf valid (A-D).
 */
export function normalisasiJawabanString(
  nilai: string | string[] | null | undefined
): string | null {
  const daftar = parseDaftarJawaban(nilai);
  return daftar.length > 0 ? daftar.join(",") : null;
}

/**
 * Memastikan string input hanya berisi huruf A-D (dipisahkan koma/spasi) dan minimal 1 huruf.
 */
export function validasiFormatKunci(
  nilai: unknown
): { valid: true; kunci: string; daftar: HurufOpsi[] } | { valid: false } {
  if (typeof nilai !== "string" && !Array.isArray(nilai)) {
    return { valid: false };
  }
  const potongan = Array.isArray(nilai)
    ? nilai.map((x) => String(x).trim().toUpperCase()).filter(Boolean)
    : nilai
        .split(/[,;\s/|]+/)
        .map((x) => x.trim().toUpperCase())
        .filter(Boolean);

  if (potongan.length === 0) return { valid: false };

  for (const p of potongan) {
    if (p !== "A" && p !== "B" && p !== "C" && p !== "D") {
      return { valid: false };
    }
  }

  const daftar = parseDaftarJawaban(potongan);
  if (daftar.length === 0) return { valid: false };
  return { valid: true, kunci: daftar.join(","), daftar };
}

export function hitungJumlahKunci(kunci: string | null | undefined): number {
  const n = parseDaftarJawaban(kunci).length;
  return n > 0 ? n : 1;
}

export function adalahMultiJawaban(kunci: string | null | undefined): boolean {
  return parseDaftarJawaban(kunci).length > 1;
}

/**
 * Penilaian All-or-Nothing:
 * Memetakan seluruh label tampilan yang dipilih peserta ke huruf asal (A-D),
 * lalu membandingkan secara eksak dengan himpunan kunci jawaban asli.
 */
export function evaluasiJawabanAllOrNothing(
  jawabanDipilih: string | null | undefined,
  kunciAsli: string | null | undefined,
  pemetaan: PemetaanPilihan[]
): boolean {
  const kunciSet = parseDaftarJawaban(kunciAsli);
  const labelDipilih = parseDaftarJawaban(jawabanDipilih);

  if (kunciSet.length === 0 || labelDipilih.length === 0) return false;
  if (labelDipilih.length !== kunciSet.length) return false;

  const asalDipilihSet = new Set<HurufOpsi>();
  for (const label of labelDipilih) {
    const map = pemetaan.find((p) => p.label === label);
    if (!map) return false;
    asalDipilihSet.add(map.asal);
  }

  if (asalDipilihSet.size !== kunciSet.length) return false;
  return kunciSet.every((k) => asalDipilihSet.has(k));
}

/**
 * Format label kunci untuk tampilan UI (mis. "A, C").
 */
export function formatLabelKunci(kunci: string | null | undefined): string {
  const daftar = parseDaftarJawaban(kunci);
  return daftar.join(", ");
}
