import { NextResponse, type NextRequest } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * Seluruh endpoint kelola anggota Kelas (PII nama/email) KHUSUS Admin penuh!
 * Ditolak bagi demo_admin maupun editor_soal.
 */
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || sesi.profil.peran !== "admin") {
      return NextResponse.json(
        {
          error: "Hanya Admin penuh yang dapat melihat daftar anggota Kelas.",
        },
        { status: 403 }
      );
    }

    const { id: kelasId } = await context.params;
    const adminDb = buatKlienSupabaseAdmin();

    const { data: anggotaRows, error } = await adminDb
      .from("anggota_kelas")
      .select("kelas_id, peserta_id, sumber, bergabung_pada, profil:peserta_id(id, nama_lengkap, email)")
      .eq("kelas_id", kelasId)
      .order("bergabung_pada", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const anggota = (anggotaRows || []).map((row) => {
      const p = Array.isArray(row.profil) ? row.profil[0] : row.profil;
      const pObj = (p || {}) as { nama_lengkap?: string | null; email?: string | null };
      return {
        kelas_id: row.kelas_id,
        peserta_id: row.peserta_id,
        sumber: row.sumber,
        bergabung_pada: row.bergabung_pada,
        nama_lengkap: pObj.nama_lengkap || "Peserta",
        email: pObj.email || "",
      };
    });

    return NextResponse.json({ sukses: true, anggota });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Terjadi kesalahan." },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || sesi.profil.peran !== "admin") {
      return NextResponse.json(
        {
          error: "Hanya Admin penuh yang dapat menambah anggota Kelas.",
        },
        { status: 403 }
      );
    }

    const { id: kelasId } = await context.params;
    const body = (await request.json().catch(() => ({}))) as {
      email?: string;
      peserta_id?: string;
    };

    const adminDb = buatKlienSupabaseAdmin();
    let pesertaId = body.peserta_id?.trim() || "";

    if (!pesertaId && body.email) {
      const emailBersih = body.email.trim().toLowerCase();
      const { data: profil } = await adminDb
        .from("profil")
        .select("id")
        .eq("email", emailBersih)
        .maybeSingle();
      if (!profil) {
        return NextResponse.json(
          { error: `Akun peserta dengan email "${emailBersih}" tidak ditemukan.` },
          { status: 404 }
        );
      }
      pesertaId = profil.id;
    }

    if (!pesertaId) {
      return NextResponse.json(
        { error: "Masukkan email atau ID peserta." },
        { status: 400 }
      );
    }

    const { error } = await adminDb.from("anggota_kelas").upsert(
      {
        kelas_id: kelasId,
        peserta_id: pesertaId,
        sumber: "admin",
      },
      { onConflict: "kelas_id,peserta_id", ignoreDuplicates: true }
    );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(
      { sukses: true, pesan: "Peserta berhasil ditambahkan ke kelas." },
      { status: 201 }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Terjadi kesalahan." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || sesi.profil.peran !== "admin") {
      return NextResponse.json(
        {
          error: "Hanya Admin penuh yang dapat mengeluarkan anggota Kelas.",
        },
        { status: 403 }
      );
    }

    const { id: kelasId } = await context.params;
    const { searchParams } = new URL(request.url);
    const pesertaId = searchParams.get("peserta_id")?.trim();
    if (!pesertaId) {
      return NextResponse.json({ error: "peserta_id wajib diisi." }, { status: 400 });
    }

    const adminDb = buatKlienSupabaseAdmin();
    const { error } = await adminDb
      .from("anggota_kelas")
      .delete()
      .eq("kelas_id", kelasId)
      .eq("peserta_id", pesertaId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      sukses: true,
      pesan: "Peserta berhasil dikeluarkan dari kelas.",
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Terjadi kesalahan." },
      { status: 500 }
    );
  }
}
