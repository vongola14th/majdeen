import { NextResponse, type NextRequest } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import { ambilPengaturanSitus } from "@/lib/pengaturan";
import { formatTemplateNotifikasi, kirimPushKeSemua } from "@/lib/push";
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

      const { count } = await adminDb
        .from("soal")
        .select("*", { count: "exact", head: true })
        .eq("ujian_id", id)
        .eq("dihapus", false);

      return NextResponse.json({
        sukses: true,
        ujian: { ...ujian, jumlah_soal: count ?? 0 },
      });
    }

    const { data: daftarUjian, error } = await adminDb
      .from("ujian")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Hitung jumlah soal aktif/draf (belum dihapus) per ujian
    const { data: daftarSoal } = await adminDb
      .from("soal")
      .select("ujian_id")
      .eq("dihapus", false);

    const hitungPerUjian: Record<string, number> = {};
    for (const s of daftarSoal || []) {
      hitungPerUjian[s.ujian_id] = (hitungPerUjian[s.ujian_id] || 0) + 1;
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

    const validasi = validasiPayloadUjian(body);
    if ("error" in validasi) {
      return NextResponse.json({ error: validasi.error }, { status: 400 });
    }

    const adminDb = buatKlienSupabaseAdmin();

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

    // Otomatis kirim push notifikasi saat status berubah menjadi "terbit"
    if (
      ujianSebelum?.status !== "terbit" &&
      validasi.data.status === "terbit"
    ) {
      try {
        const pengaturan = await ambilPengaturanSitus();
        if (pengaturan.notif_terbit_aktif !== false) {
          const durasiTeks = validasi.data.timer_aktif
            ? `${validasi.data.durasi_menit} Menit`
            : "Bebas Waktu";
          const adalahTerjadwalMasaDepan =
            validasi.data.mode_jadwal === "terjadwal" &&
            Boolean(validasi.data.jadwal_mulai) &&
            new Date(validasi.data.jadwal_mulai as string) > new Date();

          if (adalahTerjadwalMasaDepan && validasi.data.jadwal_mulai) {
            const waktuMulaiWib = new Intl.DateTimeFormat("id-ID", {
              timeZone: "Asia/Jakarta",
              day: "numeric",
              month: "short",
              hour: "2-digit",
              minute: "2-digit",
              hour12: false,
            }).format(new Date(validasi.data.jadwal_mulai));

            await kirimPushKeSemua({
              judul: "📅 Jadwal Ujian Baru",
              isi: `${validasi.data.judul} — Dimulai ${waktuMulaiWib} WIB (${validasi.data.jumlah_soal_tampil} soal • ${durasiTeks}).`,
              url: `/ujian/${id}`,
            });
          } else {
            const variabel = {
              judul: validasi.data.judul,
              jumlah: validasi.data.jumlah_soal_tampil,
              durasi: durasiTeks,
              kkm: validasi.data.nilai_kelulusan,
            };
            const judulNotif = formatTemplateNotifikasi(
              pengaturan.notif_terbit_judul || "📝 Ujian Baru Dibuka!",
              variabel
            );
            const isiNotif = formatTemplateNotifikasi(
              pengaturan.notif_terbit_isi ||
                "{judul} — {jumlah} soal • {durasi}. Sudah dibuka sekarang, yuk kerjakan!",
              variabel
            );
            await kirimPushKeSemua({
              judul: judulNotif,
              isi: isiNotif,
              url: `/ujian/${id}`,
            });
          }
        }
      } catch {
        // Kegagalan push notifikasi tidak membatalkan penerbitan ujian
      }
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