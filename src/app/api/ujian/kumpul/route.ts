import { NextResponse, type NextRequest } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import { ambilPengaturanSitus } from "@/lib/pengaturan";
import { hitungGrade } from "@/lib/grade";
import { pastikanSertifikatTerbit } from "@/lib/sertifikat-server";
import {
  evaluasiJawabanAllOrNothing,
  normalisasiJawabanString,
} from "@/lib/jawaban";
import type {
  PercobaanUjian,
  Soal,
  StatusPercobaan,
  Ujian,
  UrutanSoalItem,
} from "@/types/database";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi) {
      return NextResponse.json({ error: "Sesi tidak valid." }, { status: 401 });
    }

    const body = (await request.json()) as {
      percobaan_id?: string;
      alasan?: StatusPercobaan;
      jawaban_terakhir?: Array<{
        soal_id: string;
        jawaban_dipilih: string | null;
        ragu_ragu?: boolean;
      }>;
    };

    const percobaanId = body.percobaan_id?.trim();
    const alasan = body.alasan || "selesai";

    if (!percobaanId) {
      return NextResponse.json(
        { error: "ID percobaan wajib disertakan." },
        { status: 400 }
      );
    }

    const adminDb = buatKlienSupabaseAdmin();

    // 1. Ambil percobaan dan data ujian
    const { data: percobaanData, error: errPercobaan } = await adminDb
      .from("percobaan_ujian")
      .select("*, ujian:ujian_id(*)")
      .eq("id", percobaanId)
      .eq("peserta_id", sesi.user.id)
      .maybeSingle();

    if (errPercobaan || !percobaanData) {
      return NextResponse.json(
        { error: "Percobaan ujian tidak ditemukan atau bukan milik Anda." },
        { status: 404 }
      );
    }

    const percobaan = percobaanData as PercobaanUjian & { ujian: Ujian };
    const ujian = percobaan.ujian;

    // Jika sudah selesai sebelumnya, kembalikan hasil yang ada
    if (percobaan.status !== "berlangsung") {
      return NextResponse.json({
        sukses: true,
        sudah_selesai: true,
        hasil: {
          id: percobaan.id,
          nilai: percobaan.nilai,
          lulus: percobaan.lulus,
          jumlah_benar: percobaan.jumlah_benar,
          total_soal: percobaan.total_soal,
          status: percobaan.status,
          durasi_detik: percobaan.durasi_detik,
        },
      });
    }

    // 2. Simpan jawaban_terakhir jika disertakan dari klien
    if (body.jawaban_terakhir && Array.isArray(body.jawaban_terakhir)) {
      for (const j of body.jawaban_terakhir) {
        if (j.soal_id) {
          await adminDb.from("jawaban_peserta").upsert(
            {
              percobaan_id: percobaanId,
              soal_id: j.soal_id,
              jawaban_dipilih: normalisasiJawabanString(j.jawaban_dipilih),
              ragu_ragu: Boolean(j.ragu_ragu),
              updated_at: new Date().toISOString(),
            },
            { onConflict: "percobaan_id,soal_id" }
          );
        }
      }
    }

    // 3. Ambil seluruh soal asli berdasarkan urutan_soal_json
    const urutan = percobaan.urutan_soal_json as UrutanSoalItem[];
    const daftarIdSoal = urutan.map((u) => u.soal_id);

    const { data: soalList, error: errSoal } = await adminDb
      .from("soal")
      .select("id, kunci_jawaban")
      .in("id", daftarIdSoal);

    if (errSoal) {
      return NextResponse.json({ error: errSoal.message }, { status: 500 });
    }

    const mapKunci: Record<string, string> = {};
    for (const s of soalList || []) {
      mapKunci[s.id] = (s as Soal).kunci_jawaban;
    }

    // 4. Ambil seluruh jawaban peserta
    const { data: jawabanList } = await adminDb
      .from("jawaban_peserta")
      .select("id, soal_id, jawaban_dipilih")
      .eq("percobaan_id", percobaan.id);

    const mapJawaban: Record<
      string,
      { id: string; jawaban_dipilih: string | null }
    > = {};
    for (const j of jawabanList || []) {
      mapJawaban[j.soal_id] = { id: j.id, jawaban_dipilih: j.jawaban_dipilih };
    }

    // 5. Penilaian server (All-or-Nothing untuk tunggal maupun multi-jawaban)
    let jumlahBenar = 0;
    for (const item of urutan) {
      const kunciAsli = mapKunci[item.soal_id];
      const jawabanItem = mapJawaban[item.soal_id];
      const benar = evaluasiJawabanAllOrNothing(
        jawabanItem?.jawaban_dipilih,
        kunciAsli,
        item.pemetaan_pilihan
      );
      if (benar) {
        jumlahBenar++;
      }

      if (jawabanItem) {
        await adminDb
          .from("jawaban_peserta")
          .update({ benar, updated_at: new Date().toISOString() })
          .eq("id", jawabanItem.id);
      }
    }

    const totalSoal = urutan.length;
    const nilai =
      totalSoal > 0 ? Number(((jumlahBenar / totalSoal) * 100).toFixed(2)) : 0;
    const nilaiKelulusan = ujian?.nilai_kelulusan ?? 70;
    const lulus = nilai >= nilaiKelulusan;

    const pengaturan = await ambilPengaturanSitus();
    const grade = hitungGrade(
      nilai,
      nilaiKelulusan,
      pengaturan.grade_mumtaz_min ?? 90,
      pengaturan.grade_jayyid_jiddan_min ?? 75
    );

    const sekarang = new Date();
    const durasiDetik = Math.floor(
      (sekarang.getTime() - new Date(percobaan.waktu_mulai).getTime()) / 1000
    );

    // 6. Update baris percobaan_ujian
    const statusFinal: StatusPercobaan =
      alasan === "auto_submit_waktu" || alasan === "auto_submit_pelanggaran"
        ? alasan
        : "selesai";

    const { data: percobaanUpdated, error: errUpdate } = await adminDb
      .from("percobaan_ujian")
      .update({
        status: statusFinal,
        waktu_selesai: sekarang.toISOString(),
        durasi_detik: durasiDetik > 0 ? durasiDetik : 0,
        jumlah_benar: jumlahBenar,
        total_soal: totalSoal,
        nilai,
        lulus,
        grade,
      })
      .eq("id", percobaan.id)
      .select("*")
      .single();

    if (errUpdate || !percobaanUpdated) {
      return NextResponse.json(
        { error: errUpdate?.message || "Gagal menyimpan hasil penilaian ujian." },
        { status: 500 }
      );
    }

    // 7. Terbitkan sertifikat otomatis hanya jika lulus DAN sertifikat aktif pada ujian ini
    if (lulus && Boolean(ujian?.aktif_sertifikat)) {
      try {
        await pastikanSertifikatTerbit(adminDb, {
          percobaanId: percobaanUpdated.id,
          pesertaId: percobaan.peserta_id,
          ujianId: percobaan.ujian_id,
          namaPeserta: sesi.profil.nama_lengkap || sesi.profil.email || "Peserta Ujian",
          judulUjian: ujian?.judul || "Ujian Pembelajaran",
          nilai,
          grade,
          waktuSelesai: sekarang.toISOString(),
          namaPenyelenggara: pengaturan.nama_situs || "ArkanaCBT",
        });
      } catch {
        // Kegagalan terbit otomatis tidak membatalkan penyimpanan hasil; tetap ada fallback saat unduh
      }
    }

    return NextResponse.json({
      sukses: true,
      hasil: {
        id: percobaanUpdated.id,
        nilai,
        lulus,
        grade,
        jumlah_benar: jumlahBenar,
        total_soal: totalSoal,
        status: statusFinal,
        durasi_detik: durasiDetik,
      },
    });
  } catch (err: unknown) {
    const pesan =
      err instanceof Error ? err.message : "Terjadi kesalahan internal.";
    return NextResponse.json({ error: pesan }, { status: 500 });
  }
}
