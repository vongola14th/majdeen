import { NextResponse, type NextRequest } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import { validasiFormatKunci } from "@/lib/jawaban";

export const dynamic = "force-dynamic";

interface SoalImporPayload {
  soal: string;
  gambar_soal_url?: string | null;
  video_youtube_url?: string | null;
  pilihan_a: string;
  pilihan_a_gambar_url?: string | null;
  pilihan_b: string;
  pilihan_b_gambar_url?: string | null;
  pilihan_c: string;
  pilihan_c_gambar_url?: string | null;
  pilihan_d: string;
  pilihan_d_gambar_url?: string | null;
  kunci_jawaban: string;
  pembahasan?: string | null;
  pembahasan_gambar_url?: string | null;
  kategori?: string | null;
}

/** Ekstrak YouTube ID dari tautan */
function ekstrakYouTubeId(url?: string | null): string | null {
  if (!url) return null;
  const match = url.match(
    /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/
  );
  return match ? match[1] : null;
}

export async function POST(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || (sesi.profil.peran !== "admin" && sesi.profil.peran !== "editor_soal")) {
      return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
    }

    const body = await request.json();
    const { ujian_id, daftar_soal } = body as {
      ujian_id: string;
      daftar_soal: SoalImporPayload[];
    };

    if (!ujian_id) {
      return NextResponse.json(
        { error: "ID Ujian wajib disertakan." },
        { status: 400 }
      );
    }

    if (!Array.isArray(daftar_soal) || daftar_soal.length === 0) {
      return NextResponse.json(
        { error: "Tidak ada baris soal yang dikirim untuk diimpor." },
        { status: 400 }
      );
    }

    const adminDb = buatKlienSupabaseAdmin();

    // Verifikasi keberadaan ujian
    const { data: ujian, error: errUjian } = await adminDb
      .from("ujian")
      .select("id, judul")
      .eq("id", ujian_id)
      .maybeSingle();

    if (errUjian || !ujian) {
      return NextResponse.json(
        { error: "Ujian tidak ditemukan." },
        { status: 404 }
      );
    }

    // Format baris ke format tabel public.soal
    const rowsToInsert = [];
    for (let idx = 0; idx < daftar_soal.length; idx++) {
      const item = daftar_soal[idx];
      const hasilKunci = validasiFormatKunci(item.kunci_jawaban);
      if (!hasilKunci.valid) {
        return NextResponse.json(
          {
            error: `Kunci jawaban tidak valid pada baris soal ke-${idx + 1}. Gunakan A, B, C, D atau gabungan seperti A,C.`,
          },
          { status: 400 }
        );
      }
      const ytId = ekstrakYouTubeId(item.video_youtube_url);

      rowsToInsert.push({
        ujian_id,
        kategori: item.kategori?.trim() || null,
        status: "aktif",
        pertanyaan_html: item.soal.trim(),
        pertanyaan_dir: "auto",
        gambar_soal_url: item.gambar_soal_url?.trim() || null,
        youtube_video_id: ytId,
        pilihan_a_html: item.pilihan_a.trim(),
        pilihan_a_dir: "auto",
        pilihan_a_gambar_url: item.pilihan_a_gambar_url?.trim() || null,
        pilihan_b_html: item.pilihan_b.trim(),
        pilihan_b_dir: "auto",
        pilihan_b_gambar_url: item.pilihan_b_gambar_url?.trim() || null,
        pilihan_c_html: item.pilihan_c.trim(),
        pilihan_c_dir: "auto",
        pilihan_c_gambar_url: item.pilihan_c_gambar_url?.trim() || null,
        pilihan_d_html: item.pilihan_d.trim(),
        pilihan_d_dir: "auto",
        pilihan_d_gambar_url: item.pilihan_d_gambar_url?.trim() || null,
        kunci_jawaban: hasilKunci.kunci,
        pembahasan_html: item.pembahasan?.trim() || null,
        pembahasan_dir: "auto",
        pembahasan_gambar_url: item.pembahasan_gambar_url?.trim() || null,
        dihapus: false,
        dibuat_oleh: sesi.user.id,
      });
    }

    // Insert massal
    const { data: hasil, error: errInsert } = await adminDb
      .from("soal")
      .insert(rowsToInsert)
      .select("id");

    if (errInsert) {
      return NextResponse.json({ error: errInsert.message }, { status: 500 });
    }

    return NextResponse.json({
      sukses: true,
      jumlah_diimpor: hasil?.length ?? rowsToInsert.length,
      pesan: `Berhasil mengimpor ${hasil?.length ?? rowsToInsert.length} soal ke dalam ujian "${ujian.judul}".`,
    });
  } catch (err: unknown) {
    const pesan = err instanceof Error ? err.message : "Terjadi kesalahan internal.";
    return NextResponse.json({ error: pesan }, { status: 500 });
  }
}
