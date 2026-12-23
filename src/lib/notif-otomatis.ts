import crypto from "crypto";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import { ambilPengaturanSitusSegar } from "@/lib/pengaturan";
import {
  apakahPushTerkonfigurasi,
  formatTemplateNotifikasi,
  kirimPushKeUserIds,
} from "@/lib/push";

function ambilInfoWib(date: Date): { tanggal: string; jam: number } {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hour12: false,
  });
  const parts = formatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }
  const jamRaw = Number(map.hour || "0");
  return {
    tanggal: `${map.year}-${map.month}-${map.day}`,
    jam: jamRaw === 24 ? 0 : jamRaw,
  };
}

function selisihHariTanggalWib(tglA: string, tglB: string): number {
  const a = new Date(`${tglA}T00:00:00Z`).getTime();
  const b = new Date(`${tglB}T00:00:00Z`).getTime();
  return Math.round((b - a) / (24 * 60 * 60 * 1000));
}

function formatSisaWaktu(jadwalSelesai: string | null): string {
  if (!jadwalSelesai) return "sebelum ditutup";
  const sisaMs = new Date(jadwalSelesai).getTime() - Date.now();
  if (sisaMs <= 0) return "segera berakhir";
  const sisaJam = Math.floor(sisaMs / (60 * 60 * 1000));
  if (sisaJam >= 24) {
    const hari = Math.ceil(sisaJam / 24);
    return `${hari} hari lagi`;
  }
  if (sisaJam >= 1) {
    return `${sisaJam} jam lagi`;
  }
  const sisaMenit = Math.max(1, Math.ceil(sisaMs / (60 * 1000)));
  return `${sisaMenit} menit lagi`;
}

export async function kirimNotifPembahasanUjian(ujianId: string): Promise<{
  terkirim: number;
  total: number;
  dilewati?: boolean;
}> {
  if (!(await apakahPushTerkonfigurasi())) {
    return { terkirim: 0, total: 0, dilewati: true };
  }

  const adminDb = buatKlienSupabaseAdmin();
  const [pengaturan, { data: ujian }] = await Promise.all([
    ambilPengaturanSitusSegar(),
    adminDb
      .from("ujian")
      .select(
        "id, judul, nilai_kelulusan, tampilkan_pembahasan, notif_pembahasan_terkirim"
      )
      .eq("id", ujianId)
      .maybeSingle(),
  ]);

  if (
    !ujian ||
    ujian.tampilkan_pembahasan !== "setelah_ditutup" ||
    ujian.notif_pembahasan_terkirim
  ) {
    return { terkirim: 0, total: 0, dilewati: true };
  }

  if (pengaturan.notif_pembahasan_aktif === false) {
    return { terkirim: 0, total: 0, dilewati: true };
  }

  // Tandai terkirim terlebih dahulu agar tidak terjadi pengiriman ganda
  await adminDb
    .from("ujian")
    .update({ notif_pembahasan_terkirim: true })
    .eq("id", ujianId);

  const { data: percobaanRows } = await adminDb
    .from("percobaan_ujian")
    .select("peserta_id")
    .eq("ujian_id", ujianId)
    .neq("status", "dianulir");

  const pesertaIds = Array.from(
    new Set((percobaanRows || []).map((p) => p.peserta_id).filter(Boolean))
  );

  if (pesertaIds.length === 0) {
    return { terkirim: 0, total: 0 };
  }

  const variabel = {
    judul: ujian.judul,
    kkm: ujian.nilai_kelulusan ?? 70,
  };

  const judulNotif = formatTemplateNotifikasi(
    pengaturan.notif_pembahasan_judul || "📖 Pembahasan Dibuka: {judul}",
    variabel
  );
  const isiNotif = formatTemplateNotifikasi(
    pengaturan.notif_pembahasan_isi ||
      "Ujian telah ditutup. Cek nilai & pelajari pembahasan lengkapnya sekarang!",
    variabel
  );

  const hasil = await kirimPushKeUserIds({
    userIds: pesertaIds,
    judul: judulNotif,
    isi: isiNotif,
    url: `/ujian/${ujianId}/hasil`,
  });

  return {
    terkirim: hasil.terkirim,
    total: hasil.total,
  };
}

