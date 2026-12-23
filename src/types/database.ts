export type PeranPengguna = "admin" | "editor_soal" | "peserta";

export type TipePengumuman = "biasa" | "kegiatan";
export type KategoriPengumuman = "kajian" | "himbauan" | "berita" | "penting";
export type FrekuensiPopupPengumuman = "sekali" | "harian" | "selalu";

export interface Pengumuman {
  id: string;
  tipe: TipePengumuman;
  kategori: KategoriPengumuman;
  judul: string;
  isi_html: string;
  isi_ringkas: string;
  gambar_url: string | null;
  gambar_path: string | null;
  tautan_label: string | null;
  tautan_url: string | null;
  waktu_kegiatan: string | null;
  lokasi_kegiatan: string | null;
  pengingat_aktif: boolean;
  pengingat_hari_sebelum: number[];
  terakhir_pengingat_tanggal: string | null;
  disematkan: boolean;
  tampilkan_popup: boolean;
  frekuensi_popup: FrekuensiPopupPengumuman;
  aktif: boolean;
  mulai_tayang: string;
  berakhir_pada: string | null;
  dibuat_oleh: string | null;
  diubah_oleh: string | null;
  nama_pembuat?: string | null;
  nama_pengedit?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Profil {
  id: string;
  email: string;
  nama_lengkap: string | null;
  nomor_whatsapp: string | null;
  peran: PeranPengguna;
  profil_lengkap: boolean;
  created_at?: string;
  updated_at?: string;
  dibuat_pada?: string;
  diperbarui_pada?: string;
}

export interface PengaturanSitus {
  id: number;
  nama_situs: string;
  deskripsi_situs?: string | null;
  logo_url: string | null;
  badge_url?: string | null;
  pwa_screenshot_mobile_url?: string | null;
  pwa_screenshot_desktop_url?: string | null;
  teks_sambutan?: string | null;
  nilai_kelulusan_bawaan?: number;
  nilai_kelulusan_default?: number;
  batas_pelanggaran_bawaan?: number;
  batas_pelanggaran_default?: number;
  maks_percobaan_bawaan?: number | null;
  grade_mumtaz_min?: number;
  grade_jayyid_jiddan_min?: number;
  grade_jayyid_min?: number;
  leaderboard_publik?: boolean;
  mode_beranda: "landing_page" | "langsung_login" | "landing" | "login" | "ujian";
  sumber_landing: "bawaan" | "folder_khusus";
  hero_judul?: string;
  hero_deskripsi?: string;
  hero_teks_tombol?: string;
  hero_gambar_url?: string | null;
  notif_terbit_aktif?: boolean;
  notif_terbit_judul?: string | null;
  notif_terbit_isi?: string | null;
  notif_pengingat_aktif?: boolean;
  notif_pengingat_jam?: number;
  notif_pengingat_interval_hari?: number;
  notif_pengingat_maks_hari?: number;
  notif_pengingat_judul?: string | null;
  notif_pengingat_isi?: string | null;
  notif_pembahasan_aktif?: boolean;
  notif_pembahasan_judul?: string | null;
  notif_pembahasan_isi?: string | null;
  notif_sebelum_mulai_aktif?: boolean;
  notif_sebelum_mulai_menit?: number;
  cron_terakhir_ping?: string | null;
  tanya_ustadz_aktif?: boolean;
  pendaftaran_terbuka?: boolean;
  aktif_minigame_juz30?: boolean;
  leaderboard_juz30_publik?: boolean;
  notif_materi_aktif?: boolean;
  notif_materi_judul?: string | null;
  notif_materi_isi?: string | null;
  updated_at?: string;
  diperbarui_pada?: string;
}

export interface LandingSection {
  id: string;
  kode: string;
  judul: string;
  deskripsi: string | null;
  konten_json: Record<string, unknown>;
  gambar_url: string | null;
  urutan: number;
  aktif: boolean;
  updated_at: string;
}

/**
 * Kontrak props untuk folder khusus src/landing-custom/index.tsx (Bagian 5A).
 * Hanya berisi data publik yang aman diserialkan — TANPA email dan TANPA WhatsApp.
 */
export interface LandingCustomProps {
  namaSitus: string;
  logoUrl: string | null;
  teksSambutan: string | null;
  sudahLogin: boolean;
  urlLogin: "/login";
  urlUjian: "/ujian";
  urlLeaderboard: "/leaderboard" | null;
  ujianPublik: Array<{
    id: string;
    judul: string;
    deskripsi: string | null;
  }>;
  leaderboardPublik: Array<{
    nama: string;
    nilaiTerakhir: number;
    rataRata: number;
  }> | null;
}

export type StatusUjian = "draf" | "terbit" | "ditutup" | "arsip";
export type ModeJadwal = "dadakan" | "terjadwal" | "berulang";
export type TampilkanPembahasan = "tidak_pernah" | "setelah_ditutup" | "langsung";

export interface Ujian {
  id: string;
  judul: string;
  deskripsi: string | null;
  petunjuk: string | null;
  jumlah_soal_tampil: number;
  timer_aktif: boolean;
  durasi_menit: number;
  nilai_kelulusan: number;
  acak_soal: boolean;
  acak_pilihan: boolean;
  maks_percobaan: number | null;
  mode_jadwal: ModeJadwal;
  jadwal_mulai: string | null;
  jadwal_selesai: string | null;
  tampilkan_pembahasan: TampilkanPembahasan;
  batas_pelanggaran: number;
  aktif_sertifikat?: boolean;
  aktif_pesan_peserta?: boolean;
  prompt_pesan_peserta?: string | null;
  kelas_id?: string | null;
  ujian_materi?: Array<{
    materi_id: string;
    judul_materi?: string;
    wajib: boolean;
    gerbang: boolean;
    jeda_ulang_menit: number;
  }>;
  status: StatusUjian;
  dibuat_oleh: string | null;
  diubah_oleh?: string | null;
  nama_pembuat?: string | null;
  nama_pengedit?: string | null;
  terakhir_pengingat_pada?: string | null;
  jumlah_pengingat_terkirim?: number;
  notif_pembahasan_terkirim?: boolean;
  notif_sebelum_mulai_terkirim?: boolean;
  created_at: string;
  updated_at: string;
  jumlah_soal?: number;
}

export type StatusSoal = "draf" | "aktif" | "arsip";
export type ArahTeks = "ltr" | "rtl" | "auto";
export type HurufOpsi = "A" | "B" | "C" | "D";
/** Format tunggal ("A") atau multi-jawaban terurut ("A,C" / "A,B,D") */
export type KunciJawaban = string;

export interface Soal {
  id: string;
  ujian_id: string;
  kategori: string | null;
  status: StatusSoal;
  pertanyaan_html: string;
  pertanyaan_dir: ArahTeks;
  gambar_soal_url: string | null;
  youtube_video_id: string | null;
  pilihan_a_html: string;
  pilihan_a_dir: ArahTeks;
  pilihan_a_gambar_url: string | null;
  pilihan_b_html: string;
  pilihan_b_dir: ArahTeks;
  pilihan_b_gambar_url: string | null;
  pilihan_c_html: string;
  pilihan_c_dir: ArahTeks;
  pilihan_c_gambar_url: string | null;
  pilihan_d_html: string;
  pilihan_d_dir: ArahTeks;
  pilihan_d_gambar_url: string | null;
  kunci_jawaban: KunciJawaban;
  pembahasan_html: string | null;
  pembahasan_dir: ArahTeks;
  pembahasan_gambar_url: string | null;
  materi_id?: string | null;
  timestamp_detik?: number | null;
  dihapus: boolean;
  dibuat_oleh: string | null;
  diubah_oleh?: string | null;
  nama_pembuat?: string | null;
  nama_pengedit?: string | null;
  terakhir_pengingat_pada?: string | null;
  jumlah_pengingat_terkirim?: number;
  notif_pembahasan_terkirim?: boolean;
  notif_sebelum_mulai_terkirim?: boolean;
  created_at: string;
  updated_at: string;
}

export type StatusPercobaan =
  | "berlangsung"
  | "selesai"
  | "auto_submit_waktu"
  | "auto_submit_pelanggaran"
  | "dianulir";

export interface PemetaanPilihan {
  label: "A" | "B" | "C" | "D";
  asal: "A" | "B" | "C" | "D";
}

export interface UrutanSoalItem {
  soal_id: string;
  pemetaan_pilihan: PemetaanPilihan[];
}

export interface PercobaanUjian {
  id: string;
  ujian_id: string;
  peserta_id: string;
  status: StatusPercobaan;
  urutan_soal_json: UrutanSoalItem[];
  waktu_mulai: string;
  batas_waktu: string | null;
  waktu_selesai: string | null;
  durasi_detik: number | null;
  jumlah_benar: number;
  total_soal: number;
  nilai: number;
  lulus: boolean;
  grade?: "mumtaz" | "jayyid_jiddan" | "jayyid" | null;
  jumlah_pelanggaran: number;
  alasan_anulir: string | null;
  dianulir_oleh: string | null;
  dianulir_pada: string | null;
  pesan_dilewati?: boolean;
  created_at: string;
}

export type KategoriPesanPeserta = "pertanyaan" | "kritik_saran";
export type SumberPesanPeserta = "pasca_ujian" | "tanya_ustadz";
export type StatusBacaPesan = "belum_dibaca" | "sudah_dibaca" | "selesai";

export interface PesanPeserta {
  id: string;
  ujian_id: string | null;
  percobaan_id: string | null;
  peserta_id: string | null;
  sumber: SumberPesanPeserta;
  kategori: KategoriPesanPeserta;
  isi: string;
  anonim: boolean;
  status_baca: StatusBacaPesan;
  balasan: string | null;
  dibalas_oleh: string | null;
  dibalas_pada: string | null;
  judul_ujian_snapshot: string | null;
  nama_peserta_snapshot: string | null;
  nilai_snapshot: number | null;
  materi_id?: string | null;
  timestamp_detik?: number | null;
  judul_materi_snapshot?: string | null;
  created_at: string;
}

export interface JawabanPeserta {
  id: string;
  percobaan_id: string;
  soal_id: string;
  jawaban_dipilih: string | null;
  ragu_ragu: boolean;
  benar: boolean | null;
  updated_at: string;
}

export interface LogPelanggaran {
  id: string;
  percobaan_id: string;
  jenis: string;
  keterangan: string | null;
  terjadi_pada: string;
}

export interface SoalSiswa {
  id: string;
  nomor: number;
  jumlah_kunci?: number;
  pertanyaan_html: string;
  pertanyaan_dir: ArahTeks;
  gambar_soal_url: string | null;
  youtube_video_id: string | null;
  pilihan: Array<{
    label: "A" | "B" | "C" | "D";
    html: string;
    dir: ArahTeks;
    gambar_url: string | null;
  }>;
}

export type JenisElemenSertifikat = "teks" | "qr_code";

export interface ElemenTemplateSertifikat {
  id: string;
  jenis: JenisElemenSertifikat;
  placeholder: string;
  teks_kustom?: string;
  x_persen: number;
  y_persen: number;
  lebar_persen: number;
  tinggi_persen?: number;
  font_family: string;
  font_size_pt: number;
  font_weight: "normal" | "bold" | "600" | "700" | "800";
  font_style: "normal" | "italic";
  warna: string;
  text_align: "left" | "center" | "right" | "justify";
  word_wrap: boolean;
  ukuran_qr?: number;
}

export interface TemplateSertifikat {
  id: string;
  nama: string;
  adalah_bawaan: boolean;
  aktif: boolean;
  latar_path: string | null;
  lebar_asli: number;
  tinggi_asli: number;
  elemen_json: ElemenTemplateSertifikat[];
  created_at: string;
  updated_at: string;
}

export interface Sertifikat {
  id: string;
  kode_verifikasi: string;
  percobaan_id: string;
  peserta_id: string;
  ujian_id: string;
  template_id: string | null;
  snapshot_data_json: {
    nama_peserta: string;
    judul_ujian: string;
    nilai: number;
    tanggal_lulus: string;
    kode_verifikasi: string;
    penyelenggara: string;
  };
  snapshot_template_json: TemplateSertifikat;
  status: "valid" | "dibatalkan";
  terbit_pada: string;
}

export type ModeAksesKelas = "publik" | "tertutup";
export type ModeAlurKelas = "bebas" | "bertingkat";
export type StatusKelas = "draf" | "terbit" | "arsip";
export type JenisMediaMateri = "video" | "audio" | "teks";
export type StatusMateri = "draf" | "terbit" | "arsip";
export type SumberAnggotaKelas = "kode" | "admin";
export type JenisCatatanMateri = "catatan" | "bookmark";

export interface Kelas {
  id: string;
  judul: string;
  deskripsi: string | null;
  sampul_url: string | null;
  urutan: number;
  mode_akses: ModeAksesKelas;
  kode_gabung?: string | null;
  mode_alur: ModeAlurKelas;
  cek_hadir_menit: number | null;
  status: StatusKelas;
  dibuat_oleh: string | null;
  created_at: string;
  updated_at: string;
}

export interface AnggotaKelas {
  kelas_id: string;
  peserta_id: string;
  sumber: SumberAnggotaKelas;
  bergabung_pada: string;
}

export interface BabMateri {
  detik: number;
  judul: string;
}

export interface Materi {
  id: string;
  kelas_id: string;
  judul: string;
  urutan: number;
  jenis_media: JenisMediaMateri;
  youtube_video_id: string | null;
  audio_path: string | null;
  transkrip: string | null;
  durasi_detik: number | null;
  ambang_selesai_persen: number;
  bab_json: BabMateri[];
  ringkasan_html: string | null;
  ringkasan_dir: ArahTeks;
  lampiran_pdf_path: string | null;
  lampiran_nama: string | null;
  jadwal_rilis: string | null;
  notif_rilis_terkirim: boolean;
  tanya_ustadz_aktif?: boolean;
  status: StatusMateri;
  dibuat_oleh: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProgresMateri {
  id: string;
  materi_id: string;
  peserta_id: string;
  posisi_detik: number;
  detik_ditonton: number;
  persen_simak: number;
  selesai: boolean;
  selesai_pada: string | null;
  detak_tonton_terakhir: string | null;
  updated_at: string;
}

export interface CatatanMateri {
  id: string;
  materi_id: string;
  peserta_id: string;
  detik: number | null;
  jenis: JenisCatatanMateri;
  format?: "teks" | "html";
  isi: string | null;
  created_at: string;
  updated_at: string;
}

export interface UjianMateri {
  ujian_id: string;
  materi_id: string;
  wajib: boolean;
  gerbang: boolean;
  jeda_ulang_menit: number;
  created_at: string;
}
