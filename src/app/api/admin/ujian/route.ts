import { NextResponse, type NextRequest } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import { ambilPengaturanSitus } from "@/lib/pengaturan";
import { formatTemplateNotifikasi, kirimPushKeSemua, kirimPushKeUserIds } from "@/lib/push";
import { kirimNotifPembahasanUjian } from "@/lib/notif-otomatis";
import type { ModeJadwal, StatusUjian, TampilkanPembahasan } from "@/types/database";

export const dynamic = "force-dynamic";

const STATUS_VALID: StatusUjian[] = ["draf", "terbit", "ditutup", "arsip"];
const MODE_JADWAL_VALID: ModeJadwal[] = ["dadakan", "terjadwal", "berulang"];
const PEMBAHASAN_VALID: TampilkanPembahasan[] = [
  "tidak_pernah",
  "setelah_ditutup",
  "langsung",
];

function apakahStaf(peran: string): boolean {
  return peran === "admin" || peran === "editor_soal";
}

interface InputTautanMateri {
  materi_id?: string;
  wajib?: boolean;
  gerbang?: boolean;
  jeda_ulang_menit?: number;
}

async function sinkronTautanMateri(
  adminDb: ReturnType<typeof buatKlienSupabaseAdmin>,
  ujianId: string,
  kelasId: string | null,
  daftarRaw: unknown
): Promise<{ error?: string }> {
  if (!Array.isArray(daftarRaw)) return {};
  const daftarTautan = (daftarRaw as InputTautanMateri[]).filter(
    (t) => typeof t.materi_id === "string" && t.materi_id.trim()
  );

  const { error: errHapus } = await adminDb
    .from("ujian_materi")
    .delete()
    .eq("ujian_id", ujianId);
  if (errHapus) {
    return { error: errHapus.message };
  }

  if (daftarTautan.length > 0 && kelasId) {
    const rowsInsert = daftarTautan.map((t) => ({
      ujian_id: ujianId,
      materi_id: t.materi_id!.trim(),
      wajib: Boolean(t.gerbang || t.wajib),
      gerbang: Boolean(t.gerbang),
      jeda_ulang_menit: Math.min(
        1440,
        Math.max(0, Math.round(Number(t.jeda_ulang_menit ?? 30)))
      ),
    }));
    const { error: errTaut } = await adminDb
      .from("ujian_materi")
      .insert(rowsInsert);
    if (errTaut) {
      return { error: errTaut.message };
    }
  }
  return {};
}

