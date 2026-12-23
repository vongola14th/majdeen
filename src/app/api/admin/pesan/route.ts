import { NextResponse, type NextRequest } from "next/server";
import { revalidateTag } from "next/cache";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import {
  ambilPengaturanSitusSegar,
  TAG_CACHE_PENGATURAN,
} from "@/lib/pengaturan";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import { kirimPushKeUserIds } from "@/lib/push";
import type { StatusBacaPesan } from "@/types/database";

export const dynamic = "force-dynamic";

const STATUS_VALID: StatusBacaPesan[] = [
  "belum_dibaca",
  "sudah_dibaca",
  "selesai",
];

function apakahStaf(peran: string): boolean {
  return peran === "admin" || peran === "editor_soal";
}

interface BarisPesanDb {
  id: string;
  ujian_id: string | null;
  percobaan_id: string | null;
  peserta_id: string | null;
  sumber: "pasca_ujian" | "tanya_ustadz";
  kategori: "pertanyaan" | "kritik_saran";
  isi: string;
  anonim: boolean;
  status_baca: StatusBacaPesan;
  balasan: string | null;
  dibalas_oleh: string | null;
  dibalas_pada: string | null;
  judul_ujian_snapshot: string | null;
  nama_peserta_snapshot: string | null;
  nilai_snapshot: number | null;
  materi_id?: string | null;
  timestamp_detik?: number | null;
  judul_materi_snapshot?: string | null;
  created_at: string;
}

/**
 * GET /api/admin/pesan
 * - ?ringkasan=1 -> hanya mengembalikan jumlah belum_dibaca (untuk badge sidebar)
 * - Default -> daftar pesan dengan proyeksi privasi ketat berdasarkan peran & anonim
 */
