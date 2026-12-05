"use client";

import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Copy,
  Sparkles,
  X,
} from "lucide-react";

interface InfoVersi {
  aktif: boolean;
  adaUpdate: boolean;
  versiSaatIni: string;
  versiTerbaru?: string;
  tautanRilis?: string;
}

const KUNCI_TUTUP_SESI = "arkana_tutup_banner_update_versi";

const PERINTAH_UPDATE_CLONE = `git remote add upstream https://github.com/azulzulzul/arkanacbt.git
git pull upstream main --no-rebase --allow-unrelated-histories -X theirs --no-edit
git push origin main`;

export default function BannerUpdateVersi() {
  const [info, setInfo] = useState<InfoVersi | null>(null);
  const [ditutup, setDitutup] = useState(false);
  const [modalPanduanTerbuka, setModalPanduanTerbuka] = useState(false);
  const [tersalin, setTersalin] = useState(false);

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

  const salinPerintah = async () => {
    try {
      await navigator.clipboard.writeText(PERINTAH_UPDATE_CLONE);
      setTersalin(true);
      setTimeout(() => setTersalin(false), 1800);
    } catch {
      // Abaikan jika clipboard diblokir
    }
  };

  return (
    <>
      <div className="mb-4 rounded-2xl border border-blue-400/35 bg-gradient-to-r from-[#1e3a8a] via-[#2563eb] to-[#4338ca] px-4 py-3.5 shadow-lg shadow-blue-600/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-white">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 border border-white/25 text-white">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="min-w-0 text-xs sm:text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                Update Tersedia
              </span>
              <p className="font-extrabold text-white">
                ArkanaCBT v{info.versiTerbaru}
              </p>
            </div>
            <p className="text-xs text-blue-100 mt-0.5">
              Versi Anda saat ini v{info.versiSaatIni}. Perbarui sekarang untuk
              mendapatkan fitur &amp; perbaikan terbaru.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => setModalPanduanTerbuka(true)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-white hover:bg-blue-50 px-3.5 py-1.5 text-xs font-extrabold text-[#1d4ed8] shadow-sm transition-colors cursor-pointer"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Cara Update</span>
          </button>

          <a
            href={info.tautanRilis || "https://github.com/azulzulzul/arkanacbt"}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-white/25 bg-white/15 hover:bg-white/25 px-3 py-1.5 text-xs font-semibold text-white transition-colors"
          >
            <span>Lihat Rilis</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>

          <button
            type="button"
            onClick={tanganiTutup}
            aria-label="Tutup pemberitahuan pembaruan"
            title="Tutup sementara"
            className="rounded-xl p-1.5 text-blue-100 hover:bg-white/15 hover:text-white transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Modal Panduan Cara Update untuk Pengguna */}
      {modalPanduanTerbuka && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto"
          onClick={() => setModalPanduanTerbuka(false)}
        >
          <div
            className="w-full max-w-xl rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-2xl space-y-4 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                  Cara Memperbarui ke v{info.versiTerbaru}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Pilih cara sesuai metode yang Anda pakai saat pertama kali
                  memasang ArkanaCBT.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalPanduanTerbuka(false)}
                aria-label="Tutup panduan"
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs sm:text-sm max-h-[60vh] overflow-y-auto pr-1">
              {/* Cara 1: Fork */}
              <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/50 dark:bg-emerald-950/25 p-3.5 space-y-1.5">
                <p className="font-bold text-slate-900 dark:text-white">
                  1. Jika dulu memasang lewat Jalur Fork GitHub (Paling Mudah)
                </p>
                <ol className="list-decimal pl-4 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  <li>Buka halaman repositori GitHub milik Anda.</li>
                  <li>
                    Klik tombol <strong>Sync fork</strong> lalu pilih{" "}
                    <strong>Update branch</strong>.
                  </li>
                  <li>
                    Tunggu ~1 menit hingga Vercel selesai memperbarui aplikasi
                    Anda secara otomatis.
                  </li>
                </ol>
              </div>

              {/* Cara 2: Tombol Deploy with Vercel (100% Online via Codespaces) */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5">
                <p className="font-bold text-slate-900 dark:text-white">
                  2. Jika dulu memasang lewat Tombol &ldquo;Deploy with
                  Vercel&rdquo; (100% Online)
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Tidak perlu mengunduh file ke komputer. Anda bisa memperbarui
                  langsung dari browser lewat <strong>GitHub Codespaces</strong>{" "}
                  (gratis):
                </p>
                <ol className="list-decimal pl-4 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  <li>Buka repositori GitHub milik Anda di browser.</li>
                  <li>
                    Klik tombol hijau <strong>&lt;&gt; Code</strong> → tab{" "}
                    <strong>Codespaces</strong> →{" "}
                    <strong>Create codespace on main</strong>.
                  </li>
                  <li>
                    Setelah terminal muncul di browser, salin &amp; jalankan
                    perintah berikut:
                  </li>
                </ol>

                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-900 text-slate-100 overflow-hidden">
                  <div className="flex items-center justify-between px-3 py-1.5 border-b border-slate-800 bg-slate-950/60">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Terminal Codespaces
                    </span>
                    <button
                      type="button"
                      onClick={salinPerintah}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 px-2.5 py-1 text-[10px] font-bold text-slate-200"
                    >
                      {tersalin ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-400" />
                          <span>Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>Salin</span>
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="p-3 font-mono text-[11px] leading-relaxed overflow-x-auto">
                    {PERINTAH_UPDATE_CLONE}
                  </pre>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Setelah selesai, tutup Codespace dan tunggu ~1 menit hingga
                  Vercel deploy ulang. Untuk update berikutnya, cukup jalankan{" "}
                  <code>
                    git pull upstream main --no-rebase -X theirs --no-edit &amp;&amp;
                    git push origin main
                  </code>
                  .
                </p>
              </div>

              {/* Langkah Terakhir */}
              <div className="rounded-2xl border border-blue-200/80 dark:border-blue-800/60 bg-blue-50/50 dark:bg-blue-950/30 p-3.5 space-y-1">
                <p className="font-bold text-slate-900 dark:text-white text-xs">
                  Langkah Terakhir Setelah Deploy Selesai
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Muat ulang halaman Admin ini. Jika versi baru membutuhkan
                  penyesuaian database, akan muncul pemberitahuan di bagian atas
                  — cukup klik <strong>Perbarui Sekarang</strong>.
                </p>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setModalPanduanTerbuka(false)}
                className="min-h-[40px] rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-5 text-xs sm:text-sm font-bold"
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