async function kirimPushTerbitUjian(
  adminDb: ReturnType<typeof buatKlienSupabaseAdmin>,
  ujian: {
    id: string;
    judul: string;
    kelas_id: string | null;
    timer_aktif: boolean;
    durasi_menit: number;
    jumlah_soal_tampil: number;
    nilai_kelulusan: number;
    mode_jadwal: ModeJadwal;
    jadwal_mulai: string | null;
  }
) {
  try {
    const [{ data: gerbangCek }, pengaturan] = await Promise.all([
      adminDb
        .from("ujian_materi")
        .select("ujian_id")
        .eq("ujian_id", ujian.id)
        .eq("gerbang", true)
        .limit(1),
      ambilPengaturanSitus(),
    ]);

    const adalahGerbang = (gerbangCek || []).length > 0;
    let targetUserIdsTertutup: string[] | null = null;
    let kelasNonTerbit = false;

    if (ujian.kelas_id) {
      const { data: kelasInfo } = await adminDb
        .from("kelas")
        .select("status, mode_akses")
        .eq("id", ujian.kelas_id)
        .maybeSingle();
      if (!kelasInfo || kelasInfo.status !== "terbit") {
        kelasNonTerbit = true;
      } else if (kelasInfo.mode_akses === "tertutup") {
        const { data: anggota } = await adminDb
          .from("anggota_kelas")
          .select("peserta_id")
          .eq("kelas_id", ujian.kelas_id);
        targetUserIdsTertutup = (anggota || []).map((a) => a.peserta_id);
      }
    }

    if (!adalahGerbang && !kelasNonTerbit && pengaturan.notif_terbit_aktif !== false) {
      const durasiTeks = ujian.timer_aktif
        ? `${ujian.durasi_menit} Menit`
        : "Bebas Waktu";
      const adalahTerjadwalMasaDepan =
        ujian.mode_jadwal === "terjadwal" &&
        Boolean(ujian.jadwal_mulai) &&
        new Date(ujian.jadwal_mulai as string) > new Date();

      let payloadPush: { judul: string; isi: string; url: string };
      if (adalahTerjadwalMasaDepan && ujian.jadwal_mulai) {
        const waktuMulaiWib = new Intl.DateTimeFormat("id-ID", {
          timeZone: "Asia/Jakarta",
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        }).format(new Date(ujian.jadwal_mulai));

        payloadPush = {
          judul: "📅 Jadwal Ujian Baru",
          isi: `${ujian.judul} — Dimulai ${waktuMulaiWib} WIB (${ujian.jumlah_soal_tampil} soal • ${durasiTeks}).`,
          url: `/ujian/${ujian.id}`,
        };
      } else {
        const variabel = {
          judul: ujian.judul,
          jumlah: ujian.jumlah_soal_tampil,
          durasi: durasiTeks,
          kkm: ujian.nilai_kelulusan,
        };
        payloadPush = {
          judul: formatTemplateNotifikasi(
            pengaturan.notif_terbit_judul || "📝 Ujian Baru Dibuka!",
            variabel
          ),
          isi: formatTemplateNotifikasi(
            pengaturan.notif_terbit_isi ||
              "{judul} — {jumlah} soal • {durasi}. Sudah dibuka sekarang, yuk kerjakan!",
            variabel
          ),
          url: `/ujian/${ujian.id}`,
        };
      }

      if (targetUserIdsTertutup !== null) {
        if (targetUserIdsTertutup.length > 0) {
          await kirimPushKeUserIds({
            userIds: targetUserIdsTertutup,
            ...payloadPush,
          });
        }
      } else {
        await kirimPushKeSemua(payloadPush);
      }
    }
  } catch {
    // Kegagalan push notifikasi tidak membatalkan penerbitan ujian
  }
}

