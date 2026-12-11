import type { ReactNode } from "react";

interface HeaderHalamanAdminProps {
  badge: string;
  ikon: ReactNode;
  judul: string;
  deskripsi: string;
  aksi?: ReactNode;
  children?: ReactNode;
}

/**
 * Header seragam & ringkas (Glass Card + Badge Pill) untuk seluruh sub-halaman Panel Admin.
 */
export default function HeaderHalamanAdmin({
  badge,
  ikon,
  judul,
  deskripsi,
  aksi,
  children,
}: HeaderHalamanAdminProps) {
  return (
    <div className="glass-card rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-xs">
      <div className="flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 dark:bg-blue-950/60 px-2.5 py-0.5 text-[11px] font-bold text-blue-700 dark:text-blue-400 border border-blue-200/80 dark:border-blue-800/60">
            {ikon}
            <span>{badge}</span>
          </span>
          <h1 className="mt-1.5 text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {judul}
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-2xl">
            {deskripsi}
          </p>
        </div>

        {aksi && <div className="shrink-0 w-full md:w-auto">{aksi}</div>}
      </div>

      {children}
    </div>
  );
}
