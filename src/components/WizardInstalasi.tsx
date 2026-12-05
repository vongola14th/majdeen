"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";

interface StatusRespon {
  status: "terinstal" | "belum_terinstal" | "env_belum_siap" | "error";
  tabelSiap: boolean;
  sudahAdaAdmin: boolean;
  pesanError: string | null;
  butuhToken: boolean;
  env: {
    supabaseUrl: boolean;
    supabaseAnonKey: boolean;
    supabaseServiceKey: boolean;
    postgresUrl: boolean;
    installTokenConfigured: boolean;
  };
}

export default function WizardInstalasi() {
  const [memuatStatus, setMemuatStatus] = useState(true);
  const [infoStatus, setInfoStatus] = useState<StatusRespon | null>(null);
  const [langkah, setLangkah] = useState<1 | 2 | 3 | 4>(1);

  const [token, setToken] = useState("");
  const [tampilkanToken, setTampilkanToken] = useState(false);
  const [tokenFokus, setTokenFokus] = useState(false);
  const [namaSitus, setNamaSitus] = useState("ArkanaCBT");
  const [teksSambutan, setTeksSambutan] = useState("");
  const [namaAdmin, setNamaAdmin] = useState("");
  const [emailAdmin, setEmailAdmin] = useState("");
  const [kataSandi, setKataSandi] = useState("");

  const [sedangProses, setSedangProses] = useState(false);
  const [pesanError, setPesanError] = useState<string | null>(null);
  const [pesanSukses, setPesanSukses] = useState<string | null>(null);
  const [vapidAktif, setVapidAktif] = useState(false);

  const muatStatus = useCallback(async () => {
    setMemuatStatus(true);
    setPesanError(null);
    try {
      const res = await fetch("/api/install/status", { cache: "no-store" });
      const data = await res.json();

      if (res.status === 403 && data?.status === "terinstal") {
        window.location.href = "/";
        return;
      }

      if (!res.ok) {
        throw new Error(data?.error || "Gagal memeriksa status instalasi.");
      }

      setInfoStatus(data as StatusRespon);
      if (data.tabelSiap) {
        setLangkah((prev) => (prev < 3 ? 3 : prev));
      }
    } catch (err: unknown) {
      setPesanError(
        err instanceof Error
          ? err.message
          : "Tidak dapat menghubungi server instalasi."
      );
    } finally {
      setMemuatStatus(false);
    }
  }, []);

  useEffect(() => {
    muatStatus();
  }, [muatStatus]);

  const envDasarLengkap = Boolean(
    infoStatus?.env.supabaseUrl &&
      infoStatus?.env.supabaseAnonKey &&
      infoStatus?.env.supabaseServiceKey &&
      infoStatus?.env.postgresUrl
  );

  const tanganiInisialisasiDb = async (e: React.FormEvent) => {
    e.preventDefault();
    setSedangProses(true);
    setPesanError(null);
    setPesanSukses(null);

    try {
      const res = await fetch("/api/install/database", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Gagal menginisialisasi database.");
      }

      setPesanSukses(data.pesan || "Database berhasil diinisialisasi.");
      setLangkah(3);
    } catch (err: unknown) {
      setPesanError(
        err instanceof Error ? err.message : "Gagal menginisialisasi database."
      );
    } finally {
      setSedangProses(false);
    }
  };

  const tanganiSelesaiInstalasi = async (e: React.FormEvent) => {
    e.preventDefault();
    setSedangProses(true);
    setPesanError(null);
    setPesanSukses(null);

    try {
      const res = await fetch("/api/install/selesai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          nama_situs: namaSitus,
          teks_sambutan: teksSambutan,
          nama_admin: namaAdmin,
          email_admin: emailAdmin,
          kata_sandi: kataSandi,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Gagal menyelesaikan instalasi.");
      }

      setVapidAktif(Boolean(data.vapidAktif));
      setPesanSukses(data.pesan || "Instalasi selesai.");
      setLangkah(4);
    } catch (err: unknown) {
      setPesanError(
        err instanceof Error ? err.message : "Gagal menyelesaikan instalasi."
      );
    } finally {
      setSedangProses(false);
    }
  };

  const renderInputToken = (denganTooltip: boolean) => (
    <div className="relative">
      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
        Kode Keamanan Instalasi
      </label>
      <div className="relative">
        <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <input
          type={tampilkanToken ? "text" : "password"}
          required
          value={token}
          onFocus={() => setTokenFokus(true)}
          onBlur={() => setTokenFokus(false)}
          onChange={(e) => setToken(e.target.value)}
          placeholder="Masukkan kode rahasia yang Anda buat saat memasang aplikasi"
          className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-10 pr-11 py-2 text-sm text-slate-900 dark:text-white focus:border-[#2563eb] focus:outline-none"
        />
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setTampilkanToken((prev) => !prev)}
          aria-label={tampilkanToken ? "Sembunyikan kode" : "Lihat kode"}
          title={tampilkanToken ? "Sembunyikan kode" : "Lihat kode"}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
        >
          {tampilkanToken ? (
            <EyeOff className="h-4 w-4" />
          ) : (
            <Eye className="h-4 w-4" />
          )}
        </button>
      </div>

      {denganTooltip && tokenFokus && (
        <div className="absolute left-0 right-0 top-full mt-2 z-30 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 shadow-xl text-xs text-slate-700 dark:text-slate-200">
          Isi dengan kode yang kamu buat di Vercel di tahap sebelumnya.
        </div>
      )}
    </div>
  );

  return (
    <div className="glass-card !bg-white/94 dark:!bg-slate-900/92 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 rounded-3xl p-5 sm:p-7 shadow-lg space-y-5">
      {/* Indikator Langkah */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { no: 1, label: "Koneksi" },
          { no: 2, label: "Siapkan Data" },
          { no: 3, label: "Akun Admin" },
        ].map((item) => {
          const selesai = langkah > item.no;
          const aktif = langkah === item.no;
          return (
            <div
              key={item.no}
              className={`rounded-xl border px-3 py-2 text-center text-xs font-bold transition-colors ${
                selesai
                  ? "border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300"
                  : aktif
                    ? "border-blue-300 dark:border-blue-700 bg-blue-50 dark:bg-blue-950/60 text-[#2563eb] dark:text-blue-300"
                    : "border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-slate-400"
              }`}
            >
              {selesai ? "✓ " : `${item.no}. `}
              {item.label}
            </div>
          );
        })}
      </div>

      {/* Notifikasi Error / Sukses */}
      {pesanError && (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 p-3.5 text-xs sm:text-sm text-rose-800 dark:text-rose-200 flex items-start gap-2.5">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
          <span>{pesanError}</span>
        </div>
      )}

      {pesanSukses && langkah !== 4 && (
        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 p-3.5 text-xs sm:text-sm text-emerald-800 dark:text-emerald-200 flex items-start gap-2.5">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
          <span>{pesanSukses}</span>
        </div>
      )}

      {/* LANGKAH 1: PEMERIKSAAN KONEKSI */}
      {langkah === 1 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#2563eb]" />
              Memeriksa Kesiapan Server
            </h2>
            <button
              type="button"
              onClick={muatStatus}
              disabled={memuatStatus}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${memuatStatus ? "animate-spin" : ""}`}
              />
              Cek Ulang
            </button>
          </div>

          {memuatStatus ? (
            <div className="py-8 flex items-center justify-center gap-2 text-xs sm:text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-[#2563eb]" />
              Memeriksa kesiapan server...
            </div>
          ) : infoStatus ? (
            <>
              <div className="space-y-2 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5 text-xs">
                {[
                  {
                    label: "Alamat Server Database",
                    ok: infoStatus.env.supabaseUrl,
                  },
                  {
                    label: "Kunci Akses Publik",
                    ok: infoStatus.env.supabaseAnonKey,
                  },
                  {
                    label: "Kunci Akses Admin",
                    ok: infoStatus.env.supabaseServiceKey,
                  },
                  {
                    label: "Jalur Koneksi Database",
                    ok: infoStatus.env.postgresUrl,
                  },
                  {
                    label: "Kode Keamanan Instalasi",
                    ok:
                      infoStatus.env.installTokenConfigured ||
                      !infoStatus.butuhToken,
                  },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between gap-2 py-1"
                  >
                    <span className="text-slate-700 dark:text-slate-300 font-medium">
                      {row.label}
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        row.ok
                          ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300"
                          : "bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300"
                      }`}
                    >
                      {row.ok ? "Siap" : "Belum siap"}
                    </span>
                  </div>
                ))}
              </div>

              {!envDasarLengkap && (
                <div className="rounded-2xl border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40 p-3.5 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                  <p className="font-bold">Menunggu Koneksi Database</p>
                  <p>
                    Jika Anda baru saja memasang aplikasi, tunggu 1–2 menit
                    hingga koneksi database tersambung otomatis, lalu tekan{" "}
                    <strong>Cek Ulang</strong>.
                  </p>
                </div>
              )}

              {infoStatus.butuhToken &&
                !infoStatus.env.installTokenConfigured && (
                  <div className="rounded-2xl border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 p-3.5 text-xs text-rose-800 dark:text-rose-200">
                    <strong>Kode Keamanan belum diisi:</strong> Tambahkan{" "}
                    <code>INSTALL_TOKEN</code> di pengaturan Vercel lalu muat
                    ulang halaman ini.
                  </div>
                )}

              <button
                type="button"
                disabled={
                  !envDasarLengkap ||
                  (infoStatus.butuhToken &&
                    !infoStatus.env.installTokenConfigured)
                }
                onClick={() => setLangkah(infoStatus.tabelSiap ? 3 : 2)}
                className="w-full min-h-[44px] rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] disabled:opacity-50 text-sm font-bold text-white shadow-xs transition-colors"
              >
                Lanjut
              </button>
            </>
          ) : null}
        </div>
      )}

      {/* LANGKAH 2: SIAPKAN PENYIMPANAN DATA */}
      {langkah === 2 && (
        <form onSubmit={tanganiInisialisasiDb} className="space-y-4">
          <div className="space-y-1">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Database className="h-4 w-4 text-[#2563eb]" />
              Siapkan Penyimpanan Data
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Tekan tombol di bawah untuk menyiapkan ruang penyimpanan data
              ujian, soal, peserta, dan sertifikat secara otomatis.
            </p>
          </div>

          {infoStatus?.butuhToken && renderInputToken(true)}

          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setLangkah(1)}
              disabled={sedangProses}
              className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 px-4 text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Kembali
            </button>
            <button
              type="submit"
              disabled={sedangProses}
              className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] disabled:opacity-50 text-sm font-bold text-white shadow-xs transition-colors"
            >
              {sedangProses ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Sedang Menyiapkan...
                </>
              ) : (
                <>
                  <Database className="h-4 w-4" />
                  Siapkan Sekarang
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* LANGKAH 3: IDENTITAS LEMBAGA & ADMIN PERTAMA */}
      {langkah === 3 && (
        <form onSubmit={tanganiSelesaiInstalasi} className="space-y-3.5">
          <div className="space-y-1">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-[#2563eb]" />
              Identitas Lembaga & Akun Admin
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Isi nama lembaga Anda dan buat akun Admin pertama untuk mulai
              mengelola ujian.
            </p>
          </div>

          {infoStatus?.butuhToken && renderInputToken(false)}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Nama Lembaga / Sekolah *
              </label>
              <input
                type="text"
                required
                value={namaSitus}
                onChange={(e) => setNamaSitus(e.target.value)}
                placeholder="Contoh: CBT Ma'had Al-Ilmu"
                className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-[#2563eb] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Nama Lengkap Admin *
              </label>
              <input
                type="text"
                required
                value={namaAdmin}
                onChange={(e) => setNamaAdmin(e.target.value)}
                placeholder="Nama administrator utama"
                className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-[#2563eb] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
              Kalimat Sambutan (Opsional)
            </label>
            <input
              type="text"
              value={teksSambutan}
              onChange={(e) => setTeksSambutan(e.target.value)}
              placeholder="Selamat datang di portal ujian online lembaga kami."
              className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-[#2563eb] focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Email Admin *
              </label>
              <input
                type="email"
                required
                value={emailAdmin}
                onChange={(e) => setEmailAdmin(e.target.value)}
                placeholder="admin@lembaga.id"
                className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-[#2563eb] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1">
                Kata Sandi Admin (Min. 8) *
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={kataSandi}
                onChange={(e) => setKataSandi(e.target.value)}
                placeholder="Minimal 8 karakter"
                className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-[#2563eb] focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={sedangProses}
            className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] disabled:opacity-50 text-sm font-bold text-white shadow-xs transition-colors mt-2"
          >
            {sedangProses ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Menyimpan...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Selesaikan Penyiapan
              </>
            )}
          </button>
        </form>
      )}

      {/* LANGKAH 4: SELESAI */}
      {langkah === 4 && (
        <div className="py-4 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-black text-slate-900 dark:text-white">
              Aplikasi Siap Digunakan!
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              Akun Admin utama sudah aktif dan penyiapan awal telah selesai.
              Silakan masuk untuk mulai mengelola ujian.
            </p>
          </div>
          <Link
            href="/login"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] px-6 text-sm font-bold text-white shadow-xs transition-colors"
          >
            Masuk Sekarang
          </Link>
        </div>
      )}
    </div>
  );
}