function validasiPayloadUjian(body: Record<string, unknown>) {
  const judul = typeof body.judul === "string" ? body.judul.trim() : "";
  if (!judul) {
    return { error: "Judul ujian wajib diisi." };
  }

  const deskripsi =
    typeof body.deskripsi === "string" && body.deskripsi.trim()
      ? body.deskripsi.trim()
      : null;
  const petunjuk =
    typeof body.petunjuk === "string" && body.petunjuk.trim()
      ? body.petunjuk.trim()
      : null;

  const jumlahSoalTampil = Number(body.jumlah_soal_tampil ?? 20);
  if (!Number.isInteger(jumlahSoalTampil) || jumlahSoalTampil < 1 || jumlahSoalTampil > 200) {
    return { error: "Jumlah soal tampil harus antara 1 hingga 200." };
  }

  const timerAktif = body.timer_aktif !== undefined ? Boolean(body.timer_aktif) : true;
  const durasiMenit = Number(body.durasi_menit ?? 60);
  if (!Number.isInteger(durasiMenit) || durasiMenit < 1) {
    return { error: "Durasi menit minimal 1 menit." };
  }

  const nilaiKelulusan = Number(body.nilai_kelulusan ?? 70);
  if (!Number.isInteger(nilaiKelulusan) || nilaiKelulusan < 0 || nilaiKelulusan > 100) {
    return { error: "Nilai kelulusan harus antara 0 hingga 100." };
  }

  const acakSoal = body.acak_soal !== undefined ? Boolean(body.acak_soal) : true;
  const acakPilihan = body.acak_pilihan !== undefined ? Boolean(body.acak_pilihan) : true;

  const batasPelanggaran = Number(body.batas_pelanggaran ?? 3);
  if (!Number.isInteger(batasPelanggaran) || batasPelanggaran < 1) {
    return { error: "Batas pelanggaran minimal 1." };
  }

  let maksPercobaan: number | null = null;
  if (body.maks_percobaan !== null && body.maks_percobaan !== undefined && body.maks_percobaan !== "") {
    const nilaiMaks = Number(body.maks_percobaan);
    if (!Number.isInteger(nilaiMaks) || nilaiMaks < 1) {
      return { error: "Maksimal percobaan harus berupa bilangan bulat minimal 1 atau dikosongkan." };
    }
    maksPercobaan = nilaiMaks;
  }

  const modeJadwal = (body.mode_jadwal as ModeJadwal) || "dadakan";
  if (!MODE_JADWAL_VALID.includes(modeJadwal)) {
    return { error: "Mode jadwal tidak valid." };
  }

  const jadwalMulai =
    typeof body.jadwal_mulai === "string" && body.jadwal_mulai.trim()
      ? new Date(body.jadwal_mulai).toISOString()
      : null;
  const jadwalSelesai =
    typeof body.jadwal_selesai === "string" && body.jadwal_selesai.trim()
      ? new Date(body.jadwal_selesai).toISOString()
      : null;

  if (modeJadwal === "terjadwal") {
    if (!jadwalMulai || !jadwalSelesai) {
      return { error: "Jadwal mulai dan jadwal selesai wajib diisi untuk mode terjadwal." };
    }
    if (new Date(jadwalSelesai) <= new Date(jadwalMulai)) {
      return { error: "Jadwal selesai harus lebih akhir daripada jadwal mulai." };
    }
  }

  const tampilkanPembahasan =
    (body.tampilkan_pembahasan as TampilkanPembahasan) || "setelah_ditutup";
  if (!PEMBAHASAN_VALID.includes(tampilkanPembahasan)) {
    return { error: "Pengaturan tampilkan pembahasan tidak valid." };
  }

  const aktifSertifikat =
    body.aktif_sertifikat !== undefined
      ? Boolean(body.aktif_sertifikat)
      : false;
  const aktifPesanPeserta =
    body.aktif_pesan_peserta !== undefined
      ? Boolean(body.aktif_pesan_peserta)
      : false;
  const promptPesanPeserta =
    typeof body.prompt_pesan_peserta === "string" &&
    body.prompt_pesan_peserta.trim()
      ? body.prompt_pesan_peserta.trim().slice(0, 300)
      : null;

  const status = (body.status as StatusUjian) || "draf";
  if (!STATUS_VALID.includes(status)) {
    return { error: "Status ujian tidak valid." };
  }

  const kelasId =
    typeof body.kelas_id === "string" && body.kelas_id.trim()
      ? body.kelas_id.trim()
      : null;

  return {
    data: {
      judul,
      deskripsi,
      petunjuk,
      jumlah_soal_tampil: jumlahSoalTampil,
      timer_aktif: timerAktif,
      durasi_menit: durasiMenit,
      nilai_kelulusan: nilaiKelulusan,
      acak_soal: acakSoal,
      acak_pilihan: acakPilihan,
      maks_percobaan: maksPercobaan,
      mode_jadwal: modeJadwal,
      jadwal_mulai: jadwalMulai,
      jadwal_selesai: jadwalSelesai,
      tampilkan_pembahasan: tampilkanPembahasan,
      batas_pelanggaran: batasPelanggaran,
      aktif_sertifikat: aktifSertifikat,
      aktif_pesan_peserta: aktifPesanPeserta,
      prompt_pesan_peserta: promptPesanPeserta,
      kelas_id: kelasId,
      status,
    },
  };
}

