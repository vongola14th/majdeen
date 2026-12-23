import { NextResponse, type NextRequest } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { normalisasiKodeGabung } from "@/lib/akses-kelas";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const MAKS_GAGAL_15_MENIT = 5;

/**
 * GET ?kode=XXXX: Pratinjau judul kelas tertutup untuk modal konfirmasi (tanpa mutasi GET).
 */
export async function GET(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi) {
      return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const kode = normalisasiKodeGabung(searchParams.get("kode"));
    if (kode.length !== 8) {
      return NextResponse.json(
        { error: "Kode gabung harus terdiri dari 8 karakter." },
        { status: 400 }
      );
    }

    const adminDb = buatKlienSupabaseAdmin();
    const { data: kelas } = await adminDb
      .from("kelas")
      .select("id, judul, deskripsi, mode_alur")
      .eq("kode_gabung", kode)
      .eq("mode_akses", "tertutup")
      .eq("status", "terbit")
      .maybeSingle();

    if (!kelas) {
      return NextResponse.json(
        { error: "Kode kelas tidak ditemukan atau kelas belum aktif." },
        { status: 404 }
      );
    }

    const { data: sudahAnggota } = await adminDb
      .from("anggota_kelas")
      .select("kelas_id")
      .eq("kelas_id", kelas.id)
      .eq("peserta_id", sesi.user.id)
      .maybeSingle();

    return NextResponse.json({
      sukses: true,
      kelas,
      sudah_anggota: Boolean(sudahAnggota),
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Terjadi kesalahan." },
      { status: 500 }
    );
  }
}

/**
 * POST { kode }: Bergabung ke Kelas tertutup dengan proteksi anti brute-force berbasis DB.
 */
export async function POST(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi) {
      return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
    }
    const body = (await request.json().catch(() => ({}))) as { kode?: string };
    const kode = normalisasiKodeGabung(body.kode);
    if (kode.length !== 8) {
      return NextResponse.json(
        { error: "Kode gabung harus terdiri dari 8 karakter huruf/angka." },
        { status: 400 }
      );
    }

    const adminDb = buatKlienSupabaseAdmin();
    const batas15Menit = new Date(Date.now() - 15 * 60 * 1000).toISOString();

    // Cek rate limit gagal dalam 15 menit terakhir
    const { count: gagalTerakhir } = await adminDb
      .from("log_percobaan_gabung")
      .select("id", { count: "exact", head: true })
      .eq("peserta_id", sesi.user.id)
      .eq("berhasil", false)
      .gte("created_at", batas15Menit);

    if ((gagalTerakhir ?? 0) >= MAKS_GAGAL_15_MENIT) {
      return NextResponse.json(
        {
          error:
            "Terlalu banyak percobaan kode yang salah. Silakan tunggu 15 menit sebelum mencoba lagi.",
        },
        { status: 429 }
      );
    }

    const { data: kelas } = await adminDb
      .from("kelas")
      .select("id, judul, mode_akses, status")
      .eq("kode_gabung", kode)
      .eq("mode_akses", "tertutup")
      .eq("status", "terbit")
      .maybeSingle();

    if (!kelas) {
      await adminDb.from("log_percobaan_gabung").insert({
        peserta_id: sesi.user.id,
        berhasil: false,
      });
      return NextResponse.json(
        { error: "Kode gabung tidak valid atau kelas belum diterbitkan." },
        { status: 404 }
      );
    }

    const { error: errGabung } = await adminDb
      .from("anggota_kelas")
      .upsert(
        {
          kelas_id: kelas.id,
          peserta_id: sesi.user.id,
          sumber: "kode",
        },
        { onConflict: "kelas_id,peserta_id", ignoreDuplicates: true }
      );

    if (errGabung) {
      return NextResponse.json({ error: errGabung.message }, { status: 500 });
    }

    await adminDb.from("log_percobaan_gabung").insert({
      peserta_id: sesi.user.id,
      berhasil: true,
    });

    return NextResponse.json({
      sukses: true,
      pesan: `Berhasil bergabung ke kelas "${kelas.judul}".`,
      kelas: { id: kelas.id, judul: kelas.judul },
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Terjadi kesalahan." },
      { status: 500 }
    );
  }
}
