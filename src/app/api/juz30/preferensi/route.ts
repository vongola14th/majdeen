import { NextResponse, type NextRequest } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi) {
      return NextResponse.json({ error: "Anda harus masuk terlebih dahulu." }, { status: 401 });
    }

    const body = await request.json();
    const tampilAnonim = Boolean(body.tampil_anonim);

    const adminDb = buatKlienSupabaseAdmin();
    const { error } = await adminDb.from("statistik_juz30").upsert(
      {
        peserta_id: sesi.profil.id,
        tampil_anonim: tampilAnonim,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "peserta_id" }
    );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ sukses: true, tampil_anonim: tampilAnonim });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menyimpan preferensi." },
      { status: 500 }
    );
  }
}
