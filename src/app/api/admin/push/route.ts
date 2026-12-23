import { NextResponse, type NextRequest } from "next/server";
import { revalidateTag } from "next/cache";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import {
  ambilPengaturanSitusSegar,
  TAG_CACHE_PENGATURAN,
} from "@/lib/pengaturan";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import {
  apakahPushTerkonfigurasi,
  kirimPushKeSemua,
  kirimPushKeUserIds,
} from "@/lib/push";
import { ambilAtauBuatTokenCron } from "@/lib/notif-otomatis";

export const dynamic = "force-dynamic";

type TargetPush =
  | "semua"
  | "peserta"
  | "belum_mengerjakan"
  | "belum_lulus"
  | "anggota_kelas"
  | "belum_menyimak"
  | "tes_sendiri";

export async function GET() {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || sesi.profil.peran !== "admin") {
      return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
    }

    const adminDb = buatKlienSupabaseAdmin();

    const [
      { data: daftarSub, error: errSub },
      { data: daftarUjian },
      pengaturan,
      terkonfigurasi,
      cronToken,
    ] = await Promise.all([
      adminDb.from("push_subscriptions").select("id, user_id"),
      adminDb
        .from("ujian")
        .select("id, judul, status")
        .order("created_at", { ascending: false })
        .limit(100),
      ambilPengaturanSitusSegar(),
      apakahPushTerkonfigurasi(),
      ambilAtauBuatTokenCron().catch(() => ""),
    ]);

    let jumlahPeserta = 0;
    let jumlahStaf = 0;

    if (!errSub && daftarSub && daftarSub.length > 0) {
      const userIds = Array.from(
        new Set(
          daftarSub
            .map((s) => s.user_id)
            .filter((id): id is string => Boolean(id))
        )
      );
      if (userIds.length > 0) {
        const { data: profilRows } = await adminDb
          .from("profil")
          .select("id, peran")
          .in("id", userIds);

        const mapPeran: Record<string, string> = {};
        for (const p of profilRows || []) {
          mapPeran[p.id] = p.peran;
        }

        for (const s of daftarSub) {
          const peran = s.user_id ? mapPeran[s.user_id] : "peserta";
          if (peran === "admin" || peran === "editor_soal") {
            jumlahStaf += 1;
          } else {
            jumlahPeserta += 1;
          }
        }
      }
    }

    const totalPerangkat = errSub ? 0 : daftarSub?.length || 0;

    return NextResponse.json({
      sukses: true,
      terkonfigurasi,
      tabel_siap: !errSub,
      jumlah_perangkat: totalPerangkat,
      statistik_perangkat: {
        total: totalPerangkat,
        peserta: jumlahPeserta,
        staf: jumlahStaf,
      },
      daftar_ujian: daftarUjian || [],
      pengaturan_otomatis: {
        notif_terbit_aktif: pengaturan.notif_terbit_aktif !== false,
        notif_terbit_judul:
          pengaturan.notif_terbit_judul || "📝 Ujian Baru: {judul}",
        notif_terbit_isi:
          pengaturan.notif_terbit_isi ||
          "{jumlah} soal • {durasi}. Sudah dibuka sekarang, yuk kerjakan sebelum terlambat!",
        notif_pengingat_aktif: pengaturan.notif_pengingat_aktif !== false,
        notif_pengingat_jam: Number(pengaturan.notif_pengingat_jam ?? 8),
        notif_pengingat_interval_hari: Number(
          pengaturan.notif_pengingat_interval_hari ?? 1
        ),
        notif_pengingat_maks_hari: Number(
          pengaturan.notif_pengingat_maks_hari ?? 0
        ),
        notif_pengingat_judul:
          pengaturan.notif_pengingat_judul || "⏰ Pengingat: {judul}",
        notif_pengingat_isi:
          pengaturan.notif_pengingat_isi ||
          "Anda belum mengerjakan ujian ini ({jumlah} soal). Yuk kerjakan sebelum ditutup!",
        notif_pembahasan_aktif: pengaturan.notif_pembahasan_aktif !== false,
        notif_pembahasan_judul:
          pengaturan.notif_pembahasan_judul || "📖 Pembahasan Dibuka: {judul}",
        notif_pembahasan_isi:
          pengaturan.notif_pembahasan_isi ||
          "Ujian telah ditutup. Cek nilai & pelajari pembahasan lengkapnya sekarang!",
        notif_sebelum_mulai_aktif:
          pengaturan.notif_sebelum_mulai_aktif !== false,
        notif_sebelum_mulai_menit: Number(
          pengaturan.notif_sebelum_mulai_menit ?? 5
        ),
        cron_terakhir_ping: pengaturan.cron_terakhir_ping || null,
        cron_token: cronToken || "",
      },
    });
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
        { error: "Akses ditolak. Hanya admin yang dapat mengirim notifikasi." },
        { status: 403 }
      );
    }

    if (!(await apakahPushTerkonfigurasi())) {
      return NextResponse.json(
        {
          error:
            "Kunci VAPID belum dikonfigurasi di environment server maupun database.",
        },
        { status: 400 }
      );
    }

    const body = (await request.json()) as {
      judul?: string;
      isi?: string;
      url?: string;
      image?: string;
      target?: TargetPush;
      ujian_id?: string;
      kelas_id?: string;
      materi_id?: string;
    };

    const judul = body.judul?.trim() || "";
    const isi = body.isi?.trim() || "";
    const url = body.url?.trim() || "/ujian";
    const image = body.image?.trim() || undefined;
    const target: TargetPush = body.target || "semua";
    const ujianId = body.ujian_id?.trim() || "";
    const kelasId = body.kelas_id?.trim() || "";
    const materiId = body.materi_id?.trim() || "";

    if (!judul || !isi) {
      return NextResponse.json(
        { error: "Judul dan isi pesan notifikasi wajib diisi." },
        { status: 400 }
      );
    }

    if (image && !image.startsWith("https://") && !image.startsWith("/")) {
      return NextResponse.json(
        { error: "URL gambar notifikasi harus diawali https:// atau /." },
        { status: 400 }
      );
    }

    const adminDb = buatKlienSupabaseAdmin();

    // 1. Broadcast ke semua perangkat
    if (target === "semua") {
      const hasil = await kirimPushKeSemua({ judul, isi, url, image });
      return NextResponse.json({
        sukses: true,
        pesan: `Notifikasi dikirim ke ${hasil.terkirim} perangkat (dari ${hasil.total} terdaftar).`,
        ...hasil,
      });
    }

    // 2. Tes kirim ke perangkat Admin sendiri
    if (target === "tes_sendiri") {
      const hasil = await kirimPushKeUserIds({
        userIds: [sesi.user.id],
        judul,
        isi,
        url,
        image,
      });
      if (hasil.total === 0) {
        return NextResponse.json(
          {
            error:
              "Perangkat Anda belum mengaktifkan notifikasi. Klik ikon lonceng di pojok kanan atas terlebih dahulu.",
          },
          { status: 400 }
        );
      }
      return NextResponse.json({
        sukses: true,
        pesan: `Tes notifikasi terkirim ke ${hasil.terkirim} perangkat Anda.`,
        ...hasil,
      });
    }

    // Ambil daftar semua peserta
    const { data: semuaPeserta } = await adminDb
      .from("profil")
      .select("id")
      .eq("peran", "peserta");
    const daftarIdPeserta = (semuaPeserta || []).map((p) => p.id);

    // 3. Khusus Peserta
    if (target === "peserta") {
      const hasil = await kirimPushKeUserIds({
        userIds: daftarIdPeserta,
        judul,
        isi,
        url,
        image,
      });
      return NextResponse.json({
        sukses: true,
        pesan: `Notifikasi dikirim ke ${hasil.terkirim} perangkat peserta (dari ${hasil.total} terdaftar).`,
        ...hasil,
      });
    }

    // 3B. Target anggota kelas tertentu
    if (target === "anggota_kelas") {
      if (!kelasId) {
        return NextResponse.json(
          { error: "Pilih kelas terlebih dahulu." },
          { status: 400 }
        );
      }
      const { data: kelasInfo } = await adminDb
        .from("kelas")
        .select("id, mode_akses")
        .eq("id", kelasId)
        .maybeSingle();
      if (!kelasInfo) {
        return NextResponse.json({ error: "Kelas tidak ditemukan." }, { status: 404 });
      }
      let targetIds = daftarIdPeserta;
      if (kelasInfo.mode_akses === "tertutup") {
        const { data: anggota } = await adminDb
          .from("anggota_kelas")
          .select("peserta_id")
          .eq("kelas_id", kelasId);
        targetIds = (anggota || []).map((a) => a.peserta_id);
      }
      if (targetIds.length === 0) {
        return NextResponse.json(
          { error: "Belum ada anggota peserta di kelas tersebut." },
          { status: 400 }
        );
      }
      const hasil = await kirimPushKeUserIds({
        userIds: targetIds,
        judul,
        isi,
        url: url || "/materi",
        image,
      });
      return NextResponse.json({
        sukses: true,
        pesan: `Notifikasi dikirim ke ${hasil.terkirim} perangkat anggota kelas.`,
        ...hasil,
      });
    }

    // 3C. Target peserta yang belum menyimak satu materi tertentu
    if (target === "belum_menyimak") {
      if (!materiId) {
        return NextResponse.json(
          { error: "Pilih materi terlebih dahulu." },
          { status: 400 }
        );
      }
      const { data: materiInfo } = await adminDb
        .from("materi")
        .select("id, kelas_id, kelas!inner(mode_akses)")
        .eq("id", materiId)
        .maybeSingle();
      if (!materiInfo) {
        return NextResponse.json({ error: "Materi tidak ditemukan." }, { status: 404 });
      }
      const kelasObj = Array.isArray(materiInfo.kelas)
        ? materiInfo.kelas[0]
        : materiInfo.kelas;
      let kandidatIds = daftarIdPeserta;
      if ((kelasObj as { mode_akses?: string } | null)?.mode_akses === "tertutup") {
        const { data: anggota } = await adminDb
          .from("anggota_kelas")
          .select("peserta_id")
          .eq("kelas_id", materiInfo.kelas_id);
        kandidatIds = (anggota || []).map((a) => a.peserta_id);
      }
      const { data: sudahSimakRows } = await adminDb
        .from("progres_materi")
        .select("peserta_id")
        .eq("materi_id", materiId)
        .eq("selesai", true);
      const sudahSet = new Set((sudahSimakRows || []).map((r) => r.peserta_id));
      const belumIds = kandidatIds.filter((id) => !sudahSet.has(id));
      if (belumIds.length === 0) {
        return NextResponse.json(
          { error: "Semua peserta target sudah menyelesaikan materi ini." },
          { status: 400 }
        );
      }
      const hasil = await kirimPushKeUserIds({
        userIds: belumIds,
        judul,
        isi,
        url: url || `/materi/${materiId}`,
        image,
      });
      return NextResponse.json({
        sukses: true,
        pesan: `Notifikasi dikirim ke ${hasil.terkirim} perangkat peserta yang belum menyimak.`,
        ...hasil,
      });
    }

    // 4 & 5. Target berbasis ujian tertentu (isolasi Kelas tertutup!)
    if (!ujianId) {
      return NextResponse.json(
        { error: "Pilih ujian terlebih dahulu untuk target pengiriman ini." },
        { status: 400 }
      );
    }

    const { data: infoUjianTarget } = await adminDb
      .from("ujian")
      .select("id, kelas_id")
      .eq("id", ujianId)
      .maybeSingle();

    let kandidatPesertaUjian = daftarIdPeserta;
    if (infoUjianTarget?.kelas_id) {
      const { data: kelasUjian } = await adminDb
        .from("kelas")
        .select("mode_akses")
        .eq("id", infoUjianTarget.kelas_id)
        .maybeSingle();
      if (kelasUjian?.mode_akses === "tertutup") {
        const { data: anggota } = await adminDb
          .from("anggota_kelas")
          .select("peserta_id")
          .eq("kelas_id", infoUjianTarget.kelas_id);
        kandidatPesertaUjian = (anggota || []).map((a) => a.peserta_id);
      }
    }

    const { data: daftarPercobaan } = await adminDb
      .from("percobaan_ujian")
      .select("peserta_id, lulus, status")
      .eq("ujian_id", ujianId)
      .neq("status", "dianulir");

    let targetUserIds: string[] = [];

    if (target === "belum_mengerjakan") {
      const sudahMengerjakan = new Set(
        (daftarPercobaan || []).map((p) => p.peserta_id)
      );
      targetUserIds = kandidatPesertaUjian.filter((id) => !sudahMengerjakan.has(id));
    } else if (target === "belum_lulus") {
      const sudahLulus = new Set(
        (daftarPercobaan || []).filter((p) => p.lulus).map((p) => p.peserta_id)
      );
      const kandidatSet = new Set(kandidatPesertaUjian);
      const pernahMengerjakan = new Set(
        (daftarPercobaan || []).map((p) => p.peserta_id)
      );
      targetUserIds = Array.from(pernahMengerjakan).filter(
        (id) => !sudahLulus.has(id) && kandidatSet.has(id)
      );
    }

    if (targetUserIds.length === 0) {
      return NextResponse.json(
        {
          error:
            target === "belum_mengerjakan"
              ? "Semua peserta sudah mengerjakan ujian tersebut."
              : "Tidak ada peserta yang berstatus belum lulus pada ujian tersebut.",
        },
        { status: 400 }
      );
    }

    const hasil = await kirimPushKeUserIds({
      userIds: targetUserIds,
      judul,
      isi,
      url,
      image,
    });

    return NextResponse.json({
      sukses: true,
      pesan: `Notifikasi dikirim ke ${hasil.terkirim} perangkat target (dari ${hasil.total} perangkat aktif pada segmen ini).`,
      ...hasil,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal mengirim push notifikasi.",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi || sesi.profil.peran !== "admin") {
      return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
    }

    const body = (await request.json()) as {
      notif_terbit_aktif?: boolean;
      notif_terbit_judul?: string;
      notif_terbit_isi?: string;
      notif_pengingat_aktif?: boolean;
      notif_pengingat_jam?: number;
      notif_pengingat_interval_hari?: number;
      notif_pengingat_maks_hari?: number;
      notif_pengingat_judul?: string;
      notif_pengingat_isi?: string;
      notif_pembahasan_aktif?: boolean;
      notif_pembahasan_judul?: string;
      notif_pembahasan_isi?: string;
      notif_sebelum_mulai_aktif?: boolean;
      notif_sebelum_mulai_menit?: number;
    };

    const jamKirim = Math.min(
      23,
      Math.max(0, Math.round(Number(body.notif_pengingat_jam ?? 8)))
    );
    const intervalHari = Math.min(
      30,
      Math.max(1, Math.round(Number(body.notif_pengingat_interval_hari ?? 1)))
    );
    const maksHari = Math.min(
      365,
      Math.max(0, Math.round(Number(body.notif_pengingat_maks_hari ?? 0)))
    );
    const menitSebelumMulai = Math.min(
      60,
      Math.max(1, Math.round(Number(body.notif_sebelum_mulai_menit ?? 5)))
    );

    const adminDb = buatKlienSupabaseAdmin();
    const { error } = await adminDb
      .from("pengaturan_situs")
      .update({
        notif_terbit_aktif: Boolean(body.notif_terbit_aktif),
        notif_terbit_judul:
          (body.notif_terbit_judul || "").trim() || "📝 Ujian Baru: {judul}",
        notif_terbit_isi:
          (body.notif_terbit_isi || "").trim() ||
          "{jumlah} soal • {durasi}. Sudah dibuka sekarang, yuk kerjakan sebelum terlambat!",
        notif_pengingat_aktif: body.notif_pengingat_aktif !== false,
        notif_pengingat_jam: jamKirim,
        notif_pengingat_interval_hari: intervalHari,
        notif_pengingat_maks_hari: maksHari,
        notif_pengingat_judul:
          (body.notif_pengingat_judul || "").trim() ||
          "⏰ Pengingat: {judul}",
        notif_pengingat_isi:
          (body.notif_pengingat_isi || "").trim() ||
          "Anda belum mengerjakan ujian ini ({jumlah} soal). Yuk kerjakan sebelum ditutup!",
        notif_pembahasan_aktif: body.notif_pembahasan_aktif !== false,
        notif_pembahasan_judul:
          (body.notif_pembahasan_judul || "").trim() ||
          "📖 Pembahasan Dibuka: {judul}",
        notif_pembahasan_isi:
          (body.notif_pembahasan_isi || "").trim() ||
          "Ujian telah ditutup. Cek nilai & pelajari pembahasan lengkapnya sekarang!",
        notif_sebelum_mulai_aktif: body.notif_sebelum_mulai_aktif !== false,
        notif_sebelum_mulai_menit: menitSebelumMulai,
        updated_at: new Date().toISOString(),
      })
      .eq("id", 1);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    revalidateTag(TAG_CACHE_PENGATURAN);

    return NextResponse.json({
      sukses: true,
      pesan: "Pengaturan notifikasi otomatis berhasil disimpan.",
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal menyimpan pengaturan notifikasi otomatis.",
      },
      { status: 500 }
    );
  }
}
