"use client";

import { useEffect, useState } from "react";
import {
  Bell,
  Check,
  Copy,
  Download,
  ExternalLink,
  Share,
  Smartphone,
  Sparkles,
  X,
  Zap,
} from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
  prompt(): Promise<void>;
}

type ModeBannerPwa =
  | "chromium"
  | "android_manual"
  | "desktop_manual"
  | "inapp"
  | "ios"
  | null;

declare global {
  interface Window {
    __arkanaDeferredPrompt?: BeforeInstallPromptEvent | null;
  }
}

interface BannerInstallPwaProps {
  namaSitus: string;
  logoUrl?: string | null;
  varian?: "melayang" | "inline";
}

const KUNCI_TUTUP_PWA = "arkana_tutup_install_pwa_v3";
const DURASI_TUTUP_MS = 24 * 60 * 60 * 1000; // 24 jam

function apakahSudahStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    nav.standalone === true
  );
}

function deteksiLingkungan(ua: string): {
  adalahAndroid: boolean;
  adalahIos: boolean;
  namaInApp: string | null;
} {
  const adalahAndroid = /Android/i.test(ua);
  const adalahIos =
    /iPad|iPhone|iPod/i.test(ua) ||
    (typeof navigator !== "undefined" &&
      navigator.platform === "MacIntel" &&
      navigator.maxTouchPoints > 1);

  if (/Instagram/i.test(ua)) {
    return { adalahAndroid, adalahIos, namaInApp: "Instagram" };
  }
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) {
    return { adalahAndroid, adalahIos, namaInApp: "Facebook" };
  }
  if (/TikTok|Musical_ly|BytedanceWebview/i.test(ua)) {
    return { adalahAndroid, adalahIos, namaInApp: "TikTok" };
  }
  if (/Line\//i.test(ua)) {
    return { adalahAndroid, adalahIos, namaInApp: "LINE" };
  }

  return { adalahAndroid, adalahIos, namaInApp: null };
}

