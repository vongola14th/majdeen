import type { ElemenTemplateSertifikat } from "@/types/database";

/** Dimensi standar halaman PDF A4 Landscape (dalam point) */
export const LEBAR_PDF_SERTIFIKAT = 842;
export const TINGGI_PDF_SERTIFIKAT = 595;

/**
 * Faktor skala seragam antara Pratinjau Canvas (berbasis cqw) dan PDF (pt)
 * agar ukuran teks di Preview dan PDF 100% proporsional (WYSIWYG).
 */
export const FAKTOR_SKALA_FONT_SERTIFIKAT = 1.15;

function rapikanSegmenNamaFile(teks: string, maksPanjang = 42): string {
  return (teks || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, maksPanjang)
    .replace(/-+$/, "");
}

/**
 * Menghasilkan nama file sertifikat yang informatif:
 * Contoh: "Azul-Saputra_Fikih-Dasar.pdf"
 */
export function buatNamaFileSertifikat(
  namaPeserta: string,
  judulUjian: string,
  ekstensi: "pdf" | "png" = "pdf"
): string {
  const nama = rapikanSegmenNamaFile(namaPeserta) || "Peserta";
  const ujian = rapikanSegmenNamaFile(judulUjian) || "Ujian";
  return `${nama}_${ujian}.${ekstensi}`;
}

/**
 * Menghasilkan awalan kode sertifikat otomatis dari Nama Situs:
 * - Menghilangkan huruf vokal (A, I, U, E, O) dengan tetap mempertahankan huruf pertama jika vokal
 *   agar singkatan tetap mudah dikenali (mis. "MAJDEEN" -> "MJDN", "ARKANA" -> "ARKN", "AL-AZHAR" -> "ALZHR").
 * - Maksimal 5 huruf kapital A-Z.
 */
export function buatPrefixKodeSertifikat(namaSitus?: string | null): string {
  const huruf = (namaSitus || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z]/g, "");

  if (!huruf) return "CERT";

  const pertama = huruf[0];
  const sisaTanpaVokal = huruf.slice(1).replace(/[AIUEO]/g, "");
  const gabungan = `${pertama}${sisaTanpaVokal}`.slice(0, 5);

  if (gabungan.length >= 2) return gabungan;
  return huruf.slice(0, 5) || "CERT";
}

export interface SegmenTeksSertifikat {
  teks: string;
  bold: boolean;
  italic: boolean;
  warna?: string;
}

const REGEX_HEX_WARNA = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

function normalisasiHexWarna(hex: string): string | undefined {
  const bersih = hex.trim();
  if (!REGEX_HEX_WARNA.test(bersih)) return undefined;
  if (bersih.length === 4) {
    return `#${bersih[1]}${bersih[1]}${bersih[2]}${bersih[2]}${bersih[3]}${bersih[3]}`.toUpperCase();
  }
  return bersih.toUpperCase();
}

function gabungSegmenBerdekatan(
  daftar: SegmenTeksSertifikat[]
): SegmenTeksSertifikat[] {
  const hasil: SegmenTeksSertifikat[] = [];
  for (const seg of daftar) {
    if (!seg.teks) continue;
    const terakhir = hasil[hasil.length - 1];
    if (
      terakhir &&
      terakhir.bold === seg.bold &&
      terakhir.italic === seg.italic &&
      terakhir.warna === seg.warna
    ) {
      terakhir.teks += seg.teks;
    } else {
      hasil.push({ ...seg });
    }
  }
  return hasil;
}

/**
 * Mem-parse markup inline sederhana untuk teks sertifikat:
 * - `**teks**` → bold
 * - `*teks*` → italic
 * - `[color=#RRGGBB]teks[/color]` → override warna global elemen
 * - `\n` → pindah baris eksplisit
 * Mengembalikan array per paragraf (baris eksplisit), masing-masing berisi array segmen bergaya.
 */
