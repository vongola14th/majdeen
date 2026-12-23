import { NextResponse, type NextRequest } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { cekAksesKelas, muatJalurBelajarKelas } from "@/lib/akses-kelas";
import { ambilPengaturanSitus } from "@/lib/pengaturan";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import { lengkapiNamaPembalas } from "@/lib/pesan";
import { kirimPushKeStaf } from "@/lib/push";
import type { KategoriPesanPeserta } from "@/types/database";

export const dynamic = "force-dynamic";

const KATEGORI_VALID: KategoriPesanPeserta[] = ["pertanyaan", "kritik_saran"];

/**
 * GET /api/ujian/pesan
 * - ?mode=tanya_ustadz -> status saklar floating Tanya Ustadz + riwayat pertanyaan & balasan peserta
 * - ?percobaan_id=...  -> riwayat pesan & balasan peserta untuk percobaan tertentu
 */
export async function GET(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi) {
      return NextResponse.json(
        { error: "Silakan masuk terlebih dahulu." },
        { status: 401 }
      );
    }

    const adminDb = buatKlienSupabaseAdmin();
    const { searchParams } = new URL(request.url);
    const mode = searchParams.get("mode")?.trim();

    if (mode === "tanya_ustadz") {
      const materiId = searchParams.get("materi_id")?.trim() || "";

      // Khusus peserta non-admin/non-editor
      if (sesi.profil.peran !== "peserta") {
        return NextResponse.json({
          sukses: true,
          tanya_ustadz_aktif: false,
          pesan: [],
        });
      }

      if (materiId) {
        const { data: materi } = await adminDb
          .from("materi")
          .select("id, status, tanya_ustadz_aktif")
          .eq("id", materiId)
          .maybeSingle();

        const aktifMateri = Boolean(
          materi && materi.status === "terbit" && materi.tanya_ustadz_aktif
        );

        const { data, error } = await adminDb
          .from("pesan_peserta")
          .select(
            "id, kategori, isi, anonim, status_baca, balasan, dibalas_oleh, dibalas_pada, materi_id, timestamp_detik, judul_materi_snapshot, created_at"
          )
          .eq("peserta_id", sesi.user.id)
          .eq("sumber", "tanya_ustadz")
          .eq("materi_id", materiId)
          .order("created_at", { ascending: false })
          .limit(30);

        if (error) {
          return NextResponse.json({ error: error.message }, { status: 500 });
        }

        const pesanDenganNama = await lengkapiNamaPembalas(adminDb, data || []);
        return NextResponse.json({
          sukses: true,
          tanya_ustadz_aktif: aktifMateri,
          pesan: pesanDenganNama,
        });
      }

      const pengaturan = await ambilPengaturanSitus();
      const aktif = Boolean(pengaturan.tanya_ustadz_aktif);

      if (!aktif) {
        return NextResponse.json({
          sukses: true,
          tanya_ustadz_aktif: false,
          pesan: [],
        });
      }

      const { data, error } = await adminDb
        .from("pesan_peserta")
        .select(
          "id, kategori, isi, anonim, status_baca, balasan, dibalas_oleh, dibalas_pada, created_at"
        )
        .eq("peserta_id", sesi.user.id)
        .eq("sumber", "tanya_ustadz")
        .order("created_at", { ascending: false })
        .limit(30);

      if (error) {
        // Jika tabel belum dimigrasi, gagal secara elegan tanpa error 500
        if (error.code === "42P01") {
          return NextResponse.json({
            sukses: true,
            tanya_ustadz_aktif: false,
            pesan: [],
          });
        }
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      const pesanDenganNama = await lengkapiNamaPembalas(adminDb, data || []);

      return NextResponse.json({
        sukses: true,
        tanya_ustadz_aktif: true,
        pesan: pesanDenganNama,
      });
    }

    const percobaanId = searchParams.get("percobaan_id")?.trim();
    if (!percobaanId) {
      return NextResponse.json(
        { error: "Parameter percobaan_id wajib disertakan." },
        { status: 400 }
      );
    }

    const { data: percobaan, error: errPercobaan } = await adminDb
      .from("percobaan_ujian")
      .select("id, peserta_id, pesan_dilewati")
      .eq("id", percobaanId)
      .maybeSingle();

    if (errPercobaan || !percobaan) {
      return NextResponse.json(
        { error: "Percobaan ujian tidak ditemukan." },
        { status: 404 }
      );
    }

    if (percobaan.peserta_id !== sesi.user.id) {
      return NextResponse.json(
        { error: "Anda tidak memiliki akses ke percobaan ini." },
        { status: 403 }
      );
    }

    const { data: daftarPesan, error: errPesan } = await adminDb
      .from("pesan_peserta")
      .select(
        "id, kategori, isi, anonim, status_baca, balasan, dibalas_oleh, dibalas_pada, created_at"
      )
      .eq("percobaan_id", percobaanId)
      .eq("peserta_id", sesi.user.id)
      .order("created_at", { ascending: true });

    if (errPesan) {
      return NextResponse.json({ error: errPesan.message }, { status: 500 });
    }

    const pesanDenganNama = await lengkapiNamaPembalas(
      adminDb,
      daftarPesan || []
    );

    return NextResponse.json({
      sukses: true,
      pesan_dilewati: Boolean(percobaan.pesan_dilewati),
      pesan: pesanDenganNama,
    });
  } catch (err: unknown) {
    const pesan =
      err instanceof Error ? err.message : "Terjadi kesalahan internal.";
    return NextResponse.json({ error: pesan }, { status: 500 });
  }
}

