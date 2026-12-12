import { NextResponse, type NextRequest } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAKS_UKURAN_UNGGAHAN = 2 * 1024 * 1024; // 2 MB (JPEG/PNG siap cetak A4 Landscape)
const LEBAR_MIN = 800;
const TINGGI_MIN = 500;

function deteksiTipeGambarValid(bytes: Uint8Array): "png" | "jpeg" | null {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "png";
  }
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return "jpeg";
  }
  return null;
}

/**
 * POST /api/admin/template-sertifikat/latar
 * Mengunggah gambar desain latar sertifikat (PNG/JPEG, Landscape A4) ke bucket `aset-situs/sertifikat/`
 * dengan validasi guardrail ketat (peran staf, ukuran, magic-bytes PNG/JPEG untuk pdf-lib, dan dimensi).
 */
export async function POST(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (
      !sesi ||
      (sesi.profil.peran !== "admin" && sesi.profil.peran !== "editor_soal")
    ) {
      const pesanDemo =
        sesi?.profil.peran === ("demo_admin" as string)
          ? "Mode Demo Admin (hanya baca): Anda dapat menjelajahi seluruh fitur, namun tidak dapat mengubah, menambah, menghapus, atau mengekspor data."
          : "Akses ditolak. Hanya Admin atau Editor Soal yang dapat mengunggah latar sertifikat.";
      return NextResponse.json({ error: pesanDemo }, { status: 403 });
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "File desain latar sertifikat tidak ditemukan." },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAKS_UKURAN_UNGGAHAN) {
      return NextResponse.json(
        {
          error:
            "Ukuran gambar latar maksimal 2 MB agar unduhan sertifikat PDF peserta tetap cepat dan stabil.",
        },
        { status: 400 }
      );
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const tipeValid = deteksiTipeGambarValid(bytes);
    if (!tipeValid) {
      return NextResponse.json(
        {
          error:
            "Format gambar harus PNG atau JPEG yang valid agar dapat diproses ke sertifikat PDF.",
        },
        { status: 400 }
      );
    }

    // Validasi integritas file & dimensi menggunakan sharp agar tidak merusak generator PDF/SVG
    const { default: sharp } = await import("sharp");
    let meta: { width?: number; height?: number };
    try {
      meta = await sharp(Buffer.from(bytes)).metadata();
    } catch {
      return NextResponse.json(
        { error: "File gambar rusak atau tidak dapat dibaca oleh server." },
        { status: 400 }
      );
    }

    const lebar = meta.width ?? 0;
    const tinggi = meta.height ?? 0;
    if (lebar < LEBAR_MIN || tinggi < TINGGI_MIN) {
      return NextResponse.json(
        {
          error: `Resolusi gambar terlalu kecil (${lebar}×${tinggi} px). Minimal ${LEBAR_MIN}×${TINGGI_MIN} px agar sertifikat tajam saat dicetak.`,
        },
        { status: 400 }
      );
    }

    if (tinggi > lebar) {
      return NextResponse.json(
        {
          error:
            "Desain sertifikat harus berorientasi Landscape (mendatar, mis. A4 1754×1240 px), bukan Portrait.",
        },
        { status: 400 }
      );
    }

    const adminDb = buatKlienSupabaseAdmin();
    const ekstensi = tipeValid === "png" ? "png" : "jpg";
    const mime = tipeValid === "png" ? "image/png" : "image/jpeg";
    const acak = Math.random().toString(36).slice(2, 8);
    const pathStorage = `sertifikat/latar-${Date.now()}-${acak}.${ekstensi}`;

    let { error: errUpload } = await adminDb.storage
      .from("aset-situs")
      .upload(pathStorage, bytes, {
        contentType: mime,
        cacheControl: "31536000",
        upsert: false,
      });

    // Guardrail otomatis bila bucket aset-situs belum dibuat pada instalasi baru
    if (errUpload && /bucket.*not.*found/i.test(errUpload.message)) {
      await adminDb.storage.createBucket("aset-situs", { public: true }).catch(() => {});
      const retry = await adminDb.storage
        .from("aset-situs")
        .upload(pathStorage, bytes, {
          contentType: mime,
          cacheControl: "31536000",
          upsert: false,
        });
      errUpload = retry.error;
    }

    if (errUpload) {
      return NextResponse.json(
        { error: `Gagal mengunggah latar sertifikat: ${errUpload.message}` },
        { status: 500 }
      );
    }

    const {
      data: { publicUrl },
    } = adminDb.storage.from("aset-situs").getPublicUrl(pathStorage);

    return NextResponse.json({
      sukses: true,
      url: publicUrl,
      path: pathStorage,
      lebar,
      tinggi,
      ukuran_kb: Math.max(1, Math.round(bytes.byteLength / 1024)),
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat mengunggah desain latar sertifikat.",
      },
      { status: 500 }
    );
  }
}
