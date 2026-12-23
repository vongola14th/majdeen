import { NextResponse, type NextRequest } from "next/server";
import {  bolehBacaStaf,
  bolehTulisStaf,
  dapatkanPenggunaSaatIni,} from "@/lib/auth";
import { ekstrakYoutubeVideoId } from "@/lib/akses-kelas";
import { sanitasiHtmlMateri } from "@/lib/sanitasi-html";
import { ambilPengaturanSitus } from "@/lib/pengaturan";
import { formatTemplateNotifikasi, kirimPushKeSemua, kirimPushKeUserIds } from "@/lib/push";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import type { ArahTeks, BabMateri, JenisMediaMateri, StatusMateri } from "@/types/database";

export const dynamic = "force-dynamic";

const JENIS_VALID: JenisMediaMateri[] = ["video", "audio", "teks"];
const STATUS_VALID: StatusMateri[] = ["draf", "terbit", "arsip"];
const ARAH_VALID: ArahTeks[] = ["ltr", "rtl", "auto"];
const REGEX_PDF_PATH = /^pdf\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$/;
const REGEX_AUDIO_PATH = /^audio\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(mp3|m4a)$/;

function normalisasiBabJson(raw: unknown): BabMateri[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const obj = item as { detik?: unknown; judul?: unknown };
      const judul = typeof obj.judul === "string" ? obj.judul.trim().slice(0, 120) : "";
      const detik = Math.max(0, Math.floor(Number(obj.detik) || 0));
      if (!judul) return null;
      return { detik, judul };
    })
    .filter((x): x is BabMateri => x !== null)
    .sort((a, b) => a.detik - b.detik)
    .slice(0, 60);
}

function validasiPayloadMateri(body: Record<string, unknown>) {
  const kelasId = typeof body.kelas_id === "string" ? body.kelas_id.trim() : "";
  if (!kelasId) {
    return { error: "Kelas wajib dipilih." };
  }

  const judul = typeof body.judul === "string" ? body.judul.trim() : "";
  if (!judul || judul.length > 200) {
    return { error: "Judul materi wajib diisi (maks 200 karakter)." };
  }

  const jenisMedia = (body.jenis_media as JenisMediaMateri) || "video";
  if (!JENIS_VALID.includes(jenisMedia)) {
    return { error: "Jenis media tidak valid." };
  }

  const status = (body.status as StatusMateri) || "draf";
  if (!STATUS_VALID.includes(status)) {
    return { error: "Status materi tidak valid." };
  }

  const urutan = Math.max(0, Math.floor(Number(body.urutan) || 0));
  const ambang = Math.min(
    100,
    Math.max(50, Math.floor(Number(body.ambang_selesai_persen ?? 90)))
  );

  const youtubeVideoId = body.youtube_video_id
    ? ekstrakYoutubeVideoId(String(body.youtube_video_id))
    : null;
  if (jenisMedia === "video" && !youtubeVideoId) {
    return {
      error:
        "URL atau ID video YouTube tidak valid. Contoh: https://youtu.be/dQw4w9WgXcQ atau 11 karakter ID.",
    };
  }

  const audioPath =
    typeof body.audio_path === "string" && body.audio_path.trim()
      ? body.audio_path.trim()
      : null;
  if (audioPath && !REGEX_AUDIO_PATH.test(audioPath)) {
    return { error: "Path berkas audio tidak valid." };
  }
  if (jenisMedia === "audio" && !audioPath) {
    return { error: "Berkas audio MP3/M4A wajib diunggah untuk materi audio." };
  }

  const lampiranPdfPath =
    typeof body.lampiran_pdf_path === "string" && body.lampiran_pdf_path.trim()
      ? body.lampiran_pdf_path.trim()
      : null;
  if (lampiranPdfPath && !REGEX_PDF_PATH.test(lampiranPdfPath)) {
    return { error: "Path lampiran PDF tidak valid." };
  }
  const lampiranNama =
    lampiranPdfPath && typeof body.lampiran_nama === "string" && body.lampiran_nama.trim()
      ? body.lampiran_nama.trim().slice(0, 180)
      : lampiranPdfPath
      ? "Lampiran Materi.pdf"
      : null;

  let durasiDetik: number | null = null;
  if (
    body.durasi_detik !== null &&
    body.durasi_detik !== undefined &&
    body.durasi_detik !== ""
  ) {
    const d = Math.floor(Number(body.durasi_detik));
    if (!Number.isFinite(d) || d < 1) {
      return { error: "Durasi detik minimal 1 detik." };
    }
    durasiDetik = d;
  }
  if ((jenisMedia === "video" || jenisMedia === "audio") && !durasiDetik) {
    return {
      error: "Durasi materi (dalam detik) wajib diisi untuk materi video/audio.",
    };
  }

  const transkrip =
    typeof body.transkrip === "string" && body.transkrip.trim()
      ? body.transkrip.trim().slice(0, 200000)
      : null;

  const ringkasanHtml =
    typeof body.ringkasan_html === "string" && body.ringkasan_html.trim()
      ? sanitasiHtmlMateri(body.ringkasan_html)
      : null;

  const ringkasanDir = (body.ringkasan_dir as ArahTeks) || "auto";
  if (!ARAH_VALID.includes(ringkasanDir)) {
    return { error: "Arah teks ringkasan tidak valid." };
  }

  const jadwalRilis =
    typeof body.jadwal_rilis === "string" && body.jadwal_rilis.trim()
      ? new Date(body.jadwal_rilis).toISOString()
      : null;

  const babJson = normalisasiBabJson(body.bab_json);

  return {
    data: {
      kelas_id: kelasId,
      judul,
      urutan,
      jenis_media: jenisMedia,
      youtube_video_id: youtubeVideoId,
      audio_path: audioPath,
      transkrip,
      durasi_detik: durasiDetik,
      ambang_selesai_persen: ambang,
      bab_json: babJson,
      ringkasan_html: ringkasanHtml,
      ringkasan_dir: ringkasanDir,
      lampiran_pdf_path: lampiranPdfPath,
      lampiran_nama: lampiranNama,
      jadwal_rilis: jadwalRilis,
      tanya_ustadz_aktif: Boolean(body.tanya_ustadz_aktif ?? true),
      status,
    },
  };
}

