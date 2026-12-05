"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Database, Loader2, X } from "lucide-react";

interface ItemMigrasi {
  versi: string;
  deskripsi: string;
  berkas: string;
}

interface ResponStatusMigrasi {
  perluMigrasi: boolean;
  migrasiTertunda: ItemMigrasi[];
  postgresSiap: boolean;
}

export default function BannerMigrasiAdmin() {
  const [status, setStatus] = useState<ResponStatusMigrasi | null>(null);
  const [ditutup, setDitutup] = useState(false);
  const [sedangProses, setSedangProses] = useState(false);
  const [pesanSukses, setPesanSukses] = useState<string | null>(null);
  const [pesanError, setPesanError] = useState<string | null>(null);

  useEffect(() => {
    let aktif = true;
    fetch("/api/admin/migrasi", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ResponStatusMigrasi | null) => {
        if (aktif && data && typeof data.perluMigrasi === "boolean") {
          setStatus(data);
        }
      })
      .catch(() => {});
    return () => {
      aktif = false;
    };
  }, []);

  if (ditutup) return null;

  if (pesanSukses) {
    return (
      <div className="mb-4 rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/90 dark:bg-emerald-950/50 px-4 py-3 text-xs sm:text-sm text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span className="font-semibold">{pesanSukses}</span>
        </div>
        <button
          type="button"
          onClick={() => setDitutup(true)}
          aria-label="Tutup notifikasi"
          className="rounded-lg p-1 hover:bg-emerald-100 dark:hover:bg-emerald-900/50"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  if (!status || !status.perluMigrasi) return null;

  const tanganiPerbarui = async () => {
    setSedangProses(true);
    setPesanError(null);
    try {
      const res = await fetch("/api/admin/migrasi", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Gagal memperbarui database.");
      }
      setPesanSukses(data.pesan || "Database berhasil diperbarui.");
      setStatus({ ...status, perluMigrasi: false, migrasiTertunda: [] });
    } catch (err: unknown) {
      setPesanError(
        err instanceof Error ? err.message : "Gagal memperbarui database."
      );
    } finally {
      setSedangProses(false);
    }
  };

  return (
    <div className="mb-4 rounded-2xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/95 dark:bg-amber-950/50 p-3.5 sm:p-4 shadow-xs space-y-2.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300">
            <Database className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-bold text-amber-950 dark:text-amber-100">
              Pembaruan Database Tersedia ({status.migrasiTertunda.length}{" "}
              pembaruan)
            </p>
            {status.postgresSiap ? (
              <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5">
                Klik tombol di samping untuk menyesuaikan struktur database
                secara otomatis dengan versi aplikasi terbaru.
              </p>
            ) : (
              <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5">
                Jalankan berkas berikut di Supabase SQL Editor:{" "}
                <code className="font-mono font-semibold">
                  {status.migrasiTertunda.map((m) => m.berkas).join(", ")}
                </code>
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {status.postgresSiap && (
            <button
              type="button"
              onClick={tanganiPerbarui}
              disabled={sedangProses}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] disabled:opacity-50 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition-colors"
            >
              {sedangProses ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Memperbarui...
                </>
              ) : (
                <>
                  <Database className="h-3.5 w-3.5" />
                  Perbarui Sekarang
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => setDitutup(true)}
            aria-label="Tutup sementara"
            title="Tutup sementara"
            className="rounded-xl p-1.5 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {pesanError && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/60 px-3 py-2 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2">
          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
          <span>{pesanError}</span>
        </div>
      )}
    </div>
  );
}
