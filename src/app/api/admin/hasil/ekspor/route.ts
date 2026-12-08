import { NextResponse, type NextRequest } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

function formatDurasiMenitDetik(detikTotal: number | null): string {
  if (!detikTotal || detikTotal <= 0) return "00:00";
  const menit = Math.floor(detikTotal / 60);
  const detik = detikTotal % 60;
  return `${String(menit).padStart(2, "0")}:${String(detik).padStart(2, "0")}`;
}

function formatTanggalWIB(isoString: string | null): string {
  if (!isoString) return "-";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function escapeCsvCell(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return '""';
  let str = String(val);
  // Netralisasi potensi CSV Formula Injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  // Gandakan tanda petik dua jika ada
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

export async function GET(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || sesi.profil.peran !== "admin") {
      return NextResponse.json(
        { error: "Akses ditolak. Hanya admin yang dapat mengekspor data hasil ujian." },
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

    // 1. Siapkan pencarian jika parameter cari diisi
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

    // 2. Query seluruh percobaan ujian yang sesuai filter (maksimal 5000 baris untuk ekspor)
    let query = adminDb
      .from("percobaan_ujian")
      .select(`
        id,
        ujian_id,
        peserta_id,
        status,
        waktu_mulai,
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
        ujian:ujian!ujian_id(id, judul, nilai_kelulusan),
        admin_anulir:profil!dianulir_oleh(id, nama_lengkap, email)
      `);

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
        // Tidak ada yang cocok
        const emptyCsv =
          "\uFEFFNo,Nama Peserta,Email,Nomor WhatsApp,Judul Ujian,Nilai,Status Lulus,Durasi (Menit:Detik),Jumlah Pelanggaran,Tanggal Selesai,Status Anulir,Alasan Anulir\n";
        return new Response(emptyCsv, {
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="hasil-ujian-arkana-kosong.csv"`,
          },
        });
      }
    }

    const { data: daftarHasil, error } = await query
      .order("created_at", { ascending: false })
      .limit(5000);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // 3. Bangun string CSV dengan Header sesuai spesifikasi Fase 8
    const headers = [
      "No",
      "Nama Peserta",
      "Email",
      "Nomor WhatsApp",
      "Judul Ujian",
      "Nilai",
      "Grade Arab",
      "Status Lulus",
      "Durasi (Menit:Detik)",
      "Jumlah Pelanggaran",
      "Tanggal Selesai",
      "Status Anulir",
      "Alasan Anulir",
    ];

    const barisCsv: string[] = [headers.map(escapeCsvCell).join(",")];

    (daftarHasil || []).forEach((item, index) => {
      // Normalisasi nested relations
      const peserta = Array.isArray(item.peserta) ? item.peserta[0] : item.peserta;
      const ujian = Array.isArray(item.ujian) ? item.ujian[0] : item.ujian;

      const namaPeserta = peserta?.nama_lengkap || "Peserta Anonim";
      const emailPeserta = peserta?.email || "-";
      const noWhatsapp = peserta?.nomor_whatsapp || "-";
      const judulUjian = ujian?.judul || "Ujian";
      const nilai = item.nilai !== null && item.nilai !== undefined ? item.nilai : 0;
      const statusLulus =
        item.status === "dianulir"
          ? "Dianulir"
          : item.lulus
          ? "Lulus"
          : "Tidak Lulus";
      const durasi = formatDurasiMenitDetik(item.durasi_detik);
      const pelanggaran = item.jumlah_pelanggaran || 0;
      const tanggalSelesai = formatTanggalWIB(item.waktu_selesai || item.created_at);
      const statusAnulir = item.status === "dianulir" ? "Ya (Dianulir)" : "Tidak";
      const alasanAnulir = item.alasan_anulir || "-";

      const gradeLabel =
        item.grade === "mumtaz"
          ? "Mumtaz (ممتاز)"
          : item.grade === "jayyid_jiddan"
          ? "Jayyid Jiddan (جيد جداً)"
          : item.grade === "jayyid"
          ? "Jayyid (جيد)"
          : "-";

      const baris = [
        index + 1,
        namaPeserta,
        emailPeserta,
        noWhatsapp,
        judulUjian,
        nilai,
        gradeLabel,
        statusLulus,
        durasi,
        pelanggaran,
        tanggalSelesai,
        statusAnulir,
        alasanAnulir,
      ];

      barisCsv.push(baris.map(escapeCsvCell).join(","));
    });

    // Tambahkan UTF-8 BOM (\uFEFF) agar Microsoft Excel langsung mengenali encoding UTF-8
    const csvOutput = "\uFEFF" + barisCsv.join("\r\n");
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);

    return new Response(csvOutput, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="hasil-ujian-arkana-${timestamp}.csv"`,
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan internal saat mengekspor CSV.",
      },
      { status: 500 }
    );
  }
}
