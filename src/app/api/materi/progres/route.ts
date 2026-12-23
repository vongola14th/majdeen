import { NextResponse, type NextRequest } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import {
  apakahStaf,
  cekAksesKelas,
  muatJalurBelajarKelas,
} from "@/lib/akses-kelas";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi) {
      return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
    }

    // Isolasi staf: admin/editor/demo_admin tidak mencatat progres menyimak
    if (apakahStaf(sesi.profil.peran)) {
      return NextResponse.json({
        sukses: true,
        diabaikan_staf: true,
      });
    }

    const body = (await request.json().catch(() => ({}))) as {
      materi_id?: string;
      posisi_detik?: number;
      delta_tonton?: number;
      tandai_selesai_teks?: boolean;
    };

    const materiId = typeof body.materi_id === "string" ? body.materi_id.trim() : "";
    if (!materiId) {
      return NextResponse.json({ error: "materi_id wajib diisi." }, { status: 400 });
    }

    const posisiDetik = Math.max(0, Math.floor(Number(body.posisi_detik) || 0));
    const deltaTonton = Math.max(0, Math.floor(Number(body.delta_tonton) || 0));
    const tandaiSelesaiTeks = Boolean(body.tandai_selesai_teks);

    const adminDb = buatKlienSupabaseAdmin();
    const { data: materi } = await adminDb
      .from("materi")
      .select("id, kelas_id, status, jadwal_rilis")
      .eq("id", materiId)
      .maybeSingle();

    if (!materi || materi.status !== "terbit") {
      return NextResponse.json({ error: "Materi tidak ditemukan." }, { status: 404 });
    }

    const aksesKelas = await cekAksesKelas(
      adminDb,
      materi.kelas_id,
      sesi.user.id,
      sesi.profil.peran
    );
    if (!aksesKelas.diizinkan || !aksesKelas.kelas) {
      return NextResponse.json({ error: "Akses kelas ditolak." }, { status: 403 });
    }

    // Verifikasi materi terbuka di jalur belajar (anti heartbeat ke materi terkunci)
    const jalur = await muatJalurBelajarKelas(
      adminDb,
      aksesKelas.kelas.id,
      aksesKelas.kelas.mode_alur,
      sesi.user.id,
      sesi.profil.peran
    );
    const statusMateri = jalur.peta[materiId];
    if (!statusMateri || !statusMateri.terbuka) {
      return NextResponse.json(
        { error: "Materi ini masih terkunci pada jalur belajar Anda." },
        { status: 403 }
      );
    }

    const { data: progres, error: errRpc } = await adminDb.rpc(
      "catat_progres_materi",
      {
        p_materi_id: materiId,
        p_peserta_id: sesi.user.id,
        p_posisi_detik: posisiDetik,
        p_delta_tonton: deltaTonton,
        p_tandai_selesai_teks: tandaiSelesaiTeks,
      }
    );

    if (errRpc) {
      return NextResponse.json({ error: errRpc.message }, { status: 500 });
    }

    return NextResponse.json({
      sukses: true,
      progres,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Terjadi kesalahan." },
      { status: 500 }
    );
  }
}
