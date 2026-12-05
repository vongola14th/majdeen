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

export const ELEMEN_DEFAULT_SERTIFIKAT: ElemenTemplateSertifikat[] = [
  {
    id: "el-header",
    jenis: "teks",
    placeholder: "SERTIFIKAT KELULUSAN",
    teks_kustom: "SERTIFIKAT KELULUSAN",
    x_persen: 50,
    y_persen: 18,
    lebar_persen: 80,
    font_family: "Cinzel",
    font_size_pt: 36,
    font_weight: "bold",
    font_style: "normal",
    warna: "#1e3a8a",
    text_align: "center",
    word_wrap: true,
  },
  {
    id: "el-sub",
    jenis: "teks",
    placeholder: "Diberikan dengan bangga kepada:",
    teks_kustom: "Diberikan dengan bangga kepada:",
    x_persen: 50,
    y_persen: 30,
    lebar_persen: 70,
    font_family: "Poppins",
    font_size_pt: 15,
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
    y_persen: 40,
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
    placeholder: "Telah berhasil menyelesaikan dan lulus evaluasi pembelajaran online pada mata ujian:",
    teks_kustom: "Telah berhasil menyelesaikan dan lulus evaluasi pembelajaran online pada mata ujian:",
    x_persen: 50,
    y_persen: 50,
    lebar_persen: 70,
    font_family: "Poppins",
    font_size_pt: 13,
    font_weight: "normal",
    font_style: "normal",
    warna: "#475569",
    text_align: "center",
    word_wrap: true,
  },
  {
    id: "el-ujian",
    jenis: "teks",
    placeholder: "{{judul_ujian}}",
    x_persen: 50,
    y_persen: 58,
    lebar_persen: 80,
    font_family: "Montserrat",
    font_size_pt: 22,
    font_weight: "700",
    font_style: "normal",
    warna: "#2563eb",
    text_align: "center",
    word_wrap: true,
  },
  {
    id: "el-nilai",
    jenis: "teks",
    placeholder: "Nilai Akhir: {{nilai}}",
    teks_kustom: "Nilai Akhir: {{nilai}}",
    x_persen: 50,
    y_persen: 66,
    lebar_persen: 60,
    font_family: "Inter",
    font_size_pt: 16,
    font_weight: "600",
    font_style: "normal",
    warna: "#16a34a",
    text_align: "center",
    word_wrap: true,
  },
  {
    id: "el-tanggal",
    jenis: "teks",
    placeholder: "Tanggal Terbit: {{tanggal}}",
    teks_kustom: "Tanggal Terbit: {{tanggal}}",
    x_persen: 25,
    y_persen: 78,
    lebar_persen: 40,
    font_family: "Inter",
    font_size_pt: 13,
    font_weight: "normal",
    font_style: "normal",
    warna: "#475569",
    text_align: "center",
    word_wrap: true,
  },
  {
    id: "el-penyelenggara",
    jenis: "teks",
    placeholder: "{{penyelenggara}}",
    x_persen: 75,
    y_persen: 78,
    lebar_persen: 40,
    font_family: "Montserrat",
    font_size_pt: 14,
    font_weight: "600",
    font_style: "normal",
    warna: "#0f172a",
    text_align: "center",
    word_wrap: true,
  },
  {
    id: "el-kode",
    jenis: "teks",
    placeholder: "Kode Verifikasi: {{kode}}",
    teks_kustom: "Kode Verifikasi: {{kode}}",
    x_persen: 25,
    y_persen: 88,
    lebar_persen: 40,
    font_family: "Inter",
    font_size_pt: 11,
    font_weight: "normal",
    font_style: "normal",
    warna: "#64748b",
    text_align: "left",
    word_wrap: false,
  },
  {
    id: "el-qr",
    jenis: "qr_code",
    placeholder: "QR Code Verifikasi",
    x_persen: 86,
    y_persen: 86,
    lebar_persen: 12,
    ukuran_qr: 90,
    font_family: "Inter",
    font_size_pt: 10,
    font_weight: "normal",
    font_style: "normal",
    warna: "#000000",
    text_align: "center",
    word_wrap: false,
  },
];
