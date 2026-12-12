/**
 * Merapikan penulisan nama peserta ke format Title Case yang natural:
 * - Menghapus spasi berlebih di awal/akhir/tengah.
 * - Jika seluruh nama masih huruf kecil semua (mis. dari Gmail) atau huruf besar semua,
 *   otomatis mengubah awal setiap kata dan bagian setelah tanda hubung (`-`) menjadi kapital
 *   (contoh: "muhammad fatih al-farisi" -> "Muhammad Fatih Al-Farisi",
 *   "MUHAMMAD SYAFI'I" -> "Muhammad Syafi'i").
 * - Jika sudah memiliki kapitalisasi campuran (mis. gelar "S.Pd., M.Ag." atau partikel "bin"),
 *   tetap mempertahankan ketikan asli pengguna agar tidak merusak gelar.
 */
export function rapikanNamaPeserta(nama?: string | null): string {
  const bersih = (nama ?? "").trim().replace(/\s+/g, " ");
  if (!bersih) return "";

  const adaHuruf = /[a-zA-Z\u00C0-\u024F]/.test(bersih);
  if (!adaHuruf) return bersih;

  const semuaKecil = bersih === bersih.toLowerCase();
  const semuaBesar = bersih === bersih.toUpperCase();

  if (!semuaKecil && !semuaBesar) {
    return bersih;
  }

  return bersih
    .toLowerCase()
    .replace(/(^|[\s-])([a-zA-Z\u00C0-\u024F])/g, (_, pemisah: string, huruf: string) => {
      return `${pemisah}${huruf.toUpperCase()}`;
    });
}
