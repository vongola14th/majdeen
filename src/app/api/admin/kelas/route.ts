import { NextResponse, type NextRequest } from "next/server";
import {  bolehBacaStaf,
  dapatkanPenggunaSaatIni,} from "@/lib/auth";
import { buatKodeGabungAcak } from "@/lib/akses-kelas";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import type { ModeAksesKelas, ModeAlurKelas, StatusKelas } from "@/types/database";

export const dynamic = "force-dynamic";

const STATUS_VALID: StatusKelas[] = ["draf", "terbit", "arsip"];
const AKSES_VALID: ModeAksesKelas[] = ["publik", "tertutup"];
const ALUR_VALID: ModeAlurKelas[] = ["bebas", "bertingkat"];

export async function GET() {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || !bolehBacaStaf(sesi.profil.peran)) {
      return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
    }

    const adalahAdminPenuh = sesi.profil.peran === "admin";
    const adminDb = buatKlienSupabaseAdmin();

    const [{ data: daftarKelas, error }, { data: materiRows }, { data: anggotaRows }] =
      await Promise.all([
        adminDb
          .from("kelas")
          .select("*")
          .order("urutan", { ascending: true })
          .order("created_at", { ascending: false }),
        adminDb.from("materi").select("id, kelas_id, status"),
        adminDb.from("anggota_kelas").select("kelas_id"),
      ]);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const hitungMateri: Record<string, number> = {};
    for (const m of materiRows || []) {
      hitungMateri[m.kelas_id] = (hitungMateri[m.kelas_id] || 0) + 1;
    }

    const hitungAnggota: Record<string, number> = {};
    for (const a of anggotaRows || []) {
      hitungAnggota[a.kelas_id] = (hitungAnggota[a.kelas_id] || 0) + 1;
    }

    const kelasAman = (daftarKelas || []).map((k) => {
      const salinan = {
        ...k,
        jumlah_materi: hitungMateri[k.id] || 0,
        jumlah_anggota: hitungAnggota[k.id] || 0,
      };
      // JANGAN kirim kode_gabung ke demo_admin maupun editor_soal
      if (!adalahAdminPenuh) {
        delete salinan.kode_gabung;
      }
      return salinan;
    });

    return NextResponse.json({ sukses: true, kelas: kelasAman });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Terjadi kesalahan." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || sesi.profil.peran !== "admin") {
      return NextResponse.json(
        {
          error: "Hanya Admin penuh yang dapat membuat Kelas baru.",
        },
        { status: 403 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const judul = typeof body.judul === "string" ? body.judul.trim() : "";
    if (!judul || judul.length > 200) {
      return NextResponse.json(
        { error: "Judul kelas wajib diisi (maks 200 karakter)." },
        { status: 400 }
      );
    }

    const deskripsi =
      typeof body.deskripsi === "string" && body.deskripsi.trim()
        ? body.deskripsi.trim()
        : null;
    const modeAkses = (body.mode_akses as ModeAksesKelas) || "publik";
    const modeAlur = (body.mode_alur as ModeAlurKelas) || "bebas";
    const status = (body.status as StatusKelas) || "draf";
    const urutan = Math.max(0, Math.floor(Number(body.urutan) || 0));

    let cekHadirMenit: number | null = null;
    if (body.cek_hadir_menit !== null && body.cek_hadir_menit !== undefined && body.cek_hadir_menit !== "") {
      const m = Math.floor(Number(body.cek_hadir_menit));
      if (!Number.isFinite(m) || m < 3 || m > 60) {
        return NextResponse.json(
          { error: "Interval cek kehadiran harus antara 3 hingga 60 menit." },
          { status: 400 }
        );
      }
      cekHadirMenit = m;
    }

    if (
      !AKSES_VALID.includes(modeAkses) ||
      !ALUR_VALID.includes(modeAlur) ||
      !STATUS_VALID.includes(status)
    ) {
      return NextResponse.json({ error: "Parameter kelas tidak valid." }, { status: 400 });
    }

    const kodeGabung = modeAkses === "tertutup" ? buatKodeGabungAcak() : null;
    const adminDb = buatKlienSupabaseAdmin();

    const { data, error } = await adminDb
      .from("kelas")
      .insert({
        judul,
        deskripsi,
        urutan,
        mode_akses: modeAkses,
        kode_gabung: kodeGabung,
        mode_alur: modeAlur,
        cek_hadir_menit: cekHadirMenit,
        status,
        dibuat_oleh: sesi.user.id,
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(
      { sukses: true, pesan: "Kelas berhasil dibuat.", kelas: data },
      { status: 201 }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Terjadi kesalahan." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || sesi.profil.peran !== "admin") {
      return NextResponse.json(
        {
          error: "Hanya Admin penuh yang dapat mengubah pengaturan Kelas.",
        },
        { status: 403 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const id = typeof body.id === "string" ? body.id.trim() : "";
    if (!id) {
      return NextResponse.json({ error: "ID kelas wajib diisi." }, { status: 400 });
    }

    const adminDb = buatKlienSupabaseAdmin();
    const { data: lama } = await adminDb
      .from("kelas")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (!lama) {
      return NextResponse.json({ error: "Kelas tidak ditemukan." }, { status: 404 });
    }

    // Jika hanya minta putar kode gabung baru
    if (body.putar_kode === true) {
      if (lama.mode_akses !== "tertutup") {
        return NextResponse.json(
          { error: "Kode gabung hanya berlaku untuk Kelas Privat." },
          { status: 400 }
        );
      }
      const kodeBaru = buatKodeGabungAcak();
      const { data, error } = await adminDb
        .from("kelas")
        .update({ kode_gabung: kodeBaru, updated_at: new Date().toISOString() })
        .eq("id", id)
        .select("*")
        .single();
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      return NextResponse.json({
        sukses: true,
        pesan: "Kode gabung kelas berhasil diperbarui.",
        kelas: data,
      });
    }

    const judul = typeof body.judul === "string" ? body.judul.trim() : lama.judul;
    if (!judul || judul.length > 200) {
      return NextResponse.json(
        { error: "Judul kelas wajib diisi (maks 200 karakter)." },
        { status: 400 }
      );
    }

    const deskripsi =
      body.deskripsi !== undefined
        ? typeof body.deskripsi === "string" && body.deskripsi.trim()
          ? body.deskripsi.trim()
          : null
        : lama.deskripsi;
    const modeAkses = (body.mode_akses as ModeAksesKelas) || lama.mode_akses;
    const modeAlur = (body.mode_alur as ModeAlurKelas) || lama.mode_alur;
    const status = (body.status as StatusKelas) || lama.status;
    const urutan =
      body.urutan !== undefined
        ? Math.max(0, Math.floor(Number(body.urutan) || 0))
        : lama.urutan;

    let cekHadirMenit: number | null = lama.cek_hadir_menit;
    if (body.cek_hadir_menit !== undefined) {
      if (body.cek_hadir_menit === null || body.cek_hadir_menit === "") {
        cekHadirMenit = null;
      } else {
        const m = Math.floor(Number(body.cek_hadir_menit));
        if (!Number.isFinite(m) || m < 3 || m > 60) {
          return NextResponse.json(
            { error: "Interval cek kehadiran harus antara 3 hingga 60 menit." },
            { status: 400 }
          );
        }
        cekHadirMenit = m;
      }
    }

    const kodeGabung =
      modeAkses === "tertutup"
        ? lama.kode_gabung || buatKodeGabungAcak()
        : null;

    const { data, error } = await adminDb
      .from("kelas")
      .update({
        judul,
        deskripsi,
        urutan,
        mode_akses: modeAkses,
        kode_gabung: kodeGabung,
        mode_alur: modeAlur,
        cek_hadir_menit: cekHadirMenit,
        status,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      sukses: true,
      pesan: "Pengaturan kelas berhasil diperbarui.",
      kelas: data,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Terjadi kesalahan." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || sesi.profil.peran !== "admin") {
      return NextResponse.json(
        {
          error: "Hanya Admin penuh yang dapat menghapus Kelas.",
        },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id")?.trim();
    if (!id) {
      return NextResponse.json({ error: "ID kelas wajib diisi." }, { status: 400 });
    }

    const adminDb = buatKlienSupabaseAdmin();
    const [{ count: jmlMateri }, { count: jmlUjian }] = await Promise.all([
      adminDb
        .from("materi")
        .select("id", { count: "exact", head: true })
        .eq("kelas_id", id),
      adminDb
        .from("ujian")
        .select("id", { count: "exact", head: true })
        .eq("kelas_id", id),
    ]);

    if ((jmlMateri ?? 0) > 0 || (jmlUjian ?? 0) > 0) {
      return NextResponse.json(
        {
          error:
            "Kelas tidak dapat dihapus karena masih memiliki materi atau ujian terhubung. Hapus atau arsipkan terlebih dahulu.",
        },
        { status: 400 }
      );
    }

    const { error } = await adminDb.from("kelas").delete().eq("id", id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ sukses: true, pesan: "Kelas berhasil dihapus." });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Terjadi kesalahan." },
      { status: 500 }
    );
  }
}
