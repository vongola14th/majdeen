const REGEX_WAQAF = /[\u06D6-\u06DC\u06DE\u06E9]/g;
const REGEX_HARAKAT = /[\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF]/g;
const ANGKA_ARAB = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

/**
 * Menghapus tanda waqaf (ۖ ۗ ۚ ۛ ۙ ۞ ۩) dari label ubin dan pencocokan jawaban
 * agar tombol pilihan tidak membocorkan posisi jeda bacaan.
 * Catatan: Tampilan mushaf tetap memakai teks verbatim asli dari Tanzil.
 */
export function hapusTandaWaqaf(teks: string): string {
  return (teks || "").replace(REGEX_WAQAF, "").trim();
}

/**
 * Normalisasi 2-tingkat dengan mempertahankan harakat bermakna (عَلِمَ !== عُلِمَ):
 * - Menghapus tanda waqaf & tatwil non-struktural (U+0640)
 * - Menyeragamkan urutan kombinator shadda (U+0651) + harakat vokal
 */
export function normalisasiKunciHarakat(teks: string): string {
  return hapusTandaWaqaf(teks)
    .normalize("NFC")
    .replace(/\u0640/g, "")
    .replace(/([\u064B-\u0650\u0652\u0670])\u0651/g, "\u0651$1");
}

/**
 * Menghasilkan kerangka konsonan tanpa harakat untuk pencocokan Tier-1 & Tier-2.
 */
export function kerangkaHuruf(teks: string): string {
  return hapusTandaWaqaf(teks)
    .normalize("NFC")
    .replace(/\u0640/g, "")
    .replace(REGEX_HARAKAT, "")
    .replace(/\u0671/g, "\u0627");
}

/**
 * Mengambil harakat vokal akhir pada kata (untuk skor kemiripan Tier-2).
 */
export function harakatAkhir(teks: string): string {
  const bersih = hapusTandaWaqaf(teks);
  const m = bersih.match(/([\u064B-\u0652])[^\u0621-\u064A\u0671]*$/);
  return m ? m[1] : "";
}

/**
 * Mengonversi angka Latin ke angka Arab-Indik untuk nomor ayat mushaf (١، ٢، ٣...).
 */
export function angkaArabIndik(n: number): string {
  return String(Math.max(0, Math.floor(n)))
    .split("")
    .map((d) => ANGKA_ARAB[Number(d)] ?? d)
    .join("");
}

/**
 * Memeriksa apakah kata yang dipilih pengguna cocok dengan kata target
 * (mempertahankan harakat lengkap, mengabaikan tanda waqaf & variasi urutan Unicode).
 */
export function apakahKataCocok(kataPilihan: string, kataTarget: string): boolean {
  return normalisasiKunciHarakat(kataPilihan) === normalisasiKunciHarakat(kataTarget);
}
