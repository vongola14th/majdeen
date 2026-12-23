import { NextResponse, type NextRequest } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import { validasiFormatKunci } from "@/lib/jawaban";
import type { ArahTeks, StatusSoal } from "@/types/database";

export const dynamic = "force-dynamic";

const STATUS_VALID: StatusSoal[] = ["draf", "aktif", "arsip"];
const ARAH_VALID: ArahTeks[] = ["ltr", "rtl", "auto"];

function apakahStaf(peran: string): boolean {
  return peran === "admin" || peran === "editor_soal";
}

function validasiArah(nilai: unknown): ArahTeks {
  return typeof nilai === "string" && ARAH_VALID.includes(nilai as ArahTeks)
    ? (nilai as ArahTeks)
    : "ltr";
}

function bersihkanHtml(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function validasiPayloadSoal(body: Record<string, unknown>, wajibUjianId: boolean) {
  const ujianId = typeof body.ujian_id === "string" ? body.ujian_id.trim() : "";
  if (wajibUjianId && !ujianId) {
    return { error: "ID ujian wajib disertakan." };
  }

  const pertanyaanHtml =
    typeof body.pertanyaan_html === "string" ? body.pertanyaan_html.trim() : "";
  if (!bersihkanHtml(pertanyaanHtml)) {
    return { error: "Pertanyaan soal wajib diisi." };
  }

  const hasilKunci = validasiFormatKunci(body.kunci_jawaban);
  if (!hasilKunci.valid) {
    return {
      error: "Kunci jawaban wajib dipilih (minimal 1 huruf dari A, B, C, atau D).",
    };
  }
  const kunciJawaban = hasilKunci.kunci;

  const status = (body.status as StatusSoal) || "aktif";
  if (!STATUS_VALID.includes(status)) {
    return { error: "Status soal tidak valid." };
  }

  const kategori =
    typeof body.kategori === "string" && body.kategori.trim()
      ? body.kategori.trim()
      : null;

  const pertanyaanDir = validasiArah(body.pertanyaan_dir);

  return {
    data: {
      ...(ujianId ? { ujian_id: ujianId } : {}),
      kategori,
      status,
      pertanyaan_html: pertanyaanHtml,
      pertanyaan_dir: pertanyaanDir,
      gambar_soal_url:
        typeof body.gambar_soal_url === "string" && body.gambar_soal_url.trim()
          ? body.gambar_soal_url.trim()
          : null,
      youtube_video_id:
        typeof body.youtube_video_id === "string" && body.youtube_video_id.trim()
          ? body.youtube_video_id.trim()
          : null,
      pilihan_a_html: typeof body.pilihan_a_html === "string" ? body.pilihan_a_html : "",
      pilihan_a_dir: body.pilihan_a_dir ? validasiArah(body.pilihan_a_dir) : pertanyaanDir,
      pilihan_a_gambar_url:
        typeof body.pilihan_a_gambar_url === "string" && body.pilihan_a_gambar_url.trim()
          ? body.pilihan_a_gambar_url.trim()
          : null,
      pilihan_b_html: typeof body.pilihan_b_html === "string" ? body.pilihan_b_html : "",
      pilihan_b_dir: body.pilihan_b_dir ? validasiArah(body.pilihan_b_dir) : pertanyaanDir,
      pilihan_b_gambar_url:
        typeof body.pilihan_b_gambar_url === "string" && body.pilihan_b_gambar_url.trim()
          ? body.pilihan_b_gambar_url.trim()
          : null,
      pilihan_c_html: typeof body.pilihan_c_html === "string" ? body.pilihan_c_html : "",
      pilihan_c_dir: body.pilihan_c_dir ? validasiArah(body.pilihan_c_dir) : pertanyaanDir,
      pilihan_c_gambar_url:
        typeof body.pilihan_c_gambar_url === "string" && body.pilihan_c_gambar_url.trim()
          ? body.pilihan_c_gambar_url.trim()
          : null,
      pilihan_d_html: typeof body.pilihan_d_html === "string" ? body.pilihan_d_html : "",
      pilihan_d_dir: body.pilihan_d_dir ? validasiArah(body.pilihan_d_dir) : pertanyaanDir,
      pilihan_d_gambar_url:
        typeof body.pilihan_d_gambar_url === "string" && body.pilihan_d_gambar_url.trim()
          ? body.pilihan_d_gambar_url.trim()
          : null,
      kunci_jawaban: kunciJawaban,
      pembahasan_html:
        typeof body.pembahasan_html === "string" && body.pembahasan_html.trim()
          ? body.pembahasan_html.trim()
          : null,
      pembahasan_dir: body.pembahasan_dir ? validasiArah(body.pembahasan_dir) : pertanyaanDir,
      pembahasan_gambar_url:
        typeof body.pembahasan_gambar_url === "string" && body.pembahasan_gambar_url.trim()
          ? body.pembahasan_gambar_url.trim()
          : null,
      materi_id:
        typeof body.materi_id === "string" && body.materi_id.trim()
          ? body.materi_id.trim()
          : null,
      timestamp_detik:
        typeof body.materi_id === "string" &&
        body.materi_id.trim() &&
        body.timestamp_detik !== null &&
        body.timestamp_detik !== undefined &&
        body.timestamp_detik !== ""
          ? Math.max(0, Math.floor(Number(body.timestamp_detik) || 0))
          : null,
    },
  };
}

/**
 * GET: Mengambil daftar soal dalam satu ujian (berdasarkan ?ujian_id=...)
 */
export async function GET(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || !apakahStaf(sesi.profil.peran)) {
      return NextResponse.json(
        { error: "Akses ditolak. Hanya Admin dan Editor Soal yang diizinkan." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const ujianId = searchParams.get("ujian_id")?.trim();
    const kategori = searchParams.get("kategori")?.trim();
    const status = searchParams.get("status")?.trim();
    const cari = searchParams.get("cari")?.trim().toLowerCase();

    if (!ujianId) {
      return NextResponse.json(
        { error: "Parameter ujian_id wajib disertakan." },
        { status: 400 }
      );
    }

    const adminDb = buatKlienSupabaseAdmin();

    let query = adminDb
      .from("soal")
      .select("*")
      .eq("ujian_id", ujianId)
      .eq("dihapus", false)
      .order("created_at", { ascending: true });

    if (kategori && kategori !== "semua") {
      query = query.eq("kategori", kategori);
    }

    if (status && STATUS_VALID.includes(status as StatusSoal)) {
      query = query.eq("status", status);
    }

    const { data: daftarSoal, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Ambil seluruh kategori unik pada ujian ini
    const { data: semuaKategori } = await adminDb
      .from("soal")
      .select("kategori")
      .eq("ujian_id", ujianId)
      .eq("dihapus", false)
      .not("kategori", "is", null);

    const kategoriUnik = Array.from(
      new Set(
        (semuaKategori || [])
          .map((item) => item.kategori?.trim())
          .filter((k): k is string => Boolean(k))
      )
    ).sort((a, b) => a.localeCompare(b, "id"));

    let hasil = daftarSoal || [];
    if (cari) {
      hasil = hasil.filter((item) => {
        const teksGabungan = [
          bersihkanHtml(item.pertanyaan_html || ""),
          bersihkanHtml(item.pilihan_a_html || ""),
          bersihkanHtml(item.pilihan_b_html || ""),
          bersihkanHtml(item.pilihan_c_html || ""),
          bersihkanHtml(item.pilihan_d_html || ""),
          item.kategori || "",
        ]
          .join(" ")
          .toLowerCase();
        return teksGabungan.includes(cari);
      });
    }

    // Ambil nama pembuat & pengedit soal dalam 1 batch query
    const daftarIdProfil = Array.from(
      new Set(
        hasil
          .flatMap((s) => [s.dibuat_oleh, s.diubah_oleh])
          .filter((val): val is string => Boolean(val))
      )
    );
    const petaNama: Record<string, string> = {};
    if (daftarIdProfil.length > 0) {
      const { data: daftarProfil } = await adminDb
        .from("profil")
        .select("id, nama_lengkap, email")
        .in("id", daftarIdProfil);
      for (const p of daftarProfil || []) {
        petaNama[p.id] = p.nama_lengkap?.trim() || p.email || "Admin";
      }
    }

    const hasilDenganNama = hasil.map((s) => ({
      ...s,
      nama_pembuat: s.dibuat_oleh ? (petaNama[s.dibuat_oleh] ?? null) : null,
      nama_pengedit:
        s.diubah_oleh && s.diubah_oleh !== s.dibuat_oleh
          ? (petaNama[s.diubah_oleh] ?? null)
          : null,
    }));

    return NextResponse.json({
      sukses: true,
      soal: hasilDenganNama,
      kategori: kategoriUnik,
    });
  } catch (err: unknown) {
    const pesan = err instanceof Error ? err.message : "Terjadi kesalahan internal.";
    return NextResponse.json({ error: pesan }, { status: 500 });
  }
}

/**
 * POST: Membuat soal baru (atau duplikasi soal) di tabel public.soal.
 */
export async function POST(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || !apakahStaf(sesi.profil.peran)) {
      return NextResponse.json(
        { error: "Akses ditolak. Hanya Admin dan Editor Soal yang diizinkan." },
        { status: 403 }
      );
    }

    const body = (await request.json()) as Record<string, unknown>;
    const validasi = validasiPayloadSoal(body, true);
    if ("error" in validasi) {
      return NextResponse.json({ error: validasi.error }, { status: 400 });
    }

    const adminDb = buatKlienSupabaseAdmin();
    const { data, error } = await adminDb
      .from("soal")
      .insert({
        ...validasi.data,
        dibuat_oleh: sesi.user.id,
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(
      {
        sukses: true,
        pesan: "Soal berhasil disimpan.",
        soal: data,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    const pesan = err instanceof Error ? err.message : "Terjadi kesalahan internal.";
    return NextResponse.json({ error: pesan }, { status: 500 });
  }
}

/**
 * PATCH: Memperbarui soal yang sudah ada di tabel public.soal.
 */
export async function PATCH(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || !apakahStaf(sesi.profil.peran)) {
      return NextResponse.json(
        { error: "Akses ditolak. Hanya Admin dan Editor Soal yang diizinkan." },
        { status: 403 }
      );
    }

    const body = (await request.json()) as Record<string, unknown>;
    const id = typeof body.id === "string" ? body.id.trim() : "";
    if (!id) {
      return NextResponse.json({ error: "ID soal wajib disertakan." }, { status: 400 });
    }

    const validasi = validasiPayloadSoal(body, false);
    if ("error" in validasi) {
      return NextResponse.json({ error: validasi.error }, { status: 400 });
    }

    const adminDb = buatKlienSupabaseAdmin();
    const { data, error } = await adminDb
      .from("soal")
      .update({
        ...validasi.data,
        diubah_oleh: sesi.user.id,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("dihapus", false)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      sukses: true,
      pesan: "Soal berhasil diperbarui.",
      soal: data,
    });
  } catch (err: unknown) {
    const pesan = err instanceof Error ? err.message : "Terjadi kesalahan internal.";
    return NextResponse.json({ error: pesan }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  return PATCH(request);
}

/**
 * DELETE: Menghapus soal secara lunak (soft delete: dihapus = true).
 */
export async function DELETE(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || !apakahStaf(sesi.profil.peran)) {
      return NextResponse.json(
        { error: "Akses ditolak. Hanya Admin dan Editor Soal yang diizinkan." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id")?.trim();
    if (!id) {
      return NextResponse.json({ error: "ID soal wajib disertakan." }, { status: 400 });
    }

    const adminDb = buatKlienSupabaseAdmin();
    const { error } = await adminDb
      .from("soal")
      .update({
        dihapus: true,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      sukses: true,
      pesan: "Soal berhasil dihapus.",
    });
  } catch (err: unknown) {
    const pesan = err instanceof Error ? err.message : "Terjadi kesalahan internal.";
    return NextResponse.json({ error: pesan }, { status: 500 });
  }
}