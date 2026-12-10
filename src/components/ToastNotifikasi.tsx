"use client";

import { useEffect } from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";

interface ToastNotifikasiProps {
  pesanSukses?: string | null;
  pesanError?: string | null;
  judulSukses?: string;
  judulError?: string;
  onTutup: () => void;
  autoTutupMs?: number;
}

/**
 * Floating Glassmorphism Toast yang selalu terlihat di kanan atas
 * tanpa memaksa pengguna menggulir halaman ke atas.
 */
export default function ToastNotifikasi({
  pesanSukses,
  pesanError,
  judulSukses = "Berhasil",
  judulError = "Terjadi Kesalahan",
  onTutup,
  autoTutupMs = 4500,
}: ToastNotifikasiProps) {
  const adalahSukses = Boolean(pesanSukses);
  const pesanAktif = pesanSukses || pesanError;

  useEffect(() => {
    if (!pesanAktif || autoTutupMs <= 0) return;
    const durasi = adalahSukses ? autoTutupMs : Math.max(autoTutupMs, 6000);
    const timer = window.setTimeout(() => {
      onTutup();
    }, durasi);
    return () => window.clearTimeout(timer);
  }, [pesanAktif, adalahSukses, autoTutupMs, onTutup]);

  if (!pesanAktif) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-20 right-4 sm:right-6 z-[80] w-[calc(100%-2rem)] max-w-sm pointer-events-none"
    >
      <div
        className={`pointer-events-auto relative overflow-hidden rounded-2xl border backdrop-blur-xl p-3.5 pr-10 shadow-2xl transition-all duration-300 flex items-start gap-3 ${
          adalahSukses
            ? "border-emerald-300/80 dark:border-emerald-500/40 bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-white shadow-emerald-900/15 dark:shadow-black/60"
            : "border-rose-300/80 dark:border-rose-500/40 bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-white shadow-rose-900/15 dark:shadow-black/60"
        }`}
      >
        <div
          aria-hidden="true"
          className={`absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r ${
            adalahSukses
              ? "from-emerald-400 via-teal-500 to-emerald-500"
              : "from-rose-500 via-orange-500 to-rose-500"
          }`}
        />

        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm ${
            adalahSukses
              ? "bg-gradient-to-br from-emerald-500 to-teal-600 shadow-emerald-600/30"
              : "bg-gradient-to-br from-rose-500 to-orange-600 shadow-rose-600/30"
          }`}
        >
          {adalahSukses ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <AlertCircle className="h-4 w-4" />
          )}
        </div>

        <div className="min-w-0 flex-1 pt-0.5">
          <p className="text-xs font-extrabold tracking-tight text-slate-900 dark:text-white">
            {adalahSukses ? judulSukses : judulError}
          </p>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 leading-snug break-words">
            {pesanAktif}
          </p>
        </div>

        <button
          type="button"
          onClick={onTutup}
          aria-label="Tutup pemberitahuan"
          className="absolute top-2.5 right-2.5 flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