export async function ambilAtauBuatTokenCron(): Promise<string> {
  const adminDb = buatKlienSupabaseAdmin();
  try {
    const { data } = await adminDb
      .from("rahasia_sistem")
      .select("nilai")
      .eq("kunci", "cron_notif_token")
      .maybeSingle();
    const ada = (data as { nilai?: string | null } | null)?.nilai?.trim();
    if (ada) return ada;
  } catch {
    // Lanjut buat baru
  }

  const tokenBaru = crypto.randomBytes(16).toString("hex");
  await adminDb
    .from("rahasia_sistem")
    .upsert(
      {
        kunci: "cron_notif_token",
        nilai: tokenBaru,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "kunci" }
    );
  return tokenBaru;
}

export async function jalankanCronNotifikasiOtomatis(opsi?: {
  paksa?: boolean;
}): Promise<{
  waktu_wib: string;
  jam_wib: number;
  pengingat_dijalankan: boolean;
  alasan_skip_pengingat?: string;
  total_pengingat_terkirim: number;
  total_pembahasan_terkirim: number;
  total_sebelum_mulai_terkirim?: number;
  total_kegiatan_terkirim?: number;
  detail_ujian_pengingat: Array<{ id: string; judul: string; terkirim: number }>;
  detail_ujian_pembahasan: Array<{ id: string; judul: string; terkirim: number }>;
  detail_kegiatan_pengingat?: Array<{
    id: string;
    judul: string;
    hari_h: number;
    terkirim: number;
  }>;
}> {
  const sekarang = new Date();
  const { tanggal: hariIniWib, jam: jamWib } = ambilInfoWib(sekarang);
  const paksa = Boolean(opsi?.paksa);

  const detailPengingat: Array<{ id: string; judul: string; terkirim: number }> =
    [];
  const detailPembahasan: Array<{ id: string; judul: string; terkirim: number }> =
    [];

  let totalPengingatTerkirim = 0;
  let totalPembahasanTerkirim = 0;

  if (!(await apakahPushTerkonfigurasi())) {
    return {
      waktu_wib: hariIniWib,
      jam_wib: jamWib,
      pengingat_dijalankan: false,
      alasan_skip_pengingat: "VAPID belum dikonfigurasi.",
      total_pengingat_terkirim: 0,
      total_pembahasan_terkirim: 0,
      detail_ujian_pengingat: [],
      detail_ujian_pembahasan: [],
    };
  }

  const adminDb = buatKlienSupabaseAdmin();
  // Catat waktu ping cron terakhir agar admin bisa memantau status koneksi cron 5 menit
  await adminDb
    .from("pengaturan_situs")
    .update({ cron_terakhir_ping: sekarang.toISOString() })
    .eq("id", 1);

  const pengaturan = await ambilPengaturanSitusSegar();

  // 1B. Pengingat Ujian Terjadwal (N Menit Sebelum Mulai — cocok dengan cron 5 menit)
  let totalSebelumMulaiTerkirim = 0;
  if (pengaturan.notif_sebelum_mulai_aktif !== false) {
    try {
      const menitTarget = Math.min(
        60,
        Math.max(1, Number(pengaturan.notif_sebelum_mulai_menit ?? 5))
      );
      const batasMaksIso = new Date(
        sekarang.getTime() + (menitTarget + 2) * 60 * 1000
      ).toISOString();

      const { data: kandidatMulai } = await adminDb
        .from("ujian")
        .select("id, judul, durasi_menit, timer_aktif, jadwal_mulai, kelas_id")
        .eq("status", "terbit")
        .eq("mode_jadwal", "terjadwal")
        .eq("notif_sebelum_mulai_terkirim", false)
        .gt("jadwal_mulai", sekarang.toISOString())
        .lte("jadwal_mulai", batasMaksIso);

      if (kandidatMulai && kandidatMulai.length > 0) {
        const [{ data: semuaPesertaMulai }, { data: gerbangMulai }, { data: kelasInfoRows }] =
          await Promise.all([
            adminDb.from("profil").select("id").eq("peran", "peserta"),
            adminDb
              .from("ujian_materi")
              .select("ujian_id")
              .eq("gerbang", true)
              .in(
                "ujian_id",
                kandidatMulai.map((k) => k.id)
              ),
            adminDb.from("kelas").select("id, status, mode_akses"),
          ]);
        const idsPeserta = (semuaPesertaMulai || []).map((p) => p.id);
        const setGerbangMulai = new Set(
          (gerbangMulai || []).map((g: { ujian_id: string }) => g.ujian_id)
        );
        const mapKelas = new Map(
          (kelasInfoRows || []).map((k: { id: string; status: string; mode_akses: string }) => [
            k.id,
            k,
          ])
        );

        for (const u of kandidatMulai) {
          if (!u.jadwal_mulai) continue;
          if (setGerbangMulai.has(u.id)) {
            await adminDb
              .from("ujian")
              .update({ notif_sebelum_mulai_terkirim: true })
              .eq("id", u.id);
            continue;
          }
          let targetIds = idsPeserta;
          if (u.kelas_id) {
            const k = mapKelas.get(u.kelas_id);
            if (!k || k.status !== "terbit") continue;
            if (k.mode_akses === "tertutup") {
              const { data: anggota } = await adminDb
                .from("anggota_kelas")
                .select("peserta_id")
                .eq("kelas_id", u.kelas_id);
              targetIds = (anggota || []).map((a) => a.peserta_id);
            }
          }
          const sisaMenit = Math.max(
            1,
            Math.round(
              (new Date(u.jadwal_mulai).getTime() - sekarang.getTime()) / 60000
            )
          );
          const durasiTeks = u.timer_aktif
            ? `${u.durasi_menit} Menit`
            : "Bebas Waktu";

          const hasil =
            targetIds.length > 0
              ? await kirimPushKeUserIds({
                  userIds: targetIds,
                  judul:
                    sisaMenit <= 1
                      ? "⏰ Ujian Segera Dimulai!"
                      : `⏰ ${sisaMenit} Menit Lagi Ujian Dimulai!`,
                  isi: `${u.judul} — Segera bersiap (${durasiTeks}).`,
                  url: `/ujian/${u.id}`,
                })
              : { terkirim: 0 };

          await adminDb
            .from("ujian")
            .update({ notif_sebelum_mulai_terkirim: true })
            .eq("id", u.id);

          totalSebelumMulaiTerkirim += hasil.terkirim;
        }
      }
    } catch {
      // Abaikan jika kolom migrasi 0010 belum dijalankan
    }
  }

  // 1. Cek Ujian yang Pembahasannya Baru Terbuka ("setelah_ditutup")
  if (pengaturan.notif_pembahasan_aktif !== false) {
    const { data: kandidatPembahasan } = await adminDb
      .from("ujian")
      .select("id, judul, status, jadwal_selesai, notif_pembahasan_terkirim")
      .eq("tampilkan_pembahasan", "setelah_ditutup")
      .eq("notif_pembahasan_terkirim", false);

    for (const u of kandidatPembahasan || []) {
      const sudahTutupStatus = u.status === "ditutup" || u.status === "arsip";
      const sudahLewatJadwal =
        u.status === "terbit" &&
        Boolean(u.jadwal_selesai) &&
        new Date(u.jadwal_selesai) <= sekarang;

      if (sudahTutupStatus || sudahLewatJadwal) {
        const hasil = await kirimNotifPembahasanUjian(u.id);
        if (!hasil.dilewati) {
          totalPembahasanTerkirim += hasil.terkirim;
          detailPembahasan.push({
            id: u.id,
            judul: u.judul,
            terkirim: hasil.terkirim,
          });
        }
      }
    }
  }

  // 1C. Notifikasi Otomatis Rilis Materi Terjadwal + Pembersihan Rutin (log gabung >7 hari & file yatim materi-aset maks 50)
  try {
    if (pengaturan.notif_materi_aktif !== false) {
      const { data: materiBaruRilis } = await adminDb
        .from("materi")
        .select("id, judul, kelas_id, kelas!inner(id, judul, status, mode_akses)")
        .eq("status", "terbit")
        .eq("notif_rilis_terkirim", false)
        .not("jadwal_rilis", "is", null)
        .lte("jadwal_rilis", sekarang.toISOString())
        .limit(20);

      if (materiBaruRilis && materiBaruRilis.length > 0) {
        const { data: semuaPesertaMateri } = await adminDb
          .from("profil")
          .select("id")
          .eq("peran", "peserta");
        const semuaPesertaIds = (semuaPesertaMateri || []).map((p) => p.id);

        for (const m of materiBaruRilis) {
          const kRel = Array.isArray(m.kelas) ? m.kelas[0] : m.kelas;
          const kObj = kRel as { status?: string; mode_akses?: string } | null;
          if (!kObj || kObj.status !== "terbit") continue;

          let targetIds = semuaPesertaIds;
          if (kObj.mode_akses === "tertutup") {
            const { data: anggota } = await adminDb
              .from("anggota_kelas")
              .select("peserta_id")
              .eq("kelas_id", m.kelas_id);
            targetIds = (anggota || []).map((a) => a.peserta_id);
          }

          await adminDb
            .from("materi")
            .update({ notif_rilis_terkirim: true })
            .eq("id", m.id);

          if (targetIds.length > 0) {
            const varMateri = { judul: m.judul };
            await kirimPushKeUserIds({
              userIds: targetIds,
              judul: formatTemplateNotifikasi(
                pengaturan.notif_materi_judul || "🎬 Materi Baru: {judul}",
                varMateri
              ),
              isi: formatTemplateNotifikasi(
                pengaturan.notif_materi_isi ||
                  "Rekaman materi terbaru sudah tersedia. Yuk simak sekarang!",
                varMateri
              ),
              url: `/materi/${m.id}`,
            });
          }
        }
      }
    }

    // Hapus log_percobaan_gabung lebih lama dari 7 hari
    const batas7Hari = new Date(
      sekarang.getTime() - 7 * 24 * 60 * 60 * 1000
    ).toISOString();
    await adminDb
      .from("log_percobaan_gabung")
      .delete()
      .lt("created_at", batas7Hari);

    // Sapu bersih maksimal 50 file yatim (>24 jam) di bucket materi-aset
    const batas24JamMs = sekarang.getTime() - 24 * 60 * 60 * 1000;
    const { data: refMateri } = await adminDb
      .from("materi")
      .select("lampiran_pdf_path, audio_path");
    const dipakai = new Set<string>();
    for (const r of refMateri || []) {
      if (r.lampiran_pdf_path) dipakai.add(r.lampiran_pdf_path);
      if (r.audio_path) dipakai.add(r.audio_path);
    }

    const yatimHapus: string[] = [];
    for (const folder of ["pdf", "audio"]) {
      if (yatimHapus.length >= 50) break;
      const { data: files } = await adminDb.storage
        .from("materi-aset")
        .list(folder, { limit: 100 });
      for (const f of files || []) {
        if (yatimHapus.length >= 50) break;
        const fullPath = `${folder}/${f.name}`;
        const createdMs = f.created_at ? Date.parse(f.created_at) : 0;
        if (!dipakai.has(fullPath) && createdMs > 0 && createdMs < batas24JamMs) {
          yatimHapus.push(fullPath);
        }
      }
    }
    if (yatimHapus.length > 0) {
      await adminDb.storage.from("materi-aset").remove(yatimHapus);
    }
  } catch {
    // Abaikan jika migrasi 0014 belum dijalankan
  }

  // 2. Pengingat Harian untuk Peserta yang Belum Mengerjakan
  const aktif = pengaturan.notif_pengingat_aktif !== false;
  const jamTarget = Number(pengaturan.notif_pengingat_jam ?? 8);
  const intervalHari = Math.max(
    1,
    Number(pengaturan.notif_pengingat_interval_hari ?? 1)
  );
  const maksHari = Math.max(
    0,
    Number(pengaturan.notif_pengingat_maks_hari ?? 0)
  );

  if (!aktif) {
    return {
      waktu_wib: hariIniWib,
      jam_wib: jamWib,
      pengingat_dijalankan: false,
      alasan_skip_pengingat: "Pengingat otomatis sedang dinonaktifkan.",
      total_pengingat_terkirim: 0,
      total_pembahasan_terkirim: totalPembahasanTerkirim,
      detail_ujian_pengingat: [],
      detail_ujian_pembahasan: detailPembahasan,
    };
  }

  if (!paksa && jamWib !== jamTarget) {
    return {
      waktu_wib: hariIniWib,
      jam_wib: jamWib,
      pengingat_dijalankan: false,
      alasan_skip_pengingat: `Saat ini jam ${String(jamWib).padStart(
        2,
        "0"
      )}:00 WIB, jadwal kirim diatur jam ${String(jamTarget).padStart(
        2,
        "0"
      )}:00 WIB.`,
      total_pengingat_terkirim: 0,
      total_pembahasan_terkirim: totalPembahasanTerkirim,
      detail_ujian_pengingat: [],
      detail_ujian_pembahasan: detailPembahasan,
    };
  }

  const [{ data: daftarUjianTerbit }, { data: semuaPeserta }, { data: gerbangAll }, { data: semuaKelas }] =
    await Promise.all([
      adminDb
        .from("ujian")
        .select(
          "id, judul, kelas_id, jumlah_soal_tampil, durasi_menit, timer_aktif, nilai_kelulusan, jadwal_mulai, jadwal_selesai, terakhir_pengingat_pada, jumlah_pengingat_terkirim, created_at, updated_at"
        )
        .eq("status", "terbit"),
      adminDb.from("profil").select("id").eq("peran", "peserta"),
      adminDb.from("ujian_materi").select("ujian_id").eq("gerbang", true),
      adminDb.from("kelas").select("id, status, mode_akses"),
    ]);

  const daftarIdPeserta = (semuaPeserta || []).map((p) => p.id);
  const setGerbangAll = new Set(
    (gerbangAll || []).map((g: { ujian_id: string }) => g.ujian_id)
  );
  const mapKelasHarian = new Map(
    (semuaKelas || []).map((k: { id: string; status: string; mode_akses: string }) => [
      k.id,
      k,
    ])
  );

  // Batch query percobaan_ujian (anti-N+1) untuk semua ujian terbit sekaligus
  const ujianTerbitIds = (daftarUjianTerbit || []).map((u) => u.id);
  const mapSudahKerjakan = new Map<string, Set<string>>();
  if (ujianTerbitIds.length > 0) {
    const { data: batchPercobaan } = await adminDb
      .from("percobaan_ujian")
      .select("ujian_id, peserta_id")
      .in("ujian_id", ujianTerbitIds)
      .neq("status", "dianulir");
    for (const r of batchPercobaan || []) {
      let s = mapSudahKerjakan.get(r.ujian_id);
      if (!s) {
        s = new Set<string>();
        mapSudahKerjakan.set(r.ujian_id, s);
      }
      s.add(r.peserta_id);
    }
  }

  for (const u of daftarUjianTerbit || []) {
    if (setGerbangAll.has(u.id)) continue;
    if (u.jadwal_mulai && new Date(u.jadwal_mulai) > sekarang) continue;
    if (u.jadwal_selesai && new Date(u.jadwal_selesai) <= sekarang) continue;

    // Cek batas lama kemunculan (maksHari > 0)
    if (maksHari > 0) {
      const tanggalMulai = ambilInfoWib(
        new Date(u.jadwal_mulai || u.updated_at || u.created_at)
      ).tanggal;
      const umurHari = selisihHariTanggalWib(tanggalMulai, hariIniWib);
      if (umurHari >= maksHari) continue;
    }

    // Cek interval hari (agar tidak kirim lebih dari 1x per interval)
    if (!paksa && u.terakhir_pengingat_pada) {
      const tglTerakhir = ambilInfoWib(
        new Date(u.terakhir_pengingat_pada)
      ).tanggal;
      const jarakHari = selisihHariTanggalWib(tglTerakhir, hariIniWib);
      if (jarakHari < intervalHari) continue;
    }

    // Isolasi penerima untuk Kelas tertutup / non-terbit
    let kandidatIds = daftarIdPeserta;
    if (u.kelas_id) {
      const k = mapKelasHarian.get(u.kelas_id);
      if (!k || k.status !== "terbit") continue;
      if (k.mode_akses === "tertutup") {
        const { data: anggota } = await adminDb
          .from("anggota_kelas")
          .select("peserta_id")
          .eq("kelas_id", u.kelas_id);
        kandidatIds = (anggota || []).map((a) => a.peserta_id);
      }
    }

    const sudahSet = mapSudahKerjakan.get(u.id) || new Set<string>();
    const belumMengerjakanIds = kandidatIds.filter(
      (id) => !sudahSet.has(id)
    );

    if (belumMengerjakanIds.length === 0) continue;

    const variabel = {
      judul: u.judul,
      jumlah: u.jumlah_soal_tampil,
      durasi: u.timer_aktif ? `${u.durasi_menit} Menit` : "Bebas Waktu",
      kkm: u.nilai_kelulusan ?? 70,
      sisa_waktu: formatSisaWaktu(u.jadwal_selesai),
    };

    const judulNotif = formatTemplateNotifikasi(
      pengaturan.notif_pengingat_judul || "⏰ Pengingat: {judul}",
      variabel
    );
    const isiNotif = formatTemplateNotifikasi(
      pengaturan.notif_pengingat_isi ||
        "Anda belum mengerjakan ujian ini ({jumlah} soal). Yuk kerjakan sebelum ditutup!",
      variabel
    );

    const hasil = await kirimPushKeUserIds({
      userIds: belumMengerjakanIds,
      judul: judulNotif,
      isi: isiNotif,
      url: `/ujian/${u.id}`,
    });

    await adminDb
      .from("ujian")
      .update({
        terakhir_pengingat_pada: sekarang.toISOString(),
        jumlah_pengingat_terkirim: Number(u.jumlah_pengingat_terkirim || 0) + 1,
      })
      .eq("id", u.id);

    totalPengingatTerkirim += hasil.terkirim;
    detailPengingat.push({
      id: u.id,
      judul: u.judul,
      terkirim: hasil.terkirim,
    });
  }

  // 3. Pengingat Otomatis Pengumuman Kegiatan (H-n, maksimal 1x sehari per kegiatan)
  let totalKegiatanTerkirim = 0;
  const detailKegiatan: Array<{ id: string; judul: string; hari_h: number; terkirim: number }> = [];

  try {
    const { data: daftarKegiatan } = await adminDb
      .from("pengumuman")
      .select(
        "id, judul, isi_ringkas, gambar_url, waktu_kegiatan, lokasi_kegiatan, pengingat_hari_sebelum, terakhir_pengingat_tanggal"
      )
      .eq("aktif", true)
      .eq("tipe", "kegiatan")
      .eq("pengingat_aktif", true)
      .not("waktu_kegiatan", "is", null);

    for (const k of daftarKegiatan || []) {
      if (!k.waktu_kegiatan) continue;
      if (!paksa && k.terakhir_pengingat_tanggal === hariIniWib) continue;

      const infoKegiatanWib = ambilInfoWib(new Date(k.waktu_kegiatan));
      const selisihHari = selisihHariTanggalWib(hariIniWib, infoKegiatanWib.tanggal);
      const daftarHari = Array.isArray(k.pengingat_hari_sebelum)
        ? k.pengingat_hari_sebelum
        : [];

      if (selisihHari < 0 || (!paksa && !daftarHari.includes(selisihHari))) {
        continue;
      }

      const jamKegiatanWib = new Intl.DateTimeFormat("id-ID", {
        timeZone: "Asia/Jakarta",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(new Date(k.waktu_kegiatan));

      const judulNotif =
        selisihHari === 0
          ? `🔔 Hari Ini (${jamKegiatanWib} WIB): ${k.judul}`
          : selisihHari === 1
          ? `📅 Besok (${jamKegiatanWib} WIB): ${k.judul}`
          : `📅 ${selisihHari} Hari Lagi: ${k.judul}`;

      const infoLokasi = k.lokasi_kegiatan ? `${k.lokasi_kegiatan} • ` : "";
      const isiNotif = `${infoLokasi}${k.isi_ringkas || "Jangan lewatkan kegiatan ini!"}`.slice(
        0,
        220
      );

      const hasilKegiatan = await kirimPushKeUserIds({
        userIds: daftarIdPeserta,
        judul: judulNotif.slice(0, 100),
        isi: isiNotif,
        url: `/pengumuman/${k.id}`,
        ...(k.gambar_url ? { image: k.gambar_url } : {}),
      });

      await adminDb
        .from("pengumuman")
        .update({ terakhir_pengingat_tanggal: hariIniWib })
        .eq("id", k.id);

      totalKegiatanTerkirim += hasilKegiatan.terkirim;
      detailKegiatan.push({
        id: k.id,
        judul: k.judul,
        hari_h: selisihHari,
        terkirim: hasilKegiatan.terkirim,
      });
    }
  } catch {
    // Abaikan jika tabel pengumuman belum dimigrasi
  }

  return {
    waktu_wib: hariIniWib,
    jam_wib: jamWib,
    pengingat_dijalankan: true,
    total_pengingat_terkirim: totalPengingatTerkirim,
    total_pembahasan_terkirim: totalPembahasanTerkirim,
    total_sebelum_mulai_terkirim: totalSebelumMulaiTerkirim,
    total_kegiatan_terkirim: totalKegiatanTerkirim,
    detail_ujian_pengingat: detailPengingat,
    detail_ujian_pembahasan: detailPembahasan,
    detail_kegiatan_pengingat: detailKegiatan,
  };
}
