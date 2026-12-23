import { NextResponse, type NextRequest } from "next/server";
import {  bolehTulisStaf,
  dapatkanPenggunaSaatIni,} from "@/lib/auth";
import { ambilPengaturanSitus } from "@/lib/pengaturan";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * POST /api/admin/materi/[id]/soal
 * - Body kosong `{}`: buat paket ujian baru bertaut gerbang KKM ke materi ini & kembalikan `ujian_id`.
 * - Body `{ ujian_id }`: tautkan ujian yang sudah ada (kelas sama, belum jadi gerbang materi lain).
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || !bolehTulisStaf(sesi.profil.peran)) {
      return NextResponse.json(
        {
          error: "Akses ditolak.",
        },
        { status: 403 }
      );
    }

    const { id: materiId } = await context.params;
    const body = (await request.json().catch(() => ({}))) as {
      ujian_id?: string;
    };

    const adminDb = buatKlienSupabaseAdmin();
    const { data: materi } = await adminDb
      .from("materi")
      .select("id, kelas_id, judul")
      .eq("id", materiId)
      .maybeSingle();

    if (!materi) {
      return NextResponse.json({ error: "Materi tidak ditemukan." }, { status: 404 });
    }

    const ujianIdDiminta =
      typeof body.ujian_id === "string" ? body.ujian_id.trim() : "";

    // Mode 1: Tautkan ujian yang sudah ada
    if (ujianIdDiminta) {
      const { data: ujianAda } = await adminDb
        .from("ujian")
        .select("id, judul, kelas_id, status")
        .eq("id", ujianIdDiminta)
        .maybeSingle();

      if (!ujianAda) {
        return NextResponse.json({ error: "Ujian tidak ditemukan." }, { status: 404 });
      }
      if (ujianAda.kelas_id !== materi.kelas_id) {
        return NextResponse.json(
          {
            error:
              "Hanya ujian dari kelas yang sama yang dapat ditautkan ke materi ini.",
          },
          { status: 400 }
        );
      }

      const { data: gerbangLain } = await adminDb
        .from("ujian_materi")
        .select("materi_id")
        .eq("ujian_id", ujianIdDiminta)
        .eq("gerbang", true)
        .neq("materi_id", materiId)
        .maybeSingle();

      if (gerbangLain) {
        return NextResponse.json(
          {
            error:
              "Ujian ini sudah menjadi gerbang KKM bagi materi lain. Pilih ujian lain atau lepaskan tautan sebelumnya.",
          },
          { status: 400 }
        );
      }

      const { error: errUpsert } = await adminDb.from("ujian_materi").upsert(
        {
          ujian_id: ujianIdDiminta,
          materi_id: materiId,
          wajib: true,
          gerbang: true,
          jeda_ulang_menit: 30,
        },
        { onConflict: "ujian_id,materi_id" }
      );

      if (errUpsert) {
        return NextResponse.json({ error: errUpsert.message }, { status: 400 });
      }

      return NextResponse.json(
        {
          sukses: true,
          pesan: `Ujian "${ujianAda.judul}" berhasil ditautkan sebagai gerbang KKM.`,
          ujian_id: ujianAda.id,
        },
        { status: 201 }
      );
    }

    // Mode 2: Buat ujian baru + tautkan langsung sebagai gerbang KKM
    const pengaturan = await ambilPengaturanSitus();
    const nilaiKelulusan = Number(
      pengaturan.nilai_kelulusan_bawaan ?? pengaturan.nilai_kelulusan_default ?? 70
    );
    const batasPelanggaran = Number(
      pengaturan.batas_pelanggaran_bawaan ?? pengaturan.batas_pelanggaran_default ?? 3
    );

    const { data: ujianBaru, error: errBuat } = await adminDb
      .from("ujian")
      .insert({
        judul: `Soal: ${materi.judul}`.slice(0, 200),
        kelas_id: materi.kelas_id,
        status: "draf",
        jumlah_soal_tampil: 200,
        timer_aktif: false,
        durasi_menit: 30,
        nilai_kelulusan: nilaiKelulusan,
        acak_soal: true,
        acak_pilihan: true,
        maks_percobaan: null,
        mode_jadwal: "dadakan",
        tampilkan_pembahasan: "tidak_pernah",
        batas_pelanggaran: batasPelanggaran,
        aktif_sertifikat: false,
        aktif_pesan_peserta: false,
        dibuat_oleh: sesi.user.id,
      })
      .select("id, judul")
      .single();

    if (errBuat || !ujianBaru) {
      return NextResponse.json(
        { error: errBuat?.message || "Gagal membuat paket soal materi." },
        { status: 500 }
      );
    }

    const { error: errTaut } = await adminDb.from("ujian_materi").insert({
      ujian_id: ujianBaru.id,
      materi_id: materiId,
      wajib: true,
      gerbang: true,
      jeda_ulang_menit: 30,
    });

    if (errTaut) {
      await adminDb.from("ujian").delete().eq("id", ujianBaru.id);
      return NextResponse.json({ error: errTaut.message }, { status: 400 });
    }

    return NextResponse.json(
      {
        sukses: true,
        pesan: `Paket soal "${ujianBaru.judul}" berhasil dibuat.`,
        ujian_id: ujianBaru.id,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Terjadi kesalahan." },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/admin/materi/[id]/soal
 * - `{ ujian_id, status: "terbit" | "draf" }`: terbitkan / tarik ke draf (tanpa broadcast push).
 * - `{ ujian_id, pengaturan: { ... } }`: perbarui hanya kolom pengaturan kuis yang dikirim (D3).
 */
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || !bolehTulisStaf(sesi.profil.peran)) {
      return NextResponse.json(
        {
          error: "Akses ditolak.",
        },
        { status: 403 }
      );
    }

    const { id: materiId } = await context.params;
    const body = (await request.json().catch(() => ({}))) as {
      ujian_id?: string;
      status?: string;
      pengaturan?: Record<string, unknown>;
    };
    const ujianId = typeof body.ujian_id === "string" ? body.ujian_id.trim() : "";

    if (!ujianId) {
      return NextResponse.json(
        { error: "ujian_id wajib diisi." },
        { status: 400 }
      );
    }

    const adminDb = buatKlienSupabaseAdmin();

    // Pastikan ujian memang terhubung ke materi ini
    const { data: relasi } = await adminDb
      .from("ujian_materi")
      .select("ujian_id")
      .eq("materi_id", materiId)
      .eq("ujian_id", ujianId)
      .maybeSingle();

    if (!relasi) {
      return NextResponse.json(
        { error: "Tautan ujian pada materi ini tidak ditemukan." },
        { status: 404 }
      );
    }

    // Cabang D3: Pembaruan pengaturan kuis selektif (tanpa menyentuh kolom lain)
    if (body.pengaturan && typeof body.pengaturan === "object" && !body.status) {
      const p = body.pengaturan;
      const updateUjian: Record<string, unknown> = {};
      let jedaUlangMenitBaru: number | undefined;

      if ("nilai_kelulusan" in p) {
        const v = Number(p.nilai_kelulusan);
        if (!Number.isInteger(v) || v < 0 || v > 100) {
          return NextResponse.json(
            { error: "Nilai lulus (KKM) harus bilangan bulat 0–100." },
            { status: 400 }
          );
        }
        updateUjian.nilai_kelulusan = v;
      }

      if ("jumlah_soal_tampil" in p) {
        const v = Number(p.jumlah_soal_tampil);
        if (!Number.isInteger(v) || v < 1 || v > 200) {
          return NextResponse.json(
            { error: "Jumlah soal tampil harus antara 1 hingga 200." },
            { status: 400 }
          );
        }
        updateUjian.jumlah_soal_tampil = v;
      }

      if ("timer_aktif" in p) {
        updateUjian.timer_aktif = Boolean(p.timer_aktif);
      }

      if ("durasi_menit" in p) {
        const v = Number(p.durasi_menit);
        if (!Number.isInteger(v) || v < 1 || v > 1440) {
          return NextResponse.json(
            { error: "Durasi timer harus antara 1 hingga 1440 menit." },
            { status: 400 }
          );
        }
        updateUjian.durasi_menit = v;
      }

      if ("maks_percobaan" in p) {
        if (p.maks_percobaan === null || p.maks_percobaan === "") {
          updateUjian.maks_percobaan = null;
        } else {
          const v = Number(p.maks_percobaan);
          if (!Number.isInteger(v) || v < 1 || v > 100) {
            return NextResponse.json(
              { error: "Maksimal percobaan harus 1–100 atau tanpa batas (null)." },
              { status: 400 }
            );
          }
          updateUjian.maks_percobaan = v;
        }
      }

      if ("acak_soal" in p) {
        updateUjian.acak_soal = Boolean(p.acak_soal);
      }

      if ("acak_pilihan" in p) {
        updateUjian.acak_pilihan = Boolean(p.acak_pilihan);
      }

      if ("tampilkan_pembahasan" in p) {
        const v = String(p.tampilkan_pembahasan);
        if (!["tidak_pernah", "setelah_ditutup", "langsung"].includes(v)) {
          return NextResponse.json(
            { error: "Opsi tampilkan pembahasan tidak valid." },
            { status: 400 }
          );
        }
        updateUjian.tampilkan_pembahasan = v;
      }

      if ("jeda_ulang_menit" in p) {
        const v = Number(p.jeda_ulang_menit);
        if (!Number.isInteger(v) || v < 0 || v > 1440) {
          return NextResponse.json(
            { error: "Jeda mengulang harus antara 0 hingga 1440 menit." },
            { status: 400 }
          );
        }
        jedaUlangMenitBaru = v;
      }

      if (Object.keys(updateUjian).length === 0 && jedaUlangMenitBaru === undefined) {
        return NextResponse.json(
          { error: "Tidak ada pengaturan yang diubah." },
          { status: 400 }
        );
      }

      if (Object.keys(updateUjian).length > 0) {
        updateUjian.diubah_oleh = sesi.user.id;
        updateUjian.updated_at = new Date().toISOString();
        const { error: errU } = await adminDb
          .from("ujian")
          .update(updateUjian)
          .eq("id", ujianId);
        if (errU) {
          return NextResponse.json({ error: errU.message }, { status: 500 });
        }
      }

      if (jedaUlangMenitBaru !== undefined) {
        const { error: errJ } = await adminDb
          .from("ujian_materi")
          .update({ jeda_ulang_menit: jedaUlangMenitBaru })
          .eq("materi_id", materiId)
          .eq("ujian_id", ujianId);
        if (errJ) {
          return NextResponse.json({ error: errJ.message }, { status: 500 });
        }
      }

      return NextResponse.json({
        sukses: true,
        pesan: "Pengaturan soal materi berhasil disimpan.",
      });
    }

    const statusBaru =
      body.status === "terbit" ? "terbit" : body.status === "draf" ? "draf" : null;

    if (!statusBaru) {
      return NextResponse.json(
        { error: "status ('terbit' atau 'draf') wajib diisi." },
        { status: 400 }
      );
    }

    if (statusBaru === "terbit") {
      const { count } = await adminDb
        .from("soal")
        .select("id", { count: "exact", head: true })
        .eq("ujian_id", ujianId)
        .eq("dihapus", false)
        .eq("status", "aktif");

      if (!count || count < 1) {
        return NextResponse.json(
          {
            error:
              "Minimal harus ada 1 soal aktif sebelum soal materi ini dapat diterbitkan.",
          },
          { status: 400 }
        );
      }
    }

    const { error: errUpd } = await adminDb
      .from("ujian")
      .update({
        status: statusBaru,
        diubah_oleh: sesi.user.id,
        updated_at: new Date().toISOString(),
      })
      .eq("id", ujianId);

    if (errUpd) {
      return NextResponse.json({ error: errUpd.message }, { status: 500 });
    }

    return NextResponse.json({
      sukses: true,
      pesan:
        statusBaru === "terbit"
          ? "Soal gerbang KKM berhasil diterbitkan."
          : "Soal dikembalikan ke draf.",
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Terjadi kesalahan." },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/admin/materi/[id]/soal?ujian_id=...
 * Hanya melepas tautan ujian_materi, paket ujian tetap ada di bank ujian.
 */
export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || !bolehTulisStaf(sesi.profil.peran)) {
      return NextResponse.json(
        {
          error: "Akses ditolak.",
        },
        { status: 403 }
      );
    }

    const { id: materiId } = await context.params;
    const { searchParams } = new URL(request.url);
    const ujianId = searchParams.get("ujian_id")?.trim();
    if (!ujianId) {
      return NextResponse.json({ error: "ujian_id wajib disertakan." }, { status: 400 });
    }

    const adminDb = buatKlienSupabaseAdmin();
    const { error } = await adminDb
      .from("ujian_materi")
      .delete()
      .eq("materi_id", materiId)
      .eq("ujian_id", ujianId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      sukses: true,
      pesan: "Tautan soal dilepaskan dari materi (paket ujian tetap tersimpan).",
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Terjadi kesalahan." },
      { status: 500 }
    );
  }
}