/**
 * GET: Mengambil daftar ujian atau detail satu ujian berdasarkan ?id=...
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
    const id = searchParams.get("id")?.trim();

    if (id) {
      const { data: ujian, error } = await adminDb
        .from("ujian")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      if (!ujian) {
        return NextResponse.json({ error: "Ujian tidak ditemukan." }, { status: 404 });
      }

      const [{ count }, { data: relasiRows }] = await Promise.all([
        adminDb
          .from("soal")
          .select("*", { count: "exact", head: true })
          .eq("ujian_id", id)
          .eq("dihapus", false),
        adminDb
          .from("ujian_materi")
          .select("materi_id, wajib, gerbang, jeda_ulang_menit, materi:materi_id(judul)")
          .eq("ujian_id", id),
      ]);

      const ujianMateri = (relasiRows || []).map((r: Record<string, unknown>) => {
        const m = Array.isArray(r.materi) ? r.materi[0] : r.materi;
        return {
          materi_id: String(r.materi_id),
          judul_materi: (m as { judul?: string } | null)?.judul || undefined,
          wajib: Boolean(r.wajib),
          gerbang: Boolean(r.gerbang),
          jeda_ulang_menit: Number(r.jeda_ulang_menit ?? 30),
        };
      });

      return NextResponse.json({
        sukses: true,
        ujian: { ...ujian, jumlah_soal: count ?? 0, ujian_materi: ujianMateri },
      });
    }

    const [{ data: daftarUjian, error }, { data: daftarSoal }, { data: semuaRelasi }] =
      await Promise.all([
        adminDb
          .from("ujian")
          .select("*")
          .order("created_at", { ascending: false }),
        adminDb.from("soal").select("ujian_id").eq("dihapus", false),
        adminDb
          .from("ujian_materi")
          .select("ujian_id, materi_id, wajib, gerbang, jeda_ulang_menit, materi:materi_id(judul)"),
      ]);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const hitungPerUjian: Record<string, number> = {};
    for (const s of daftarSoal || []) {
      hitungPerUjian[s.ujian_id] = (hitungPerUjian[s.ujian_id] || 0) + 1;
    }

    const petaRelasiUjian: Record<
      string,
      Array<{
        materi_id: string;
        judul_materi?: string;
        wajib: boolean;
        gerbang: boolean;
        jeda_ulang_menit: number;
      }>
    > = {};
    for (const r of (semuaRelasi || []) as Array<Record<string, unknown>>) {
      const uid = String(r.ujian_id);
      const m = Array.isArray(r.materi) ? r.materi[0] : r.materi;
      if (!petaRelasiUjian[uid]) petaRelasiUjian[uid] = [];
      petaRelasiUjian[uid].push({
        materi_id: String(r.materi_id),
        judul_materi: (m as { judul?: string } | null)?.judul || undefined,
        wajib: Boolean(r.wajib),
        gerbang: Boolean(r.gerbang),
        jeda_ulang_menit: Number(r.jeda_ulang_menit ?? 30),
      });
    }

    // Ambil nama pembuat & pengedit dalam 1 batch query
    const daftarIdProfil = Array.from(
      new Set(
        (daftarUjian || [])
          .flatMap((u) => [u.dibuat_oleh, u.diubah_oleh])
          .filter((val): val is string => Boolean(val))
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

    const hasil = (daftarUjian || []).map((u) => ({
      ...u,
      jumlah_soal: hitungPerUjian[u.id] || 0,
      ujian_materi: petaRelasiUjian[u.id] || [],
      nama_pembuat: u.dibuat_oleh ? (petaNama[u.dibuat_oleh] ?? null) : null,
      nama_pengedit:
        u.diubah_oleh && u.diubah_oleh !== u.dibuat_oleh
          ? (petaNama[u.diubah_oleh] ?? null)
          : null,
    }));

    return NextResponse.json({ sukses: true, ujian: hasil });
  } catch (err: unknown) {
    const pesan = err instanceof Error ? err.message : "Terjadi kesalahan internal.";
    return NextResponse.json({ error: pesan }, { status: 500 });
  }
}

/**
 * POST: Membuat ujian baru di tabel public.ujian.
 */
