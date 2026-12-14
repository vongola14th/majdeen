import { NextResponse, type NextRequest } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import {
  buatDaftarLevelSurat,
  hitungBintangDanXp,
  hitungRingkasanStatistikAntiGanda,
  muatDataSuratJuz30,
  validasiDurasiWajar,
} from "@/lib/juz30";
import type { ItemAyatRawan, ModeJuz30, ProgresLevelBaris } from "@/lib/juz30/tipe";
import {
  ambilPetaJumlahSubLevel,
  hitungStreakWib,
  perbaruiAyatRawan,
  tanggalHariIniWib,
} from "@/lib/juz30/server";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi) {
      return NextResponse.json({ error: "Anda harus masuk terlebih dahulu." }, { status: 401 });
    }

    const body = await request.json();
    const sesiId = typeof body.sesi_id === "string" ? body.sesi_id.trim() : "";
    const jumlahSalah = Math.max(0, Math.floor(Number(body.jumlah_salah) || 0));
    const jumlahHint = Math.max(0, Math.floor(Number(body.jumlah_hint) || 0));
    const jumlahCepat = Math.max(0, Math.floor(Number(body.jumlah_cepat) || 0));
    const comboMaks = Math.max(0, Math.floor(Number(body.combo_maks) || 0));
    const pakaiCheckpoint = Boolean(body.pakai_checkpoint);
    const ayatSalahRaw: number[] = Array.isArray(body.ayat_salah)
      ? body.ayat_salah.map((n: unknown) => Number(n)).filter((n: number) => Number.isInteger(n) && n >= 1)
      : [];

    if (!sesiId) {
      return NextResponse.json({ error: "Token sesi tidak ditemukan." }, { status: 400 });
    }

    const adminDb = buatKlienSupabaseAdmin();
    const { data: sesiDb, error: errSesi } = await adminDb
      .from("sesi_juz30")
      .select("*")
      .eq("id", sesiId)
      .eq("peserta_id", sesi.profil.id)
      .maybeSingle();

    if (errSesi || !sesiDb) {
      return NextResponse.json({ error: "Sesi permainan tidak valid." }, { status: 404 });
    }
    if (sesiDb.dibatalkan || sesiDb.selesai_pada) {
      return NextResponse.json({ error: "Sesi ini sudah selesai atau dibatalkan." }, { status: 409 });
    }

    const sekarang = new Date();
    const kadaluarsa = new Date(sesiDb.kadaluarsa_pada);
    if (sekarang.getTime() > kadaluarsa.getTime()) {
      return NextResponse.json(
        { error: "Sesi telah kedaluwarsa (lebih dari 45 menit). Silakan mulai ulang level." },
        { status: 410 }
      );
    }

    const waktuMulai = new Date(sesiDb.waktu_mulai);
    const durasiDetik = Math.max(0, (sekarang.getTime() - waktuMulai.getTime()) / 1000);
    if (!validasiDurasiWajar(sesiDb.total_kata, durasiDetik)) {
      return NextResponse.json(
        { error: "Durasi penyelesaian tidak wajar. Silakan ulangi dengan tenang." },
        { status: 400 }
      );
    }

    const nomorSurat = Number(sesiDb.nomor_surat);
    const nomorLevel = Number(sesiDb.nomor_level);
    const mode = (sesiDb.mode === "murojaah" ? "murojaah" : "menghafal") as ModeJuz30;

    const surat = await muatDataSuratJuz30(nomorSurat);
    if (!surat) {
      return NextResponse.json({ error: "Data surat tidak ditemukan." }, { status: 404 });
    }
    const levelObj = buatDaftarLevelSurat(surat).find((l) => l.nomor_level === nomorLevel);
    if (!levelObj) {
      return NextResponse.json({ error: "Level tidak ditemukan." }, { status: 404 });
    }

    // Hitung bintang & XP resmi di server (murni akurasi & kemandirian!)
    const hasil = hitungBintangDanXp({
      totalKata: levelObj.jumlah_kata,
      jumlahSalah,
      jumlahHint,
      jumlahCepat,
      comboMaks,
      pakaiCheckpoint,
      mode,
    });

    // Tutup sesi sekali pakai (atomik: pastikan belum selesai)
    const { data: sesiTertutup } = await adminDb
      .from("sesi_juz30")
      .update({ selesai_pada: sekarang.toISOString() })
      .eq("id", sesiId)
      .is("selesai_pada", null)
      .select("id")
      .maybeSingle();

    if (!sesiTertutup) {
      return NextResponse.json({ error: "Sesi sudah pernah dikirim." }, { status: 409 });
    }

    // Upsert progres terbaik per (peserta_id, nomor_surat, nomor_level, mode)
    const { data: progresAda } = await adminDb
      .from("progres_juz30")
      .select("*")
      .eq("peserta_id", sesi.profil.id)
      .eq("nomor_surat", nomorSurat)
      .eq("nomor_level", nomorLevel)
      .eq("mode", mode)
      .maybeSingle();

    if (progresAda) {
      await adminDb
        .from("progres_juz30")
        .update({
          adalah_full_surat: levelObj.adalah_full_surat,
          jumlah_kata: levelObj.jumlah_kata,
          bintang: Math.max(Number(progresAda.bintang) || 0, hasil.bintang),
          xp_terbaik: Math.max(Number(progresAda.xp_terbaik) || 0, hasil.xp),
          combo_terbaik: Math.max(Number(progresAda.combo_terbaik) || 0, comboMaks),
          kesalahan_terkecil: Math.min(
            Number(progresAda.kesalahan_terkecil ?? jumlahSalah),
            jumlahSalah
          ),
          jumlah_selesai: (Number(progresAda.jumlah_selesai) || 0) + 1,
          terakhir_main: sekarang.toISOString(),
        })
        .eq("id", progresAda.id);
    } else {
      await adminDb.from("progres_juz30").insert({
        peserta_id: sesi.profil.id,
        nomor_surat: nomorSurat,
        nomor_level: nomorLevel,
        adalah_full_surat: levelObj.adalah_full_surat,
        mode,
        jumlah_kata: levelObj.jumlah_kata,
        bintang: hasil.bintang,
        xp_terbaik: hasil.xp,
        combo_terbaik: comboMaks,
        kesalahan_terkecil: jumlahSalah,
        jumlah_selesai: 1,
        terakhir_main: sekarang.toISOString(),
      });
    }

    // Hitung ulang ringkasan statistik anti-double-counting & streak WIB
    const [{ data: semuaProgresRaw }, { data: statAda }, petaSubLevel] = await Promise.all([
      adminDb
        .from("progres_juz30")
        .select(
          "nomor_surat, nomor_level, adalah_full_surat, mode, jumlah_kata, bintang, xp_terbaik, combo_terbaik, kesalahan_terkecil, jumlah_selesai"
        )
        .eq("peserta_id", sesi.profil.id),
      adminDb
        .from("statistik_juz30")
        .select("streak_hari, terakhir_aktif_tanggal, tampil_anonim, ayat_rawan_json")
        .eq("peserta_id", sesi.profil.id)
        .maybeSingle(),
      ambilPetaJumlahSubLevel(),
    ]);

    const semuaProgres = (semuaProgresRaw || []) as ProgresLevelBaris[];
    const ringkasan = hitungRingkasanStatistikAntiGanda(semuaProgres, petaSubLevel);
    const hariIni = tanggalHariIniWib(sekarang);
    const streakBaru = hitungStreakWib(
      Number(statAda?.streak_hari) || 0,
      statAda?.terakhir_aktif_tanggal as string | null | undefined,
      hariIni
    );

    const ayatRawanBaru = perbaruiAyatRawan({
      lama: (statAda?.ayat_rawan_json as ItemAyatRawan[] | undefined) || [],
      nomorSurat,
      ayatLevel: levelObj.ayat.map((a) => a.nomor),
      ayatSalah: ayatSalahRaw,
      mode,
      waktuIso: sekarang.toISOString(),
    });

    await adminDb.from("statistik_juz30").upsert(
      {
        peserta_id: sesi.profil.id,
        ...ringkasan,
        streak_hari: streakBaru,
        terakhir_aktif_tanggal: hariIni,
        tampil_anonim: Boolean(statAda?.tampil_anonim),
        ayat_rawan_json: ayatRawanBaru,
        updated_at: sekarang.toISOString(),
      },
      { onConflict: "peserta_id" }
    );

    return NextResponse.json({
      sukses: true,
      hasil: {
        ...hasil,
        durasi_detik: Math.round(durasiDetik),
        combo_maks: comboMaks,
      },
      statistik: {
        ...ringkasan,
        streak_hari: streakBaru,
        terakhir_aktif_tanggal: hariIni,
        tampil_anonim: Boolean(statAda?.tampil_anonim),
      },
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menyimpan hasil sesi." },
      { status: 500 }
    );
  }
}