export async function GET(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || !apakahStaf(sesi.profil.peran)) {
      return NextResponse.json(
        { error: "Akses ditolak. Hanya Admin dan Editor Soal yang diizinkan." },
        { status: 403 }
      );
    }

    const adminDb = buatKlienSupabaseAdmin();
    const { searchParams } = new URL(request.url);

    // Mode ringkas untuk badge sidebar
    if (searchParams.get("ringkasan") === "1") {
      const { count, error } = await adminDb
        .from("pesan_peserta")
        .select("id", { count: "exact", head: true })
        .eq("status_baca", "belum_dibaca");

      if (error) {
        if (error.code === "42P01") {
          return NextResponse.json({ sukses: true, belum_dibaca: 0 });
        }
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      return NextResponse.json({
        sukses: true,
        belum_dibaca: count ?? 0,
      });
    }

    const kategori = searchParams.get("kategori")?.trim() || "";
    const sumber = searchParams.get("sumber")?.trim() || "";
    const ujianId = searchParams.get("ujian_id")?.trim() || "";
    const statusBaca = searchParams.get("status_baca")?.trim() || "";
    const cari = searchParams.get("cari")?.trim().toLowerCase() || "";

    const adalahAdmin = sesi.profil.peran === "admin";

    const [
      { data: semuaPesan, error: errPesan },
      { data: daftarUjian },
      pengaturan,
    ] = await Promise.all([
      adminDb
        .from("pesan_peserta")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(500),
      adminDb
        .from("ujian")
        .select("id, judul")
        .order("created_at", { ascending: false }),
      ambilPengaturanSitusSegar(),
    ]);

    if (errPesan) {
      if (errPesan.code === "42P01") {
        return NextResponse.json({
          sukses: true,
          belum_migrasi: true,
          tanya_ustadz_aktif: false,
          peran: sesi.profil.peran,
          statistik: {
            total: 0,
            belum_dibaca: 0,
            pertanyaan: 0,
            kritik_saran: 0,
            tanya_ustadz: 0,
          },
          daftar_ujian: daftarUjian || [],
          pesan: [],
        });
      }
      return NextResponse.json({ error: errPesan.message }, { status: 500 });
    }

    const barisList = (semuaPesan || []) as BarisPesanDb[];

    // Ambil profil peserta HANYA jika admin dan HANYA untuk pesan non-anonim
    const mapProfil: Record<
      string,
      { nama_lengkap: string | null; email: string; nomor_whatsapp: string | null }
    > = {};

    if (adalahAdmin) {
      const pesertaIds = Array.from(
        new Set(
          barisList
            .filter((r) => !r.anonim && r.peserta_id)
            .map((r) => r.peserta_id as string)
        )
      );

      if (pesertaIds.length > 0) {
        const { data: profilRows } = await adminDb
          .from("profil")
          .select("id, nama_lengkap, email, nomor_whatsapp")
          .in("id", pesertaIds);

        for (const p of profilRows || []) {
          mapProfil[p.id] = {
            nama_lengkap: p.nama_lengkap,
            email: p.email,
            nomor_whatsapp: p.nomor_whatsapp,
          };
        }
      }
    }

    // Ambil nama pembalas
    const pembalasIds = Array.from(
      new Set(
        barisList
          .filter((r) => r.dibalas_oleh)
          .map((r) => r.dibalas_oleh as string)
      )
    );
    const mapPembalas: Record<string, string> = {};
    if (pembalasIds.length > 0) {
      const { data: pembalasRows } = await adminDb
        .from("profil")
        .select("id, nama_lengkap, peran")
        .in("id", pembalasIds);
      for (const p of pembalasRows || []) {
        mapPembalas[p.id] =
          p.nama_lengkap || (p.peran === "admin" ? "Admin" : "Pengajar");
      }
    }

    // Ambil detail materi untuk pertanyaan yang terhubung ke materi (untuk pop-up pemutar di /admin/pesan)
    const materiIds = Array.from(
      new Set(
        barisList
          .map((r) => r.materi_id)
          .filter((id): id is string => Boolean(id))
      )
    );
    const mapMateri: Record<
      string,
      {
        id: string;
        judul: string;
        jenis_media: "video" | "audio" | "teks";
        youtube_video_id: string | null;
        audio_path: string | null;
        transkrip: string | null;
        durasi_detik: number | null;
      }
    > = {};
    if (materiIds.length > 0) {
      const { data: materiRows } = await adminDb
        .from("materi")
        .select(
          "id, judul, jenis_media, youtube_video_id, audio_path, transkrip, durasi_detik"
        )
        .in("id", materiIds);
      for (const m of materiRows || []) {
        mapMateri[m.id] = m;
      }
    }

    // Hitung statistik global (sebelum filter tampilan)
    const statistik = {
      total: barisList.length,
      belum_dibaca: barisList.filter((r) => r.status_baca === "belum_dibaca")
        .length,
      pertanyaan: barisList.filter((r) => r.kategori === "pertanyaan").length,
      kritik_saran: barisList.filter((r) => r.kategori === "kritik_saran")
        .length,
      tanya_ustadz: barisList.filter((r) => r.sumber === "tanya_ustadz").length,
    };

    // Proyeksi ketat + filter
    const hasilProyeksi = barisList
      .map((r) => {
        const profilPeserta =
          adalahAdmin && !r.anonim && r.peserta_id
            ? mapProfil[r.peserta_id]
            : null;

        let pengirimLabel = "Peserta";
        if (r.anonim) {
          pengirimLabel = "Peserta Anonim";
        } else if (adalahAdmin) {
          pengirimLabel =
            profilPeserta?.nama_lengkap ||
            r.nama_peserta_snapshot ||
            profilPeserta?.email ||
            "Peserta";
        }

        return {
          id: r.id,
          ujian_id: r.ujian_id,
          percobaan_id: r.percobaan_id,
          sumber: r.sumber,
          kategori: r.kategori,
          isi: r.isi,
          anonim: r.anonim,
          status_baca: r.status_baca,
          balasan: r.balasan,
          dibalas_oleh_nama: r.dibalas_oleh
            ? mapPembalas[r.dibalas_oleh] || "Admin"
            : null,
          dibalas_pada: r.dibalas_pada,
          judul_ujian:
            r.judul_materi_snapshot ||
            r.judul_ujian_snapshot ||
            (r.sumber === "tanya_ustadz" ? "Tanya Ustadz" : "Ujian Dihapus"),
          materi_id: r.materi_id ?? null,
          timestamp_detik: r.timestamp_detik ?? null,
          judul_materi_snapshot: r.judul_materi_snapshot ?? null,
          materi_detail: r.materi_id ? mapMateri[r.materi_id] ?? null : null,
          pengirim_label: pengirimLabel,
          // Identitas detail HANYA untuk Admin pada pesan non-anonim
          email_peserta:
            adalahAdmin && !r.anonim ? profilPeserta?.email ?? null : null,
          whatsapp_peserta:
            adalahAdmin && !r.anonim
              ? profilPeserta?.nomor_whatsapp ?? null
              : null,
          nilai: adalahAdmin && !r.anonim ? r.nilai_snapshot : null,
          created_at: r.created_at,
        };
      })
      .filter((item) => {
        if (kategori && item.kategori !== kategori) return false;
        if (sumber && item.sumber !== sumber) return false;
        if (ujianId && item.ujian_id !== ujianId) return false;
        if (statusBaca && item.status_baca !== statusBaca) return false;
        if (cari) {
          const target = [
            item.isi,
            item.judul_ujian,
            item.pengirim_label,
            item.email_peserta || "",
            item.balasan || "",
          ]
            .join(" ")
            .toLowerCase();
          if (!target.includes(cari)) return false;
        }
        return true;
      });

    return NextResponse.json({
      sukses: true,
      tanya_ustadz_aktif: Boolean(pengaturan.tanya_ustadz_aktif),
      peran: sesi.profil.peran,
      statistik,
      daftar_ujian: daftarUjian || [],
      pesan: hasilProyeksi,
    });
  } catch (err: unknown) {
    const pesan =
      err instanceof Error ? err.message : "Terjadi kesalahan internal.";
    return NextResponse.json({ error: pesan }, { status: 500 });
  }
}