/**
 * POST /api/ujian/pesan
 * Mendukung:
 * 1. { aksi: "lewati", percobaan_id }
 * 2. { sumber: "tanya_ustadz", isi, anonim }
 * 3. { percobaan_id, anonim, pesan: [{ kategori, isi }] }
 */
export async function POST(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi) {
      return NextResponse.json(
        { error: "Silakan masuk terlebih dahulu." },
        { status: 401 }
      );
    }

    const body = (await request.json()) as Record<string, unknown>;
    const adminDb = buatKlienSupabaseAdmin();

    // =========================================================================
    // 1. Aksi Lewati Form Pasca-Ujian
    // =========================================================================
    if (body.aksi === "lewati") {
      const percobaanId =
        typeof body.percobaan_id === "string" ? body.percobaan_id.trim() : "";
      if (!percobaanId) {
        return NextResponse.json(
          { error: "percobaan_id wajib disertakan." },
          { status: 400 }
        );
      }

      const { data: percobaan } = await adminDb
        .from("percobaan_ujian")
        .select("id, peserta_id")
        .eq("id", percobaanId)
        .maybeSingle();

      if (!percobaan || percobaan.peserta_id !== sesi.user.id) {
        return NextResponse.json(
          { error: "Percobaan tidak ditemukan atau bukan milik Anda." },
          { status: 403 }
        );
      }

      const { error: errUpdate } = await adminDb
        .from("percobaan_ujian")
        .update({ pesan_dilewati: true })
        .eq("id", percobaanId);

      if (errUpdate) {
        return NextResponse.json({ error: errUpdate.message }, { status: 500 });
      }

      return NextResponse.json({ sukses: true });
    }

    // =========================================================================
    // 2. Sumber Floating / Materi "Tanya Ustadz" (murni pertanyaan, khusus peserta)
    // =========================================================================
    if (body.sumber === "tanya_ustadz") {
      if (sesi.profil.peran !== "peserta") {
        return NextResponse.json(
          { error: "Fitur Tanya Ustadz hanya tersedia untuk peserta." },
          { status: 403 }
        );
      }

      const materiId =
        typeof body.materi_id === "string" ? body.materi_id.trim() : "";
      let judulMateriSnapshot: string | null = null;
      let timestampDetik: number | null = null;

      if (materiId) {
        const { data: materi } = await adminDb
          .from("materi")
          .select("id, kelas_id, judul, status, tanya_ustadz_aktif")
          .eq("id", materiId)
          .maybeSingle();

        if (!materi || materi.status !== "terbit") {
          return NextResponse.json(
            { error: "Materi tidak ditemukan atau belum diterbitkan." },
            { status: 404 }
          );
        }

        if (!materi.tanya_ustadz_aktif) {
          return NextResponse.json(
            { error: "Fitur Tanya Ustadz belum diaktifkan untuk materi ini." },
            { status: 403 }
          );
        }

        const aksesKelas = await cekAksesKelas(
          adminDb,
          materi.kelas_id,
          sesi.user.id,
          sesi.profil.peran
        );
        if (!aksesKelas.diizinkan || !aksesKelas.kelas) {
          return NextResponse.json(
            { error: "Anda belum memiliki akses ke kelas materi ini." },
            { status: 403 }
          );
        }

        const jalur = await muatJalurBelajarKelas(
          adminDb,
          aksesKelas.kelas.id,
          aksesKelas.kelas.mode_alur,
          sesi.user.id,
          sesi.profil.peran
        );
        if (!jalur.peta[materi.id]?.terbuka) {
          return NextResponse.json(
            { error: "Materi ini masih terkunci pada jalur belajar Anda." },
            { status: 403 }
          );
        }

        judulMateriSnapshot = materi.judul;
        if (
          body.timestamp_detik !== null &&
          body.timestamp_detik !== undefined &&
          body.timestamp_detik !== ""
        ) {
          timestampDetik = Math.max(
            0,
            Math.floor(Number(body.timestamp_detik) || 0)
          );
        }
      } else {
        const pengaturan = await ambilPengaturanSitus();
        if (!pengaturan.tanya_ustadz_aktif) {
          return NextResponse.json(
            { error: "Fitur Tanya Ustadz sedang dinonaktifkan oleh admin." },
            { status: 403 }
          );
        }
      }

      const isi = typeof body.isi === "string" ? body.isi.trim() : "";
      if (!isi || isi.length > 1000) {
        return NextResponse.json(
          { error: "Pertanyaan harus diisi antara 1 hingga 1.000 karakter." },
          { status: 400 }
        );
      }

      const anonim = Boolean(body.anonim);

      // Batas anti-spam ringan: maks 5 pertanyaan Tanya Ustadz per 10 menit
      const sepuluhMenitLalu = new Date(
        Date.now() - 10 * 60 * 1000
      ).toISOString();
      const { count: jumlahBaruIni } = await adminDb
        .from("pesan_peserta")
        .select("id", { count: "exact", head: true })
        .eq("peserta_id", sesi.user.id)
        .eq("sumber", "tanya_ustadz")
        .gte("created_at", sepuluhMenitLalu);

      if ((jumlahBaruIni ?? 0) >= 5) {
        return NextResponse.json(
          {
            error:
              "Anda mengirim terlalu banyak pertanyaan dalam waktu singkat. Coba lagi beberapa menit lagi.",
          },
          { status: 429 }
        );
      }

      const { data: inserted, error: errInsert } = await adminDb
        .from("pesan_peserta")
        .insert({
          ujian_id: null,
          percobaan_id: null,
          peserta_id: sesi.user.id,
          sumber: "tanya_ustadz",
          kategori: "pertanyaan",
          isi,
          anonim,
          materi_id: materiId || null,
          timestamp_detik: timestampDetik,
          judul_materi_snapshot: judulMateriSnapshot,
          judul_ujian_snapshot: judulMateriSnapshot || "Tanya Ustadz",
          nama_peserta_snapshot: anonim
            ? null
            : sesi.profil.nama_lengkap || sesi.profil.email,
          nilai_snapshot: null,
        })
        .select(
          "id, kategori, isi, anonim, status_baca, balasan, dibalas_pada, materi_id, timestamp_detik, judul_materi_snapshot, created_at"
        )
        .single();

      if (errInsert) {
        return NextResponse.json({ error: errInsert.message }, { status: 500 });
      }

      // Kirim push notifikasi ke Admin & Editor Soal (non-blocking terhadap respons)
      try {
        const labelPengirim = anonim
          ? "Peserta Anonim"
          : sesi.profil.nama_lengkap || sesi.profil.email || "Peserta";
        const cuplikan = isi.length > 90 ? `${isi.slice(0, 90)}…` : isi;
        await kirimPushKeStaf({
          judul: "❓ Pertanyaan Baru (Tanya Ustadz)",
          isi: `${labelPengirim}: "${cuplikan}"`,
          url: "/admin/pesan",
        });
      } catch {
        // Kegagalan push tidak membatalkan pengiriman pertanyaan
      }

      return NextResponse.json(
        {
          sukses: true,
          pesan: "Pertanyaan berhasil dikirim ke Ustadz / Admin.",
          data: inserted,
        },
        { status: 201 }
      );
    }

    // =========================================================================
    // 3. Sumber Pasca-Ujian (Pertanyaan dan/atau Kritik & Saran)
    // =========================================================================
    const percobaanId =
      typeof body.percobaan_id === "string" ? body.percobaan_id.trim() : "";
    if (!percobaanId) {
      return NextResponse.json(
        { error: "percobaan_id wajib disertakan." },
        { status: 400 }
      );
    }

    const daftarInput = Array.isArray(body.pesan) ? body.pesan : [];
    if (daftarInput.length === 0 || daftarInput.length > 2) {
      return NextResponse.json(
        { error: "Isi minimal satu pesan (Pertanyaan atau Masukan)." },
        { status: 400 }
      );
    }

    const kategoriTerpakai = new Set<string>();
    const barisBersih: Array<{ kategori: KategoriPesanPeserta; isi: string }> =
      [];

    for (const item of daftarInput) {
      if (!item || typeof item !== "object") continue;
      const rec = item as Record<string, unknown>;
      const kategori = rec.kategori as KategoriPesanPeserta;
      const isi = typeof rec.isi === "string" ? rec.isi.trim() : "";

      if (!KATEGORI_VALID.includes(kategori)) {
        return NextResponse.json(
          { error: "Kategori pesan tidak valid." },
          { status: 400 }
        );
      }
      if (kategoriTerpakai.has(kategori)) {
        return NextResponse.json(
          { error: "Kategori pesan tidak boleh duplikat." },
          { status: 400 }
        );
      }
      if (!isi || isi.length > 1000) {
        return NextResponse.json(
          { error: "Panjang isi pesan harus antara 1 hingga 1.000 karakter." },
          { status: 400 }
        );
      }
      kategoriTerpakai.add(kategori);
      barisBersih.push({ kategori, isi });
    }

    if (barisBersih.length === 0) {
      return NextResponse.json(
        { error: "Isi pesan tidak boleh kosong." },
        { status: 400 }
      );
    }

    const { data: percobaan } = await adminDb
      .from("percobaan_ujian")
      .select("id, ujian_id, peserta_id, status, nilai")
      .eq("id", percobaanId)
      .maybeSingle();

    if (!percobaan || percobaan.peserta_id !== sesi.user.id) {
      return NextResponse.json(
        { error: "Percobaan ujian tidak ditemukan atau bukan milik Anda." },
        { status: 403 }
      );
    }

    if (percobaan.status === "berlangsung") {
      return NextResponse.json(
        { error: "Pesan hanya dapat dikirim setelah ujian selesai dikumpulkan." },
        { status: 400 }
      );
    }

    const { data: ujian } = await adminDb
      .from("ujian")
      .select("id, judul, aktif_pesan_peserta")
      .eq("id", percobaan.ujian_id)
      .maybeSingle();

    if (!ujian || !ujian.aktif_pesan_peserta) {
      return NextResponse.json(
        { error: "Fitur pesan peserta tidak aktif untuk ujian ini." },
        { status: 403 }
      );
    }

    const anonim = Boolean(body.anonim);
    const namaSnapshot = anonim
      ? null
      : sesi.profil.nama_lengkap || sesi.profil.email;

    const rowsToInsert = barisBersih.map((b) => ({
      ujian_id: ujian.id,
      percobaan_id: percobaan.id,
      peserta_id: sesi.user.id,
      sumber: "pasca_ujian",
      kategori: b.kategori,
      isi: b.isi,
      anonim,
      judul_ujian_snapshot: ujian.judul,
      nama_peserta_snapshot: namaSnapshot,
      nilai_snapshot: percobaan.nilai,
    }));

    const { data: inserted, error: errInsert } = await adminDb
      .from("pesan_peserta")
      .insert(rowsToInsert)
      .select(
        "id, kategori, isi, anonim, status_baca, balasan, dibalas_pada, created_at"
      );

    if (errInsert) {
      if (errInsert.code === "23505") {
        return NextResponse.json(
          {
            error:
              "Anda sudah pernah mengirim pesan untuk kategori ini pada percobaan tersebut.",
          },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: errInsert.message }, { status: 500 });
    }

    // Kirim push notifikasi ke Admin & Editor Soal
    try {
      const labelPengirim = anonim ? "Peserta Anonim" : namaSnapshot || "Peserta";
      const punyaPertanyaan = barisBersih.some(
        (b) => b.kategori === "pertanyaan"
      );
      const punyaKritik = barisBersih.some(
        (b) => b.kategori === "kritik_saran"
      );
      const judulPush = punyaPertanyaan && punyaKritik
        ? `📩 Pertanyaan & Masukan Baru (${ujian.judul})`
        : punyaPertanyaan
        ? `❓ Pertanyaan Baru (${ujian.judul})`
        : `💬 Masukan Baru (${ujian.judul})`;
      const teksUtama = barisBersih[0]?.isi || "";
      const cuplikan =
        teksUtama.length > 90 ? `${teksUtama.slice(0, 90)}…` : teksUtama;

      await kirimPushKeStaf({
        judul: judulPush,
        isi: `${labelPengirim}: "${cuplikan}"`,
        url: "/admin/pesan",
      });
    } catch {
      // Kegagalan push tidak membatalkan pengiriman pesan
    }

    return NextResponse.json(
      {
        sukses: true,
        pesan: "Pesan Anda berhasil dikirim.",
        data: inserted || [],
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    const pesan =
      err instanceof Error ? err.message : "Terjadi kesalahan internal.";
    return NextResponse.json({ error: pesan }, { status: 500 });
  }
}

/**
 * DELETE /api/ujian/pesan?id=...
 * Peserta menghapus pertanyaannya sendiri (baik yang belum dijawab maupun yang sudah dijawab).
 */
export async function DELETE(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi) {
      return NextResponse.json(
        { error: "Silakan masuk terlebih dahulu." },
        { status: 401 }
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
    const { data, error } = await adminDb
      .from("pesan_peserta")
      .delete()
      .eq("id", id)
      .eq("peserta_id", sesi.user.id)
      .select("id");

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!data || data.length === 0) {
      return NextResponse.json(
        { error: "Pesan tidak ditemukan atau bukan milik Anda." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      sukses: true,
      pesan: "Pertanyaan berhasil dihapus.",
    });
  } catch (err: unknown) {
    const pesan =
      err instanceof Error ? err.message : "Terjadi kesalahan internal.";
    return NextResponse.json({ error: pesan }, { status: 500 });
  }
}
