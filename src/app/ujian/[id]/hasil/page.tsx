import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Award,
  CheckCircle2,
  XCircle,
  Clock,
  ShieldAlert,
  BookOpen,
  ArrowLeft,
  RotateCcw,
  HelpCircle,
  Check,
  X,
  FileCheck2,
} from "lucide-react";
import AppShellPeserta from "@/components/AppShellPeserta";
import GerbangHasilPesan, {
  type ItemPesanPesertaRingkas,
} from "@/components/GerbangHasilPesan";
import CountdownPembahasan from "@/components/CountdownPembahasan";
import Velaris from "@/components/ui/velaris";
import { wajibLogin } from "@/lib/auth";
import { cekAksesKelas, formatDurasiDetik } from "@/lib/akses-kelas";
import { clampDetikRemedial } from "@/lib/jalur-belajar";
import { ambilPengaturanSitus } from "@/lib/pengaturan";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import { lengkapiNamaPembalas } from "@/lib/pesan";
import { dapatkanInfoGrade } from "@/lib/grade";
import { buatNamaFileSertifikat } from "@/lib/sertifikat";
import { parseDaftarJawaban } from "@/lib/jawaban";
import type {
  ArahTeks,
  JawabanPeserta,
  PercobaanUjian,
  Soal,
  Ujian,
  UrutanSoalItem,
} from "@/types/database";

export const dynamic = "force-dynamic";

function formatDurasi(detik: number | null): string {
  if (!detik || detik <= 0) return "0 detik";
  const jam = Math.floor(detik / 3600);
  const mnt = Math.floor((detik % 3600) / 60);
  const dtk = detik % 60;
  if (jam > 0) return `${jam} jam ${mnt} menit ${dtk} detik`;
  if (mnt > 0) return `${mnt} menit ${dtk} detik`;
  return `${dtk} detik`;
}

