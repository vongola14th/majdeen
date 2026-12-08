import { NextResponse, type NextRequest } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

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
  });
}

/**
 * Netralisasi CSV Formula Injection (=, +, -, @, tab, CR) + quote RFC4180.
 */
function escapeCsvCell(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return '""';
  let str = String(val);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

export async function GET(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (
      !sesi ||
      (sesi.profil.peran !== "admin" && sesi.profil.peran !== "editor_soal")
    ) {
      return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
    }

    const adalahAdmin = sesi.profil.peran === "admin";
    const adminDb = buatKlienSupabaseAdmin();
    const { searchParams } = new URL(request.url);

    const kategori = searchParams.get("kategori")?.trim() || "";
    const sumber = searchParams.get("sumber")?.trim() || "";
    const ujianId = searchParams.get("ujian_id")?.trim() || "";
    const statusBaca = searchParams.get("status_baca")?.trim() || "";

    let query = adminDb
      .from("pesan_peserta")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(2000);

    if (kategori) query = query.eq("kategori", kategori);
    if (sumber) query = query.eq("sumber", sumber);
    if (ujianId) query = query.eq("ujian_id", ujianId);
    if (statusBaca) query = query.eq("status_baca", statusBaca);

    const { data: rows, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const daftar = rows || [];

    // Ambil profil hanya jika Admin dan pesan non-anonim
    const mapProfil: Record<
      string,
      { nama_lengkap: string | null; email: string; nomor_whatsapp: string | null }
    > = {};

    if (adalahAdmin) {
      const ids = Array.from(
        new Set(
          daftar
            .filter((r) => !r.anonim && r.peserta_id)
            .map((r) => r.peserta_id as string)
        )
      );
      if (ids.length > 0) {
        const { data: profilRows } = await adminDb
          .from("profil")
          .select("id, nama_lengkap, email, nomor_whatsapp")
          .in("id", ids);
        for (const p of profilRows || []) {
          mapProfil[p.id] = {
            nama_lengkap: p.nama_lengkap,
            email: p.email,
            nomor_whatsapp: p.nomor_whatsapp,
          };
        }
      }
    }

    const header = adalahAdmin
      ? [
          "Waktu (WIB)",
          "Sumber",
          "Kategori",
          "Ujian / Konteks",
          "Anonim",
          "Pengirim",
          "Email",
          "WhatsApp",
          "Nilai",
          "Isi Pesan",
          "Status",
          "Balasan",
          "Waktu Dibalas (WIB)",
        ]
      : [
          "Waktu (WIB)",
          "Sumber",
          "Kategori",
          "Ujian / Konteks",
          "Anonim",
          "Isi Pesan",
          "Status",
          "Balasan",
          "Waktu Dibalas (WIB)",
        ];

    const lines = [header.map(escapeCsvCell).join(",")];

    for (const r of daftar) {
      const sumberLabel =
        r.sumber === "tanya_ustadz" ? "Tanya Ustadz" : "Pasca Ujian";
      const kategoriLabel =
        r.kategori === "pertanyaan" ? "Pertanyaan" : "Kritik & Saran";
      const konteks =
        r.judul_ujian_snapshot ||
        (r.sumber === "tanya_ustadz" ? "Tanya Ustadz" : "-");

      if (adalahAdmin) {
        const p = !r.anonim && r.peserta_id ? mapProfil[r.peserta_id] : null;
        const nama = r.anonim
          ? "Peserta Anonim"
          : p?.nama_lengkap || r.nama_peserta_snapshot || p?.email || "Peserta";
        lines.push(
          [
            formatTanggalWIB(r.created_at),
            sumberLabel,
            kategoriLabel,
            konteks,
            r.anonim ? "Ya" : "Tidak",
            nama,
            r.anonim ? "" : p?.email || "",
            r.anonim ? "" : p?.nomor_whatsapp || "",
            r.anonim ? "" : r.nilai_snapshot ?? "",
            r.isi,
            r.status_baca,
            r.balasan || "",
            formatTanggalWIB(r.dibalas_pada),
          ]
            .map(escapeCsvCell)
            .join(",")
        );
      } else {
        lines.push(
          [
            formatTanggalWIB(r.created_at),
            sumberLabel,
            kategoriLabel,
            konteks,
            r.anonim ? "Ya" : "Tidak",
            r.isi,
            r.status_baca,
            r.balasan || "",
            formatTanggalWIB(r.dibalas_pada),
          ]
            .map(escapeCsvCell)
            .join(",")
        );
      }
    }

    const csvKonten = "\uFEFF" + lines.join("\r\n");
    const tanggalFile = new Date().toISOString().slice(0, 10);

    return new NextResponse(csvKonten, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="pesan-peserta-${tanggalFile}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err: unknown) {
    const pesan =
      err instanceof Error ? err.message : "Terjadi kesalahan saat ekspor CSV.";
    return NextResponse.json({ error: pesan }, { status: 500 });
  }
}
