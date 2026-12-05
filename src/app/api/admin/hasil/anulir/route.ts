import { NextResponse, type NextRequest } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || sesi.profil.peran !== "admin") {
      return NextResponse.json(
        { error: "Akses ditolak. Hanya admin yang dapat menganulir nilai ujian." },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Payload permintaan tidak valid." },
        { status: 400 }
      );
    }

    const { percobaan_id, alasan_anulir } = body;

    if (!percobaan_id || typeof percobaan_id !== "string") {
      return NextResponse.json(
        { error: "ID Percobaan Ujian wajib disertakan." },
        { status: 400 }
      );
    }

    if (
      !alasan_anulir ||
      typeof alasan_anulir !== "string" ||
      alasan_anulir.trim().length < 3
    ) {
      return NextResponse.json(
        { error: "Alasan anulir wajib diisi dengan jelas (minimal 3 karakter)." },
        { status: 400 }
      );
    }

    const adminDb = buatKlienSupabaseAdmin();

    // 1. Periksa keberadaan percobaan ujian
    const { data: percobaan, error: errorCari } = await adminDb
      .from("percobaan_ujian")
      .select("id, status, peserta_id, ujian_id")
      .eq("id", percobaan_id)
      .maybeSingle();

    if (errorCari || !percobaan) {
      return NextResponse.json(
        { error: "Data percobaan ujian tidak ditemukan." },
        { status: 404 }
      );
    }

    const waktuSekarang = new Date().toISOString();

    // 2. Perbarui percobaan ujian menjadi status dianulir
    const { error: errorUpdate } = await adminDb
      .from("percobaan_ujian")
      .update({
        status: "dianulir",
        alasan_anulir: alasan_anulir.trim(),
        dianulir_oleh: sesi.profil.id,
        dianulir_pada: waktuSekarang,
      })
      .eq("id", percobaan_id);

    if (errorUpdate) {
      return NextResponse.json(
        { error: `Gagal menganulir nilai: ${errorUpdate.message}` },
        { status: 500 }
      );
    }

    // 3. Batalkan sertifikat jika sudah pernah diterbitkan
    const { data: sertifikatTerkait } = await adminDb
      .from("sertifikat")
      .select("id, status")
      .eq("percobaan_id", percobaan_id)
      .maybeSingle();

    if (sertifikatTerkait) {
      await adminDb
        .from("sertifikat")
        .update({
          status: "dibatalkan",
        })
        .eq("id", sertifikatTerkait.id);
    }

    return NextResponse.json({
      sukses: true,
      pesan: "Nilai ujian dan kelulusan berhasil dianulir.",
      percobaan_id,
      alasan_anulir: alasan_anulir.trim(),
      dianulir_pada: waktuSekarang,
      sertifikat_dibatalkan: Boolean(sertifikatTerkait),
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan internal saat memproses anulir.",
      },
      { status: 500 }
    );
  }
}

// Dukung juga PATCH untuk RESTful compliance
export async function PATCH(request: NextRequest) {
  return POST(request);
}
