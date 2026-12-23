"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Clock,
  BookOpen,
  Award,
  ShieldAlert,
  Maximize2,
  AlertTriangle,
  PlayCircle,
  ArrowLeft,
  CheckCircle2,
} from "lucide-react";
import Link from "next/link";
import type { Ujian } from "@/types/database";

function formatHitungMundur(totalDetik: number): string {
  const aman = Math.max(0, Math.floor(totalDetik));
  const hari = Math.floor(aman / 86400);
  const jam = Math.floor((aman % 86400) / 3600);
  const menit = Math.floor((aman % 3600) / 60);
  const detik = aman % 60;
  const pad = (n: number) => String(n).padStart(2, "0");

  if (hari > 0) {
    return `${hari}h ${pad(jam)}:${pad(menit)}:${pad(detik)}`;
  }
  if (jam > 0) {
    return `${pad(jam)}:${pad(menit)}:${pad(detik)}`;
  }
  return `${pad(menit)}:${pad(detik)}`;
}

export default function PersiapanUjian({
  ujian,
  namaPeserta,
  emailPeserta,
  jumlahSoalAktif,
}: {
  ujian: Ujian;
  namaPeserta: string;
  emailPeserta: string;
  jumlahSoalAktif?: number;
}) {
  const jumlahSoalEfektif =
    jumlahSoalAktif !== undefined && jumlahSoalAktif > 0
      ? Math.min(ujian.jumlah_soal_tampil, jumlahSoalAktif)
      : ujian.jumlah_soal_tampil;
  const router = useRouter();
  const [setuju, setSetuju] = useState(false);
  const [sedangMemulai, setSedangMemulai] = useState(false);
  const [pesanError, setPesanError] = useState<string | null>(null);
  const [sekarangMs, setSekarangMs] = useState<number | null>(null);

  useEffect(() => {
    setSekarangMs(Date.now());
    if (ujian.mode_jadwal !== "terjadwal") return;
    const timer = window.setInterval(() => {
      setSekarangMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [ujian.mode_jadwal]);

  const jadwalMulaiMs =
    ujian.mode_jadwal === "terjadwal" && ujian.jadwal_mulai
      ? new Date(ujian.jadwal_mulai).getTime()
      : null;
  const jadwalSelesaiMs =
    ujian.mode_jadwal === "terjadwal" && ujian.jadwal_selesai
      ? new Date(ujian.jadwal_selesai).getTime()
      : null;

  const sisaDetikMulai =
    jadwalMulaiMs !== null && sekarangMs !== null
      ? Math.max(0, Math.ceil((jadwalMulaiMs - sekarangMs) / 1000))
      : 0;
  const sudahTutup =
    jadwalSelesaiMs !== null && sekarangMs !== null && sekarangMs > jadwalSelesaiMs;
  const terkunciJadwal =
    jadwalMulaiMs !== null && (sekarangMs === null || sisaDetikMulai > 30);

  const tanganiMulai = async () => {
    if (!setuju) return;
    setSedangMemulai(true);
    setPesanError(null);

    try {
      // 1. Minta mode Fullscreen jika didukung browser
      try {
        if (document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        }
      } catch {
        // Beberapa browser mobile atau izin pengguna mungkin menolak fullscreen; tetap lanjutkan
      }

      // 2. Panggil API mulai ujian
      const res = await fetch("/api/ujian/mulai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ujian_id: ujian.id }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal memulai sesi ujian.");
      }

      // 3. Arahkan ke layar pengerjaan ujian
      router.push(`/ujian/${ujian.id}`);
    } catch (err: unknown) {
      setPesanError(
        err instanceof Error ? err.message : "Terjadi kesalahan saat memulai ujian."
      );
      setSedangMemulai(false);
    }
  };

  return (
    <div className="space-y-6">
      <Link
        href="/ujian"
        className="inline-flex items-center gap-2 text-sm font-semibold text-[#2563eb] dark:text-blue-400 hover:text-[#1d4ed8] dark:hover:text-blue-300"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Kembali ke Daftar Ujian</span>
      </Link>

      <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl">
        {/* Header Ujian */}
        <div className="border-b border-slate-200/80 dark:border-slate-800 pb-6">
          <span className="inline-flex items-center rounded-full bg-blue-50 dark:bg-blue-950/60 px-3 py-1 text-xs font-bold text-[#2563eb] dark:text-blue-400 border border-blue-200 dark:border-blue-800/60">
            Konfirmasi & Persiapan Pengerjaan
          </span>
          <h1 className="mt-3 text-2xl font-black text-slate-900 dark:text-white sm:text-3xl">
            {ujian.judul}
          </h1>
          {ujian.deskripsi && (
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {ujian.deskripsi}
            </p>
          )}

          {/* Profil Peserta */}
          <div className="mt-4 rounded-2xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/50 dark:bg-blue-950/40 p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
            <div className="text-slate-700 dark:text-slate-300">
              <span className="text-slate-500 dark:text-slate-400">Peserta:</span>{" "}
              <strong className="text-slate-900 dark:text-white font-bold">{namaPeserta}</strong> ({emailPeserta})
            </div>
            <div className="text-[#2563eb] dark:text-blue-400 font-bold">
              Watermark anti-curang akan aktif saat pengerjaan
            </div>
          </div>
        </div>

        {/* Ringkasan Parameter Ujian: 1 Baris Seimbang di Mobile & Desktop */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3.5">
          {/* 1. Jumlah Soal */}
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 p-2.5 sm:p-4 text-center flex flex-col items-center justify-center shadow-xs">
            <div className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-xl bg-blue-100/70 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 mb-1">
              <BookOpen className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </div>
            <p className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Jumlah Soal
            </p>
            <p className="mt-0.5 text-xs sm:text-base md:text-lg font-black text-slate-900 dark:text-white">
              {jumlahSoalEfektif}{" "}
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 hidden xs:inline">
                Soal
              </span>
            </p>
          </div>

          {/* 2. Durasi Ujian */}
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 p-2.5 sm:p-4 text-center flex flex-col items-center justify-center shadow-xs">
            <div className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-xl bg-indigo-100/70 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 mb-1">
              <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </div>
            <p className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Durasi Ujian
            </p>
            <p className="mt-0.5 text-xs sm:text-base md:text-lg font-black text-slate-900 dark:text-white truncate max-w-full">
              {ujian.timer_aktif ? (
                <>
                  {ujian.durasi_menit}{" "}
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Mnt
                  </span>
                </>
              ) : (
                "Bebas"
              )}
            </p>
          </div>

          {/* 3. Nilai Kelulusan KKM */}
          <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/40 p-2.5 sm:p-4 text-center flex flex-col items-center justify-center shadow-xs">
            <div className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-xl bg-emerald-100/70 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 mb-1">
              <Award className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </div>
            <p className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-400">
              Batas KKM
            </p>
            <p className="mt-0.5 text-xs sm:text-base md:text-lg font-black text-emerald-600 dark:text-emerald-400">
              {ujian.nilai_kelulusan}
              <span className="text-[10px] sm:text-[11px] font-semibold text-emerald-700/70 dark:text-emerald-400/70">
                /100
              </span>
            </p>
          </div>
        </div>

        {/* Petunjuk Ujian */}
        {ujian.petunjuk && (
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/40 p-5 space-y-2">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Petunjuk Pengerjaan:
            </h3>
            <div className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed">
              {ujian.petunjuk}
            </div>
          </div>
        )}

        {/* Peringatan Sistem Anti-Curang */}
        <div className="rounded-2xl border-2 border-orange-400/80 dark:border-orange-500/60 bg-orange-50/40 dark:bg-orange-950/30 p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-2xl bg-[#ea580c] text-white shadow-md">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white sm:text-lg">
                Aturan Ketat & Sistem Pengawasan Anti-Curang
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Ujian ini diawasi secara otomatis oleh sistem deteksi pelanggaran real-time:
              </p>
            </div>
          </div>

          <ul className="space-y-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 pl-2 sm:pl-4">
            <li className="flex items-start gap-2">
              <Maximize2 className="h-4 w-4 text-[#ea580c] dark:text-orange-400 flex-shrink-0 mt-0.5" />
              <span>
                <strong className="text-slate-900 dark:text-white">Mode Layar Penuh (Fullscreen):</strong> Sistem akan meminta layar penuh. Keluar dari fullscreen dihitung sebagai pelanggaran.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-[#ea580c] dark:text-orange-400 flex-shrink-0 mt-0.5" />
              <span>
                <strong className="text-slate-900 dark:text-white">Dilarang Berpindah Tab / Aplikasi:</strong> Membuka tab baru, meminimalkan browser, atau membuka aplikasi lain akan langsung terdeteksi.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-[#ea580c] dark:text-orange-400 flex-shrink-0 mt-0.5" />
              <span>
                <strong className="text-slate-900 dark:text-white">Dilarang Tab Ganda:</strong> Anda dilarang membuka ujian di lebih dari satu jendela atau perangkat secara bersamaan.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-[#ea580c] dark:text-orange-400 flex-shrink-0 mt-0.5" />
              <span>
                <strong className="text-slate-900 dark:text-white">Klik Kanan & Copy Dinonaktifkan:</strong> Teks soal tidak dapat disalin atau diklik kanan.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <ShieldAlert className="h-4 w-4 text-[#dc2626] dark:text-red-400 flex-shrink-0 mt-0.5" />
              <span>
                <strong className="text-slate-900 dark:text-white">Batas Pelanggaran:</strong> Maksimal pelanggaran adalah{" "}
                <strong className="text-[#dc2626] dark:text-red-400">{ujian.batas_pelanggaran} kali</strong>. Jika batas tercapai, sistem akan seketika mengunci layar dan mengumpulkan ujian Anda secara otomatis.
              </span>
            </li>
          </ul>
        </div>

        {/* Notifikasi Error */}
        {pesanError && (
          <div className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 p-4 text-sm font-semibold text-rose-700 dark:text-rose-300">
            {pesanError}
          </div>
        )}

        {/* Persetujuan & Tombol Mulai */}
        <div className="pt-2 space-y-4">
          <label className="flex items-start gap-3 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors">
            <input
              type="checkbox"
              checked={setuju}
              onChange={(e) => setSetuju(e.target.checked)}
              className="mt-0.5 h-5 w-5 rounded accent-[#2563eb]"
            />
            <span className="text-sm font-medium text-slate-800 dark:text-slate-200 leading-relaxed select-none">
              Saya telah membaca, memahami, dan menyetujui seluruh tata tertib serta bersedia mematuhi aturan sistem anti-curang pengerjaan ujian ini.
            </span>
          </label>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-end gap-3 pt-2">
            <Link
              href="/ujian"
              className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-6 py-2.5 text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors text-center"
            >
              Batal
            </Link>

            <button
              type="button"
              onClick={tanganiMulai}
              disabled={!setuju || sedangMemulai || terkunciJadwal || sudahTutup}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#2563eb] px-8 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-[#1d4ed8] transition-all disabled:opacity-50 tabular-nums cursor-pointer disabled:cursor-not-allowed"
            >
              {sudahTutup ? (
                <>
                  <Clock className="h-5 w-5" />
                  <span>Waktu Ujian Berakhir</span>
                </>
              ) : terkunciJadwal ? (
                <>
                  <Clock className="h-5 w-5 animate-pulse" />
                  <span>
                    {sekarangMs === null
                      ? "Memeriksa jadwal..."
                      : `Dibuka dalam ${formatHitungMundur(sisaDetikMulai)}`}
                  </span>
                </>
              ) : (
                <>
                  <PlayCircle className="h-5 w-5" />
                  <span>
                    {sedangMemulai
                      ? "Mempersiapkan Ujian..."
                      : sisaDetikMulai > 0
                      ? `Mulai Kerjakan (${sisaDetikMulai}d • Layar Penuh)`
                      : "Mulai Kerjakan (Layar Penuh)"}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
