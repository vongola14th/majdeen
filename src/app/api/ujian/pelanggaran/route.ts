import { NextResponse, type NextRequest } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import type { PercobaanUjian, Soal, Ujian, UrutanSoalItem } from "@/types/database";

export const dynamic = "force-dynamic";

async function nilaiDanKunciPelanggaran(
  adminDb: ReturnType<typeof buatKlienSupabaseAdmin>,
  percobaan: PercobaanUjian,
  ujian: Ujian
) {
  const urutan = percobaan.urutan_soal_json as UrutanSoalItem[];
  const daftarIdSoal = urutan.map((u) => u.soal_id);

  const { data: soalList } = await adminDb
    .from("soal")
    .select("id, kunci_jawaban")
    .in("id", daftarIdSoal);

  const mapKunci: Record<string, string> = {};
  for (const s of soalList || []) {
    mapKunci[s.id] = (s as Soal).kunci_jawaban;
  }

  const { data: jawabanList } = await adminDb
    .from("jawaban_peserta")
    .select("id, soal_id, jawaban_dipilih")
    .eq("percobaan_id", percobaan.id);

  const mapJawaban: Record<string, { id: string; jawaban_dipilih: string | null }> = {};
  for (const j of jawabanList || []) {
    mapJawaban[j.soal_id] = { id: j.id, jawaban_dipilih: j.jawaban_dipilih };
  }

  let jumlahBenar = 0;
  for (const item of urutan) {
    const kunciAsli = mapKunci[item.soal_id];
    const jawabanItem = mapJawaban[item.soal_id];
    let benar = false;

    if (jawabanItem?.jawaban_dipilih && kunciAsli) {
      const mapping = item.pemetaan_pilihan.find(
        (p) => p.label === jawabanItem.jawaban_dipilih
      );
      if (mapping && mapping.asal === kunciAsli) {
        benar = true;
        jumlahBenar++;
      }
    }

    if (jawabanItem) {
      await adminDb
        .from("jawaban_peserta")
        .update({ benar, updated_at: new Date().toISOString() })
        .eq("id", jawabanItem.id);
    }
  }

  const total = urutan.length;
  const nilai = total > 0 ? Number(((jumlahBenar / total) * 100).toFixed(2)) : 0;
  const lulus = nilai >= (ujian.nilai_kelulusan ?? 70);
  const durasi = Math.floor(
    (Date.now() - new Date(percobaan.waktu_mulai).getTime()) / 1000
  );

  await adminDb
    .from("percobaan_ujian")
    .update({
      status: "auto_submit_pelanggaran",
      waktu_selesai: new Date().toISOString(),
      durasi_detik: durasi > 0 ? durasi : 0,
      jumlah_benar: jumlahBenar,
      total_soal: total,
      nilai,
      lulus,
      updated_at: new Date().toISOString(),
    })
    .eq("id", percobaan.id);
}

export async function POST(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi) {
      return NextResponse.json({ error: "Sesi tidak valid." }, { status: 401 });
    }

    const body = (await request.json()) as {
      percobaan_id?: string;
      jenis?: string;
      keterangan?: string;
    };

    const percobaanId = body.percobaan_id?.trim();
    const jenis = body.jenis?.trim() || "pelanggaran_tidak_dikenal";
    const keterangan = body.keterangan?.trim() || null;

    if (!percobaanId) {
      return NextResponse.json(
        { error: "ID percobaan wajib disertakan." },
        { status: 400 }
      );
    }

    const adminDb = buatKlienSupabaseAdmin();

    // Ambil data percobaan
    const { data: percobaanData, error: errPercobaan } = await adminDb
      .from("percobaan_ujian")
      .select("*, ujian:ujian_id(*)")
      .eq("id", percobaanId)
      .eq("peserta_id", sesi.user.id)
      .maybeSingle();

    if (errPercobaan || !percobaanData) {
      return NextResponse.json(
        { error: "Percobaan ujian tidak ditemukan." },
        { status: 404 }
      );
    }

    const percobaan = percobaanData as PercobaanUjian & { ujian: Ujian };
    const ujian = percobaan.ujian;

    if (percobaan.status !== "berlangsung") {
      return NextResponse.json({
        sukses: true,
        terkunci: true,
        pesan: "Ujian sudah ditutup sebelumnya.",
      });
    }

    // 1. Simpan ke log_pelanggaran
    await adminDb.from("log_pelanggaran").insert({
      percobaan_id: percobaanId,
      jenis,
      keterangan,
      terjadi_pada: new Date().toISOString(),
    });

    // 2. Tambah hitungan pelanggaran
    const jumlahBaru = (percobaan.jumlah_pelanggaran || 0) + 1;
    await adminDb
      .from("percobaan_ujian")
      .update({ jumlah_pelanggaran: jumlahBaru })
      .eq("id", percobaanId);

    const batasPelanggaran = ujian?.batas_pelanggaran ?? 3;
    const terkunci = jumlahBaru >= batasPelanggaran;

    // 3. Jika mencapai batas, kunci dan auto-submit seketika
    if (terkunci) {
      await nilaiDanKunciPelanggaran(adminDb, percobaan, ujian);
    }

    return NextResponse.json({
      sukses: true,
      terkunci,
      jumlah_pelanggaran: jumlahBaru,
      batas_pelanggaran: batasPelanggaran,
      pesan: terkunci
        ? `Batas pelanggaran (${batasPelanggaran}x) telah tercapai. Ujian otomatis dikumpulkan dan dinilai.`
        : `Peringatan pelanggaran anti-curang ke-${jumlahBaru} dari ${batasPelanggaran}.`,
    });
  } catch (err: unknown) {
    const pesan =
      err instanceof Error ? err.message : "Terjadi kesalahan internal.";
    return NextResponse.json({ error: pesan }, { status: 500 });
  }
}