export async function GET(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || !bolehBacaStaf(sesi.profil.peran)) {
      return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const kelasId = searchParams.get("kelas_id")?.trim() || "";

    const adminDb = buatKlienSupabaseAdmin();
    let query = adminDb
      .from("materi")
      .select("*")
      .order("urutan", { ascending: true })
      .order("created_at", { ascending: true });

    if (kelasId) {
      query = query.eq("kelas_id", kelasId);
    }

    const [{ data: materiRows, error }, { data: relasiRows }, { data: progresRows }, { data: soalAktifRows }] =
      await Promise.all([
        query,
        adminDb
          .from("ujian_materi")
          .select(
            "ujian_id, materi_id, wajib, gerbang, jeda_ulang_menit, ujian:ujian_id(id, judul, status, nilai_kelulusan, jumlah_soal_tampil, timer_aktif, durasi_menit, maks_percobaan, acak_soal, acak_pilihan, tampilkan_pembahasan)"
          ),
        adminDb
          .from("progres_materi")
          .select("materi_id, selesai"),
        adminDb
          .from("soal")
          .select("ujian_id")
          .eq("dihapus", false)
          .eq("status", "aktif"),
      ]);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const hitungSoalAktif: Record<string, number> = {};
    for (const s of soalAktifRows || []) {
      hitungSoalAktif[s.ujian_id] = (hitungSoalAktif[s.ujian_id] || 0) + 1;
    }

    const petaRelasi: Record<
      string,
      Array<{
        ujian_id: string;
        judul_ujian: string;
        status_ujian: string;
        jumlah_soal_aktif: number;
        nilai_kelulusan: number;
        jumlah_soal_tampil: number;
        timer_aktif: boolean;
        durasi_menit: number;
        maks_percobaan: number | null;
        acak_soal: boolean;
        acak_pilihan: boolean;
        tampilkan_pembahasan: "tidak_pernah" | "setelah_ditutup" | "langsung";
        wajib: boolean;
        gerbang: boolean;
        jeda_ulang_menit: number;
      }>
    > = {};
    for (const r of relasiRows || []) {
      const u = Array.isArray(r.ujian) ? r.ujian[0] : r.ujian;
      const uObj = (u || {}) as {
        judul?: string;
        status?: string;
        nilai_kelulusan?: number;
        jumlah_soal_tampil?: number;
        timer_aktif?: boolean;
        durasi_menit?: number;
        maks_percobaan?: number | null;
        acak_soal?: boolean;
        acak_pilihan?: boolean;
        tampilkan_pembahasan?: "tidak_pernah" | "setelah_ditutup" | "langsung";
      };
      if (!petaRelasi[r.materi_id]) petaRelasi[r.materi_id] = [];
      petaRelasi[r.materi_id].push({
        ujian_id: r.ujian_id,
        judul_ujian: uObj.judul || "Ujian",
        status_ujian: uObj.status || "draf",
        jumlah_soal_aktif: hitungSoalAktif[r.ujian_id] || 0,
        nilai_kelulusan: Number(uObj.nilai_kelulusan ?? 70),
        jumlah_soal_tampil: Number(uObj.jumlah_soal_tampil ?? 200),
        timer_aktif: Boolean(uObj.timer_aktif),
        durasi_menit: Number(uObj.durasi_menit ?? 30),
        maks_percobaan:
          uObj.maks_percobaan !== undefined ? uObj.maks_percobaan : null,
        acak_soal: uObj.acak_soal !== false,
        acak_pilihan: uObj.acak_pilihan !== false,
        tampilkan_pembahasan: uObj.tampilkan_pembahasan || "tidak_pernah",
        wajib: Boolean(r.wajib),
        gerbang: Boolean(r.gerbang),
        jeda_ulang_menit: Number(r.jeda_ulang_menit ?? 30),
      });
    }

    const hitungSelesai: Record<string, { mulai: number; selesai: number }> = {};
    for (const p of progresRows || []) {
      if (!hitungSelesai[p.materi_id]) {
        hitungSelesai[p.materi_id] = { mulai: 0, selesai: 0 };
      }
      hitungSelesai[p.materi_id].mulai += 1;
      if (p.selesai) hitungSelesai[p.materi_id].selesai += 1;
    }

    const materi = (materiRows || []).map((m) => ({
      ...m,
      ujian_terhubung: petaRelasi[m.id] || [],
      statistik_simak: hitungSelesai[m.id] || { mulai: 0, selesai: 0 },
    }));

    return NextResponse.json({ sukses: true, materi });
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
    if (!sesi || !bolehTulisStaf(sesi.profil.peran)) {
      return NextResponse.json(
        {
          error: "Akses ditolak.",
        },
        { status: 403 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const validasi = validasiPayloadMateri(body);
    if ("error" in validasi) {
      return NextResponse.json({ error: validasi.error }, { status: 400 });
    }

    const adminDb = buatKlienSupabaseAdmin();
    const { data, error } = await adminDb
      .from("materi")
      .insert({
        ...validasi.data,
        dibuat_oleh: sesi.user.id,
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Jika langsung terbit & tidak terjadwal di masa depan, kirim push notifikasi rilis
    const rilisSekarang =
      data.status === "terbit" &&
      (!data.jadwal_rilis || new Date(data.jadwal_rilis) <= new Date());
    if (rilisSekarang) {
      await kirimPushMateriBaruJikaAktif(adminDb, data);
    }

    return NextResponse.json(
      { sukses: true, pesan: "Materi berhasil ditambahkan.", materi: data },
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
    if (!sesi || !bolehTulisStaf(sesi.profil.peran)) {
      return NextResponse.json(
        {
          error: "Akses ditolak.",
        },
        { status: 403 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const id = typeof body.id === "string" ? body.id.trim() : "";
    if (!id) {
      return NextResponse.json({ error: "ID materi wajib diisi." }, { status: 400 });
    }

    const validasi = validasiPayloadMateri(body);
    if ("error" in validasi) {
      return NextResponse.json({ error: validasi.error }, { status: 400 });
    }

    const adminDb = buatKlienSupabaseAdmin();
    const { data: lama } = await adminDb
      .from("materi")
      .select("status, lampiran_pdf_path, audio_path, notif_rilis_terkirim")
      .eq("id", id)
      .maybeSingle();

    if (!lama) {
      return NextResponse.json({ error: "Materi tidak ditemukan." }, { status: 404 });
    }

    const { data, error } = await adminDb
      .from("materi")
      .update({
        ...validasi.data,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    // Hapus file storage lama jika diganti atau dihapus
    const hapusFile: string[] = [];
    if (
      lama.lampiran_pdf_path &&
      lama.lampiran_pdf_path !== validasi.data.lampiran_pdf_path
    ) {
      hapusFile.push(lama.lampiran_pdf_path);
    }
    if (lama.audio_path && lama.audio_path !== validasi.data.audio_path) {
      hapusFile.push(lama.audio_path);
    }
    if (hapusFile.length > 0) {
      await adminDb.storage.from("materi-aset").remove(hapusFile).catch(() => {});
    }

    if (
      lama.status !== "terbit" &&
      !lama.notif_rilis_terkirim &&
      data.status === "terbit" &&
      (!data.jadwal_rilis || new Date(data.jadwal_rilis) <= new Date())
    ) {
      await kirimPushMateriBaruJikaAktif(adminDb, data);
    }

    return NextResponse.json({
      sukses: true,
      pesan: "Materi berhasil diperbarui.",
      materi: data,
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
    if (!sesi || !bolehTulisStaf(sesi.profil.peran)) {
      return NextResponse.json(
        {
          error: "Akses ditolak.",
        },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id")?.trim();
    if (!id) {
      return NextResponse.json({ error: "ID materi wajib diisi." }, { status: 400 });
    }

    const adminDb = buatKlienSupabaseAdmin();
    const { data: lama } = await adminDb
      .from("materi")
      .select("lampiran_pdf_path, audio_path")
      .eq("id", id)
      .maybeSingle();

    const { error } = await adminDb.from("materi").delete().eq("id", id);
    if (error) {
      return NextResponse.json(
        {
          error: error.message.includes("ujian_materi")
            ? "Materi masih terhubung ke ujian. Lepaskan tautannya di halaman Ujian terlebih dahulu."
            : error.message,
        },
        { status: 400 }
      );
    }

    const hapusFile = [lama?.lampiran_pdf_path, lama?.audio_path].filter(
      (x): x is string => Boolean(x)
    );
    if (hapusFile.length > 0) {
      await adminDb.storage.from("materi-aset").remove(hapusFile).catch(() => {});
    }

    return NextResponse.json({ sukses: true, pesan: "Materi berhasil dihapus." });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Terjadi kesalahan." },
      { status: 500 }
    );
  }
}

async function kirimPushMateriBaruJikaAktif(
  adminDb: ReturnType<typeof buatKlienSupabaseAdmin>,
  materi: { id: string; judul: string; kelas_id: string }
) {
  try {
    const [pengaturan, { data: kelas }] = await Promise.all([
      ambilPengaturanSitus(),
      adminDb
        .from("kelas")
        .select("status, mode_akses")
        .eq("id", materi.kelas_id)
        .maybeSingle(),
    ]);

    if (
      pengaturan.notif_materi_aktif === false ||
      !kelas ||
      kelas.status !== "terbit"
    ) {
      return;
    }

    await adminDb
      .from("materi")
      .update({ notif_rilis_terkirim: true })
      .eq("id", materi.id);

    const varMateri = { judul: materi.judul };
    const payload = {
      judul: formatTemplateNotifikasi(
        pengaturan.notif_materi_judul || "🎬 Materi Baru: {judul}",
        varMateri
      ),
      isi: formatTemplateNotifikasi(
        pengaturan.notif_materi_isi ||
          "Rekaman materi terbaru sudah tersedia. Yuk simak sekarang!",
        varMateri
      ),
      url: `/materi/${materi.id}`,
    };

    if (kelas.mode_akses === "tertutup") {
      const { data: anggota } = await adminDb
        .from("anggota_kelas")
        .select("peserta_id")
        .eq("kelas_id", materi.kelas_id);
      const ids = (anggota || []).map((a) => a.peserta_id);
      if (ids.length > 0) {
        await kirimPushKeUserIds({ userIds: ids, ...payload });
      }
    } else {
      await kirimPushKeSemua(payload);
    }
  } catch {
    // Abaikan kegagalan push
  }
}
