import { NextResponse, type NextRequest } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import {
  ekstrakTeksRingkas,
  sanitasiHtmlPengumuman,
  validasiTautanAman,
} from "@/lib/sanitasi-html";
import { kirimPushKeSemua } from "@/lib/push";
import type {
  FrekuensiPopupPengumuman,
  KategoriPengumuman,
  TipePengumuman,
} from "@/types/database";

export const dynamic = "force-dynamic";

const TIPE_VALID: TipePengumuman[] = ["biasa", "kegiatan"];
const KATEGORI_VALID: KategoriPengumuman[] = [
  "kajian",
  "himbauan",
  "berita",
  "penting",
];
const FREKUENSI_VALID: FrekuensiPopupPengumuman[] = [
  "sekali",
  "harian",
  "selalu",
];

function validasiPayloadPengumuman(body: Record<string, unknown>) {
  const tipe: TipePengumuman =
    typeof body.tipe === "string" &&
    TIPE_VALID.includes(body.tipe as TipePengumuman)
      ? (body.tipe as TipePengumuman)
      : "biasa";

  const kategori: KategoriPengumuman =
    tipe === "kegiatan"
      ? "kajian"
      : typeof body.kategori === "string" &&
        KATEGORI_VALID.includes(body.kategori as KategoriPengumuman)
      ? (body.kategori as KategoriPengumuman)
      : "himbauan";

  const judul = typeof body.judul === "string" ? body.judul.trim() : "";
  if (judul.length < 2 || judul.length > 140) {
    return { error: "Judul pengumuman wajib diisi (2–140 karakter)." };
  }

  const isiHtmlBersih = sanitasiHtmlPengumuman(
    typeof body.isi_html === "string" ? body.isi_html : ""
  );
  const isiRingkas = ekstrakTeksRingkas(isiHtmlBersih, 220);
  if (!isiRingkas) {
    return { error: "Isi pengumuman wajib diisi." };
  }

  const gambarUrl = validasiTautanAman(body.gambar_url);
  const gambarPath =
    typeof body.gambar_path === "string" && body.gambar_path.trim()
      ? body.gambar_path.trim().slice(0, 300)
      : null;

  const tautanUrl = validasiTautanAman(body.tautan_url);
  const tautanLabel =
    tautanUrl && typeof body.tautan_label === "string" && body.tautan_label.trim()
      ? body.tautan_label.trim().slice(0, 60)
      : tautanUrl
      ? "Buka Tautan"
      : null;

  let waktuKegiatan: string | null = null;
  let lokasiKegiatan: string | null = null;
  let pengingatAktif = false;
  let pengingatHariSebelum: number[] = [];

  if (tipe === "kegiatan") {
    if (typeof body.waktu_kegiatan !== "string" || !body.waktu_kegiatan.trim()) {
      return { error: "Waktu pelaksanaan kegiatan wajib diisi." };
    }
    const dtKegiatan = new Date(body.waktu_kegiatan);
    if (Number.isNaN(dtKegiatan.getTime())) {
      return { error: "Format waktu kegiatan tidak valid." };
    }
    waktuKegiatan = dtKegiatan.toISOString();
    lokasiKegiatan =
      typeof body.lokasi_kegiatan === "string" && body.lokasi_kegiatan.trim()
        ? body.lokasi_kegiatan.trim().slice(0, 160)
        : null;

    pengingatAktif = Boolean(body.pengingat_aktif);
    if (pengingatAktif && Array.isArray(body.pengingat_hari_sebelum)) {
      pengingatHariSebelum = Array.from(
        new Set(
          body.pengingat_hari_sebelum
            .map((n) => Number(n))
            .filter((n) => Number.isInteger(n) && n >= 0 && n <= 30)
        )
      ).sort((a, b) => b - a);
    }
    if (pengingatAktif && pengingatHariSebelum.length === 0) {
      pengingatHariSebelum = [1, 0];
    }
  }

  let mulaiTayang = new Date().toISOString();
  if (typeof body.mulai_tayang === "string" && body.mulai_tayang.trim()) {
    const dtMulai = new Date(body.mulai_tayang);
    if (!Number.isNaN(dtMulai.getTime())) {
      mulaiTayang = dtMulai.toISOString();
    }
  }

  let berakhirPada: string | null = null;
  if (typeof body.berakhir_pada === "string" && body.berakhir_pada.trim()) {
    const dtAkhir = new Date(body.berakhir_pada);
    if (Number.isNaN(dtAkhir.getTime())) {
      return { error: "Format waktu berakhir tidak valid." };
    }
    berakhirPada = dtAkhir.toISOString();
  } else if (tipe === "kegiatan" && waktuKegiatan) {
    // Default berakhir 24 jam setelah waktu kegiatan dimulai
    berakhirPada = new Date(
      new Date(waktuKegiatan).getTime() + 24 * 60 * 60 * 1000
    ).toISOString();
  }

  const frekuensiPopup: FrekuensiPopupPengumuman =
    typeof body.frekuensi_popup === "string" &&
    FREKUENSI_VALID.includes(body.frekuensi_popup as FrekuensiPopupPengumuman)
      ? (body.frekuensi_popup as FrekuensiPopupPengumuman)
      : "sekali";

  return {
    data: {
      tipe,
      kategori,
      judul,
      isi_html: isiHtmlBersih,
      isi_ringkas: isiRingkas,
      gambar_url: gambarUrl,
      gambar_path: gambarUrl ? gambarPath : null,
      tautan_label: tautanLabel,
      tautan_url: tautanUrl,
      waktu_kegiatan: waktuKegiatan,
      lokasi_kegiatan: lokasiKegiatan,
      pengingat_aktif: pengingatAktif,
      pengingat_hari_sebelum: pengingatHariSebelum,
      disematkan: Boolean(body.disematkan),
      tampilkan_popup: Boolean(body.tampilkan_popup),
      frekuensi_popup: frekuensiPopup,
      aktif: body.aktif !== undefined ? Boolean(body.aktif) : true,
      mulai_tayang: mulaiTayang,
      berakhir_pada: berakhirPada,
    },
  };
}

