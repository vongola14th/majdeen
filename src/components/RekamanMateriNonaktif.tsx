import React from "react";
import Link from "next/link";
import { Video, ArrowRight } from "lucide-react";

export const FITUR_REKAMAN_MATERI_AKTIF = true;

interface RekamanMateriProps {
  tipe?: "kartu" | "tombol" | "ikon";
  judulUjian?: string;
  kompak?: boolean;
  materiId?: string | null;
}

export default function RekamanMateriNonaktif({
  tipe = "kartu",
  judulUjian,
  kompak = false,
  materiId = null,
}: RekamanMateriProps) {
  const tujuan = materiId ? `/materi/${materiId}` : "/materi";
  const labelTooltip = `Pelajari Materi${judulUjian ? ` — ${judulUjian}` : ""}`;

  if (tipe === "ikon" || (tipe === "tombol" && kompak)) {
    return (
      <Link
        href={tujuan}
        title={labelTooltip}
        aria-label={labelTooltip}
        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-blue-200 dark:border-blue-800/70 bg-blue-50/80 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors"
      >
        <Video className="h-4 w-4" />
      </Link>
    );
  }

  if (tipe === "tombol") {
    return (
      <Link
        href={tujuan}
        title={labelTooltip}
        className="inline-flex items-center justify-between gap-2 rounded-xl border border-blue-200 dark:border-blue-800/70 bg-blue-50/80 dark:bg-blue-950/50 px-3.5 py-2 text-xs font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors w-full sm:w-auto"
      >
        <div className="flex items-center gap-1.5">
          <Video className="h-4 w-4" />
          <span>Pelajari Materinya</span>
        </div>
        <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    );
  }

  return (
    <Link
      href={tujuan}
      className="block rounded-2xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/60 dark:bg-blue-950/30 p-5 hover:border-blue-400 dark:hover:border-blue-600 transition-all group"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm group-hover:scale-105 transition-transform">
            <Video className="h-5 w-5" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              Rekaman Materi Pelajaran
              {judulUjian ? ` — ${judulUjian}` : ""}
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Simak rekaman kajian, ringkasan, dan lampiran PDF sebelum mengerjakan evaluasi.
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1 rounded-full bg-blue-600 px-3 py-1 text-xs font-bold text-white shrink-0">
          <span>Buka</span>
          <ArrowRight className="h-3 w-3" />
        </span>
      </div>
    </Link>
  );
}
