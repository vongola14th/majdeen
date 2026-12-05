import { NextResponse, type NextRequest } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || sesi.profil.peran !== "admin") {
      return NextResponse.json(
        { error: "Akses ditolak. Hanya admin yang dapat mengakses data ini." },
        { status: 403 }
      );
    }

    const adminDb = buatKlienSupabaseAdmin();
    const { searchParams } = new URL(request.url);

    const ujianId = searchParams.get("ujian_id")?.trim() || "";
    const status = searchParams.get("status")?.trim() || "";
    const tanggalMulai = searchParams.get("tanggal_mulai")?.trim() || "";
    const tanggalSelesai = searchParams.get("tanggal_selesai")?.trim() || "";
    const cari = searchParams.get("cari")?.trim() || "";
    const halaman = Math.max(1, parseInt(searchParams.get("halaman") || "1", 10));
    const limit = Math.min(100, Math.max(10, parseInt(searchParams.get("limit") || "25", 10)));
    const offset = (halaman - 1) * limit;

    // 1. Ambil daftar semua ujian untuk opsi dropdown filter
    const { data: daftarUjian } = await adminDb
      .from("ujian")
      .select("id, judul, nilai_kelulusan, durasi_menit")
      .order("created_at", { ascending: false });

    // 2. Siapkan pencarian jika parameter cari diisi
    let matchedPesertaIds: string[] | null = null;
    let matchedUjianIds: string[] | null = null;

    if (cari) {
      const { data: matchedProfil } = await adminDb
        .from("profil")
        .select("id")
        .or(`nama_lengkap.ilike.%${cari}%,email.ilike.%${cari}%,nomor_whatsapp.ilike.%${cari}%`);

      matchedPesertaIds = (matchedProfil || []).map((p) => p.id);

      const { data: matchedUjian } = await adminDb
        .from("ujian")
        .select("id")
        .ilike("judul", `%${cari}%`);

      matchedUjianIds = (matchedUjian || []).map((u) => u.id);
    }

    // 3. Bangun query dasar percobaan_ujian
    let query = adminDb
      .from("percobaan_ujian")
      .select(
        `
        id,
        ujian_id,
        peserta_id,
        status,
        waktu_mulai,
        batas_waktu,
        waktu_selesai,
        durasi_detik,
        jumlah_benar,
        total_soal,
        nilai,
        lulus,
        grade,
        jumlah_pelanggaran,
        alasan_anulir,
        dianulir_oleh,
        dianulir_pada,
        created_at,
        peserta:profil!peserta_id(id, nama_lengkap, email, nomor_whatsapp),
        ujian:ujian!ujian_id(id, judul, nilai_kelulusan, durasi_menit),
        admin_anulir:profil!dianulir_oleh(id, nama_lengkap, email),
        sertifikat(id, kode_verifikasi, status)
      `,
        { count: "exact" }
      );

    if (ujianId && ujianId !== "semua") {
      query = query.eq("ujian_id", ujianId);
    }

    if (status && status !== "semua") {
      query = query.eq("status", status);
    }

    if (tanggalMulai) {
      query = query.gte("created_at", `${tanggalMulai}T00:00:00.000Z`);
    }

    if (tanggalSelesai) {
      query = query.lte("created_at", `${tanggalSelesai}T23:59:59.999Z`);
    }

    if (cari) {
      const allFilterIds = [...(matchedPesertaIds || [])];
      if (allFilterIds.length > 0 && (matchedUjianIds || []).length > 0) {
        query = query.or(
          `peserta_id.in.(${allFilterIds.join(",")}),ujian_id.in.(${(matchedUjianIds || []).join(",")})`
        );
      } else if (allFilterIds.length > 0) {
        query = query.in("peserta_id", allFilterIds);
      } else if ((matchedUjianIds || []).length > 0) {
        query = query.in("ujian_id", matchedUjianIds!);
      } else {
        // Cari tidak cocok dengan siapa pun
        return NextResponse.json({
          percobaan: [],
          pagination: {
            total: 0,
            halaman,
            total_halaman: 0,
            limit,
          },
          statistik: {
            total_percobaan: 0,
            total_lulus: 0,
            rata_rata_nilai: 0,
            total_pelanggaran: 0,
            total_dianulir: 0,
          },
          daftar_ujian: daftarUjian || [],
        });
      }
    }

    const { data: percobaan, error, count } = await query
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // 4. Hitung statistik keseluruhan berdasarkan filter ujian/tanggal yang aktif
    let statQuery = adminDb
      .from("percobaan_ujian")
      .select("id, nilai, lulus, status, jumlah_pelanggaran");

    if (ujianId && ujianId !== "semua") {
      statQuery = statQuery.eq("ujian_id", ujianId);
    }
    if (tanggalMulai) {
      statQuery = statQuery.gte("created_at", `${tanggalMulai}T00:00:00.000Z`);
    }
    if (tanggalSelesai) {
      statQuery = statQuery.lte("created_at", `${tanggalSelesai}T23:59:59.999Z`);
    }

    const { data: allStatsData } = await statQuery;

    const totalPercobaan = allStatsData?.length || 0;
    let totalLulus = 0;
    let totalNilai = 0;
    let totalPelanggaran = 0;
    let totalDianulir = 0;
    let totalBerlangsung = 0;
    const idsSelesai: string[] = [];

    if (allStatsData && allStatsData.length > 0) {
      for (const item of allStatsData) {
        if (item.status === "berlangsung") totalBerlangsung++;
        if (
          item.status === "selesai" ||
          item.status === "waktu_habis" ||
          item.status === "auto_submit_pelanggaran"
        ) {
          idsSelesai.push(item.id);
        }
        if (item.lulus && item.status !== "dianulir") totalLulus++;
        if (item.status === "dianulir") totalDianulir++;
        totalNilai += Number(item.nilai || 0);
        totalPelanggaran += Number(item.jumlah_pelanggaran || 0);
      }
    }

    const rataRataNilai =
      totalPercobaan > 0 ? Math.round((totalNilai / totalPercobaan) * 10) / 10 : 0;

    // 5. Analisis Butir Soal (jika difilter 1 ujian tertentu atau ada percobaan selesai)
    let analisisSoal: Array<{
      soal_id: string;
      ringkasan: string;
      total_dijawab: number;
      total_benar: number;
      persen_benar: number;
    }> = [];

    if (ujianId && ujianId !== "semua" && idsSelesai.length > 0) {
      const [{ data: daftarSoalUjian }, { data: daftarJawaban }] =
        await Promise.all([
          adminDb
            .from("soal")
            .select("id, pertanyaan_html")
            .eq("ujian_id", ujianId)
            .eq("dihapus", false),
          adminDb
            .from("jawaban_peserta")
            .select("soal_id, benar")
            .in("percobaan_id", idsSelesai.slice(0, 500)),
        ]);

      const petaSoal = new Map<
        string,
        { ringkasan: string; total_dijawab: number; total_benar: number }
      >();

      for (const s of daftarSoalUjian || []) {
        const polos = (s.pertanyaan_html || "")
          .replace(/<[^>]+>/g, " ")
          .replace(/&nbsp;/gi, " ")
          .replace(/\s+/g, " ")
          .trim();
        petaSoal.set(s.id, {
          ringkasan: polos.length > 110 ? `${polos.slice(0, 109)}…` : polos,
          total_dijawab: 0,
          total_benar: 0,
        });
      }

      for (const j of daftarJawaban || []) {
        const entri = petaSoal.get(j.soal_id);
        if (!entri) continue;
        entri.total_dijawab += 1;
        if (j.benar) entri.total_benar += 1;
      }

      analisisSoal = Array.from(petaSoal.entries())
        .filter(([, v]) => v.total_dijawab > 0)
        .map(([soalId, v]) => ({
          soal_id: soalId,
          ringkasan: v.ringkasan || "Soal tanpa teks",
          total_dijawab: v.total_dijawab,
          total_benar: v.total_benar,
          persen_benar: Math.round((v.total_benar / v.total_dijawab) * 100),
        }))
        .sort((a, b) => a.persen_benar - b.persen_benar);
    }

    const totalRecords = count || 0;
    const totalHalaman = Math.ceil(totalRecords / limit);

    return NextResponse.json({
      percobaan: percobaan || [],
      pagination: {
        total: totalRecords,
        halaman,
        total_halaman: totalHalaman,
        limit,
      },
      statistik: {
        total_percobaan: totalPercobaan,
        total_lulus: totalLulus,
        rata_rata_nilai: rataRataNilai,
        total_pelanggaran: totalPelanggaran,
        total_dianulir: totalDianulir,
        total_berlangsung: totalBerlangsung,
      },
      analisis_soal: analisisSoal,
      daftar_ujian: daftarUjian || [],
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat memuat hasil ujian.",
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE: Reset / hapus satu percobaan peserta agar dapat mengulang ujian.
 */
export async function DELETE(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || sesi.profil.peran !== "admin") {
      return NextResponse.json(
        { error: "Akses ditolak. Hanya admin yang dapat mereset percobaan." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id")?.trim();
    if (!id) {
      return NextResponse.json(
        { error: "ID percobaan wajib disertakan." },
        { status: 400 }
      );
    }

    const adminDb = buatKlienSupabaseAdmin();
    const { error } = await adminDb
      .from("percobaan_ujian")
      .delete()
      .eq("id", id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      sukses: true,
      pesan: "Percobaan peserta berhasil direset. Peserta dapat mengerjakan ulang.",
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat mereset percobaan.",
      },
      { status: 500 }
    );
  }
}