/**
 * PATCH /api/admin/pesan
 * 1. { aksi: "pengaturan_tanya_ustadz", tanya_ustadz_aktif: boolean } (khusus admin)
 * 2. { id, balasan, status_baca? } -> simpan balasan in-app
 * 3. { id, status_baca } -> ubah status baca
 */
export async function PATCH(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || !apakahStaf(sesi.profil.peran)) {
      return NextResponse.json(
        { error: "Akses ditolak." },
        { status: 403 }
      );
    }

    const body = (await request.json()) as Record<string, unknown>;
    const adminDb = buatKlienSupabaseAdmin();

    // 1. Toggle Floating Tanya Ustadz (khusus admin)
    if (body.aksi === "pengaturan_tanya_ustadz") {
      if (sesi.profil.peran !== "admin") {
        return NextResponse.json(
          { error: "Hanya Admin yang dapat mengubah pengaturan tombol Tanya Ustadz." },
          { status: 403 }
        );
      }

      const aktif = Boolean(body.tanya_ustadz_aktif);
      const { error } = await adminDb
        .from("pengaturan_situs")
        .update({
          tanya_ustadz_aktif: aktif,
          updated_at: new Date().toISOString(),
        })
        .eq("id", 1);

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      revalidateTag(TAG_CACHE_PENGATURAN);

      return NextResponse.json({
        sukses: true,
        tanya_ustadz_aktif: aktif,
        pesan: aktif
          ? "Tombol melayang Tanya Ustadz diaktifkan untuk peserta."
          : "Tombol melayang Tanya Ustadz dinonaktifkan.",
      });
    }

    // 2 & 3. Update status baca dan/atau kirim balasan
    const id = typeof body.id === "string" ? body.id.trim() : "";
    if (!id) {
      return NextResponse.json(
        { error: "ID pesan wajib disertakan." },
        { status: 400 }
      );
    }

    const patchData: Record<string, unknown> = {};

    if (typeof body.balasan === "string") {
      const balasanBersih = body.balasan.trim();
      if (!balasanBersih || balasanBersih.length > 2000) {
        return NextResponse.json(
          { error: "Balasan harus antara 1 hingga 2.000 karakter." },
          { status: 400 }
        );
      }
      patchData.balasan = balasanBersih;
      patchData.dibalas_oleh = sesi.user.id;
      patchData.dibalas_pada = new Date().toISOString();
      patchData.status_baca =
        typeof body.status_baca === "string" &&
        STATUS_VALID.includes(body.status_baca as StatusBacaPesan)
          ? body.status_baca
          : "selesai";
    } else if (typeof body.status_baca === "string") {
      if (!STATUS_VALID.includes(body.status_baca as StatusBacaPesan)) {
        return NextResponse.json(
          { error: "Status baca tidak valid." },
          { status: 400 }
        );
      }
      patchData.status_baca = body.status_baca;
    } else {
      return NextResponse.json(
        { error: "Tidak ada perubahan yang dikirim." },
        { status: 400 }
      );
    }

    const { data, error } = await adminDb
      .from("pesan_peserta")
      .update(patchData)
      .eq("id", id)
      .select(
        "id, status_baca, balasan, dibalas_pada, peserta_id, sumber, ujian_id, percobaan_id"
      )
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const namaPembalas =
      typeof body.balasan === "string"
        ? sesi.profil.nama_lengkap?.trim() ||
          (sesi.profil.peran === "admin" ? "Admin" : "Pengajar")
        : undefined;

    // Jika mengirim balasan, kirim Web Push ke peserta pengirim (termasuk pesan anonim)
    if (typeof body.balasan === "string" && data?.peserta_id) {
      try {
        const targetUrl =
          data.sumber === "pasca_ujian" && data.ujian_id && data.percobaan_id
            ? `/ujian/${data.ujian_id}/hasil?percobaan_id=${data.percobaan_id}`
            : "/ujian";
        const cuplikanBalasan =
          data.balasan && data.balasan.length > 95
            ? `${data.balasan.slice(0, 95)}…`
            : data.balasan || "";

        await kirimPushKeUserIds({
          userIds: [data.peserta_id],
          judul: `💬 Dijawab oleh ${namaPembalas}`,
          isi: cuplikanBalasan,
          url: targetUrl,
        });
      } catch {
        // Kegagalan push tidak membatalkan penyimpanan balasan
      }
    }

    return NextResponse.json({
      sukses: true,
      data: {
        id: data.id,
        status_baca: data.status_baca,
        balasan: data.balasan,
        dibalas_pada: data.dibalas_pada,
        dibalas_oleh_nama: namaPembalas,
      },
    });
  } catch (err: unknown) {
    const pesan =
      err instanceof Error ? err.message : "Terjadi kesalahan internal.";
    return NextResponse.json({ error: pesan }, { status: 500 });
  }
}

/**
 * DELETE /api/admin/pesan?id=...
 * Khusus Admin.
 */
export async function DELETE(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || sesi.profil.peran !== "admin") {
      return NextResponse.json(
        { error: "Hanya Admin yang dapat menghapus pesan secara permanen." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id")?.trim();
    if (!id) {
      return NextResponse.json(
        { error: "ID pesan wajib disertakan." },
        { status: 400 }
      );
    }

    const adminDb = buatKlienSupabaseAdmin();
    const { error } = await adminDb.from("pesan_peserta").delete().eq("id", id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      sukses: true,
      pesan: "Pesan berhasil dihapus.",
    });
  } catch (err: unknown) {
    const pesan =
      err instanceof Error ? err.message : "Terjadi kesalahan internal.";
    return NextResponse.json({ error: pesan }, { status: 500 });
  }
}
