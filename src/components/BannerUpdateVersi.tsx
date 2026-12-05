"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, Sparkles, X } from "lucide-react";

interface InfoVersi {
  aktif: boolean;
  adaUpdate: boolean;
  versiSaatIni: string;
  versiTerbaru?: string;
  tautanRilis?: string;
}

const KUNCI_TUTUP_SESI = "arkana_tutup_banner_update_versi";

export default function BannerUpdateVersi() {
  const [info, setInfo] = useState<InfoVersi | null>(null);
  const [ditutup, setDitutup] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(KUNCI_TUTUP_SESI) === "1") {
        setDitutup(true);
        return;
      }
    } catch {
      // Abaikan
    }

    let aktif = true;
    fetch("/api/admin/versi", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: InfoVersi | null) => {
        if (aktif && data?.aktif && data.adaUpdate) {
          setInfo(data);
        }
      })
      .catch(() => {});

    return () => {
      aktif = false;
    };
  }, []);

  if (ditutup || !info || !info.adaUpdate) return null;

  const tanganiTutup = () => {
    setDitutup(true);
    try {
      sessionStorage.setItem(KUNCI_TUTUP_SESI, "1");
    } catch {
      // Abaikan
    }
  };

  return (
    <div className="mb-4 rounded-2xl border border-blue-200 dark:border-blue-800/60 bg-blue-50/90 dark:bg-blue-950/50 px-3.5 py-3 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-100 dark:bg-blue-900/70 text-[#2563eb] dark:text-blue-300">
          <Sparkles className="h-4 w-4" />
        </div>
        <div className="min-w-0 text-xs sm:text-sm">
          <p className="font-bold text-slate-900 dark:text-white">
            Pembaruan ArkanaCBT tersedia: v{info.versiTerbaru}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Versi terpasang saat ini v{info.versiSaatIni}. Perbarui repo Anda
            untuk menikmati fitur & perbaikan terbaru.
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <a
          href={info.tautanRilis || "https://github.com/azulzulzul/arkanacbt"}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition-colors"
        >
          <span>Lihat Pembaruan</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </a>
        <button
          type="button"
          onClick={tanganiTutup}
          aria-label="Tutup pemberitahuan pembaruan"
          title="Tutup sementara"
          className="rounded-xl p-1.5 text-slate-500 dark:text-slate-400 hover:bg-blue-100 dark:hover:bg-blue-900/50"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
