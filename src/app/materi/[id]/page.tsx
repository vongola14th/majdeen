import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BookMarked, Lock } from "lucide-react";
import AppShellPeserta from "@/components/AppShellPeserta";
import PemutarMateriInteraktif from "@/components/materi/PemutarMateriInteraktif";
import { wajibLogin } from "@/lib/auth";
import {
  apakahStaf,
  cekAksesKelas,
  muatJalurBelajarKelas,
} from "@/lib/akses-kelas";
import { clampDetikRemedial } from "@/lib/jalur-belajar";
import { ambilPengaturanSitus } from "@/lib/pengaturan";
import { lengkapiNamaPembalas } from "@/lib/pesan";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import type { CatatanMateri, Materi, ProgresMateri } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function DetailMateriPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ t?: string }>;
}) {
  const [{ id }, sp, { profil }, pengaturan] = await Promise.all([
    params,
    searchParams,
    wajibLogin({ wajibProfilLengkap: true }),
    ambilPengaturanSitus(),
  ]);

  const adminDb = buatKlienSupabaseAdmin();
  const staf = apakahStaf(profil.peran);

  const { data: materiRaw } = await adminDb
    .from("materi")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!materiRaw) {
    notFound();
  }
  const materi = materiRaw as Materi;

  if (!staf && materi.status !== "terbit") {
    notFound();
  }

  const aksesKelas = await cekAksesKelas(
    adminDb,
    materi.kelas_id,
    profil.id,
    profil.peran
  );

  if (!aksesKelas.diizinkan || !aksesKelas.kelas) {
    return (
      <AppShellPeserta
        namaSitus={pengaturan.nama_situs}
        logoUrl={pengaturan.logo_url}
        namaPengguna={profil.nama_lengkap}
        peran={profil.peran}
        tanyaUstadzAktif={Boolean(pengaturan.tanya_ustadz_aktif)}
        minigameJuz30Aktif={Boolean(pengaturan.aktif_minigame_juz30)}
      >
        <div className="max-w-lg mx-auto py-10">
          <div className="glass-card rounded-3xl p-8 text-center space-y-5 border border-amber-200/80 dark:border-amber-800/60">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
              <Lock className="h-8 w-8" />
            </div>
            <div className="space-y-2">
              <h1 className="text-xl font-black text-slate-900 dark:text-white">
                Materi Khusus Anggota Kelas
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Anda perlu bergabung ke Kelas Privat ini terlebih dahulu untuk
                mengakses rekaman materi.
              </p>
            </div>
            <Link
              href="/materi"
              className="inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow-md hover:bg-blue-500"
            >
              <BookMarked className="h-4 w-4" />
              <span>Buka Katalog Materi</span>
            </Link>
          </div>
        </div>
      </AppShellPeserta>
    );
  }

  const [jalur, { data: progresRaw }, { data: catatanRaw }, { data: relasiUjianRaw }, { data: pertanyaanRaw }] =
    await Promise.all([
      muatJalurBelajarKelas(
        adminDb,
        aksesKelas.kelas.id,
        aksesKelas.kelas.mode_alur,
        profil.id,
        profil.peran
      ),
      adminDb
        .from("progres_materi")
        .select("*")
        .eq("materi_id", materi.id)
        .eq("peserta_id", profil.id)
        .maybeSingle(),
      adminDb
        .from("catatan_materi")
        .select("*")
        .eq("materi_id", materi.id)
        .eq("peserta_id", profil.id)
        .order("detik", { ascending: true, nullsFirst: false })
        .order("created_at", { ascending: true }),
      adminDb
        .from("ujian_materi")
        .select(
          "ujian_id, wajib, gerbang, jeda_ulang_menit, ujian!inner(id, judul, status, nilai_kelulusan, jumlah_soal_tampil, durasi_menit, timer_aktif)"
        )
        .eq("materi_id", materi.id),
      adminDb
        .from("pesan_peserta")
        .select(
          "id, isi, anonim, status_baca, balasan, dibalas_oleh, dibalas_pada, timestamp_detik, created_at"
        )
        .eq("peserta_id", profil.id)
        .eq("sumber", "tanya_ustadz")
        .eq("materi_id", materi.id)
        .order("created_at", { ascending: false })
        .limit(30),
    ]);

  const pertanyaanAwal = await lengkapiNamaPembalas(adminDb, pertanyaanRaw || []);

  const statusSaatIni = jalur.peta[materi.id];
  if (!staf && statusSaatIni && !statusSaatIni.terbuka) {
    return (
      <AppShellPeserta
        namaSitus={pengaturan.nama_situs}
        logoUrl={pengaturan.logo_url}
        namaPengguna={profil.nama_lengkap}
        peran={profil.peran}
        tanyaUstadzAktif={Boolean(pengaturan.tanya_ustadz_aktif)}
        minigameJuz30Aktif={Boolean(pengaturan.aktif_minigame_juz30)}
      >
        <div className="max-w-lg mx-auto py-10">
          <div className="glass-card rounded-3xl p-8 text-center space-y-5 border border-amber-200/80 dark:border-amber-800/60">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
              <Lock className="h-8 w-8" />
            </div>
            <div className="space-y-2">
              <h1 className="text-xl font-black text-slate-900 dark:text-white">
                Materi Masih Terkunci
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {statusSaatIni.alasan_kunci === "belum_rilis" && materi.jadwal_rilis
                  ? `Materi ini dijadwalkan rilis pada ${new Date(
                      materi.jadwal_rilis
                    ).toLocaleString("id-ID")}.`
                  : statusSaatIni.alasan_kunci === "gerbang_sebelumnya_belum_lulus"
                  ? `Anda perlu lulus ujian gerbang "${
                      statusSaatIni.ujian_penghambat_judul ||
                      statusSaatIni.materi_penghambat_judul
                    }" terlebih dahulu.`
                  : `Selesaikan menyimak materi "${statusSaatIni.materi_penghambat_judul}" terlebih dahulu untuk membuka materi ini.`}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {statusSaatIni.ujian_penghambat_id ? (
                <Link
                  href={`/ujian/${statusSaatIni.ujian_penghambat_id}/persiapan`}
                  className="inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow-md hover:bg-blue-500"
                >
                  Kerjakan Ujian Gerbang
                </Link>
              ) : statusSaatIni.materi_penghambat_id ? (
                <Link
                  href={`/materi/${statusSaatIni.materi_penghambat_id}`}
                  className="inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow-md hover:bg-blue-500"
                >
                  Buka Materi Sebelumnya
                </Link>
              ) : null}
              <Link
                href="/materi"
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm font-bold text-slate-700 dark:text-slate-200"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Kembali ke Katalog</span>
              </Link>
            </div>
          </div>
        </div>
      </AppShellPeserta>
    );
  }

  // Cari materi berikutnya dalam kelas yang sama
  const idxSekarang = jalur.daftar.findIndex((d) => d.materi_id === materi.id);
  const nextStatus =
    idxSekarang >= 0 && idxSekarang < jalur.daftar.length - 1
      ? jalur.daftar[idxSekarang + 1]
      : null;

  const relasiFiltered = (relasiUjianRaw || []).filter((r: Record<string, unknown>) => {
    const u = Array.isArray(r.ujian) ? r.ujian[0] : r.ujian;
    return (u as { status?: string } | null)?.status === "terbit";
  });

  const ujianIdsTerhubung = relasiFiltered
    .map((r: Record<string, unknown>) => {
      const u = Array.isArray(r.ujian) ? r.ujian[0] : r.ujian;
      return (u as { id?: string } | null)?.id;
    })
    .filter((uid): uid is string => Boolean(uid));

  const hitungSoalUjian: Record<string, number> = {};
  if (ujianIdsTerhubung.length > 0) {
    const { data: soalAktifRows } = await adminDb
      .from("soal")
      .select("ujian_id")
      .in("ujian_id", ujianIdsTerhubung)
      .eq("dihapus", false)
      .eq("status", "aktif");
    for (const s of soalAktifRows || []) {
      hitungSoalUjian[s.ujian_id] = (hitungSoalUjian[s.ujian_id] || 0) + 1;
    }
  }

  const ujianTerhubung = relasiFiltered.map((r: Record<string, unknown>) => {
    const u = Array.isArray(r.ujian) ? r.ujian[0] : r.ujian;
    const uObj = (u || {}) as {
      id: string;
      judul: string;
      status: string;
      nilai_kelulusan: number;
      jumlah_soal_tampil: number;
      durasi_menit: number;
      timer_aktif: boolean;
    };
    const jumlahAktif = hitungSoalUjian[uObj.id] ?? 0;
    const soalTampilEfektif =
      jumlahAktif > 0
        ? Math.min(uObj.jumlah_soal_tampil, jumlahAktif)
        : uObj.jumlah_soal_tampil;
    return {
      ujian_id: uObj.id,
      judul: uObj.judul,
      status: uObj.status,
      nilai_kelulusan: uObj.nilai_kelulusan,
      jumlah_soal_tampil: soalTampilEfektif,
      durasi_menit: uObj.durasi_menit,
      timer_aktif: uObj.timer_aktif,
      wajib: Boolean(r.wajib),
      gerbang: Boolean(r.gerbang),
      jeda_ulang_menit: Number(r.jeda_ulang_menit ?? 30),
      lulus:
        Boolean(r.gerbang) && statusSaatIni?.gerbang?.ujian_id === uObj.id
          ? statusSaatIni.gerbang.lulus
          : false,
      sisa_jeda_detik:
        Boolean(r.gerbang) && statusSaatIni?.gerbang?.ujian_id === uObj.id
          ? statusSaatIni.gerbang.sisa_jeda_detik
          : 0,
    };
  });

  const detikRemedial =
    sp.t !== undefined ? clampDetikRemedial(Number(sp.t), materi.durasi_detik) : null;

  return (
    <AppShellPeserta
      namaSitus={pengaturan.nama_situs}
      logoUrl={pengaturan.logo_url}
      namaPengguna={profil.nama_lengkap}
      peran={profil.peran}
      tanyaUstadzAktif={Boolean(pengaturan.tanya_ustadz_aktif)}
      sembunyikanTanyaMelayang={Boolean(materi.tanya_ustadz_aktif)}
      minigameJuz30Aktif={Boolean(pengaturan.aktif_minigame_juz30)}
    >
      <PemutarMateriInteraktif
        materi={materi}
        kelas={{
          id: aksesKelas.kelas.id,
          judul: aksesKelas.kelas.judul,
          mode_alur: aksesKelas.kelas.mode_alur,
          cek_hadir_menit: aksesKelas.kelas.cek_hadir_menit,
        }}
        progresAwal={(progresRaw as ProgresMateri | null) ?? null}
        catatanAwal={(catatanRaw || []) as CatatanMateri[]}
        pertanyaanAwal={pertanyaanAwal}
        ujianTerhubung={ujianTerhubung}
        materiBerikutnyaId={nextStatus?.materi_id ?? null}
        materiBerikutnyaTerbukaAwal={nextStatus?.terbuka ?? true}
        materiBerikutnyaAlasanKunci={nextStatus?.alasan_kunci ?? null}
        detikRemedialAwal={detikRemedial}
        adalahStaf={staf}
      />
    </AppShellPeserta>
  );
}
