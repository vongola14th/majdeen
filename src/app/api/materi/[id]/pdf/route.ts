import { NextResponse, type NextRequest } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import {
  apakahStaf,
  cekAksesKelas,
  muatJalurBelajarKelas,
} from "@/lib/akses-kelas";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi) {
      return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
    }

    const { id } = await context.params;
    const adminDb = buatKlienSupabaseAdmin();
    const { data: materi } = await adminDb
      .from("materi")
      .select("id, kelas_id, status, lampiran_pdf_path, lampiran_nama")
      .eq("id", id)
      .maybeSingle();

    if (!materi || !materi.lampiran_pdf_path) {
      return NextResponse.json({ error: "Lampiran PDF tidak ditemukan." }, { status: 404 });
    }

    const staf = apakahStaf(sesi.profil.peran);
    if (!staf && materi.status !== "terbit") {
      return NextResponse.json({ error: "Materi belum diterbitkan." }, { status: 404 });
    }

    const akses = await cekAksesKelas(
      adminDb,
      materi.kelas_id,
      sesi.user.id,
      sesi.profil.peran
    );
    if (!akses.diizinkan || !akses.kelas) {
      return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
    }

    if (!staf) {
      const jalur = await muatJalurBelajarKelas(
        adminDb,
        akses.kelas.id,
        akses.kelas.mode_alur,
        sesi.user.id,
        sesi.profil.peran
      );
      if (!jalur.peta[materi.id]?.terbuka) {
        return NextResponse.json(
          { error: "Materi ini masih terkunci." },
          { status: 403 }
        );
      }
    }

    const { data: signed, error: errSign } = await adminDb.storage
      .from("materi-aset")
      .createSignedUrl(materi.lampiran_pdf_path, 120);

    if (errSign || !signed?.signedUrl) {
      return NextResponse.json(
        { error: "Gagal membuat tautan unduhan PDF." },
        { status: 500 }
      );
    }

    const res = NextResponse.redirect(signed.signedUrl, 302);
    res.headers.set("Cache-Control", "no-store, max-age=0");
    return res;
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Terjadi kesalahan." },
      { status: 500 }
    );
  }
}