export default function BannerInstallPwa({
  namaSitus,
  logoUrl,
  varian = "inline",
}: BannerInstallPwaProps) {
  const [mode, setMode] = useState<ModeBannerPwa>(null);
  const [modalTerbuka, setModalTerbuka] = useState(false);
  const [promptEvent, setPromptEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [adalahAndroid, setAdalahAndroid] = useState(false);
  const [namaInApp, setNamaInApp] = useState<string | null>(null);
  const [sedangInstall, setSedangInstall] = useState(false);
  const [tersalin, setTersalin] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (apakahSudahStandalone()) return;

    try {
      const ditutupPada = localStorage.getItem(KUNCI_TUTUP_PWA);
      if (ditutupPada && Date.now() - Number(ditutupPada) < DURASI_TUTUP_MS) {
        return;
      }
    } catch {
      // Abaikan jika storage diblokir
    }

    // Pastikan Service Worker terdaftar agar Chrome dapat memicu beforeinstallprompt
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const ua = window.navigator.userAgent || "";
    const env = deteksiLingkungan(ua);
    setAdalahAndroid(env.adalahAndroid);
    setNamaInApp(env.namaInApp);

    const aktifkanMode = (modeBaru: ModeBannerPwa) => {
      setMode(modeBaru);
      if (varian === "melayang") {
        setModalTerbuka(true);
      }
    };

    if (env.namaInApp) {
      aktifkanMode("inapp");
      return;
    }

    if (env.adalahIos) {
      aktifkanMode("ios");
      return;
    }

    const tanganiBeforeInstall = (e: Event) => {
      e.preventDefault();
      const ev = e as BeforeInstallPromptEvent;
      window.__arkanaDeferredPrompt = ev;
      setPromptEvent(ev);
      aktifkanMode("chromium");
    };

    const tanganiInstalled = () => {
      window.__arkanaDeferredPrompt = null;
      setMode(null);
      setModalTerbuka(false);
      setPromptEvent(null);
    };

    window.addEventListener("beforeinstallprompt", tanganiBeforeInstall);
    window.addEventListener("appinstalled", tanganiInstalled);

    let timerFallback: number | undefined;
    if (window.__arkanaDeferredPrompt) {
      setPromptEvent(window.__arkanaDeferredPrompt);
      aktifkanMode("chromium");
    } else {
      timerFallback = window.setTimeout(() => {
        if (!window.__arkanaDeferredPrompt) {
          setMode((prev) => {
            if (prev) return prev;
            if (varian === "melayang") setModalTerbuka(true);
            return env.adalahAndroid ? "android_manual" : "desktop_manual";
          });
        }
      }, 1200);
    }

    return () => {
      if (timerFallback) window.clearTimeout(timerFallback);
      window.removeEventListener("beforeinstallprompt", tanganiBeforeInstall);
      window.removeEventListener("appinstalled", tanganiInstalled);
    };
  }, [varian]);

  if (!mode) return null;

  const tanganiTutupPermanen = () => {
    setMode(null);
    setModalTerbuka(false);
    try {
      localStorage.setItem(KUNCI_TUTUP_PWA, String(Date.now()));
    } catch {
      // Abaikan
    }
  };

  const tanganiInstallChromium = async () => {
    if (!promptEvent || sedangInstall) return;
    setSedangInstall(true);
    try {
      await promptEvent.prompt();
      const pilihan = await promptEvent.userChoice;
      window.__arkanaDeferredPrompt = null;
      if (pilihan.outcome === "accepted") {
        setMode(null);
        setModalTerbuka(false);
      } else {
        tanganiTutupPermanen();
      }
    } catch {
      // Abaikan
    } finally {
      setPromptEvent(null);
      setSedangInstall(false);
    }
  };

  const tanganiBukaDiChrome = () => {
    if (typeof window === "undefined") return;
    const { host, pathname, search, hash } = window.location;
    const intentUrl = `intent://${host}${pathname}${search}${hash}#Intent;scheme=https;package=com.android.chrome;end`;
    window.location.href = intentUrl;
  };

  const tanganiSalinLink = async () => {
    if (typeof window === "undefined") return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setTersalin(true);
      window.setTimeout(() => setTersalin(false), 2500);
    } catch {
      setTersalin(false);
    }
  };

  const renderModalBottomSheet = () => (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Install Aplikasi ${namaSitus}`}
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      {/* Backdrop Blur */}
      <div
        aria-hidden="true"
        onClick={
          varian === "melayang"
            ? tanganiTutupPermanen
            : () => setModalTerbuka(false)
        }
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px] transition-opacity"
      />

      {/* Kartu Bottom-Sheet (Mobile) / Modal (Desktop) */}
      <div className="relative z-10 w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border-t sm:border border-slate-200/80 dark:border-slate-700/80 shadow-2xl overflow-hidden">
        {/* Handle Pill khusus Mobile */}
        <div className="flex justify-center pt-3 pb-1 sm:hidden">
          <div className="h-1.5 w-11 rounded-full bg-slate-200 dark:bg-slate-700" />
        </div>

        {/* Tombol Tutup */}
        <button
          type="button"
          onClick={
            varian === "melayang"
              ? tanganiTutupPermanen
              : () => setModalTerbuka(false)
          }
          aria-label="Tutup jendela install aplikasi"
          className="absolute top-3.5 right-3.5 flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="p-5 sm:p-6 space-y-5">
          {/* Header Aplikasi */}
          <div className="flex items-center gap-3.5 pr-8">
            <div
              className={`h-14 w-14 shrink-0 overflow-hidden rounded-2xl border border-slate-200/80 dark:border-slate-700 shadow-md ${
                logoUrl?.trim()
                  ? "bg-white dark:bg-slate-900"
                  : "bg-gradient-to-tr from-blue-700 to-indigo-600 p-2"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={logoUrl?.trim() || "/arkana.webp"}
                alt={`Ikon ${namaSitus}`}
                className={`h-full w-full ${
                  logoUrl?.trim() ? "object-cover" : "object-contain"
                }`}
              />
            </div>
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200/70 dark:border-blue-800/60 px-2 py-0.5 text-[10px] font-bold text-blue-700 dark:text-blue-300">
                <Sparkles className="h-3 w-3" />
                Aplikasi Resmi • Ringan
              </span>
              <h2 className="mt-1 text-base sm:text-lg font-extrabold text-slate-900 dark:text-white leading-tight truncate">
                Install Aplikasi {namaSitus}
              </h2>
            </div>
          </div>

          {/* 3 Keunggulan Singkat */}
          <div className="grid gap-2.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 p-3.5 text-xs text-slate-700 dark:text-slate-200">
            <div className="flex items-center gap-2.5">
              <Zap className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
              <span>Buka ujian 1-klik langsung dari layar utama HP.</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Bell className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>Terima notifikasi ujian baru &amp; pembahasan otomatis.</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Smartphone className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
              <span>Tampilan layar penuh lebih fokus, tanpa ribet ketik link.</span>
            </div>
          </div>

          {/* Konten Instruksi / Aksi Sesuai Browser */}
          {mode === "chromium" && (
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={tanganiInstallChromium}
                disabled={sedangInstall}
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/25 transition-all disabled:opacity-60 cursor-pointer"
              >
                <Download className="h-4 w-4" />
                <span>
                  {sedangInstall ? "Membuka Dialog..." : "Install Aplikasi"}
                </span>
              </button>
              <button
                type="button"
                onClick={tanganiTutupPermanen}
                className="w-full py-2 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                Nanti Saja
              </button>
            </div>
          )}

          {mode === "android_manual" && (
            <div className="space-y-3">
              <div className="rounded-2xl border border-blue-200/80 dark:border-blue-800/60 bg-blue-50/60 dark:bg-blue-950/40 p-3.5 text-xs text-slate-700 dark:text-slate-200 space-y-1.5">
                <p className="font-bold text-slate-900 dark:text-white">
                  Cara Install di Chrome Android:
                </p>
                <p>
                  1. Ketuk ikon menu{" "}
                  <span className="inline-flex items-center rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 font-black">
                    ⋮
                  </span>{" "}
                  di pojok kanan atas Chrome.
                </p>
                <p>
                  2. Pilih <strong>Install aplikasi</strong> atau{" "}
                  <strong>Tambahkan ke layar utama</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={tanganiTutupPermanen}
                className="w-full min-h-[44px] rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 transition-opacity cursor-pointer"
              >
                Mengerti
              </button>
            </div>
          )}

          {mode === "desktop_manual" && (
            <div className="space-y-3">
              <div className="rounded-2xl border border-blue-200/80 dark:border-blue-800/60 bg-blue-50/60 dark:bg-blue-950/40 p-3.5 text-xs text-slate-700 dark:text-slate-200 space-y-1.5">
                <p className="font-bold text-slate-900 dark:text-white">
                  Cara Install di Chrome / Edge Komputer:
                </p>
                <p>
                  1. Klik ikon <strong>Install</strong> di ujung kanan bilah alamat browser (atau menu{" "}
                  <span className="inline-flex items-center rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 font-black">
                    ⋮
                  </span>{" "}
                  → <strong>Cast, save, and share</strong> → <strong>Install page as app</strong>).
                </p>
                <p>
                  2. Klik <strong>Install</strong> pada dialog konfirmasi.
                </p>
              </div>
              <button
                type="button"
                onClick={tanganiTutupPermanen}
                className="w-full min-h-[44px] rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 transition-opacity cursor-pointer"
              >
                Mengerti
              </button>
            </div>
          )}

          {mode === "inapp" && (
            <div className="space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Browser bawaan <strong>{namaInApp}</strong> tidak mendukung install aplikasi. Buka halaman ini di Chrome terlebih dahulu:
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                {adalahAndroid && (
                  <button
                    type="button"
                    onClick={tanganiBukaDiChrome}
                    className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-md transition-all cursor-pointer"
                  >
                    <ExternalLink className="h-4 w-4" />
                    <span>Buka di Chrome</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={tanganiSalinLink}
                  className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  {tersalin ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-600" />
                      <span>Link Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      <span>Salin Link</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {mode === "ios" && (
            <div className="space-y-3">
              <div className="rounded-2xl border border-blue-200/80 dark:border-blue-800/60 bg-blue-50/60 dark:bg-blue-950/40 p-3.5 text-xs text-slate-700 dark:text-slate-200 space-y-1.5">
                <p className="font-bold text-slate-900 dark:text-white">
                  Cara Install di iPhone / iPad (Safari):
                </p>
                <p>
                  1. Ketuk ikon{" "}
                  <span className="inline-flex items-center gap-1 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 font-bold">
                    <Share className="h-3 w-3" /> Bagikan
                  </span>{" "}
                  di bagian bawah layar Safari.
                </p>
                <p>
                  2. Gulir lalu pilih <strong>Tambah ke Layar Utama</strong>, lalu ketuk <strong>Tambah</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={tanganiTutupPermanen}
                className="w-full min-h-[44px] rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 transition-opacity cursor-pointer"
              >
                Mengerti
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  // Varian melayang (/login): langsung tampil sebagai Modal / Bottom-Sheet
  if (varian === "melayang") {
    return modalTerbuka ? renderModalBottomSheet() : null;
  }

  // Varian inline (/ujian & /admin): Smart App Banner 1 baris ramping
  return (
    <>
      <div className="mb-4">
        <div
          role="region"
          aria-label={`Install Aplikasi ${namaSitus}`}
          className="relative w-full rounded-2xl border border-blue-200/90 dark:border-blue-500/40 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl px-3 py-2.5 sm:px-4 sm:py-3 shadow-sm flex items-center gap-2.5 sm:gap-3"
        >
          <button
            type="button"
            onClick={tanganiTutupPermanen}
            aria-label="Tutup ajakan install aplikasi"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>

          <div
            className={`h-9 w-9 sm:h-10 sm:w-10 shrink-0 overflow-hidden rounded-xl border border-slate-200/80 dark:border-slate-700 shadow-xs ${
              logoUrl?.trim()
                ? "bg-white dark:bg-slate-900"
                : "bg-gradient-to-tr from-blue-700 to-indigo-600 p-1"
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={logoUrl?.trim() || "/arkana.webp"}
              alt={`Ikon ${namaSitus}`}
              className={`h-full w-full ${
                logoUrl?.trim() ? "object-cover" : "object-contain"
              }`}
            />
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white leading-tight truncate">
              {namaSitus}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 leading-snug truncate">
              Akses cepat &amp; notif ujian HP
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              if (mode === "chromium") {
                tanganiInstallChromium();
              } else {
                setModalTerbuka(true);
              }
            }}
            disabled={sedangInstall}
            className="shrink-0 inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 px-3 sm:px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition-all disabled:opacity-60 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="sm:hidden">{sedangInstall ? "..." : "Install"}</span>
            <span className="hidden sm:inline">
              {sedangInstall ? "..." : "Install Aplikasi"}
            </span>
          </button>
        </div>
      </div>

      {modalTerbuka && renderModalBottomSheet()}
    </>
  );
}
