import { NextResponse, type NextRequest } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import { apakahPushTerkonfigurasi, kirimPushKeSemua } from "@/lib/push";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || sesi.profil.peran !== "admin") {
      return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
    }

    const adminDb = buatKlienSupabaseAdmin();
    const { count, error } = await adminDb
      .from("push_subscriptions")
      .select("id", { count: "exact", head: true });

    const terkonfigurasi = await apakahPushTerkonfigurasi();
    return NextResponse.json({
      sukses: true,
      terkonfigurasi,
      jumlah_perangkat: error ? 0 : count || 0,
      tabel_siap: !error,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Terjadi kesalahan." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || sesi.profil.peran !== "admin") {
      return NextResponse.json(
        { error: "Akses ditolak. Hanya admin yang dapat mengirim notifikasi." },
        { status: 403 }
      );
    }

    if (!(await apakahPushTerkonfigurasi())) {
      return NextResponse.json(
        {
          error:
            "Kunci VAPID belum dikonfigurasi di environment server maupun database.",
        },
        { status: 400 }
      );
    }

    const body = (await request.json()) as {
      judul?: string;
      isi?: string;
      url?: string;
    };

    const judul = body.judul?.trim() || "";
    const isi = body.isi?.trim() || "";
    const url = body.url?.trim() || "/ujian";

    if (!judul || !isi) {
      return NextResponse.json(
        { error: "Judul dan isi pesan notifikasi wajib diisi." },
        { status: 400 }
      );
    }

    const hasil = await kirimPushKeSemua({ judul, isi, url });

    return NextResponse.json({
      sukses: true,
      pesan: `Notifikasi dikirim ke ${hasil.terkirim} perangkat (dari ${hasil.total} terdaftar).`,
      ...hasil,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal mengirim push notifikasi.",
      },
      { status: 500 }
    );
  }
}