export async function POST(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || !apakahStaf(sesi.profil.peran)) {
      return NextResponse.json(
        { error: "Akses ditolak. Hanya Admin dan Editor Soal yang diizinkan." },
        { status: 403 }
      );
    }

    const body = (await request.json()) as Record<string, unknown>;
    const validasi = validasiPayloadUjian(body);
    if ("error" in validasi) {
      return NextResponse.json({ error: validasi.error }, { status: 400 });
    }

    const adminDb = buatKlienSupabaseAdmin();
    // Guardrail: ujian baru selalu punya 0 soal, tidak boleh langsung terbit (otomatis draf)
    const statusAwal: StatusUjian =
      validasi.data.status === "terbit" ? "draf" : validasi.data.status;

    const { data, error } = await adminDb
      .from("ujian")
      .insert({
        ...validasi.data,
        status: statusAwal,
        dibuat_oleh: sesi.user.id,
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // A3: Sinkronkan tautan materi saat membuat ujian baru; hapus ujian bila insert tautan gagal agar tidak yatim
    if (Array.isArray(body.ujian_materi) && body.ujian_materi.length > 0) {
      const hasilTaut = await sinkronTautanMateri(
        adminDb,
        data.id,
        validasi.data.kelas_id,
        body.ujian_materi
      );
      if (hasilTaut.error) {
        await adminDb.from("ujian").delete().eq("id", data.id);
        return NextResponse.json({ error: hasilTaut.error }, { status: 400 });
      }
    }

    return NextResponse.json(
      {
        sukses: true,
        pesan: "Ujian baru berhasil dibuat.",
        ujian: { ...data, jumlah_soal: 0 },
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    const pesan = err instanceof Error ? err.message : "Terjadi kesalahan internal.";
    return NextResponse.json({ error: pesan }, { status: 500 });
  }
}

/**
 * PATCH: Memperbarui pengaturan ujian yang sudah ada.
 */
export async function PATCH(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || !apakahStaf(sesi.profil.peran)) {
      return NextResponse.json(
        { error: "Akses ditolak. Hanya Admin dan Editor Soal yang diizinkan." },
        { status: 403 }
      );
    }

    const body = (await request.json()) as Record<string, unknown>;
    const id = typeof body.id === "string" ? body.id.trim() : "";
    if (!id) {
      return NextResponse.json({ error: "ID ujian wajib disertakan." }, { status: 400 });
    }

    const adminDb = buatKlienSupabaseAdmin();

    // A1: Fast-path ubah status cepat (hanya { id, status }) agar kelas_id, sertifikat, pesan peserta & tautan materi TIDAK terhapus
    const kunciBody = Object.keys(body);
    const hanyaUbahStatus =
      kunciBody.every((k) => k === "id" || k === "status") &&
      typeof body.status === "string";

    if (hanyaUbahStatus) {
      const statusBaru = body.status as StatusUjian;
      if (!STATUS_VALID.includes(statusBaru)) {
        return NextResponse.json({ error: "Status ujian tidak valid." }, { status: 400 });
      }

      const { data: ujianSebelum } = await adminDb
        .from("ujian")
        .select("*")
        .eq("id", id)
        .maybeSingle();

      if (!ujianSebelum) {
        return NextResponse.json({ error: "Ujian tidak ditemukan." }, { status: 404 });
      }

      if (statusBaru === "terbit") {
        const { count, error: errHitung } = await adminDb
          .from("soal")
          .select("id", { count: "exact", head: true })
          .eq("ujian_id", id)
          .eq("dihapus", false)
          .eq("status", "aktif");
        if (errHitung) {
          return NextResponse.json({ error: errHitung.message }, { status: 500 });
        }
        if (!count || count < 1) {
          return NextResponse.json(
            {
              error:
                "Ujian tidak dapat diterbitkan karena belum memiliki soal aktif. Tambahkan minimal 1 soal terlebih dahulu.",
            },
            { status: 400 }
          );
        }
      }

      const { data: updated, error: errUpd } = await adminDb
        .from("ujian")
        .update({
          status: statusBaru,
          diubah_oleh: sesi.user.id,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .select("*")
        .single();

      if (errUpd) {
        return NextResponse.json({ error: errUpd.message }, { status: 500 });
      }

      if (ujianSebelum.status !== "terbit" && statusBaru === "terbit") {
        await kirimPushTerbitUjian(adminDb, updated);
      }

      if (
        ujianSebelum.status !== "ditutup" &&
        ujianSebelum.status !== "arsip" &&
        (statusBaru === "ditutup" || statusBaru === "arsip") &&
        updated.tampilkan_pembahasan === "setelah_ditutup"
      ) {
        try {
          await kirimNotifPembahasanUjian(id);
        } catch {
          // Abaikan
        }
      }

      return NextResponse.json({
        sukses: true,
        pesan: "Status ujian berhasil diperbarui.",
        ujian: updated,
      });
    }

    const validasi = validasiPayloadUjian(body);
    if ("error" in validasi) {
      return NextResponse.json({ error: validasi.error }, { status: 400 });
    }

    // Ambil status & jadwal sebelumnya untuk deteksi transisi Draf/Tutup -> Terbit atau reset jadwal mulai
    const { data: ujianSebelum } = await adminDb
      .from("ujian")
      .select("status, jadwal_mulai")
      .eq("id", id)
      .maybeSingle();

    // Guardrail: ujian dengan 0 soal aktif tidak boleh diterbitkan
    if (validasi.data.status === "terbit") {
      const { count, error: errHitung } = await adminDb
        .from("soal")
        .select("id", { count: "exact", head: true })
        .eq("ujian_id", id)
        .eq("dihapus", false)
        .eq("status", "aktif");

      if (errHitung) {
        return NextResponse.json({ error: errHitung.message }, { status: 500 });
      }

      if (!count || count < 1) {
        return NextResponse.json(
          {
            error:
              "Ujian tidak dapat diterbitkan karena belum memiliki soal aktif. Tambahkan minimal 1 soal terlebih dahulu.",
          },
          { status: 400 }
        );
      }
    }

    const jadwalBerubahKeMasaDepan =
      validasi.data.mode_jadwal === "terjadwal" &&
      validasi.data.jadwal_mulai &&
      ujianSebelum?.jadwal_mulai !== validasi.data.jadwal_mulai &&
      new Date(validasi.data.jadwal_mulai) > new Date();

    const { data, error } = await adminDb
      .from("ujian")
      .update({
        ...validasi.data,
        ...(jadwalBerubahKeMasaDepan
          ? { notif_sebelum_mulai_terkirim: false }
          : {}),
        diubah_oleh: sesi.user.id,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Sinkronkan tautan ujian_materi jika disertakan
    if (Array.isArray(body.ujian_materi)) {
      const hasilTaut = await sinkronTautanMateri(
        adminDb,
        id,
        validasi.data.kelas_id,
        body.ujian_materi
      );
      if (hasilTaut.error) {
        return NextResponse.json({ error: hasilTaut.error }, { status: 400 });
      }
    }

    // Otomatis kirim push notifikasi saat status berubah menjadi "terbit"
    if (
      ujianSebelum?.status !== "terbit" &&
      validasi.data.status === "terbit"
    ) {
      await kirimPushTerbitUjian(adminDb, data);
    }

    // Otomatis kirim push notifikasi pembahasan terbuka saat ujian ditutup
    if (
      ujianSebelum?.status !== "ditutup" &&
      ujianSebelum?.status !== "arsip" &&
      (validasi.data.status === "ditutup" || validasi.data.status === "arsip") &&
      validasi.data.tampilkan_pembahasan === "setelah_ditutup"
    ) {
      try {
        await kirimNotifPembahasanUjian(id);
      } catch {
        // Kegagalan push tidak membatalkan penutupan ujian
      }
    }

    return NextResponse.json({
      sukses: true,
      pesan: "Pengaturan ujian berhasil diperbarui.",
      ujian: data,
    });
  } catch (err: unknown) {
    const pesan = err instanceof Error ? err.message : "Terjadi kesalahan internal.";
    return NextResponse.json({ error: pesan }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  return PATCH(request);
}

/**
 * DELETE: Menghapus ujian berdasarkan ?id=...
 */
export async function DELETE(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || !apakahStaf(sesi.profil.peran)) {
      return NextResponse.json(
        { error: "Akses ditolak. Hanya Admin dan Editor Soal yang diizinkan." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id")?.trim();
    if (!id) {
      return NextResponse.json({ error: "ID ujian wajib disertakan." }, { status: 400 });
    }

    const adminDb = buatKlienSupabaseAdmin();
    const { error } = await adminDb.from("ujian").delete().eq("id", id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      sukses: true,
      pesan: "Ujian berhasil dihapus.",
    });
  } catch (err: unknown) {
    const pesan = err instanceof Error ? err.message : "Terjadi kesalahan internal.";
    return NextResponse.json({ error: pesan }, { status: 500 });
  }
}