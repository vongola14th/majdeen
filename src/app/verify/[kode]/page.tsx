import Link from "next/link";
import {
  ShieldCheck,
  ShieldX,
  Award,
  CheckCircle2,
  Calendar,
  BookOpen,
  Download,
  ExternalLink,
  ArrowLeft,
  Building2,
  GraduationCap,
} from "lucide-react";
import SakelarTema from "@/components/SakelarTema";
import KreditArkana from "@/components/KreditArkana";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { ambilPengaturanSitus } from "@/lib/pengaturan";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import type { Sertifikat } from "@/types/database";

export const dynamic = "force-dynamic";

function formatTanggalIndo(isoString: string): string {
  if (!isoString) return "—";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default async function HalamanVerifikasiSertifikat({
  params,
}: {
  params: Promise<{ kode: string }>;
}) {
  const { kode } = await params;
  const kodeBersih = decodeURIComponent(kode).trim();

  const sesi = await dapatkanPenggunaSaatIni();
  const pengaturan = await ambilPengaturanSitus();

  const adminDb = buatKlienSupabaseAdmin();

  // Query sertifikat berdasarkan kode_verifikasi
  const { data: sertifikatData, error } = await adminDb
    .from("sertifikat")
    .select("*")
    .ilike("kode_verifikasi", kodeBersih)
    .maybeSingle();

  const sertifikat = sertifikatData as Sertifikat | null;
  const data = sertifikat?.snapshot_data_json;
  const adalahValid = Boolean(sertifikat && sertifikat.status === "valid");

  return (
    <div className="min-h-dvh bg-[#f8fafc] dark:bg-[#090d16] text-slate-900 dark:text-slate-100 transition-colors duration-200">
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0d121f]/95 backdrop-blur-xl px-4 py-3 shadow-xs">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-700 to-blue-500 text-white shadow-sm">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <span className="text-sm font-black tracking-tight text-slate-900 dark:text-white block">
                {pengaturan.nama_situs}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 block -mt-0.5">
                Verifikasi Kredensial Resmi
              </span>
            </div>
          </Link>

          <SakelarTema ringkas />
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 sm:py-12 space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Kembali ke Beranda</span>
          </Link>
        </div>

        {adalahValid && data ? (
          /* ================================================================ *
           *  SERTIFIKAT SAH & TERVERIFIKASI                                  *
           * ================================================================ */
          <div className="glass-card rounded-3xl overflow-hidden shadow-2xl border-2 border-emerald-400/80 dark:border-emerald-800/80">
            {/* Header Status Valid */}
            <div className="bg-gradient-to-br from-emerald-600 to-green-700 p-6 sm:p-10 text-center text-white space-y-2">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-md shadow-inner">
                <ShieldCheck className="h-10 w-10 text-white" />
              </div>

              <span className="inline-block rounded-full bg-white/20 px-4 py-1 text-xs font-bold uppercase tracking-wider backdrop-blur-md">
                Dokumen Resmi Terverifikasi
              </span>

              <h1 className="text-2xl sm:text-4xl font-black">
                Sertifikat Sah & Terdaftar
              </h1>

              <p className="text-sm text-white/90 font-mono tracking-wider">
                ID Seri: {sertifikat.kode_verifikasi}
              </p>
            </div>

            {/* Rincian Verifikasi Publik (Privasi Terjamin: Tanpa Email & HP) */}
            <div className="p-6 sm:p-8 space-y-6 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-4 space-y-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Penerima Sertifikat
                  </span>
                  <p className="text-lg font-bold text-slate-900 dark:text-white">
                    {data.nama_peserta}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-4 space-y-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Nilai Kelulusan
                  </span>
                  <p className="text-lg font-black text-emerald-600 dark:text-emerald-400">
                    Skor: {data.nilai} / 100
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-4 space-y-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Mata Ujian / Pelatihan
                  </span>
                  <p className="text-base font-bold text-slate-900 dark:text-white">
                    {data.judul_ujian}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-4 space-y-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Tanggal Kelulusan
                  </span>
                  <p className="text-base font-bold text-slate-900 dark:text-white">
                    {formatTanggalIndo(data.tanggal_lulus)}
                  </p>
                </div>
              </div>

              {/* Lembaga Penyelenggara */}
              <div className="rounded-2xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/40 p-4 flex items-center justify-between text-xs sm:text-sm">
                <div className="flex items-center gap-2.5">
                  <Building2 className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Diterbitkan Oleh:</span>{" "}
                    <strong className="text-slate-900 dark:text-white font-bold">
                      {data.penyelenggara || pengaturan.nama_situs}
                    </strong>
                  </div>
                </div>

                <span className="inline-flex items-center gap-1 font-bold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                  Terotentikasi
                </span>
              </div>

              {/* Aksi Unduh Sertifikat Asli */}
              {sertifikat.percobaan_id && (
                <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                  <a
                    href={`/api/sertifikat/unduh?percobaan_id=${sertifikat.percobaan_id}&format=pdf`}
                    target="_blank"
                    rel="noreferrer"
                    className="tombol-utama w-full sm:w-auto !min-h-[48px] !px-8 text-center shadow-md"
                  >
                    <Download className="h-5 w-5" />
                    <span>Unduh Dokumen PDF Resmi</span>
                  </a>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* ================================================================ *
           *  SERTIFIKAT TIDAK DITEMUKAN / DIBATALKAN                          *
           * ================================================================ */
          <div className="glass-card rounded-3xl overflow-hidden shadow-2xl border-2 border-rose-300 dark:border-rose-900/60 text-center p-8 sm:p-12 space-y-5">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
              <ShieldX className="h-12 w-12" />
            </div>

            <div className="space-y-1">
              <span className="inline-block rounded-full bg-rose-50 dark:bg-rose-950/60 px-3.5 py-1 text-xs font-bold text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60">
                Verifikasi Tidak Valid
              </span>
              <h1 className="text-2xl font-black text-slate-900 dark:text-white sm:text-3xl">
                Sertifikat Tidak Ditemukan
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto pt-1 leading-relaxed">
                Nomor seri <code className="bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded font-mono font-bold text-rose-600 dark:text-rose-400">{kodeBersih}</code> tidak terdaftar dalam sistem ArkanaCBT atau telah dibatalkan oleh lembaga penyelenggara.
              </p>
            </div>

            <div className="pt-4">
              <Link href="/" className="tombol-sekunder !min-h-[44px]">
                Kembali ke Beranda
              </Link>
            </div>
          </div>
        )}
      </main>
      <footer className="relative z-10 pb-8 text-center">
        <KreditArkana rataTengah />
      </footer>
    </div>
  );
}
