"use client";

import { useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Info,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react";

const KUNCI_TUTUP_SESI = "arkana_tutup_modal_google_sesi";
const KUNCI_JANGAN_TAMPIL = "arkana_jangan_tampil_modal_google";

function KotakSalin({ label, nilai }: { label: string; nilai: string }) {
  const [tersalin, setTersalin] = useState(false);

  const salin = async () => {
    try {
      await navigator.clipboard.writeText(nilai);
      setTersalin(true);
      setTimeout(() => setTersalin(false), 1800);
    } catch {
      // Abaikan jika clipboard diblokir
    }
  };

  return (
    <div className="mt-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3 py-2 flex items-center justify-between gap-2">
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
          {label}
        </p>
        <p className="text-xs font-mono text-slate-800 dark:text-slate-200 truncate">
          {nilai}
        </p>
      </div>
      <button
        type="button"
        onClick={salin}
        className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
      >
        {tersalin ? (
          <>
            <Check className="h-3 w-3 text-emerald-600" />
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
  );
}

export default function ModalAktivasiGoogleAdmin({
  googleAktifAwal,
  onTerbukaChange,
}: {
  googleAktifAwal: boolean;
  onTerbukaChange: (terbuka: boolean) => void;
}) {
  const [terbuka, setTerbuka] = useState(false);
  const [janganTampilkanLagi, setJanganTampilkanLagi] = useState(false);
  const [sedangCek, setSedangCek] = useState(false);
  const [statusCek, setStatusCek] = useState<"belum" | "sudah" | null>(null);
  const [originBrowser, setOriginBrowser] = useState(
    "https://domain-anda.vercel.app"
  );

  const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || "")
    .trim()
    .replace(/\/+$/, "");
  const supabaseCallback = supabaseUrl
    ? `${supabaseUrl}/auth/v1/callback`
    : "https://<project-ref>.supabase.co/auth/v1/callback";

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOriginBrowser(window.location.origin);
    }

    if (googleAktifAwal) {
      setTerbuka(false);
      onTerbukaChange(false);
      return;
    }

    try {
      const sembunyiPermanen =
        localStorage.getItem(KUNCI_JANGAN_TAMPIL) === "1";
      const tutupSesi = sessionStorage.getItem(KUNCI_TUTUP_SESI) === "1";
      if (!sembunyiPermanen && !tutupSesi) {
        setTerbuka(true);
        onTerbukaChange(true);
      }
    } catch {
      setTerbuka(true);
      onTerbukaChange(true);
    }
  }, [googleAktifAwal, onTerbukaChange]);

  const tutupModal = () => {
    try {
      sessionStorage.setItem(KUNCI_TUTUP_SESI, "1");
      if (janganTampilkanLagi) {
        localStorage.setItem(KUNCI_JANGAN_TAMPIL, "1");
      }
    } catch {
      // Abaikan
    }
    setTerbuka(false);
    onTerbukaChange(false);
  };

  const cekUlangStatus = async () => {
    setSedangCek(true);
    setStatusCek(null);
    try {
      const res = await fetch("/api/auth/google-status", { cache: "no-store" });
      const data = (await res.json()) as { googleAktif?: boolean };
      if (data?.googleAktif) {
        setStatusCek("sudah");
        setTimeout(() => {
          setTerbuka(false);
          onTerbukaChange(false);
          window.location.reload();
        }, 1000);
      } else {
        setStatusCek("belum");
      }
    } catch {
      setStatusCek("belum");
    } finally {
      setSedangCek(false);
    }
  };

  if (!terbuka) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="judul-modal-google"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto"
    >
      <div className="w-full max-w-2xl rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-7 shadow-2xl space-y-5 my-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-950/70 border border-blue-100 dark:border-blue-900/60 text-[#2563eb] dark:text-blue-400">
              <Info className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="judul-modal-google"
                className="text-base sm:text-lg font-black text-slate-900 dark:text-white"
              >
                Aktifkan Login dengan Google (Opsional)
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                Tombol <strong>Lanjutkan dengan Google</strong> di halaman masuk
                saat ini masih nonaktif (abu-abu) karena Google belum
                disambungkan di Supabase.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={tutupModal}
            aria-label="Tutup panduan"
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Panduan Langkah demi Langkah */}
        <div className="space-y-3.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 max-h-[55vh] overflow-y-auto pr-1">
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-1.5">
            <p className="font-bold text-slate-900 dark:text-white">
              1. Buat Client ID di Google Cloud Console
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Buka{" "}
              <a
                href="https://console.cloud.google.com/apis/credentials"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#2563eb] hover:underline"
              >
                Google Cloud Credentials
                <ExternalLink className="h-3 w-3" />
              </a>{" "}
              → klik <strong>Create Credentials → OAuth client ID</strong> →
              pilih <strong>Web application</strong>. Pada bagian{" "}
              <strong>Authorized redirect URIs</strong>, tempel alamat berikut:
            </p>
            <KotakSalin label="Authorized Redirect URI" nilai={supabaseCallback} />
            <p className="text-xs text-slate-600 dark:text-slate-400 pt-1">
              Setelah dibuat, salin <strong>Client ID</strong> dan{" "}
              <strong>Client Secret</strong>.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-1.5">
            <p className="font-bold text-slate-900 dark:text-white">
              2. Aktifkan Google di Dashboard Supabase
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Buka Dashboard Supabase proyek Anda →{" "}
              <strong>Authentication → Providers → Google</strong> → aktifkan
              saklarnya, tempel <strong>Client ID</strong> &{" "}
              <strong>Client Secret</strong>, lalu klik <strong>Save</strong>.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-1.5">
            <p className="font-bold text-slate-900 dark:text-white">
              3. Tambahkan Alamat Redirect Web Anda di Supabase
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Masih di Supabase →{" "}
              <strong>Authentication → URL Configuration</strong> → masukkan
              alamat berikut ke daftar <strong>Redirect URLs</strong>:
            </p>
            <KotakSalin
              label="Redirect URL Aplikasi Anda"
              nilai={`${originBrowser}/auth/callback`}
            />
          </div>
        </div>

        {statusCek === "sudah" && (
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>Login Google sudah aktif! Halaman akan dimuat ulang...</span>
          </div>
        )}

        {statusCek === "belum" && (
          <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200">
            Google Auth masih terdeteksi belum aktif di Supabase. Pastikan Anda
            sudah klik <strong>Save</strong> di Supabase Providers → Google.
          </div>
        )}

        {/* Footer */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 border-t border-slate-200/70 dark:border-slate-800">
          <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={janganTampilkanLagi}
              onChange={(e) => setJanganTampilkanLagi(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#2563eb] focus:ring-[#2563eb]"
            />
            <span>Jangan tampilkan lagi di browser ini</span>
          </label>

          <div className="flex items-center gap-2 justify-end">
            <button
              type="button"
              onClick={tutupModal}
              className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 px-4 text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Nanti Saja
            </button>
            <button
              type="button"
              onClick={cekUlangStatus}
              disabled={sedangCek}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] disabled:opacity-50 px-4 text-xs sm:text-sm font-bold text-white shadow-xs transition-colors"
            >
              {sedangCek ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Memeriksa...</span>
                </>
              ) : (
                <>
                  <RefreshCw className="h-4 w-4" />
                  <span>Cek Ulang Status</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
