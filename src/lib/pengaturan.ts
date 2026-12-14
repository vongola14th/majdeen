import { cache } from "react";
import { unstable_cache } from "next/cache";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import type { LandingSection, PengaturanSitus } from "@/types/database";

export const TAG_CACHE_PENGATURAN = "pengaturan-situs";

export const PENGATURAN_BAWAAN: PengaturanSitus = {
  id: 1,
  nama_situs: "ArkanaCBT",
  logo_url: null,
  badge_url: null,
  pwa_screenshot_mobile_url: null,
  pwa_screenshot_desktop_url: null,
  teks_sambutan: "Selamat datang di sistem ulangan online ArkanaCBT.",
  nilai_kelulusan_bawaan: 70,
  batas_pelanggaran_bawaan: 3,
  maks_percobaan_bawaan: 1,
  grade_mumtaz_min: 90,
  grade_jayyid_jiddan_min: 75,
  grade_jayyid_min: 60,
  leaderboard_publik: false,
  mode_beranda: "landing_page",
  sumber_landing: "bawaan",
  hero_judul: "Ujian Online Modern, Jelas, dan Mudah Diakses",
  hero_deskripsi:
    "Kerjakan latihan dan ulangan pilihan ganda secara online dengan nyaman dari handphone maupun laptop.",
  hero_teks_tombol: "Mulai Sekarang",
  hero_gambar_url: null,
  notif_terbit_aktif: true,
  notif_terbit_judul: "📝 Ujian Baru: {judul}",
  notif_terbit_isi:
    "{jumlah} soal • {durasi}. Sudah dibuka sekarang, yuk kerjakan sebelum terlambat!",
  notif_pengingat_aktif: true,
  notif_pengingat_jam: 8,
  notif_pengingat_interval_hari: 1,
  notif_pengingat_maks_hari: 0,
  notif_pengingat_judul: "⏰ Pengingat: {judul}",
  notif_pengingat_isi:
    "Anda belum mengerjakan ujian ini ({jumlah} soal). Yuk kerjakan sebelum ditutup!",
  notif_pembahasan_aktif: true,
  notif_pembahasan_judul: "📖 Pembahasan Dibuka: {judul}",
  notif_pembahasan_isi:
    "Ujian telah ditutup. Cek nilai & pelajari pembahasan lengkapnya sekarang!",
  notif_sebelum_mulai_aktif: true,
  notif_sebelum_mulai_menit: 5,
  cron_terakhir_ping: null,
  tanya_ustadz_aktif: false,
  pendaftaran_terbuka: true,
  aktif_minigame_juz30: false,
  leaderboard_juz30_publik: false,
  updated_at: new Date().toISOString(),
};

/**
 * Mengambil pengaturan situs langsung dari Supabase tanpa cache (untuk API admin).
 */
export async function ambilPengaturanSitusSegar(): Promise<PengaturanSitus> {
  try {
    const adminDb = buatKlienSupabaseAdmin();
    const { data } = await adminDb
      .from("pengaturan_situs")
      .select("*")
      .eq("id", 1)
      .maybeSingle();

    if (!data) return PENGATURAN_BAWAAN;
    return data as PengaturanSitus;
  } catch {
    return PENGATURAN_BAWAAN;
  }
}

const muatPengaturanTerCache = unstable_cache(
  async () => ambilPengaturanSitusSegar(),
  ["arkana-pengaturan-situs-v1"],
  { revalidate: 60, tags: [TAG_CACHE_PENGATURAN] }
);

/**
 * Mengambil pengaturan situs dengan deduplikasi per-request + cache ringan (otomatis di-revalidate saat admin menyimpan).
 */
export const ambilPengaturanSitus = cache(
  async (): Promise<PengaturanSitus> => {
    try {
      return await muatPengaturanTerCache();
    } catch {
      return ambilPengaturanSitusSegar();
    }
  }
);

const muatLandingSectionsTerCache = unstable_cache(
  async (): Promise<LandingSection[]> => {
    try {
      const adminDb = buatKlienSupabaseAdmin();
      const { data } = await adminDb
        .from("landing_sections")
        .select("*")
        .eq("aktif", true)
        .order("urutan", { ascending: true });

      return (data ?? []) as LandingSection[];
    } catch {
      return [];
    }
  },
  ["arkana-landing-sections-v1"],
  { revalidate: 60, tags: [TAG_CACHE_PENGATURAN] }
);

/**
 * Mengambil daftar bagian (sections) aktif untuk Landing Page Bawaan.
 */
export const ambilLandingSections = cache(
  async (): Promise<LandingSection[]> => {
    try {
      return await muatLandingSectionsTerCache();
    } catch {
      return [];
    }
  }
);
