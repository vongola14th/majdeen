import { NextResponse, type NextRequest } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { cekAksesKelas } from "@/lib/akses-kelas";
import { sanitasiHtmlMateri } from "@/lib/sanitasi-html";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

function punyaKontenTeks(html: string): boolean {
  return (
    html
      .replace(/<br\s*\/?>/gi, "")
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/gi, "")
      .trim().length > 0
  );
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi) {
      return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
    }
    const { id: materiId } = await context.params;
    const adminDb = buatKlienSupabaseAdmin();

    const { data, error } = await adminDb
      .from("catatan_materi")
      .select("*")
      .eq("materi_id", materiId)
      .eq("peserta_id", sesi.user.id)
      .order("detik", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ sukses: true, catatan: data || [] });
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
    if (!sesi) {
      return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
    }
    const { id: materiId } = await context.params;
    const body = (await request.json().catch(() => ({}))) as {
      detik?: number | null;
      jenis?: "catatan" | "bookmark";
      format?: "teks" | "html";
      isi?: string | null;
    };

    const jenis = body.jenis === "bookmark" ? "bookmark" : "catatan";
    const format = body.format === "teks" ? "teks" : "html";
    const detik =
      body.detik === null || body.detik === undefined || body.detik === ("" as unknown)
        ? null
        : Math.max(0, Math.floor(Number(body.detik) || 0));

    let isiBersih = typeof body.isi === "string" ? body.isi.trim() : "";

    if (jenis === "catatan") {
      if (format === "html") {
        isiBersih = sanitasiHtmlMateri(isiBersih);
      }
      if (!punyaKontenTeks(isiBersih) || isiBersih.length > 20000) {
        return NextResponse.json(
          { error: "Isi catatan wajib diisi (maksimal 20.000 karakter)." },
          { status: 400 }
        );
      }
    } else if (isiBersih.length > 200) {
      return NextResponse.json(
        { error: "Label bookmark maksimal 200 karakter." },
        { status: 400 }
      );
    }

    const adminDb = buatKlienSupabaseAdmin();
    const { data: materi } = await adminDb
      .from("materi")
      .select("id, kelas_id, status")
      .eq("id", materiId)
      .maybeSingle();

    if (!materi) {
      return NextResponse.json({ error: "Materi tidak ditemukan." }, { status: 404 });
    }

    const akses = await cekAksesKelas(
      adminDb,
      materi.kelas_id,
      sesi.user.id,
      sesi.profil.peran
    );
    if (!akses.diizinkan) {
      return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
    }

    const { data, error } = await adminDb
      .from("catatan_materi")
      .insert({
        materi_id: materiId,
        peserta_id: sesi.user.id,
        detik,
        jenis,
        format: jenis === "bookmark" ? "teks" : format,
        isi: isiBersih || null,
      })
      .select("*")
      .single();

    if (error) {
      const status = error.message.includes("50 catatan") ? 400 : 500;
      return NextResponse.json({ error: error.message }, { status });
    }

    return NextResponse.json({ sukses: true, catatan: data }, { status: 201 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Terjadi kesalahan." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi) {
      return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
    }
    const { id: materiId } = await context.params;
    const body = (await request.json().catch(() => ({}))) as {
      catatan_id?: string;
      isi?: string;
      detik?: number | null;
      format?: "teks" | "html";
    };
    const catatanId = typeof body.catatan_id === "string" ? body.catatan_id.trim() : "";
    if (!catatanId) {
      return NextResponse.json({ error: "catatan_id wajib diisi." }, { status: 400 });
    }

    const updatePayload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if ("isi" in body) {
      const format = body.format === "teks" ? "teks" : "html";
      const isiRaw = typeof body.isi === "string" ? body.isi.trim() : "";
      const isiAman = format === "html" ? sanitasiHtmlMateri(isiRaw) : isiRaw;
      if (!punyaKontenTeks(isiAman) || isiAman.length > 20000) {
        return NextResponse.json(
          { error: "Isi catatan wajib diisi (maksimal 20.000 karakter)." },
          { status: 400 }
        );
      }
      updatePayload.isi = isiAman;
      updatePayload.format = format;
    }

    if ("detik" in body) {
      updatePayload.detik =
        body.detik === null || body.detik === undefined
          ? null
          : Math.max(0, Math.floor(Number(body.detik) || 0));
    }

    const adminDb = buatKlienSupabaseAdmin();
    const { data, error } = await adminDb
      .from("catatan_materi")
      .update(updatePayload)
      .eq("id", catatanId)
      .eq("materi_id", materiId)
      .eq("peserta_id", sesi.user.id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ sukses: true, catatan: data });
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
    if (!sesi) {
      return NextResponse.json({ error: "Tidak terautentikasi." }, { status: 401 });
    }
    const { id: materiId } = await context.params;
    const { searchParams } = new URL(request.url);
    const catatanId = searchParams.get("catatan_id")?.trim();
    if (!catatanId) {
      return NextResponse.json({ error: "catatan_id wajib diisi." }, { status: 400 });
    }

    const adminDb = buatKlienSupabaseAdmin();
    const { error } = await adminDb
      .from("catatan_materi")
      .delete()
      .eq("id", catatanId)
      .eq("materi_id", materiId)
      .eq("peserta_id", sesi.user.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ sukses: true });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Terjadi kesalahan." },
      { status: 500 }
    );
  }
}