export default async function HasilUjianPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ percobaan_id?: string; baru?: string }>;
}) {
  const adminDb = buatKlienSupabaseAdmin();
  const [{ id }, sp, { profil }, pengaturan] = await Promise.all([
    params,
    searchParams,
    wajibLogin({ wajibProfilLengkap: true }),
    ambilPengaturanSitus(),
  ]);

  const percobaanIdDiminta = sp.percobaan_id?.trim() || "";
  const adalahBaruKumpul = sp.baru === "1";

  // 1. Ambil data ujian & percobaan (hormati ?percobaan_id= jika ada) secara paralel
  const queryPercobaan = percobaanIdDiminta
    ? adminDb
        .from("percobaan_ujian")
        .select("*")
        .eq("id", percobaanIdDiminta)
        .eq("peserta_id", profil.id)
        .eq("ujian_id", id)
        .neq("status", "berlangsung")
        .maybeSingle()
    : adminDb
        .from("percobaan_ujian")
        .select("*")
        .eq("peserta_id", profil.id)
        .eq("ujian_id", id)
        .neq("status", "berlangsung")
        .order("waktu_selesai", { ascending: false })
        .limit(1)
        .maybeSingle();

  const [
    { data: ujianData, error: errUjian },
    { data: percobaanData, error: errPercobaan },
    { count: hitungPercobaan },
  ] = await Promise.all([
    adminDb.from("ujian").select("*").eq("id", id).maybeSingle(),
    queryPercobaan,
    adminDb
      .from("percobaan_ujian")
      .select("*", { count: "exact", head: true })
      .eq("peserta_id", profil.id)
      .eq("ujian_id", id)
      .neq("status", "dianulir"),
  ]);

  if (errUjian || !ujianData) {
    notFound();
  }
  const ujian = ujianData as Ujian;

  if (errPercobaan || !percobaanData) {
    return (
      <AppShellPeserta
        namaSitus={pengaturan.nama_situs}
        logoUrl={pengaturan.logo_url}
        namaPengguna={profil.nama_lengkap}
        peran={profil.peran}
      >
        <div className="max-w-xl mx-auto py-12 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400">
            <BookOpen className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Belum Ada Hasil Ujian
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Anda belum menyelesaikan sesi ujian ini atau belum ada data penilaian.
          </p>
          <Link href={`/ujian/${ujian.id}/persiapan`} className="tombol-utama inline-flex">
            Mulai Ujian
          </Link>
        </div>
      </AppShellPeserta>
    );
  }

  const percobaan = percobaanData as PercobaanUjian;

  // 3. Cek apakah pembahasan boleh ditampilkan (isolasi anggota dikeluarkan dari Kelas tertutup)
  let punyaAksesKelas = true;
  if (ujian.kelas_id) {
    const akses = await cekAksesKelas(
      adminDb,
      ujian.kelas_id,
      profil.id,
      profil.peran
    );
    punyaAksesKelas = akses.diizinkan;
  }

  const sudahLewatJadwalSelesai =
    Boolean(ujian.jadwal_selesai) &&
    new Date() >= new Date(ujian.jadwal_selesai as string);

  const bolehTampilPembahasan =
    punyaAksesKelas &&
    (ujian.tampilkan_pembahasan === "langsung" ||
      (ujian.tampilkan_pembahasan === "setelah_ditutup" &&
        (ujian.status === "ditutup" ||
          ujian.status === "arsip" ||
          sudahLewatJadwalSelesai)));

  // 4. Jika pembahasan boleh tampil, ambil data soal dan jawaban peserta
  let daftarReview: Array<{
    nomor: number;
    soal: Soal;
    jawabanDipilih: string | null;
    benar: boolean;
    pemetaan: Array<{ label: "A" | "B" | "C" | "D"; asal: "A" | "B" | "C" | "D" }>;
  }> = [];

  const mapDurasiMateri: Record<string, number | null> = {};
  if (bolehTampilPembahasan) {
    const urutan = percobaan.urutan_soal_json as UrutanSoalItem[];
    const daftarId = urutan.map((u) => u.soal_id);

    const [{ data: soalList }, { data: jawabanList }] = await Promise.all([
      adminDb.from("soal").select("*").in("id", daftarId),
      adminDb
        .from("jawaban_peserta")
        .select("*")
        .eq("percobaan_id", percobaan.id),
    ]);

    const materiIdsRemedial = Array.from(
      new Set(
        (soalList || [])
          .map((s) => (s as Soal).materi_id)
          .filter((mid): mid is string => Boolean(mid))
      )
    );
    if (materiIdsRemedial.length > 0) {
      const { data: materiDurasiRows } = await adminDb
        .from("materi")
        .select("id, durasi_detik")
        .in("id", materiIdsRemedial);
      for (const mr of materiDurasiRows || []) {
        mapDurasiMateri[mr.id] = mr.durasi_detik ?? null;
      }
    }

    const mapSoal: Record<string, Soal> = {};
    for (const s of soalList || []) {
      mapSoal[s.id] = s as Soal;
    }

    const mapJawaban: Record<string, JawabanPeserta> = {};
    for (const j of jawabanList || []) {
      mapJawaban[j.soal_id] = j as JawabanPeserta;
    }

    daftarReview = urutan.map((item, idx) => {
      const s = mapSoal[item.soal_id];
      const j = mapJawaban[item.soal_id];
      return {
        nomor: idx + 1,
        soal: s,
        jawabanDipilih: j?.jawaban_dipilih || null,
        benar: Boolean(j?.benar),
        pemetaan: item.pemetaan_pilihan,
      };
    });
  }

  // 5. Cek batas maksimal percobaan tersisa (hitungPercobaan sudah diambil paralel di atas)
  const bolehUlang =
    ujian.maks_percobaan === null ||
    ujian.maks_percobaan === 0 ||
    (hitungPercobaan ?? 0) < ujian.maks_percobaan;

  const nilaiKelulusan = ujian.nilai_kelulusan ?? 70;
  const adalahLulus = percobaan.lulus;
  const bolehSertifikat = adalahLulus && Boolean(ujian.aktif_sertifikat);
  const infoGrade = dapatkanInfoGrade(percobaan.grade);

  // 6. Ambil pesan peserta yang sudah pernah dikirim untuk percobaan ini (graceful jika migrasi belum dijalankan)
  let daftarPesanAwal: ItemPesanPesertaRingkas[] = [];
  try {
    const { data: pesanRows } = await adminDb
      .from("pesan_peserta")
      .select(
        "id, kategori, isi, anonim, status_baca, balasan, dibalas_oleh, dibalas_pada, created_at"
      )
      .eq("percobaan_id", percobaan.id)
      .eq("peserta_id", profil.id)
      .order("created_at", { ascending: true });
    if (Array.isArray(pesanRows)) {
      daftarPesanAwal = (await lengkapiNamaPembalas(
        adminDb,
        pesanRows
      )) as ItemPesanPesertaRingkas[];
    }
  } catch {
    daftarPesanAwal = [];
  }

  const tampilkanGerbangAwal =
    adalahBaruKumpul &&
    Boolean(ujian.aktif_pesan_peserta) &&
    !Boolean(percobaan.pesan_dilewati) &&
    daftarPesanAwal.length === 0 &&
    percobaan.status !== "dianulir" &&
    percobaan.status !== "auto_submit_pelanggaran";

  return (
    <AppShellPeserta
      namaSitus={pengaturan.nama_situs}
      namaPengguna={profil.nama_lengkap}
      peran={profil.peran}
    >
      <GerbangHasilPesan
        percobaanId={percobaan.id}
        judulUjian={ujian.judul}
        aktifPesanPeserta={Boolean(ujian.aktif_pesan_peserta)}
        promptPesanPeserta={ujian.prompt_pesan_peserta}
        tampilkanGerbangAwal={tampilkanGerbangAwal}
        daftarPesanAwal={daftarPesanAwal}
      >
      <div className="space-y-4 sm:space-y-6">
        <Link
          href="/ujian"
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Katalog Ulangan</span>
        </Link>

        {/* Kartu Skor Utama */}
        <div className="glass-card rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200/80 dark:border-white/[0.08]">
          {adalahLulus ? (
            <Velaris className="rounded-t-2xl sm:rounded-t-3xl bg-aurora-lulus p-5 sm:p-8 text-center text-white">
              <div className="relative z-10 space-y-2.5">
                <div className="inline-flex items-center gap-2 rounded-full bg-white/20 px-3.5 py-1 text-[11px] sm:text-xs font-bold uppercase tracking-wider backdrop-blur-md border border-white/25 shadow-xs">
                  <CheckCircle2 className="h-3.5 w-3.5 text-white shrink-0" />
                  <span>Selamat, Anda Lulus!</span>
                </div>

                <h1 className="text-3xl font-black sm:text-5xl tracking-tight tabular-nums drop-shadow-xs">
                  Nilai: {percobaan.nilai}
                </h1>

                {infoGrade.grade && (
                  <div className="inline-flex items-center gap-2 rounded-xl bg-white/20 px-3.5 py-1 backdrop-blur-md text-white border border-white/20 shadow-xs">
                    <span className="text-base sm:text-xl font-bold font-arabic-amiri">
                      {infoGrade.arab}
                    </span>
                    <span className="text-xs sm:text-sm font-semibold">
                      • {infoGrade.label} ({infoGrade.arti})
                    </span>
                  </div>
                )}

                <p className="text-xs sm:text-sm text-white/95 font-medium">
                  KKM {nilaiKelulusan} • {ujian.judul}
                </p>
              </div>
            </Velaris>
          ) : (
            <div className="relative overflow-hidden rounded-t-2xl sm:rounded-t-3xl p-5 sm:p-8 text-center text-white bg-aurora-gagal">
              {/* Lapisan Cahaya Aurora Animasi */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-16 -left-16 h-48 w-48 rounded-full bg-white/15 blur-3xl animate-pulse"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-16 -right-16 h-48 w-48 rounded-full bg-white/15 blur-3xl animate-pulse"
              />

              <div className="relative z-10 space-y-2.5">
                <div className="inline-flex items-center gap-2 rounded-full bg-white/20 px-3.5 py-1 text-[11px] sm:text-xs font-bold uppercase tracking-wider backdrop-blur-md border border-white/25 shadow-xs">
                  <XCircle className="h-3.5 w-3.5 text-white shrink-0" />
                  <span>Belum Lulus</span>
                </div>

                <h1 className="text-3xl font-black sm:text-5xl tracking-tight tabular-nums drop-shadow-xs">
                  Nilai: {percobaan.nilai}
                </h1>

                <p className="text-xs sm:text-sm text-white/90 font-medium">
                  KKM {nilaiKelulusan} • {ujian.judul}
                </p>
              </div>
            </div>
          )}

          {/* Rincian Metrik Kompak */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3.5 p-3.5 sm:p-5 bg-white/60 dark:bg-transparent border-b border-slate-200/80 dark:border-white/[0.08]">
            <div className="rounded-xl sm:rounded-2xl bg-slate-50/90 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.08] p-3 text-center">
              <p className="text-[10px] sm:text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Benar
              </p>
              <p className="mt-1 text-lg sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                {percobaan.jumlah_benar} / {percobaan.total_soal}
              </p>
            </div>

            <div className="rounded-xl sm:rounded-2xl bg-slate-50/90 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.08] p-3 text-center">
              <p className="text-[10px] sm:text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Salah / Kosong
              </p>
              <p className="mt-1 text-lg sm:text-2xl font-black text-rose-600 dark:text-rose-400 tabular-nums">
                {percobaan.total_soal - percobaan.jumlah_benar}
              </p>
            </div>

            <div className="rounded-xl sm:rounded-2xl bg-slate-50/90 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.08] p-3 text-center">
              <p className="text-[10px] sm:text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Durasi
              </p>
              <p className="mt-1 text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                {formatDurasi(percobaan.durasi_detik)}
              </p>
            </div>

            <div className="rounded-xl sm:rounded-2xl bg-slate-50/90 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.08] p-3 text-center">
              <p className="text-[10px] sm:text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Pelanggaran
              </p>
              <p
                className={`mt-1 text-sm sm:text-base font-bold ${percobaan.jumlah_pelanggaran > 0
                    ? "text-[#ea580c] dark:text-orange-400"
                    : "text-emerald-600 dark:text-emerald-400"
                  }`}
              >
                {percobaan.jumlah_pelanggaran} Kali
              </p>
            </div>
          </div>

          {/* Tombol Aksi Rapi & Sejajar */}
          <div className="rounded-b-2xl sm:rounded-b-3xl p-3.5 sm:p-5 bg-slate-50/60 dark:bg-white/[0.02] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <Link
              href="/ujian"
              className="w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.06] px-4 py-2 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Daftar Ujian</span>
            </Link>

            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto">
              {bolehSertifikat && (
                <a
                  href={`/api/sertifikat/unduh?percobaan_id=${percobaan.id}&format=pdf`}
                  download={buatNamaFileSertifikat(
                    profil.nama_lengkap || "Peserta",
                    ujian.judul,
                    "pdf"
                  )}
                  className={`${!(bolehUlang && ujian.status === "terbit") ? "col-span-2" : ""
                    } min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-md shadow-emerald-600/25 hover:bg-emerald-500 transition-all active:scale-[0.98]`}
                >
                  <Award className="h-4 w-4 shrink-0" />
                  <span>Unduh Sertifikat</span>
                </a>
              )}
              {bolehUlang && ujian.status === "terbit" && (
                <Link
                  href={`/ujian/${ujian.id}/persiapan`}
                  className={`${!bolehSertifikat ? "col-span-2" : ""
                    } min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-md shadow-blue-600/25 hover:bg-blue-500 transition-all active:scale-[0.98]`}
                >
                  <RotateCcw className="h-4 w-4 shrink-0" />
                  <span>Ulangi Ujian</span>
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Pembahasan Soal */}
        {bolehTampilPembahasan ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Pembahasan Soal & Kunci Jawaban
              </h2>
            </div>

            <div className="space-y-4">
              {daftarReview.map((item) => {
                if (!item.soal) return null;
                const soal = item.soal;
                const mapAsal = {
                  A: soal.pilihan_a_html,
                  B: soal.pilihan_b_html,
                  C: soal.pilihan_c_html,
                  D: soal.pilihan_d_html,
                };

                return (
                  <div
                    key={soal.id}
                    className={`glass-card rounded-3xl p-5 sm:p-7 space-y-4 shadow-md border-2 ${item.benar
                        ? "border-emerald-400/80 dark:border-emerald-800/80"
                        : "border-rose-400/80 dark:border-rose-800/80"
                      }`}
                  >
                    <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-slate-800 pb-2.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                          Nomor #{item.nomor}
                        </span>
                        {parseDaftarJawaban(soal.kunci_jawaban).length > 1 && (
                          <span className="rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/60 px-2 py-0.5 text-[10px] font-bold text-blue-700 dark:text-blue-300">
                            Multi-Jawaban ({parseDaftarJawaban(soal.kunci_jawaban).length} benar)
                          </span>
                        )}
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${item.benar
                            ? "bg-emerald-50 dark:bg-emerald-950/60 text-[#16a34a] dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60"
                            : "bg-rose-50 dark:bg-rose-950/60 text-[#dc2626] dark:text-rose-400 border border-rose-200 dark:border-rose-800/60"
                          }`}
                      >
                        {item.benar ? (
                          <>
                            <Check className="h-3.5 w-3.5" /> Benar
                          </>
                        ) : (
                          <>
                            <X className="h-3.5 w-3.5" /> Salah
                          </>
                        )}
                      </span>
                    </div>

                    <div
                      dir={soal.pertanyaan_dir}
                      className={`konten-soal text-base sm:text-lg leading-relaxed text-slate-900 dark:text-white ${soal.pertanyaan_dir === "rtl" ? "font-[Amiri] text-xl" : ""
                        }`}
                      dangerouslySetInnerHTML={{ __html: soal.pertanyaan_html }}
                    />

                    {/* Review Pilihan */}
                    <div className="space-y-2 pt-1">
                      {(() => {
                        const daftarDipilih = parseDaftarJawaban(
                          item.jawabanDipilih
                        );
                        const daftarKunci = parseDaftarJawaban(
                          soal.kunci_jawaban
                        );
                        const adalahMulti = daftarKunci.length > 1;

                        return item.pemetaan.map((p) => {
                          const dipilih = daftarDipilih.includes(p.label);
                          const adalahKunci = daftarKunci.includes(p.asal);

                          return (
                            <div
                              key={p.label}
                              className={`flex items-start gap-3 rounded-2xl border p-3.5 text-sm transition-all ${
                                adalahKunci
                                  ? "border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40 text-slate-900 dark:text-white ring-1 ring-emerald-500/30"
                                  : dipilih
                                  ? "border-rose-500 bg-rose-50/80 dark:bg-rose-950/40 text-slate-900 dark:text-white ring-1 ring-rose-500/30"
                                  : "border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-slate-900/70 text-slate-800 dark:text-slate-200"
                              }`}
                            >
                              <span
                                className={`flex-shrink-0 flex h-6 w-6 items-center justify-center ${
                                  adalahMulti ? "rounded-md" : "rounded-full"
                                } text-xs font-bold ${
                                  adalahKunci
                                    ? "bg-[#16a34a] text-white"
                                    : dipilih
                                    ? "bg-[#dc2626] text-white"
                                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                                }`}
                              >
                                {p.label}
                              </span>

                              <div
                                className="flex-1 min-w-0"
                                dangerouslySetInnerHTML={{
                                  __html:
                                    mapAsal[p.asal] ||
                                    `<span class="text-slate-400">Pilihan ${p.label}</span>`,
                                }}
                              />

                              {adalahKunci && dipilih && (
                                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex-shrink-0">
                                  Kunci &amp; Jawaban Anda
                                </span>
                              )}
                              {adalahKunci && !dipilih && (
                                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex-shrink-0">
                                  Kunci Jawaban
                                </span>
                              )}
                              {!adalahKunci && dipilih && (
                                <span className="text-xs font-bold text-rose-600 dark:text-rose-400 flex-shrink-0">
                                  Jawaban Anda
                                </span>
                              )}
                            </div>
                          );
                        });
                      })()}
                    </div>

                    {/* Pembahasan */}
                    {soal.pembahasan_html && (
                      <div className="rounded-2xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/40 p-4 text-sm text-slate-800 dark:text-slate-200 space-y-1.5">
                        <span className="font-bold text-blue-600 dark:text-blue-400">
                          Pembahasan:
                        </span>
                        <div
                          dir={soal.pembahasan_dir}
                          dangerouslySetInnerHTML={{
                            __html: soal.pembahasan_html,
                          }}
                        />
                      </div>
                    )}

                    {/* Tombol Remedial ke Menit Materi Terkait */}
                    {soal.materi_id && (
                      <div className="pt-1">
                        <Link
                          href={
                            soal.timestamp_detik != null
                              ? `/materi/${soal.materi_id}?t=${clampDetikRemedial(
                                  soal.timestamp_detik,
                                  mapDurasiMateri[soal.materi_id]
                                )}`
                              : `/materi/${soal.materi_id}`
                          }
                          className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 dark:border-indigo-800/70 bg-indigo-50/80 dark:bg-indigo-950/40 px-3.5 py-2 text-xs font-bold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors"
                        >
                          <BookOpen className="h-3.5 w-3.5" />
                          <span>
                            {soal.timestamp_detik != null
                              ? `Pelajari Ulang di Materi (${formatDurasiDetik(
                                  clampDetikRemedial(
                                    soal.timestamp_detik,
                                    mapDurasiMateri[soal.materi_id]
                                  )
                                )})`
                              : "Pelajari Ulang di Materi"}
                          </span>
                        </Link>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : ujian.tampilkan_pembahasan === "setelah_ditutup" ? (
          <CountdownPembahasan targetIso={ujian.jadwal_selesai} />
        ) : (
          <div className="glass-card rounded-3xl p-6 sm:p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Pembahasan untuk ujian ini dinonaktifkan.
          </div>
        )}
      </div>
      </GerbangHasilPesan>
    </AppShellPeserta>
  );
}
