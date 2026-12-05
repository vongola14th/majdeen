import React from "react";
import { Video, Lock } from "lucide-react";

/**
 * Saklar fitur rekaman materi pelajaran.
 * Saat ini disetel NONAKTIF (false).
 *
 * TODO: Saat backend rekaman materi (tabel database, bucket audio/video, dan API pemutar)
 * sudah siap di masa mendatang:
 * 1. Ubah FITUR_REKAMAN_MATERI_AKTIF menjadi true.
 * 2. Hubungkan ke data rekaman materi terkait.
 * 3. Hapus atribut disabled dan aktifkan interaksi pemutaran.
 */
export const FITUR_REKAMAN_MATERI_AKTIF = false;

interface RekamanMateriProps {
  tipe?: "kartu" | "tombol" | "ikon";
  judulUjian?: string;
  kompak?: boolean;
}

export default function RekamanMateriNonaktif({
  tipe = "kartu",
  judulUjian,
  kompak = false,
}: RekamanMateriProps) {
  const tooltipText = `Rekaman Materi Segera Hadir${
    judulUjian ? ` — ${judulUjian}` : ""
  }`;

  // Mode kompak / ikon saja (sekitar 40x40px)
  if (tipe === "ikon" || (tipe === "tombol" && kompak)) {
    return (
      <button
        type="button"
        disabled
        aria-disabled="true"
        title={tooltipText}
        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-400 dark:text-slate-500 opacity-60 cursor-not-allowed select-none transition-colors hover:border-slate-300 dark:hover:border-slate-600"
        aria-label={tooltipText}
      >
        <Video className="h-4 w-4" />
      </button>
    );
  }

  if (tipe === "tombol") {
    return (
      <button
        type="button"
        disabled
        aria-disabled="true"
        title={tooltipText}
        className="inline-flex items-center justify-between gap-2 rounded-xl border border-[#cbd5e1] dark:border-slate-700 bg-[#f8fafc] dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-[#64748b] dark:text-slate-400 opacity-60 cursor-not-allowed select-none w-full sm:w-auto"
      >
        <div className="flex items-center gap-1.5">
          <Video className="h-4 w-4 text-[#94a3b8] dark:text-slate-500" />
          <span>Rekaman Materi</span>
        </div>
        <span className="rounded-full bg-[#e2e8f0] dark:bg-slate-700 px-2 py-0.5 text-[10px] font-bold text-[#475569] dark:text-slate-300">
          Segera hadir
        </span>
      </button>
    );
  }

  return (
    <div className="rounded-2xl border border-[#cbd5e1] dark:border-slate-800 bg-[#f8fafc] dark:bg-slate-900/60 p-5 opacity-70 cursor-not-allowed select-none transition-all">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e2e8f0] dark:bg-slate-800 text-[#64748b] dark:text-slate-400">
            <Video className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-[#334155] dark:text-slate-200 flex items-center gap-2">
              Rekaman Materi Pelajaran
              {judulUjian ? `— ${judulUjian}` : ""}
            </h4>
            <p className="text-xs text-[#64748b] dark:text-slate-400 mt-0.5">
              Rekaman materi pelajaran akan tampil di sini. Fitur ini sedang disiapkan.
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1 rounded-full bg-[#e2e8f0] dark:bg-slate-800 px-2.5 py-1 text-xs font-bold text-[#475569] dark:text-slate-300">
          <Lock className="h-3 w-3" />
          Segera hadir
        </span>
      </div>
    </div>
  );
}
