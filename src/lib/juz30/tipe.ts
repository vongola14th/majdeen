export type ModeJuz30 = "menghafal" | "murojaah";

export interface AyatJuz30 {
  nomor: number;
  teks: string;
  kata: string[];
}

export interface MetaSuratJuz30 {
  nomor: number;
  nama_arab: string;
  nama_latin: string;
  arti: string;
  jumlah_ayat: number;
  jumlah_kata: number;
}

export interface DataSuratJuz30 extends MetaSuratJuz30 {
  sumber: string;
  basmalah: string;
  ayat: AyatJuz30[];
}

export interface DaftarSuratJuz30 {
  sumber: string;
  basmalah: string;
  total_surat: number;
  total_ayat: number;
  total_kata: number;
  total_kata_unik: number;
  surat: MetaSuratJuz30[];
}

export interface ItemKataIndeks {
  /** Teks tampilan (tanpa tanda waqaf) */
  t: string;
  /** Kunci normalisasi harakat penuh */
  k: string;
  /** Kerangka huruf tanpa harakat */
  r: string;
  /** Harakat vokal akhir */
  h: string;
  /** Daftar nomor surat tempat kata ini muncul */
  s: number[];
}

export interface IndeksKataJuz30 {
  kata: ItemKataIndeks[];
  transisi: Record<string, string[]>;
}

export interface DefinisiLevelJuz30 {
  nomor_level: number;
  judul: string;
  ayat_mulai: number;
  ayat_akhir: number;
  jumlah_kata: number;
  adalah_full_surat: boolean;
  tampilkan_basmalah: boolean;
  ayat: AyatJuz30[];
  /** Indeks kata global (0-based) di level ini yang menjadi batas checkpoint */
  checkpoint_indeks: number[];
}

export interface AturanUkuranLevel {
  kelas: "standar" | "menengah_panjang" | "full_panjang";
  nyawaMenghafal: number;
  nyawaMurojaah: number;
  kuotaHint: number;
  pakaiCheckpoint: boolean;
  batasSalahBintang3: number;
  batasSalahBintang2: number;
}

export interface OpsiUbinKata {
  id: string;
  label: string;
  kunci: string;
  adalahBenar: boolean;
}

export interface ProgresLevelBaris {
  nomor_surat: number;
  nomor_level: number;
  adalah_full_surat: boolean;
  mode: ModeJuz30;
  jumlah_kata: number;
  bintang: number;
  xp_terbaik: number;
  combo_terbaik: number;
  kesalahan_terkecil: number;
  jumlah_selesai: number;
  terakhir_main?: string;
}

export interface ItemAyatRawan {
  nomor_surat: number;
  nomor_ayat: number;
  jumlah_salah: number;
  benar_berturut: number;
  terakhir_salah: string;
}

export interface StatistikJuz30Ringkas {
  surat_tuntas_emas: number;
  poin_bobot_emas: number;
  surat_tuntas_biru: number;
  poin_bobot_biru: number;
  total_xp_terbaik: number;
  streak_hari: number;
  terakhir_aktif_tanggal: string | null;
  tampil_anonim: boolean;
  ayat_rawan_json: ItemAyatRawan[];
}
