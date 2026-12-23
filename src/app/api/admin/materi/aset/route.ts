import crypto from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import {  bolehTulisStaf,
  dapatkanPenggunaSaatIni,} from "@/lib/auth";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const MAKS_PDF_BYTES = 10 * 1024 * 1024; // 10 MB
const MAKS_AUDIO_BYTES = 50 * 1024 * 1024; // 50 MB

function cekMagicPdf(buf: Buffer): boolean {
  return buf.length >= 5 && buf.subarray(0, 5).toString("ascii") === "%PDF-";
}

function cekMagicAudio(buf: Buffer, ext: "mp3" | "m4a"): boolean {
  if (buf.length < 12) return false;
  if (ext === "mp3") {
    // ID3v2 header atau MPEG frame sync (0xFF 0xE0..)
    const isId3 = buf.subarray(0, 3).toString("ascii") === "ID3";
    const isSync = buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0;
    return isId3 || isSync;
  }
  // M4A (ISO BMFF container): bytes 4..7 == 'ftyp'
  return buf.subarray(4, 8).toString("ascii") === "ftyp";
}

export async function POST(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || !bolehTulisStaf(sesi.profil.peran)) {
      return NextResponse.json(
        {
          error: "Akses ditolak.",
        },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const jenis = String(formData.get("jenis") || "").trim();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Berkas wajib dipilih." }, { status: 400 });
    }

    if (jenis !== "pdf" && jenis !== "audio") {
      return NextResponse.json(
        { error: "Jenis aset harus 'pdf' atau 'audio'." },
        { status: 400 }
      );
    }

    const maxBytes = jenis === "pdf" ? MAKS_PDF_BYTES : MAKS_AUDIO_BYTES;
    if (file.size <= 0 || file.size > maxBytes) {
      return NextResponse.json(
        {
          error:
            jenis === "pdf"
              ? "Ukuran berkas PDF maksimal 10 MB."
              : "Ukuran berkas audio maksimal 50 MB.",
        },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const uuid = crypto.randomUUID();
    let pathStorage = "";
    let contentType = "";

    if (jenis === "pdf") {
      if (!cekMagicPdf(buffer)) {
        return NextResponse.json(
          { error: "Berkas bukan PDF yang valid (header %PDF- tidak ditemukan)." },
          { status: 400 }
        );
      }
      pathStorage = `pdf/${uuid}.pdf`;
      contentType = "application/pdf";
    } else {
      const namaLower = file.name.toLowerCase();
      const ext: "mp3" | "m4a" | null = namaLower.endsWith(".m4a")
        ? "m4a"
        : namaLower.endsWith(".mp3")
        ? "mp3"
        : file.type === "audio/mp4" || file.type === "audio/x-m4a"
        ? "m4a"
        : file.type === "audio/mpeg"
        ? "mp3"
        : null;

      if (!ext || !cekMagicAudio(buffer, ext)) {
        return NextResponse.json(
          { error: "Format audio wajib MP3 atau M4A yang valid." },
          { status: 400 }
        );
      }
      pathStorage = `audio/${uuid}.${ext}`;
      contentType = ext === "mp3" ? "audio/mpeg" : "audio/mp4";
    }

    const adminDb = buatKlienSupabaseAdmin();
    const { error: errUpload } = await adminDb.storage
      .from("materi-aset")
      .upload(pathStorage, buffer, {
        contentType,
        upsert: false,
      });

    if (errUpload) {
      return NextResponse.json(
        { error: `Gagal mengunggah berkas: ${errUpload.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        sukses: true,
        path: pathStorage,
        nama: file.name.slice(0, 180),
        ukuran: file.size,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal mengunggah aset." },
      { status: 500 }
    );
  }
}
