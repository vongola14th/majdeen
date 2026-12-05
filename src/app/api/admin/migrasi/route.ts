import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { TAG_CACHE_PENGATURAN } from "@/lib/pengaturan";
import { cekStatusMigrasi, jalankanMigrasiTertunda } from "@/lib/migrasi";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || sesi.profil.peran !== "admin") {
      return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
    }

    const status = await cekStatusMigrasi();
    return NextResponse.json({ sukses: true, ...status });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal memeriksa status pembaruan database.",
      },
      { status: 500 }
    );
  }
}

export async function POST() {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || sesi.profil.peran !== "admin") {
      return NextResponse.json(
        { error: "Akses ditolak. Hanya admin yang dapat memperbarui database." },
        { status: 403 }
      );
    }

    const hasil = await jalankanMigrasiTertunda();
    if (hasil.statusKode !== 200) {
      return NextResponse.json(
        { error: hasil.pesan },
        { status: hasil.statusKode }
      );
    }

    if (hasil.dijalankan.length > 0) {
      revalidateTag(TAG_CACHE_PENGATURAN);
    }

    return NextResponse.json({
      sukses: true,
      dijalankan: hasil.dijalankan,
      pesan: hasil.pesan,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Gagal memperbarui database: ${err.message}`
            : "Terjadi kesalahan saat memperbarui database.",
      },
      { status: 500 }
    );
  }
}
