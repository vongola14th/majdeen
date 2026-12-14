import { BookOpen } from "lucide-react";
import AppShellPeserta from "@/components/AppShellPeserta";
import HeaderHalamanAdmin from "@/components/HeaderHalamanAdmin";
import LobbyHafalanJuz30 from "@/components/juz30/LobbyHafalanJuz30";
import { wajibLogin } from "@/lib/auth";
import { ambilPengaturanSitusSegar } from "@/lib/pengaturan";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import {
  buatDaftarLevelSurat,
  DAFTAR_SURAT_JUZ30,
  muatDataSuratJuz30,
} from "@/lib/juz30";
import { cekSkemaJuz30Tersedia } from "@/lib/juz30/server";
import type { ProgresLevelBaris, StatistikJuz30Ringkas } from "@/lib/juz30/tipe";

export const dynamic = "force-dynamic";

export default async function HalamanHafalanJuz30() {
  const [{ profil }, pengaturan] = await Promise.all([
    wajibLogin(),
    ambilPengaturanSitusSegar(),
  ]);

  const adminDb = buatKlienSupabaseAdmin();
  const tersedia = await cekSkemaJuz30Tersedia(adminDb);
  const adalahStaf = profil.peran === "admin" || profil.peran === "editor_soal";
  const adalahDemo = false;

  // Hitung jumlah level per surat dari dataset statis lokal (cepat, di memori)
  const petaJumlahLevel: Record<number, number> = {};
  for (const meta of DAFTAR_SURAT_JUZ30.surat) {
    const data = await muatDataSuratJuz30(meta.nomor);
    petaJumlahLevel[meta.nomor] = data ? buatDaftarLevelSurat(data).length : 1;
  }

  let progresAwal: ProgresLevelBaris[] = [];
  let statistikAwal: StatistikJuz30Ringkas = {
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

  if (tersedia) {
    const [{ data: progresRaw }, { data: statRaw }] = await Promise.all([
      adminDb
        .from("progres_juz30")
        .select(
          "nomor_surat, nomor_level, adalah_full_surat, mode, jumlah_kata, bintang, xp_terbaik, combo_terbaik, kesalahan_terkecil, jumlah_selesai, terakhir_main"
        )
        .eq("peserta_id", profil.id),
      adminDb
        .from("statistik_juz30")
        .select(
          "surat_tuntas_emas, poin_bobot_emas, surat_tuntas_biru, poin_bobot_biru, total_xp_terbaik, streak_hari, terakhir_aktif_tanggal, tampil_anonim, ayat_rawan_json"
        )
        .eq("peserta_id", profil.id)
        .maybeSingle(),
    ]);

    progresAwal = (progresRaw || []) as ProgresLevelBaris[];
    if (statRaw) {
      statistikAwal = statRaw as StatistikJuz30Ringkas;
    }
  }

  return (
    <AppShellPeserta
      namaSitus={pengaturan.nama_situs}
      logoUrl={pengaturan.logo_url}
      namaPengguna={profil.nama_lengkap}
      peran={profil.peran}
      tanyaUstadzAktif={Boolean(pengaturan.tanya_ustadz_aktif)}
      minigameJuz30Aktif={tersedia && pengaturan.aktif_minigame_juz30 !== false}
    >
      <div className="space-y-4">
        <HeaderHalamanAdmin
          badge="Juz 30"
          ikon={<BookOpen className="h-3 w-3" />}
          judul="Hafalan Juz 30"
          deskripsi="Susun kata ayat Al-Qur'an berurutan untuk menghafal dan murojaah."
        />

        <LobbyHafalanJuz30
          namaPengguna={profil.nama_lengkap || profil.email || "Peserta"}
          adalahStaf={adalahStaf}
          adalahDemoAdmin={adalahDemo}
          tersedia={tersedia}
          aktif={pengaturan.aktif_minigame_juz30 !== false}
          leaderboardPublik={Boolean(pengaturan.leaderboard_juz30_publik) || adalahStaf}
          progresAwal={progresAwal}
          statistikAwal={statistikAwal}
          petaJumlahLevelPerSurat={petaJumlahLevel}
        />
      </div>
    </AppShellPeserta>
  );
}
