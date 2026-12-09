"use client";

import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Copy,
  FileText,
  Sparkles,
  X,
} from "lucide-react";

export interface EntriChangelog {
  versi: string;
  tanggal: string;
  catatan: string[];
}

export interface InfoVersiRilis {
  aktif: boolean;
  adaUpdate: boolean;
  versiSaatIni: string;
  versiTerbaru?: string;
  tautanRilis?: string;
  tautanRepoPengguna?: string | null;
  tautanCodespace?: string;
  tautanPasangWorkflow?: string | null;
  tautanJalankanWorkflow?: string | null;
  changelog?: EntriChangelog[];
}

const KUNCI_TUTUP_SESI = "arkana_tutup_banner_update_versi";

const PERINTAH_UPDATE_CLONE = `(git remote set-url upstream https://github.com/azulzulzul/arkanacbt.git 2>/dev/null || git remote add upstream https://github.com/azulzulzul/arkanacbt.git) && git pull upstream main --no-rebase --allow-unrelated-histories -X theirs --no-edit && git push origin main`;

export default function BannerUpdateVersi({
  info,
  tampilkanBanner,
  modalTerbuka,
  onUbahModal,
}: {
  info: InfoVersiRilis | null;
  tampilkanBanner: boolean;
  modalTerbuka: boolean;
  onUbahModal: (terbuka: boolean) => void;
}) {
  const [ditutup, setDitutup] = useState(false);
  const [tabModal, setTabModal] = useState<"changelog" | "cara_update">(
    "changelog"
  );
  const [tersalin, setTersalin] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(KUNCI_TUTUP_SESI) === "1") {
        setDitutup(true);
      }
    } catch {
      // Abaikan
    }
  }, []);

  if (!info) return null;

  const tanganiTutupBanner = () => {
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

  const bukaModal = (tab: "changelog" | "cara_update") => {
    setTabModal(tab);
    onUbahModal(true);
  };

  const daftarChangelog = info.changelog || [];

  return (
    <>
      {tampilkanBanner && !ditutup && info.aktif && info.adaUpdate && (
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
                Versi Anda saat ini v{info.versiSaatIni}. Perbarui sekarang
                untuk mendapatkan fitur &amp; perbaikan terbaru.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={() => bukaModal("cara_update")}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-white hover:bg-blue-50 px-3.5 py-1.5 text-xs font-extrabold text-[#1d4ed8] shadow-sm transition-colors cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Cara Update</span>
            </button>

            <button
              type="button"
              onClick={() => bukaModal("changelog")}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-white/25 bg-white/15 hover:bg-white/25 px-3 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Changelog</span>
            </button>

            <button
              type="button"
              onClick={tanganiTutupBanner}
              aria-label="Tutup pemberitahuan pembaruan"
              title="Tutup sementara"
              className="rounded-xl p-1.5 text-blue-100 hover:bg-white/15 hover:text-white transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Modal Changelog & Panduan Cara Update */}
      {modalTerbuka && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto"
          onClick={() => onUbahModal(false)}
        >
          <div
            className="w-full max-w-xl rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-2xl space-y-4 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                  {info.adaUpdate
                    ? `Pembaruan ArkanaCBT v${info.versiTerbaru}`
                    : `ArkanaCBT v${info.versiSaatIni}`}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {info.adaUpdate
                    ? `Versi terpasang saat ini: v${info.versiSaatIni}`
                    : "Aplikasi Anda sudah menggunakan versi terbaru."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onUbahModal(false)}
                aria-label="Tutup panduan"
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Tab Pemilih: Changelog vs Cara Update */}
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 dark:bg-slate-800 p-1">
              <button
                type="button"
                onClick={() => setTabModal("changelog")}
                className={`rounded-xl py-2 text-xs font-bold transition-colors ${
                  tabModal === "changelog"
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                Catatan Rilis (Changelog)
              </button>
              <button
                type="button"
                onClick={() => setTabModal("cara_update")}
                className={`rounded-xl py-2 text-xs font-bold transition-colors ${
                  tabModal === "cara_update"
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                Cara Update
              </button>
            </div>

            {tabModal === "changelog" ? (
              <div className="space-y-3 max-h-[55vh] overflow-y-auto pr-1">
                {daftarChangelog.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                    Catatan rilis belum tersedia. Buka halaman rilis GitHub
                    untuk melihat detail perubahan.
                  </p>
                ) : (
                  daftarChangelog.map((item) => (
                    <div
                      key={item.versi}
                      className="rounded-2xl border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/60 px-2.5 py-0.5 text-xs font-bold text-[#2563eb] dark:text-blue-300">
                          v{item.versi}
                        </span>
                        {item.tanggal && (
                          <span className="text-[11px] text-slate-400">
                            {item.tanggal}
                          </span>
                        )}
                      </div>
                      <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                        {item.catatan.map((baris, idx) => (
                          <li key={idx}>{baris}</li>
                        ))}
                      </ul>
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="space-y-3 text-xs sm:text-sm max-h-[55vh] overflow-y-auto pr-1">
                {/* Cara 1: Fork */}
                <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/50 dark:bg-emerald-950/25 p-3.5 space-y-1.5">
                  <p className="font-bold text-slate-900 dark:text-white">
                    1. Jika dulu memasang lewat Jalur Fork GitHub (Paling Mudah)
                  </p>
                  <ol className="list-decimal pl-4 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                    <li>
                      {info.tautanRepoPengguna ? (
                        <>
                          Buka{" "}
                          <a
                            href={info.tautanRepoPengguna}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-bold text-[#2563eb] dark:text-blue-400 underline underline-offset-2 hover:opacity-80"
                          >
                            halaman repositori GitHub milik Anda ↗
                          </a>
                          .
                        </>
                      ) : (
                        "Buka halaman repositori GitHub milik Anda."
                      )}
                    </li>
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

                {/* Cara 2: Tombol Deploy with Vercel — Update 1-Klik via GitHub Actions (Nol Terminal) */}
                <div className="rounded-2xl border border-blue-200/80 dark:border-blue-800/60 bg-blue-50/40 dark:bg-blue-950/20 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-slate-900 dark:text-white">
                      2. Jalur &ldquo;Deploy with Vercel&rdquo; — Update 1-Klik
                      (Tanpa Terminal)
                    </p>
                    <span className="rounded-full bg-blue-100 dark:bg-blue-900/60 px-2 py-0.5 text-[10px] font-bold text-blue-700 dark:text-blue-300">
                      Ramah HP
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Cukup pasang tombol otomatis sekali di GitHub Anda, setelah
                    itu setiap update tinggal 2 klik tanpa terminal atau ketik
                    kode apa pun:
                  </p>

                  {info.tautanPasangWorkflow && info.tautanJalankanWorkflow ? (
                    <>
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <a
                          href={info.tautanPasangWorkflow}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-blue-300 dark:border-blue-700 bg-white dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 px-3 py-1.5 text-xs font-bold text-blue-700 dark:text-blue-300 transition-colors"
                        >
                          <span>A. Pasang Update Otomatis (1× Saja)</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </a>
                        <a
                          href={info.tautanJalankanWorkflow}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition-all"
                        >
                          <span>B. Jalankan Update Sekarang</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </a>
                      </div>

                      <ol className="list-decimal pl-4 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                        <li>
                          <strong>Khusus pertama kali saja:</strong> klik tombol{" "}
                          <strong>A. Pasang Update Otomatis</strong> di atas
                          (isi file sudah terisi otomatis), lalu klik tombol
                          hijau <strong>Commit changes</strong> →{" "}
                          <strong>Commit changes</strong>.
                        </li>
                        <li>
                          <strong>Untuk update sekarang &amp; seterusnya:</strong>{" "}
                          klik tombol <strong>B. Jalankan Update Sekarang</strong>{" "}
                          → klik <strong>Run workflow</strong> →{" "}
                          <strong>Run workflow</strong>.
                        </li>
                        <li>
                          Tunggu ~1 menit hingga Vercel selesai deploy ulang
                          secara otomatis.
                        </li>
                      </ol>
                    </>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Tautan otomatis akan aktif saat aplikasi berjalan di
                      Vercel. Gunakan opsi cadangan Codespaces di bawah ini.
                    </p>
                  )}
                </div>

                {/* Cara 3: Cadangan via GitHub Codespaces (Dilipat agar rapi) */}
                <details className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5 group">
                  <summary className="cursor-pointer list-none flex items-center justify-between font-bold text-slate-800 dark:text-slate-200 text-xs sm:text-sm">
                    <span>
                      3. Opsi Cadangan: Update via GitHub Codespaces (Terminal)
                    </span>
                    <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                      Buka / Tutup
                    </span>
                  </summary>

                  <div className="pt-2 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href="https://github.com/codespaces"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-3 py-1.5 text-xs font-bold hover:opacity-90 transition-opacity"
                      >
                        <span>Buka GitHub Codespaces</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </a>
                      {info.tautanRepoPengguna && (
                        <a
                          href={info.tautanRepoPengguna}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                        >
                          <span>Buka Repo GitHub</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>

                    <ol className="list-decimal pl-4 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                      <li>
                        Klik <strong>Buka GitHub Codespaces</strong> di atas.
                        Pilih Codespace lama Anda jika sudah ada, atau klik{" "}
                        <strong>New codespace</strong> (atau{" "}
                        <a
                          href={
                            info.tautanCodespace ||
                            "https://github.com/codespaces/new"
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-bold text-[#2563eb] dark:text-blue-400 underline underline-offset-2"
                        >
                          Buat Baru ↗
                        </a>
                        ).
                      </li>
                      <li>
                        Saat terminal muncul, salin &amp; jalankan 1 perintah
                        berikut (aman untuk update pertama maupun berikutnya):
                      </li>
                    </ol>

                    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-900 text-slate-100 overflow-hidden">
                      <div className="flex items-center justify-between px-3 py-1.5 border-b border-slate-800 bg-slate-950/60">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          Terminal Codespaces (1 Baris Anti-Error)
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
                  </div>
                </details>

                {/* Langkah Terakhir */}
                <div className="rounded-2xl border border-blue-200/80 dark:border-blue-800/60 bg-blue-50/50 dark:bg-blue-950/30 p-3.5 space-y-1">
                  <p className="font-bold text-slate-900 dark:text-white text-xs">
                    Langkah Terakhir Setelah Deploy Selesai
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Muat ulang halaman Admin ini. Jika versi baru membutuhkan
                    penyesuaian database, akan muncul pemberitahuan di bagian
                    atas — cukup klik <strong>Perbarui Sekarang</strong>.
                  </p>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-800">
              <a
                href={
                  info.tautanRilis || "https://github.com/azulzulzul/arkanacbt"
                }
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563eb] hover:underline"
              >
                <span>Buka Rilis di GitHub</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
              <button
                type="button"
                onClick={() => onUbahModal(false)}
                className="min-h-[38px] rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 px-5 text-xs sm:text-sm font-bold"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
