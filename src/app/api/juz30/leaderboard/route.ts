import { NextResponse, type NextRequest } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { ambilPengaturanSitusSegar } from "@/lib/pengaturan";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import { cekSkemaJuz30Tersedia, sensorNamaPublikJuz30 } from "@/lib/juz30/server";
import type { ModeJuz30 } from "@/lib/juz30/tipe";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi) {
      return NextResponse.json({ error: "Anda harus masuk terlebih dahulu." }, { status: 401 });
    }

    const adalahStaf =
      sesi.profil.peran === "admin" || sesi.profil.peran === "editor_soal";
    const adminDb = buatKlienSupabaseAdmin();
    const [tersedia, pengaturan] = await Promise.all([
      cekSkemaJuz30Tersedia(adminDb),
      ambilPengaturanSitusSegar(),
    ]);

    if (!tersedia) {
      return NextResponse.json({ aktif: false, daftar: [], posisi_saya: null });
    }

    const bolehLihat = Boolean(pengaturan.leaderboard_juz30_publik) || adalahStaf;
    if (!bolehLihat) {
      return NextResponse.json({
        aktif: false,
        pesan: "Papan Peringkat Juz 30 sedang dinonaktifkan oleh Admin.",
        daftar: [],
        posisi_saya: null,
      });
    }

    const { searchParams } = new URL(request.url);
    const mode: ModeJuz30 =
      searchParams.get("mode") === "menghafal" ? "menghafal" : "murojaah";
    const suratParam = searchParams.get("surat") || "semua";
    const nomorSuratFilter =
      suratParam !== "semua" && /^\d+$/.test(suratParam) ? Number(suratParam) : null;

    if (nomorSuratFilter !== null && (nomorSuratFilter < 78 || nomorSuratFilter > 114)) {
      return NextResponse.json({ error: "Nomor surat tidak valid." }, { status: 400 });
    }

    // Ambil seluruh profil peserta (eksklusi staf admin/editor/demo_admin dari papan peringkat)
    const { data: profilPesertaRaw } = await adminDb
      .from("profil")
      .select("id, nama_lengkap, peran")
      .eq("peran", "peserta");

    const petaPeserta = new Map<string, string>();
    for (const p of profilPesertaRaw || []) {
      petaPeserta.set(p.id, p.nama_lengkap || "Peserta");
    }

    const { data: statRaw } = await adminDb
      .from("statistik_juz30")
      .select(
        "peserta_id, surat_tuntas_emas, poin_bobot_emas, surat_tuntas_biru, poin_bobot_biru, total_xp_terbaik, streak_hari, tampil_anonim"
      );

    const petaAnonim = new Map<string, boolean>();
    const petaStreak = new Map<string, number>();
    for (const s of statRaw || []) {
      petaAnonim.set(s.peserta_id, Boolean(s.tampil_anonim));
      petaStreak.set(s.peserta_id, Number(s.streak_hari) || 0);
    }

    interface BarisPeringkat {
      peringkat: number;
      peserta_id: string;
      nama: string;
      adalah_saya: boolean;
      tampil_anonim: boolean;
      surat_tuntas: number;
      poin_bobot: number;
      bintang_surat?: number;
      kesalahan_terkecil?: number;
      xp: number;
      streak_hari: number;
    }

    let daftarUrut: Omit<BarisPeringkat, "peringkat">[] = [];

    if (nomorSuratFilter === null) {
      // Cakupan Semua Juz 30
      for (const s of statRaw || []) {
        if (!petaPeserta.has(s.peserta_id)) continue; // Eksklusi staf!
        const suratTuntas =
          mode === "murojaah"
            ? Number(s.surat_tuntas_emas) || 0
            : Number(s.surat_tuntas_biru) || 0;
        const poinBobot =
          mode === "murojaah"
            ? Number(s.poin_bobot_emas) || 0
            : Number(s.poin_bobot_biru) || 0;
        const xp = Number(s.total_xp_terbaik) || 0;
        if (poinBobot === 0 && xp === 0) continue;

        const adalahSaya = s.peserta_id === sesi.profil.id;
        const anonim = Boolean(s.tampil_anonim);
        daftarUrut.push({
          peserta_id: s.peserta_id,
          nama: sensorNamaPublikJuz30(
            petaPeserta.get(s.peserta_id),
            anonim,
            adalahSaya,
            adalahStaf
          ),
          adalah_saya: adalahSaya,
          tampil_anonim: anonim,
          surat_tuntas: suratTuntas,
          poin_bobot: poinBobot,
          xp,
          streak_hari: Number(s.streak_hari) || 0,
        });
      }

      daftarUrut.sort((a, b) => {
        if (b.surat_tuntas !== a.surat_tuntas) return b.surat_tuntas - a.surat_tuntas;
        if (b.poin_bobot !== a.poin_bobot) return b.poin_bobot - a.poin_bobot;
        return b.xp - a.xp;
      });
    } else {
      // Cakupan Per Surat (Formula khusus: Bintang Surat -> Kesalahan Terkecil -> XP Surat)
      const { data: progresSuratRaw } = await adminDb
        .from("progres_juz30")
        .select(
          "peserta_id, adalah_full_surat, bintang, xp_terbaik, kesalahan_terkecil, jumlah_kata"
        )
        .eq("nomor_surat", nomorSuratFilter)
        .eq("mode", mode);

      const grupPeserta = new Map<
        string,
        Array<{
          adalah_full_surat: boolean;
          bintang: number;
          xp_terbaik: number;
          kesalahan_terkecil: number;
          jumlah_kata: number;
        }>
      >();

      for (const r of progresSuratRaw || []) {
        if (!petaPeserta.has(r.peserta_id)) continue; // Eksklusi staf!
        if (!grupPeserta.has(r.peserta_id)) grupPeserta.set(r.peserta_id, []);
        grupPeserta.get(r.peserta_id)!.push(r);
      }

      for (const [pid, rows] of grupPeserta.entries()) {
        const full = rows.find((r) => r.adalah_full_surat);
        const subs = rows.filter((r) => !r.adalah_full_surat);

        const bobotFull = full ? full.bintang * full.jumlah_kata : 0;
        const bobotSub = subs.reduce((a, r) => a + r.bintang * r.jumlah_kata, 0);
        const xpFull = full ? full.xp_terbaik : 0;
        const xpSub = subs.reduce((a, r) => a + r.xp_terbaik, 0);

        const bintangSurat = full
          ? full.bintang
          : subs.reduce((a, r) => a + r.bintang, 0);
        const kesalahan = full
          ? full.kesalahan_terkecil
          : subs.reduce((a, r) => a + r.kesalahan_terkecil, 0);

        const adalahSaya = pid === sesi.profil.id;
        const anonim = petaAnonim.get(pid) ?? false;

        daftarUrut.push({
          peserta_id: pid,
          nama: sensorNamaPublikJuz30(
            petaPeserta.get(pid),
            anonim,
            adalahSaya,
            adalahStaf
          ),
          adalah_saya: adalahSaya,
          tampil_anonim: anonim,
          surat_tuntas: full && full.bintang >= 2 ? 1 : 0,
          poin_bobot: Math.max(bobotFull, bobotSub),
          bintang_surat: bintangSurat,
          kesalahan_terkecil: kesalahan,
          xp: Math.max(xpFull, xpSub),
          streak_hari: petaStreak.get(pid) || 0,
        });
      }

      daftarUrut.sort((a, b) => {
        if (b.poin_bobot !== a.poin_bobot) return b.poin_bobot - a.poin_bobot;
        if ((b.bintang_surat ?? 0) !== (a.bintang_surat ?? 0)) {
          return (b.bintang_surat ?? 0) - (a.bintang_surat ?? 0);
        }
        if ((a.kesalahan_terkecil ?? 99) !== (b.kesalahan_terkecil ?? 99)) {
          return (a.kesalahan_terkecil ?? 99) - (b.kesalahan_terkecil ?? 99);
        }
        return b.xp - a.xp;
      });
    }

    const berperingkat: BarisPeringkat[] = daftarUrut.map((item, idx) => ({
      ...item,
      peringkat: idx + 1,
    }));

    const posisiSaya =
      berperingkat.find((item) => item.peserta_id === sesi.profil.id) || null;

    return NextResponse.json({
      aktif: true,
      mode,
      surat: nomorSuratFilter ?? "semua",
      total_peserta: berperingkat.length,
      daftar: berperingkat.slice(0, 20),
      posisi_saya: posisiSaya,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat papan peringkat Juz 30." },
      { status: 500 }
    );
  }
}
