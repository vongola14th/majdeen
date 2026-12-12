"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, Lock, RefreshCw } from "lucide-react";

interface CountdownPembahasanProps {
  targetIso: string | null;
}

function hitungSisa(targetMs: number) {
  const selisih = Math.max(0, targetMs - Date.now());
  const hari = Math.floor(selisih / (24 * 60 * 60 * 1000));
  const jam = Math.floor((selisih % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
  const menit = Math.floor((selisih % (60 * 60 * 1000)) / (60 * 1000));
  const detik = Math.floor((selisih % (60 * 1000)) / 1000);
  return { selisih, hari, jam, menit, detik };
}

export default function CountdownPembahasan({
  targetIso,
}: CountdownPembahasanProps) {
  const router = useRouter();
  const targetMs = targetIso ? new Date(targetIso).getTime() : 0;
  const [sisa, setSisa] = useState<ReturnType<typeof hitungSisa> | null>(null);
  const [sudahRefresh, setSudahRefresh] = useState(false);

  useEffect(() => {
    if (!targetMs || Number.isNaN(targetMs)) return;

    const perbarui = () => {
      const hasil = hitungSisa(targetMs);
      setSisa(hasil);
      if (hasil.selisih <= 0 && !sudahRefresh) {
        setSudahRefresh(true);
        router.refresh();
      }
    };

    perbarui();
    const timer = window.setInterval(perbarui, 1000);
    return () => window.clearInterval(timer);
  }, [targetMs, router, sudahRefresh]);

  const formatTanggalWib = targetIso
    ? (() => {
        const d = new Date(targetIso);
        const tgl = new Intl.DateTimeFormat("id-ID", {
          weekday: "short",
          day: "numeric",
          month: "short",
          year: "numeric",
          timeZone: "Asia/Jakarta",
        }).format(d);
        const jam = new Intl.DateTimeFormat("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "Asia/Jakarta",
        }).format(d);
        return `${tgl} • ${jam} WIB`;
      })()
    : null;

  return (
    <div className="glass-card rounded-2xl sm:rounded-3xl p-5 sm:p-8 text-center border border-slate-200/80 dark:border-white/[0.08]">
      <div className="mx-auto flex max-w-md flex-col items-center gap-4">
        <div className="flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200/80 dark:border-blue-800/60">
          <Lock className="h-5 w-5" />
        </div>

        <div className="space-y-1">
          <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
            Pembahasan Menunggu Ujian Ditutup
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
            {targetIso
              ? "Pembahasan soal & kunci jawaban akan otomatis terbuka setelah jadwal kuis berakhir."
              : "Pembahasan soal akan ditampilkan setelah ujian resmi ditutup oleh pengajar."}
          </p>
        </div>

        {targetIso && sisa && (
          <div className="w-full max-w-sm flex flex-col items-center gap-3.5 pt-1">
            {sisa.selisih > 0 ? (
              <>
                <div className="grid w-full grid-cols-4 gap-2 sm:gap-2.5">
                  {[
                    { nilai: sisa.hari, label: "Hari" },
                    { nilai: sisa.jam, label: "Jam" },
                    { nilai: sisa.menit, label: "Menit" },
                    { nilai: sisa.detik, label: "Detik" },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-2xl border border-blue-200/80 dark:border-blue-800/60 bg-blue-50/70 dark:bg-blue-950/40 px-2 py-2.5 sm:py-3"
                    >
                      <p className="text-xl sm:text-2xl font-black text-blue-700 dark:text-blue-300 tabular-nums leading-none">
                        {String(item.nilai).padStart(2, "0")}
                      </p>
                      <p className="mt-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {item.label}
                      </p>
                    </div>
                  ))}
                </div>

                {formatTanggalWib && (
                  <div className="inline-flex items-center justify-center gap-1.5 rounded-full border border-slate-200/80 dark:border-white/[0.08] bg-slate-100/80 dark:bg-white/[0.04] px-3.5 py-1.5 text-[11px] sm:text-xs font-medium text-slate-600 dark:text-slate-300">
                    <Clock className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                    <span className="whitespace-nowrap">
                      Terbuka {formatTanggalWib}
                    </span>
                  </div>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={() => router.refresh()}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-xs transition-colors cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Pembahasan Sudah Terbuka — Muat Sekarang</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
