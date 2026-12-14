import { NextResponse, type NextRequest } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import {
  buatDaftarLevelSurat,
  cekSuratTerbuka,
  muatDataSuratJuz30,
} from "@/lib/juz30";
import { cekSkemaJuz30Tersedia } from "@/lib/juz30/server";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi) {
      return NextResponse.json({ error: "Anda harus masuk terlebih dahulu." }, { status: 401 });
    }

    const body = await request.json();
    const nomorSurat = Number(body.nomor_surat);
    const nomorLevel = Number(body.nomor_level);
    const mode = body.mode === "murojaah" ? "murojaah" : "menghafal";

    if (!Number.isInteger(nomorSurat) || nomorSurat < 78 || nomorSurat > 114) {
      return NextResponse.json({ error: "Nomor surat Juz 30 tidak valid." }, { status: 400 });
    }

    const surat = await muatDataSuratJuz30(nomorSurat);
    if (!surat) {
      return NextResponse.json({ error: "Data surat tidak ditemukan." }, { status: 404 });
    }
    const levels = buatDaftarLevelSurat(surat);
    const levelObj = levels.find((l) => l.nomor_level === nomorLevel);
    if (!levelObj) {
      return NextResponse.json({ error: "Level tidak ditemukan pada surat ini." }, { status: 404 });
    }

    const adminDb = buatKlienSupabaseAdmin();
    const tersedia = await cekSkemaJuz30Tersedia(adminDb);
    if (!tersedia) {
      return NextResponse.json(
        { error: "Skema database Mini-Game Juz 30 belum dimigrasi." },
        { status: 503 }
      );
    }

    // Validasi akses 5 surat pertama berurutan (kecuali staf)
    if (sesi.profil.peran === "peserta") {
      const { data: progresLulus } = await adminDb
        .from("progres_juz30")
        .select("nomor_surat")
        .eq("peserta_id", sesi.profil.id)
        .gte("bintang", 1);
      const setLulus = new Set<number>(
        (progresLulus || []).map((r: { nomor_surat: number }) => r.nomor_surat)
      );
      const akses = cekSuratTerbuka(nomorSurat, setLulus);
      if (!akses.terbuka) {
        return NextResponse.json(
          { error: akses.alasanTerkunci || "Surat ini masih terkunci." },
          { status: 403 }
        );
      }
    }

    // Rate limit: maks 20 sesi selesai dalam 1 jam terakhir
    const satuJamLalu = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { count: jumlahJamIni } = await adminDb
      .from("sesi_juz30")
      .select("id", { count: "exact", head: true })
      .eq("peserta_id", sesi.profil.id)
      .not("selesai_pada", "is", null)
      .gte("selesai_pada", satuJamLalu);

    if ((jumlahJamIni || 0) >= 20) {
      return NextResponse.json(
        {
          error:
            "Batas wajar 20 sesi selesai per jam tercapai. Istirahat sejenak lalu lanjutkan kembali.",
        },
        { status: 429 }
      );
    }

    // Batalkan sesi gantung lama agar maks 1 sesi aktif per peserta
    await adminDb
      .from("sesi_juz30")
      .update({ dibatalkan: true })
      .eq("peserta_id", sesi.profil.id)
      .is("selesai_pada", null)
      .eq("dibatalkan", false);

    const sekarang = new Date();
    const kadaluarsa = new Date(sekarang.getTime() + 45 * 60 * 1000);

    const { data: sesiBaru, error: errInsert } = await adminDb
      .from("sesi_juz30")
      .insert({
        peserta_id: sesi.profil.id,
        nomor_surat: nomorSurat,
        nomor_level: nomorLevel,
        mode,
        total_kata: levelObj.jumlah_kata,
        waktu_mulai: sekarang.toISOString(),
        kadaluarsa_pada: kadaluarsa.toISOString(),
      })
      .select("id, waktu_mulai, kadaluarsa_pada")
      .single();

    if (errInsert || !sesiBaru) {
      return NextResponse.json(
        { error: errInsert?.message || "Gagal memulai sesi latihan." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      sesi_id: sesiBaru.id,
      waktu_mulai: sesiBaru.waktu_mulai,
      kadaluarsa_pada: sesiBaru.kadaluarsa_pada,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memulai sesi." },
      { status: 500 }
    );
  }
}
