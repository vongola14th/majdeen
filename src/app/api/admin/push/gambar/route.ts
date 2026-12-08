import { NextResponse, type NextRequest } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const MAKS_UKURAN_TERKOMPRESI = 500 * 1024; // 500 KB (hasil kompresi klien ke JPG)

function adalahJpeg(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  );
}

/**
 * POST /api/admin/push/gambar
 * Menerima gambar banner push yang sudah dikompresi ke 1 format seragam (JPEG .jpg)
 * oleh klien, memvalidasi magic-bytes & batas ukuran 500 KB, lalu menyimpannya ke
 * bucket publik `aset-situs/push-notif/`.
 */
export async function POST(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || sesi.profil.peran !== "admin") {
      return NextResponse.json(
        { error: "Akses ditolak. Hanya Admin yang dapat mengunggah gambar notifikasi." },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "File gambar tidak ditemukan." },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAKS_UKURAN_TERKOMPRESI) {
      return NextResponse.json(
        {
          error:
            "Ukuran gambar setelah kompresi maksimal 500 KB agar notifikasi cepat muncul di HP peserta.",
        },
        { status: 400 }
      );
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!adalahJpeg(bytes)) {
      return NextResponse.json(
        {
          error:
            "Format file tidak valid. Gambar wajib dikonversi menjadi JPEG (.jpg) yang valid.",
        },
        { status: 400 }
      );
    }

    const adminDb = buatKlienSupabaseAdmin();
    const acak = Math.random().toString(36).slice(2, 8);
    const pathStorage = `push-notif/banner-${Date.now()}-${acak}.jpg`;

    const { error: errUpload } = await adminDb.storage
      .from("aset-situs")
      .upload(pathStorage, bytes, {
        contentType: "image/jpeg",
        cacheControl: "86400",
        upsert: false,
      });

    if (errUpload) {
      return NextResponse.json(
        { error: `Gagal mengunggah gambar: ${errUpload.message}` },
        { status: 500 }
      );
    }

    const {
      data: { publicUrl },
    } = adminDb.storage.from("aset-situs").getPublicUrl(pathStorage);

    return NextResponse.json({
      sukses: true,
      url: publicUrl,
      ukuran_kb: Math.max(1, Math.round(bytes.byteLength / 1024)),
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat mengunggah gambar.",
      },
      { status: 500 }
    );
  }
}
