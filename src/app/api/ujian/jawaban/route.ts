import { NextResponse, type NextRequest } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import { normalisasiJawabanString } from "@/lib/jawaban";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi) {
      return NextResponse.json({ error: "Sesi tidak valid." }, { status: 401 });
    }

    const body = (await request.json()) as {
      percobaan_id?: string;
      soal_id?: string;
      jawaban_dipilih?: string | null;
      ragu_ragu?: boolean;
    };

    const percobaanId = body.percobaan_id?.trim();
    const soalId = body.soal_id?.trim();
    const jawabanDipilih = normalisasiJawabanString(body.jawaban_dipilih);
    const raguRagu = Boolean(body.ragu_ragu);

    if (!percobaanId || !soalId) {
      return NextResponse.json(
        { error: "Parameter percobaan_id dan soal_id wajib disertakan." },
        { status: 400 }
      );
    }

    const adminDb = buatKlienSupabaseAdmin();

    // Verifikasi kepemilikan dan status percobaan
    const { data: percobaan, error: errPercobaan } = await adminDb
      .from("percobaan_ujian")
      .select("id, status, batas_waktu, peserta_id")
      .eq("id", percobaanId)
      .eq("peserta_id", sesi.user.id)
      .maybeSingle();

    if (errPercobaan || !percobaan) {
      return NextResponse.json(
        { error: "Percobaan ujian tidak ditemukan atau bukan milik Anda." },
        { status: 404 }
      );
    }

    if (percobaan.status !== "berlangsung") {
      return NextResponse.json(
        { error: "Ujian ini sudah selesai atau tidak lagi berlangsung." },
        { status: 403 }
      );
    }

    // Periksa batas waktu
    if (percobaan.batas_waktu && new Date() > new Date(percobaan.batas_waktu)) {
      await adminDb
        .from("percobaan_ujian")
        .update({
          status: "auto_submit_waktu",
          waktu_selesai: new Date().toISOString(),
        })
        .eq("id", percobaan.id);

      return NextResponse.json(
        {
          error: "Waktu ujian telah berakhir.",
          waktuHabis: true,
        },
        { status: 403 }
      );
    }

    // Upsert jawaban peserta
    const { error: errUpsert } = await adminDb
      .from("jawaban_peserta")
      .upsert(
        {
          percobaan_id: percobaanId,
          soal_id: soalId,
          jawaban_dipilih: jawabanDipilih,
          ragu_ragu: raguRagu,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "percobaan_id,soal_id" }
      );

    if (errUpsert) {
      return NextResponse.json({ error: errUpsert.message }, { status: 500 });
    }

    return NextResponse.json({ sukses: true });
  } catch (err: unknown) {
    const pesan =
      err instanceof Error ? err.message : "Terjadi kesalahan internal.";
    return NextResponse.json({ error: pesan }, { status: 500 });
  }
}
