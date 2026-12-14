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
    const nomorSurat = Number(body.nomor_surat);
    const nomorAyat = Number(body.nomor_ayat);
    const kataIndeks =
      body.kata_indeks !== undefined && body.kata_indeks !== null
        ? Number(body.kata_indeks)
        : null;
    const catatan = typeof body.catatan === "string" ? body.catatan.trim() : "";

    if (!Number.isInteger(nomorSurat) || nomorSurat < 78 || nomorSurat > 114) {
      return NextResponse.json({ error: "Nomor surat tidak valid." }, { status: 400 });
    }
    if (!Number.isInteger(nomorAyat) || nomorAyat < 1) {
      return NextResponse.json({ error: "Nomor ayat tidak valid." }, { status: 400 });
    }
    if (catatan.length < 3 || catatan.length > 500) {
      return NextResponse.json(
        { error: "Catatan laporan minimal 3 karakter dan maksimal 500 karakter." },
        { status: 400 }
      );
    }

    const adminDb = buatKlienSupabaseAdmin();
    // Rate limit: maks 5 laporan per jam
    const satuJamLalu = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { count } = await adminDb
      .from("laporan_teks_juz30")
      .select("id", { count: "exact", head: true })
      .eq("pelapor_id", sesi.profil.id)
      .gte("created_at", satuJamLalu);

    if ((count || 0) >= 5) {
      return NextResponse.json(
        { error: "Anda sudah mengirim 5 laporan dalam 1 jam terakhir. Terima kasih!" },
        { status: 429 }
      );
    }

    const { error } = await adminDb.from("laporan_teks_juz30").insert({
      pelapor_id: sesi.profil.id,
      nomor_surat: nomorSurat,
      nomor_ayat: nomorAyat,
      kata_indeks: kataIndeks,
      catatan,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      sukses: true,
      pesan: "Jazakumullahu khairan, laporan teks berhasil dikirim untuk ditinjau.",
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal mengirim laporan teks." },
      { status: 500 }
    );
  }
}