/**
 * GET /api/admin/pengumuman
 */
export async function GET() {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || sesi.profil.peran !== "admin") {
      return NextResponse.json(
        { error: "Akses ditolak. Hanya Admin yang dapat mengelola pengumuman." },
        { status: 403 }
      );
    }

    const adminDb = buatKlienSupabaseAdmin();
    const { data, error } = await adminDb
      .from("pengumuman")
      .select("*")
      .order("disematkan", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const daftarIdProfil = Array.from(
      new Set(
        (data || [])
          .flatMap((item) => [item.dibuat_oleh, item.diubah_oleh])
          .filter((v): v is string => Boolean(v))
      )
    );
    const petaNama: Record<string, string> = {};
    if (daftarIdProfil.length > 0) {
      const { data: daftarProfil } = await adminDb
        .from("profil")
        .select("id, nama_lengkap, email")
        .in("id", daftarIdProfil);
      for (const p of daftarProfil || []) {
        petaNama[p.id] = p.nama_lengkap?.trim() || p.email || "Admin";
      }
    }

    const hasil = (data || []).map((item) => ({
      ...item,
      nama_pembuat: item.dibuat_oleh ? (petaNama[item.dibuat_oleh] ?? null) : null,
      nama_pengedit:
        item.diubah_oleh && item.diubah_oleh !== item.dibuat_oleh
          ? (petaNama[item.diubah_oleh] ?? null)
          : null,
    }));

    return NextResponse.json({ sukses: true, pengumuman: hasil });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal memuat daftar pengumuman.",
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/pengumuman
 */
export async function POST(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || sesi.profil.peran !== "admin") {
      return NextResponse.json(
        { error: "Akses ditolak. Hanya Admin yang dapat membuat pengumuman." },
        { status: 403 }
      );
    }

    const body = (await request.json()) as Record<string, unknown>;
    const validasi = validasiPayloadPengumuman(body);
    if ("error" in validasi) {
      return NextResponse.json({ error: validasi.error }, { status: 400 });
    }

    const adminDb = buatKlienSupabaseAdmin();
    const { data, error } = await adminDb
      .from("pengumuman")
      .insert({
        ...validasi.data,
        dibuat_oleh: sesi.user.id,
      })
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message || "Gagal menyimpan pengumuman." },
        { status: 500 }
      );
    }

    let hasilPush: { terkirim: number; gagal: number } | null = null;
    if (Boolean(body.kirim_push) && validasi.data.aktif) {
      try {
        const prefix =
          validasi.data.tipe === "kegiatan" ? "📅 Kegiatan: " : "📢 Info: ";
        hasilPush = await kirimPushKeSemua({
          judul: `${prefix}${validasi.data.judul}`.slice(0, 100),
          isi: validasi.data.isi_ringkas,
          url: `/pengumuman/${data.id}`,
          ...(validasi.data.gambar_url ? { image: validasi.data.gambar_url } : {}),
        });
      } catch {
        // Jangan gagalkan penyimpanan pengumuman jika push bermasalah
      }
    }

    return NextResponse.json(
      {
        sukses: true,
        pesan:
          hasilPush && hasilPush.terkirim > 0
            ? `Pengumuman diterbitkan & notifikasi push terkirim ke ${hasilPush.terkirim} perangkat.`
            : "Pengumuman berhasil diterbitkan.",
        pengumuman: data,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal membuat pengumuman.",
      },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/admin/pengumuman
 */
export async function PATCH(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || sesi.profil.peran !== "admin") {
      return NextResponse.json(
        { error: "Akses ditolak." },
        { status: 403 }
      );
    }

    const body = (await request.json()) as Record<string, unknown>;
    const id = typeof body.id === "string" ? body.id.trim() : "";
    if (!id) {
      return NextResponse.json(
        { error: "ID pengumuman wajib disertakan." },
        { status: 400 }
      );
    }

    const adminDb = buatKlienSupabaseAdmin();

    // Mode cepat: toggle aktif / sematkan saja
    if (body.mode_toggle === true) {
      const pembaruan: Record<string, unknown> = {
        diubah_oleh: sesi.user.id,
        updated_at: new Date().toISOString(),
      };
      if (typeof body.aktif === "boolean") pembaruan.aktif = body.aktif;
      if (typeof body.disematkan === "boolean") {
        pembaruan.disematkan = body.disematkan;
      }

      const { data, error } = await adminDb
        .from("pengumuman")
        .update(pembaruan)
        .eq("id", id)
        .select("*")
        .single();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      return NextResponse.json({
        sukses: true,
        pesan: "Status pengumuman diperbarui.",
        pengumuman: data,
      });
    }

    const validasi = validasiPayloadPengumuman(body);
    if ("error" in validasi) {
      return NextResponse.json({ error: validasi.error }, { status: 400 });
    }

    const { data: lama } = await adminDb
      .from("pengumuman")
      .select("gambar_path")
      .eq("id", id)
      .maybeSingle();

    const { data, error } = await adminDb
      .from("pengumuman")
      .update({
        ...validasi.data,
        diubah_oleh: sesi.user.id,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Hapus poster lama dari Storage jika diganti / dihapus
    if (
      lama?.gambar_path &&
      lama.gambar_path !== validasi.data.gambar_path
    ) {
      await adminDb.storage
        .from("aset-situs")
        .remove([lama.gambar_path])
        .catch(() => {});
    }

    return NextResponse.json({
      sukses: true,
      pesan: "Pengumuman berhasil diperbarui.",
      pengumuman: data,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal memperbarui pengumuman.",
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/admin/pengumuman?id=<uuid>
 */
export async function DELETE(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || sesi.profil.peran !== "admin") {
      return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id")?.trim();
    if (!id) {
      return NextResponse.json(
        { error: "ID pengumuman wajib disertakan." },
        { status: 400 }
      );
    }

    const adminDb = buatKlienSupabaseAdmin();
    const { data: lama } = await adminDb
      .from("pengumuman")
      .select("gambar_path")
      .eq("id", id)
      .maybeSingle();

    const { error } = await adminDb.from("pengumuman").delete().eq("id", id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (lama?.gambar_path) {
      await adminDb.storage
        .from("aset-situs")
        .remove([lama.gambar_path])
        .catch(() => {});
    }

    return NextResponse.json({
      sukses: true,
      pesan: "Pengumuman berhasil dihapus.",
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Gagal menghapus pengumuman.",
      },
      { status: 500 }
    );
  }
}
