import { NextResponse, type NextRequest } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * GET /api/pengumuman?mode=aktif|riwayat&kategori=...&cari=...&limit=20&offset=0
 */
export async function GET(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi) {
      return NextResponse.json({ error: "Belum masuk." }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const mode = searchParams.get("mode") === "riwayat" ? "riwayat" : "aktif";
    const kategori = searchParams.get("kategori")?.trim() || "";
    const cari = searchParams.get("cari")?.trim().toLowerCase() || "";
    const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit") || 20)));
    const offset = Math.max(0, Number(searchParams.get("offset") || 0));

    const sekarangIso = new Date().toISOString();
    const adminDb = buatKlienSupabaseAdmin();

    let query = adminDb
      .from("pengumuman")
      .select(
        "id, tipe, kategori, judul, isi_html, isi_ringkas, gambar_url, tautan_label, tautan_url, waktu_kegiatan, lokasi_kegiatan, disematkan, tampilkan_popup, frekuensi_popup, aktif, mulai_tayang, berakhir_pada, created_at"
      )
      .eq("aktif", true)
      .lte("mulai_tayang", sekarangIso);

    if (mode === "aktif") {
      query = query
        .or(`berakhir_pada.is.null,berakhir_pada.gte.${sekarangIso}`)
        .order("disematkan", { ascending: false })
        .order("created_at", { ascending: false });
    } else {
      query = query
        .not("berakhir_pada", "is", null)
        .lt("berakhir_pada", sekarangIso)
        .order("berakhir_pada", { ascending: false });
    }

    if (kategori && ["kajian", "himbauan", "berita", "penting"].includes(kategori)) {
      query = query.eq("kategori", kategori);
    }

    if (cari) {
      query = query.or(`judul.ilike.%${cari}%,isi_ringkas.ilike.%${cari}%`);
    }

    const { data, error } = await query.range(offset, offset + limit - 1);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      sukses: true,
      pengumuman: data || [],
      punya_lagi: (data || []).length === limit,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal memuat pengumuman.",
      },
      { status: 500 }
    );
  }
}
