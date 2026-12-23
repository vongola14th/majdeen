import { NextResponse, type NextRequest } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import {
  ELEMEN_DEFAULT_SERTIFIKAT,
  LATAR_DEFAULT_SERTIFIKAT,
} from "@/lib/sertifikat";
import type {
  ElemenTemplateSertifikat,
  TemplateSertifikat,
} from "@/types/database";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (
      !sesi ||
      (sesi.profil.peran !== "admin" && sesi.profil.peran !== "editor_soal")
    ) {
      return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
    }

    const adminDb = buatKlienSupabaseAdmin();

    // 1. Ambil template aktif atau bawaan
    let { data: template } = await adminDb
      .from("template_sertifikat")
      .select("*")
      .eq("aktif", true)
      .maybeSingle();

    if (!template) {
      // Coba ambil sembarang template jika ada
      const { data: firstTemplate } = await adminDb
        .from("template_sertifikat")
        .select("*")
        .limit(1)
        .maybeSingle();

      if (firstTemplate) {
        template = firstTemplate;
      } else {
        // Buat template bawaan pertama
        const { data: baru, error: errBaru } = await adminDb
          .from("template_sertifikat")
          .insert({
            nama: "Template Sertifikat Standar",
            adalah_bawaan: true,
            aktif: true,
            latar_path: LATAR_DEFAULT_SERTIFIKAT,
            lebar_asli: 1754,
            tinggi_asli: 1240,
            elemen_json: ELEMEN_DEFAULT_SERTIFIKAT,
          })
          .select("*")
          .single();

        if (errBaru) {
          return NextResponse.json({ error: errBaru.message }, { status: 500 });
        }
        template = baru;
      }
    }

    // 2. Ambil contoh peserta lulus untuk pratinjau interaktif
    const { data: pesertaLulusRaw } = await adminDb
      .from("percobaan_ujian")
      .select(
        "id, nilai, waktu_selesai, profil:peserta_id(nama_lengkap, email), ujian:ujian_id(judul)"
      )
      .eq("status", "selesai")
      .eq("lulus", true)
      .order("waktu_selesai", { ascending: false })
      .limit(15);

    interface ContohLulus {
      id: string;
      nama_peserta: string;
      email_peserta: string;
      judul_ujian: string;
      nilai: number;
      tanggal_lulus: string;
    }

    const daftarContohLulus: ContohLulus[] = (pesertaLulusRaw || []).map((p: any) => ({
      id: p.id,
      nama_peserta: p.profil?.nama_lengkap || "Peserta Contoh",
      email_peserta: p.profil?.email || "peserta@arkana.id",
      judul_ujian: p.ujian?.judul || "Ujian Pembelajaran",
      nilai: Number(p.nilai) || 100,
      tanggal_lulus: p.waktu_selesai || new Date().toISOString(),
    }));

    return NextResponse.json({
      sukses: true,
      template: template as TemplateSertifikat,
      daftar_contoh_lulus: daftarContohLulus,
    });
  } catch (err: unknown) {
    const pesan =
      err instanceof Error ? err.message : "Terjadi kesalahan internal.";
    return NextResponse.json({ error: pesan }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (
      !sesi ||
      (sesi.profil.peran !== "admin" && sesi.profil.peran !== "editor_soal")
    ) {
      return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
    }

    const body = (await request.json()) as Partial<TemplateSertifikat>;
    const adminDb = buatKlienSupabaseAdmin();

    const id = body.id;
    const nama = body.nama?.trim() || "Template Sertifikat Arkana";
    const latarPath =
      !body.latar_path || body.latar_path === "/sertifikat-dummy.png"
        ? LATAR_DEFAULT_SERTIFIKAT
        : body.latar_path;
    const lebarAsli = Number(body.lebar_asli) || 1754;
    const tinggiAsli = Number(body.tinggi_asli) || 1240;
    const elemenJson = Array.isArray(body.elemen_json)
      ? body.elemen_json
      : ELEMEN_DEFAULT_SERTIFIKAT;

    let templateSimpan: TemplateSertifikat;

    if (id && id !== "default-template") {
      const { data, error } = await adminDb
        .from("template_sertifikat")
        .update({
          nama,
          latar_path: latarPath,
          lebar_asli: lebarAsli,
          tinggi_asli: tinggiAsli,
          elemen_json: elemenJson,
          aktif: true,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .select("*")
        .single();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      templateSimpan = data as TemplateSertifikat;
    } else {
      const { data, error } = await adminDb
        .from("template_sertifikat")
        .insert({
          nama,
          latar_path: latarPath,
          lebar_asli: lebarAsli,
          tinggi_asli: tinggiAsli,
          elemen_json: elemenJson,
          aktif: true,
          adalah_bawaan: true,
        })
        .select("*")
        .single();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      templateSimpan = data as TemplateSertifikat;
    }

    return NextResponse.json({
      sukses: true,
      pesan: "Template sertifikat berhasil disimpan.",
      template: templateSimpan,
    });
  } catch (err: unknown) {
    const pesan =
      err instanceof Error ? err.message : "Terjadi kesalahan internal.";
    return NextResponse.json({ error: pesan }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  return POST(request);
}

export async function PUT(request: NextRequest) {
  return POST(request);
}
