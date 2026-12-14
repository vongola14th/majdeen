import { NextResponse } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { ambilPengaturanSitusSegar } from "@/lib/pengaturan";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import { cekSkemaJuz30Tersedia } from "@/lib/juz30/server";
import type { ProgresLevelBaris, StatistikJuz30Ringkas } from "@/lib/juz30/tipe";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi) {
      return NextResponse.json({ error: "Anda harus masuk terlebih dahulu." }, { status: 401 });
    }

    const adminDb = buatKlienSupabaseAdmin();
    const [tersedia, pengaturan] = await Promise.all([
      cekSkemaJuz30Tersedia(adminDb),
      ambilPengaturanSitusSegar(),
    ]);

    if (!tersedia) {
      return NextResponse.json({
        tersedia: false,
        aktif: false,
        leaderboard_publik: false,
        progres: [],
        statistik: null,
        surat_lulus: [],
      });
    }

    const adalahStaf =
      sesi.profil.peran === "admin" || sesi.profil.peran === "editor_soal";
    const aktif = pengaturan.aktif_minigame_juz30 !== false;
    if (!aktif && !adalahStaf) {
      return NextResponse.json({
        tersedia: true,
        aktif: false,
        leaderboard_publik: false,
        progres: [],
        statistik: null,
        surat_lulus: [],
      });
    }

    const [{ data: progresRaw }, { data: statRaw }] = await Promise.all([
      adminDb
        .from("progres_juz30")
        .select(
          "nomor_surat, nomor_level, adalah_full_surat, mode, jumlah_kata, bintang, xp_terbaik, combo_terbaik, kesalahan_terkecil, jumlah_selesai, terakhir_main"
        )
        .eq("peserta_id", sesi.profil.id),
      adminDb
        .from("statistik_juz30")
        .select(
          "surat_tuntas_emas, poin_bobot_emas, surat_tuntas_biru, poin_bobot_biru, total_xp_terbaik, streak_hari, terakhir_aktif_tanggal, tampil_anonim, ayat_rawan_json"
        )
        .eq("peserta_id", sesi.profil.id)
        .maybeSingle(),
    ]);

    const progres = (progresRaw || []) as ProgresLevelBaris[];
    const setSuratLulus = new Set<number>();
    for (const p of progres) {
      if (p.bintang >= 1) {
        setSuratLulus.add(p.nomor_surat);
      }
    }

    const statistik: StatistikJuz30Ringkas = (statRaw as StatistikJuz30Ringkas | null) || {
      surat_tuntas_emas: 0,
      poin_bobot_emas: 0,
      surat_tuntas_biru: 0,
      poin_bobot_biru: 0,
      total_xp_terbaik: 0,
      streak_hari: 0,
      terakhir_aktif_tanggal: null,
      tampil_anonim: false,
      ayat_rawan_json: [],
    };

    return NextResponse.json({
      tersedia: true,
      aktif,
      leaderboard_publik: Boolean(pengaturan.leaderboard_juz30_publik) || adalahStaf,
      progres,
      statistik,
      surat_lulus: Array.from(setSuratLulus),
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat progres Juz 30." },
      { status: 500 }
    );
  }
}
