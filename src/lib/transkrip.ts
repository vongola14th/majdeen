/**
 * Fungsi murni untuk merapikan transkrip hasil salin-tempel dari YouTube
 * menjadi format `[mm:ss] teks` atau `[h:mm:ss] teks` yang idempoten.
 */

const RE_SUDAH_FORMAT = /^\[(\d{1,2}:\d{2}(?::\d{2})?)\]\s*(.*)$/;
const RE_WAKTU_SENDIRI = /^(\d{1,2}:\d{2}(?::\d{2})?)$/;
const RE_WAKTU_AWAL = /^(\d{1,2}:\d{2}(?::\d{2})?)\s+(.+)$/;
const RE_LABEL_BACA_LAYAR =
  /^(?:\d+\s+(?:jam|menit|detik|hours?|minutes?|seconds?)(?:,\s*)?)+$/i;

function normalisasiWaktu(w: string): string {
  const parts = w.split(":");
  if (parts.length === 2) {
    return `${parts[0].padStart(2, "0")}:${parts[1].padStart(2, "0")}`;
  }
  if (parts.length === 3) {
    return `${parts[0]}:${parts[1].padStart(2, "0")}:${parts[2].padStart(2, "0")}`;
  }
  return w;
}

export function rapikanTranskrip(teks: string): string {
  if (!teks || !teks.trim()) return "";

  const baris = teks.split(/\r?\n/).map((b) => b.trim());
  const hasil: string[] = [];

  for (let i = 0; i < baris.length; i++) {
    const line = baris[i];
    if (!line) continue;

    // 1. Baris yang sudah berformat [mm:ss] atau [h:mm:ss] -> jangan diubah
    if (RE_SUDAH_FORMAT.test(line)) {
      hasil.push(line);
      continue;
    }

    // 2. Baris waktu di awal bersamaan dengan teks -> ubah jadi [mm:ss] teks
    const matchAwal = line.match(RE_WAKTU_AWAL);
    if (matchAwal) {
      hasil.push(`[${normalisasiWaktu(matchAwal[1])}] ${matchAwal[2].trim()}`);
      continue;
    }

    // 3. Baris waktu berdiri sendiri -> gabungkan dengan teks sesudahnya
    const matchSendiri = line.match(RE_WAKTU_SENDIRI);
    if (matchSendiri) {
      const waktu = normalisasiWaktu(matchSendiri[1]);
      let j = i + 1;

      // Lewati baris kosong dan label pembaca layar ("5 detik", "1 minute, 5 seconds")
      while (j < baris.length) {
        const kandidat = baris[j];
        if (!kandidat || RE_LABEL_BACA_LAYAR.test(kandidat)) {
          j++;
          continue;
        }
        break;
      }

      if (
        j < baris.length &&
        !RE_WAKTU_SENDIRI.test(baris[j]) &&
        !RE_WAKTU_AWAL.test(baris[j]) &&
        !RE_SUDAH_FORMAT.test(baris[j])
      ) {
        hasil.push(`[${waktu}] ${baris[j]}`);
        i = j;
      } else {
        hasil.push(`[${waktu}]`);
        i = j - 1;
      }
      continue;
    }

    // 4. Teks biasa tanpa waktu -> biarkan apa adanya
    hasil.push(line);
  }

  return hasil.join("\n");
}
