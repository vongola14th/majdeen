import { NextResponse, type NextRequest } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || sesi.profil.peran !== "admin") {
      return NextResponse.json(
        { error: "Akses ditolak. Hanya admin yang dapat melihat log pelanggaran." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const percobaanId = searchParams.get("percobaan_id")?.trim();

    if (!percobaanId) {
      return NextResponse.json(
        { error: "Parameter percobaan_id wajib disertakan." },
        { status: 400 }
      );
    }

    const adminDb = buatKlienSupabaseAdmin();

    // 1. Ambil info percobaan & peserta
    const { data: percobaan, error: errorPercobaan } = await adminDb
      .from("percobaan_ujian")
      .select(`
        id,
        status,
        jumlah_pelanggaran,
        waktu_mulai,
        waktu_selesai,
        peserta:profil!peserta_id(id, nama_lengkap, email),
        ujian:ujian!ujian_id(id, judul)
      `)
      .eq("id", percobaanId)
      .maybeSingle();

    if (errorPercobaan || !percobaan) {
      return NextResponse.json(
        { error: "Percobaan ujian tidak ditemukan." },
        { status: 404 }
      );
    }

    // 2. Ambil seluruh riwayat log pelanggaran
    const { data: logList, error: errorLog } = await adminDb
      .from("log_pelanggaran")
      .select("id, jenis, keterangan, terjadi_pada")
      .eq("percobaan_id", percobaanId)
      .order("terjadi_pada", { ascending: true });

    if (errorLog) {
      return NextResponse.json({ error: errorLog.message }, { status: 500 });
    }

    const peserta = Array.isArray(percobaan.peserta) ? percobaan.peserta[0] : percobaan.peserta;
    const ujian = Array.isArray(percobaan.ujian) ? percobaan.ujian[0] : percobaan.ujian;

    return NextResponse.json({
      percobaan_id: percobaan.id,
      peserta_nama: peserta?.nama_lengkap || "Peserta Anonim",
      peserta_email: peserta?.email || "-",
      ujian_judul: ujian?.judul || "Ujian",
      status_percobaan: percobaan.status,
      total_pelanggaran: percobaan.jumlah_pelanggaran || 0,
      log: logList || [],
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat memuat log pelanggaran.",
      },
      { status: 500 }
    );
  }
}