export function parseTeksBergayaSertifikat(
  input: string,
  baseBold = false,
  baseItalic = false
): SegmenTeksSertifikat[][] {
  const paragrafList = (input || "").replace(/\r\n/g, "\n").split("\n");

  return paragrafList.map((paragraf) => {
    const segmen: SegmenTeksSertifikat[] = [];
    const tumpukanWarna: string[] = [];
    let boldAktif = baseBold;
    let italicAktif = baseItalic;
    let buffer = "";
    let i = 0;

    const flush = () => {
      if (!buffer) return;
      segmen.push({
        teks: buffer,
        bold: boldAktif,
        italic: italicAktif,
        warna: tumpukanWarna[tumpukanWarna.length - 1],
      });
      buffer = "";
    };

    while (i < paragraf.length) {
      // Tag pembuka [color=#HEX]
      if (paragraf[i] === "[") {
        const sisa = paragraf.slice(i);
        const matchBuka = sisa.match(/^\[color=(#[0-9a-fA-F]{3,6})\]/i);
        if (matchBuka) {
          const hexValid = normalisasiHexWarna(matchBuka[1]);
          if (hexValid) {
            flush();
            tumpukanWarna.push(hexValid);
            i += matchBuka[0].length;
            continue;
          }
        }
        const matchTutup = sisa.match(/^\[\/color\]/i);
        if (matchTutup && tumpukanWarna.length > 0) {
          flush();
          tumpukanWarna.pop();
          i += matchTutup[0].length;
          continue;
        }
      }

      // Bold + Italic bersamaan: ***
      if (
        paragraf[i] === "*" &&
        paragraf[i + 1] === "*" &&
        paragraf[i + 2] === "*"
      ) {
        const sedangTutupKeduanya =
          boldAktif !== baseBold && italicAktif !== baseItalic;
        const adaPenutupKeduanya = paragraf.indexOf("***", i + 3) !== -1;
        if (sedangTutupKeduanya || adaPenutupKeduanya) {
          flush();
          boldAktif = !boldAktif;
          italicAktif = !italicAktif;
          i += 3;
          continue;
        }
      }

      // Bold: **
      if (paragraf[i] === "*" && paragraf[i + 1] === "*") {
        const sedangTutup = boldAktif !== baseBold;
        const adaPenutup = paragraf.indexOf("**", i + 2) !== -1;
        if (sedangTutup || adaPenutup) {
          flush();
          boldAktif = !boldAktif;
          i += 2;
          continue;
        }
      }

      // Italic: * (bukan **)
      if (paragraf[i] === "*" && paragraf[i + 1] !== "*") {
        const sedangTutup = italicAktif !== baseItalic;
        let adaPenutup = false;
        if (!sedangTutup) {
          for (let j = i + 1; j < paragraf.length; j++) {
            if (paragraf[j] === "*") {
              const kiriBintang = paragraf[j - 1] === "*";
              const kananBintang = paragraf[j + 1] === "*";
              const tigaBintang =
                paragraf[j + 1] === "*" && paragraf[j + 2] === "*";
              if (
                (!kiriBintang && !kananBintang) ||
                (!kiriBintang && tigaBintang)
              ) {
                adaPenutup = true;
                break;
              }
            }
          }
        }
        if (sedangTutup || adaPenutup) {
          flush();
          italicAktif = !italicAktif;
          i += 1;
          continue;
        }
      }

      buffer += paragraf[i];
      i += 1;
    }

    flush();
    return gabungSegmenBerdekatan(segmen);
  });
}

/** Path desain latar sertifikat bawaan (sudah dinormalkan 1754×1240 JPEG A4 Landscape) */
export const LATAR_DEFAULT_SERTIFIKAT = "/sertifikat-default.jpg";

/**
 * Elemen tata letak default sertifikat (menyesuaikan desain bawaan Arkana A4 Landscape).
 * Admin dapat mengubah atau menimpa desain ini kapan saja dari Desainer Sertifikat.
 */
export const ELEMEN_DEFAULT_SERTIFIKAT: ElemenTemplateSertifikat[] = [
  {
    id: "el-header",
    jenis: "teks",
    placeholder: "SERTIFIKAT",
    teks_kustom: "SERTIFIKAT",
    x_persen: 50,
    y_persen: 14,
    lebar_persen: 70,
    font_family: "Cinzel",
    font_size_pt: 36,
    font_weight: "bold",
    font_style: "normal",
    warna: "#1d4ed8",
    text_align: "center",
    word_wrap: true,
  },
  {
    id: "el-kode",
    jenis: "teks",
    placeholder: "{{kode}}",
    teks_kustom: "{{kode}}",
    x_persen: 50,
    y_persen: 19.5,
    lebar_persen: 50,
    font_family: "Inter",
    font_size_pt: 10,
    font_weight: "normal",
    font_style: "normal",
    warna: "#475569",
    text_align: "center",
    word_wrap: false,
  },
  {
    id: "el-sub",
    jenis: "teks",
    placeholder: "Diberikan kepada:",
    teks_kustom: "Diberikan kepada:",
    x_persen: 50,
    y_persen: 28.5,
    lebar_persen: 60,
    font_family: "Inter",
    font_size_pt: 13,
    font_weight: "normal",
    font_style: "normal",
    warna: "#475569",
    text_align: "center",
    word_wrap: true,
  },
  {
    id: "el-nama",
    jenis: "teks",
    placeholder: "{{nama}}",
    x_persen: 50,
    y_persen: 36.5,
    lebar_persen: 80,
    font_family: "Playfair Display",
    font_size_pt: 32,
    font_weight: "bold",
    font_style: "normal",
    warna: "#0f172a",
    text_align: "center",
    word_wrap: true,
  },
  {
    id: "el-keterangan",
    jenis: "teks",
    placeholder:
      "Telah berhasil menyelesaikan dan lulus evaluasi pembelajaran online pada mata ujian **[color=#1D4ED8]{{judul_ujian}}[/color]** dengan predikat ***{{grade}}***",
    teks_kustom:
      "Telah berhasil menyelesaikan dan lulus evaluasi pembelajaran online pada mata ujian **[color=#1D4ED8]{{judul_ujian}}[/color]** dengan predikat ***{{grade}}***",
    x_persen: 50,
    y_persen: 48.5,
    lebar_persen: 70,
    font_family: "Inter",
    font_size_pt: 12,
    font_weight: "normal",
    font_style: "normal",
    warna: "#475569",
    text_align: "center",
    word_wrap: true,
  },
  {
    id: "el-qr",
    jenis: "qr_code",
    placeholder: "QR Code Verifikasi",
    x_persen: 50,
    y_persen: 67.5,
    lebar_persen: 13,
    ukuran_qr: 100,
    font_family: "Inter",
    font_size_pt: 10,
    font_weight: "normal",
    font_style: "normal",
    warna: "#000000",
    text_align: "center",
    word_wrap: false,
  },
  {
    id: "el-tanggal",
    jenis: "teks",
    placeholder: "{{tanggal}}",
    teks_kustom: "{{tanggal}}",
    x_persen: 50,
    y_persen: 79,
    lebar_persen: 40,
    font_family: "Inter",
    font_size_pt: 10,
    font_weight: "normal",
    font_style: "normal",
    warna: "#64748b",
    text_align: "center",
    word_wrap: false,
  },
];
