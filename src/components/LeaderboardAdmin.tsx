"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Trophy,
  Users,
  Award,
  CheckCircle2,
  Calendar,
  Search,
  RefreshCw,
  Clock,
  TrendingUp,
  FileSpreadsheet,
  Medal,
  Sparkles,
} from "lucide-react";

export interface ItemPeringkatAdmin {
  peringkat: number;
  peserta_id: string;
  nama_tampilan: string;
  nama_asli?: string;
  email?: string;
  nilai: number;
  grade?: string | null;
  durasi_detik: number;
  waktu_selesai: string;
  lulus: boolean;
  jumlah_percobaan: number;
  ujian_judul?: string;
}

export interface StatistikLeaderboard {
  total_peserta_unik: number;
  rata_rata_skor: number;
  tingkat_kelulusan: number;
  total_percobaan: number;
}

function formatDurasiSingkat(detik: number): string {
  if (detik <= 0) return "0 dtk";
  const mnt = Math.floor(detik / 60);
  const dtk = detik % 60;
  if (mnt > 0) return `${mnt}m ${dtk}s`;
  return `${dtk}s`;
}

function formatTanggalWIB(isoString: string): string {
  if (!isoString) return "—";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function LeaderboardAdmin({
  daftarUjianAwal,
}: {
  daftarUjianAwal: Array<{ id: string; judul: string }>;
}) {
  const [periode, setPeriode] = useState<"mingguan" | "bulanan" | "semua">(
    "mingguan"
  );
  const [ujianId, setUjianId] = useState<string>("semua");
  const [modeNilai, setModeNilai] = useState<"terbaru" | "rata_rata">(
    "terbaru"
  );
  const [kataKunci, setKataKunci] = useState("");

  const [papanPeringkat, setPapanPeringkat] = useState<ItemPeringkatAdmin[]>([]);
  const [statistik, setStatistik] = useState<StatistikLeaderboard>({
    total_peserta_unik: 0,
    rata_rata_skor: 0,
    tingkat_kelulusan: 0,
    total_percobaan: 0,
  });

  const [daftarUjian, setDaftarUjian] = useState(daftarUjianAwal);
  const [sedangMuat, setSedangMuat] = useState(true);
  const [errorPesan, setErrorPesan] = useState<string | null>(null);

  const muatData = useCallback(async () => {
    setSedangMuat(true);
    setErrorPesan(null);
    try {
      const params = new URLSearchParams({
        periode,
        mode_nilai: modeNilai,
        ...(ujianId !== "semua" ? { ujian_id: ujianId } : {}),
      });

      const res = await fetch(`/api/leaderboard?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(
          json.error || "Gagal memuat papan peringkat admin."
        );
      }

      setPapanPeringkat(json.papan_peringkat || []);
      if (json.statistik) {
        setStatistik(json.statistik);
      }
      if (json.daftar_ujian) {
        setDaftarUjian(json.daftar_ujian);
      }
    } catch (err: unknown) {
      setErrorPesan(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat memuat data."
      );
    } finally {
      setSedangMuat(false);
    }
  }, [periode, modeNilai, ujianId]);

  useEffect(() => {
    muatData();
  }, [muatData]);

  const peringkatTersaring = papanPeringkat.filter((item) => {
    if (!kataKunci.trim()) return true;
    const q = kataKunci.toLowerCase();
    const namaT = item.nama_tampilan?.toLowerCase() || "";
    const namaA = item.nama_asli?.toLowerCase() || "";
    const email = item.email?.toLowerCase() || "";
    return namaT.includes(q) || namaA.includes(q) || email.includes(q);
  });

  const top3 = peringkatTersaring.slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Kartu Ringkasan Metrik Leaderboard */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <div className="glass-card hover-lift rounded-2xl p-3.5 sm:p-5 shadow-xs">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="flex h-9 w-9 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl sm:rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-[#2563eb] dark:text-blue-400 border border-blue-100 dark:border-blue-900/60">
              <Users className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                Peserta Unik
              </p>
              <p className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-0.5 leading-tight">
                {statistik.total_peserta_unik}
              </p>
            </div>
          </div>
        </div>

        <div className="glass-card hover-lift rounded-2xl p-3.5 sm:p-5 shadow-xs">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="flex h-9 w-9 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl sm:rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/60">
              <CheckCircle2 className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                Tingkat Kelulusan
              </p>
              <p className="text-xl sm:text-2xl font-black text-emerald-700 dark:text-emerald-400 mt-0.5 leading-tight">
                {statistik.tingkat_kelulusan}%
              </p>
            </div>
          </div>
        </div>

        <div className="glass-card hover-lift rounded-2xl p-3.5 sm:p-5 shadow-xs">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="flex h-9 w-9 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl sm:rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-[#2563eb] dark:text-blue-400 border border-blue-100 dark:border-blue-900/60">
              <TrendingUp className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                Rata-rata Skor
              </p>
              <p className="text-xl sm:text-2xl font-black text-[#2563eb] dark:text-blue-400 mt-0.5 leading-tight">
                {statistik.rata_rata_skor}
              </p>
            </div>
          </div>
        </div>

        <div className="glass-card hover-lift rounded-2xl p-3.5 sm:p-5 shadow-xs">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="flex h-9 w-9 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-xl sm:rounded-2xl bg-orange-50 dark:bg-orange-950/60 text-[#ea580c] dark:text-orange-400 border border-orange-100 dark:border-orange-900/60">
              <FileSpreadsheet className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                Total Percobaan
              </p>
              <p className="text-xl sm:text-2xl font-black text-[#ea580c] dark:text-orange-400 mt-0.5 leading-tight">
                {statistik.total_percobaan}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Filter & Bar Pencarian */}
      <div className="glass-card rounded-2xl p-3.5 sm:p-5 shadow-xs flex flex-col gap-2.5 sm:gap-3">
        <div className="lg:order-1 order-2 flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="grid grid-cols-2 gap-2 lg:flex lg:flex-wrap lg:items-center lg:gap-2.5">
            {/* Periode */}
            <select
              value={periode}
              onChange={(e) =>
                setPeriode(e.target.value as "mingguan" | "bulanan" | "semua")
              }
              className="w-full lg:w-auto min-h-[40px] lg:min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/80 px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white focus:border-[#2563eb] focus:bg-white dark:focus:bg-slate-800 focus:outline-none"
            >
              <option value="mingguan">Periode: Minggu Ini</option>
              <option value="bulanan">Periode: Bulan Ini</option>
              <option value="semua">Periode: Semua Waktu</option>
            </select>

            {/* Mode Nilai */}
            <select
              value={modeNilai}
              onChange={(e) =>
                setModeNilai(e.target.value as "terbaru" | "rata_rata")
              }
              className="w-full lg:w-auto min-h-[40px] lg:min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/80 px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white focus:border-[#2563eb] focus:bg-white dark:focus:bg-slate-800 focus:outline-none"
            >
              <option value="terbaru">Nilai Percobaan Terakhir</option>
              <option value="rata_rata">Nilai Rata-rata Percobaan</option>
            </select>

            {/* Filter Ujian */}
            <select
              value={ujianId}
              onChange={(e) => setUjianId(e.target.value)}
              className="col-span-2 lg:col-span-1 w-full lg:w-auto min-h-[40px] lg:min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/80 px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white focus:border-[#2563eb] focus:bg-white dark:focus:bg-slate-800 focus:outline-none"
            >
              <option value="semua">Semua Ujian</option>
              {daftarUjian.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.judul}
                </option>
              ))}
            </select>
          </div>

          <div className="hidden lg:flex items-center gap-2">
            <button
              type="button"
              onClick={muatData}
              disabled={sedangMuat}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50"
              title="Segarkan Data"
            >
              <RefreshCw
                className={`h-4 w-4 ${sedangMuat ? "animate-spin" : ""}`}
              />
              <span>Segarkan</span>
            </button>
          </div>
        </div>

        {/* Input Pencarian (+ Tombol Segarkan ringkas di Mobile) */}
        <div className="lg:order-2 order-1 flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="pointer-events-none absolute left-3 sm:left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={kataKunci}
              onChange={(e) => setKataKunci(e.target.value)}
              placeholder="Cari berdasarkan nama peserta atau email..."
              className="w-full min-h-[40px] lg:min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/80 py-2 pl-9 sm:pl-10 pr-3 sm:pr-4 text-xs sm:text-sm text-slate-900 dark:text-white transition-colors focus:border-[#2563eb] focus:bg-white dark:focus:bg-slate-800 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={muatData}
            disabled={sedangMuat}
            aria-label="Segarkan Data"
            title="Segarkan Data"
            className="lg:hidden inline-flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${sedangMuat ? "animate-spin" : ""}`}
            />
          </button>
        </div>
      </div>

      {/* ==================================================================== *
       *  PODIUM 3 BESAR COMPACT 3-KOLOM (2 — 1 — 3) MOBILE & DESKTOP          *
       * ==================================================================== */}
      {!sedangMuat && top3.length > 0 && !kataKunci && (
        <div className="grid grid-cols-3 items-end gap-2 sm:gap-4 pt-1">
          {/* Juara 2 (Kiri — Perak / Slate Metallic) */}
          {top3[1] ? (
            <div className="min-w-0 rounded-2xl sm:rounded-3xl border-2 border-slate-300 dark:border-slate-700 bg-gradient-to-b from-slate-50 to-white dark:from-slate-800/80 dark:to-slate-900/90 p-2.5 sm:p-6 min-h-[164px] sm:min-h-[246px] text-center shadow-xs flex flex-col justify-between">
              <div className="space-y-1 sm:space-y-2.5">
                <div className="mx-auto flex h-8 w-8 sm:h-14 sm:w-14 items-center justify-center rounded-xl sm:rounded-2xl bg-slate-600 text-white shadow-md">
                  <Medal className="h-4 w-4 sm:h-7 sm:w-7" />
                </div>
                <span className="inline-block rounded-full bg-slate-200 dark:bg-slate-700 px-2 sm:px-3 py-0.5 text-[10px] sm:text-xs font-bold text-slate-700 dark:text-slate-200">
                  <span className="sm:hidden">#2 Perak</span>
                  <span className="hidden sm:inline">Peringkat 2 • Perak</span>
                </span>
                <h3 className="text-[11px] sm:text-base font-bold text-slate-900 dark:text-white truncate">
                  {top3[1].nama_tampilan}
                </h3>
                <p className="text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                  {top3[1].ujian_judul}
                </p>
                {top3[1].email && (
                  <p className="hidden sm:block text-[11px] text-slate-400 dark:text-slate-500 truncate">
                    {top3[1].email}
                  </p>
                )}
              </div>

              <div className="mt-2 sm:mt-4 pt-2 sm:pt-3 border-t border-slate-200 dark:border-slate-800">
                <div className="text-base sm:text-2xl font-black tabular-nums text-slate-900 dark:text-white leading-tight">
                  {top3[1].nilai}
                </div>
                <div className="flex items-center justify-center gap-1 text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 sm:mt-1 font-medium font-mono">
                  <Clock className="h-2.5 w-2.5 sm:h-3.5 sm:w-3.5 text-[#2563eb] shrink-0" />
                  <span className="truncate">{formatDurasiSingkat(top3[1].durasi_detik)}</span>
                </div>
              </div>
            </div>
          ) : (
            <div aria-hidden="true" />
          )}

          {/* Juara 1 (Tengah Lebih Tinggi — Emas / Oranye Amber Elegan #ea580c) */}
          {top3[0] && (
            <div className="min-w-0 rounded-2xl sm:rounded-3xl border-2 border-orange-400 dark:border-orange-500/60 bg-gradient-to-b from-orange-50/70 to-white dark:from-orange-950/40 dark:to-slate-900/90 p-2.5 sm:p-6 min-h-[188px] sm:min-h-[272px] text-center shadow-md shadow-orange-500/10 flex flex-col justify-between">
              <div className="space-y-1 sm:space-y-2.5">
                <div className="mx-auto flex h-10 w-10 sm:h-16 sm:w-16 items-center justify-center rounded-xl sm:rounded-2xl bg-[#ea580c] text-white shadow-lg shadow-orange-600/30">
                  <Trophy className="h-5 w-5 sm:h-8 sm:w-8" />
                </div>
                <span className="inline-block rounded-full bg-orange-100 dark:bg-orange-950/60 px-2 sm:px-3.5 py-0.5 text-[10px] sm:text-xs font-black text-orange-800 dark:text-orange-300 border border-orange-200 dark:border-orange-800/60">
                  <span className="sm:hidden">#1 Emas</span>
                  <span className="hidden sm:inline">Peringkat 1 • Emas</span>
                </span>
                <h3 className="text-xs sm:text-lg font-black text-slate-900 dark:text-white truncate">
                  {top3[0].nama_tampilan}
                </h3>
                <p className="text-[10px] sm:text-xs text-[#ea580c] dark:text-orange-400 font-bold truncate">
                  {top3[0].ujian_judul}
                </p>
                {top3[0].email && (
                  <p className="hidden sm:block text-[11px] text-slate-400 dark:text-slate-500 truncate">
                    {top3[0].email}
                  </p>
                )}
              </div>

              <div className="mt-2 sm:mt-4 pt-2 sm:pt-3 border-t border-orange-200 dark:border-orange-900/60">
                <div className="text-xl sm:text-3xl font-black tabular-nums text-[#ea580c] dark:text-orange-400 leading-tight">
                  {top3[0].nilai}
                </div>
                <div className="flex items-center justify-center gap-1 text-[10px] sm:text-xs text-slate-600 dark:text-slate-300 mt-0.5 sm:mt-1 font-semibold font-mono">
                  <Clock className="h-2.5 w-2.5 sm:h-3.5 sm:w-3.5 text-[#2563eb] shrink-0" />
                  <span className="truncate">{formatDurasiSingkat(top3[0].durasi_detik)}</span>
                </div>
              </div>
            </div>
          )}

          {/* Juara 3 (Kanan — Perunggu / Bronze Tembaga #9a3412) */}
          {top3[2] ? (
            <div className="min-w-0 rounded-2xl sm:rounded-3xl border-2 border-amber-600/60 dark:border-amber-700/60 bg-gradient-to-b from-amber-50/40 to-white dark:from-amber-950/30 dark:to-slate-900/90 p-2.5 sm:p-6 min-h-[152px] sm:min-h-[234px] text-center shadow-xs flex flex-col justify-between">
              <div className="space-y-1 sm:space-y-2.5">
                <div className="mx-auto flex h-8 w-8 sm:h-14 sm:w-14 items-center justify-center rounded-xl sm:rounded-2xl bg-[#9a3412] text-white shadow-md">
                  <Medal className="h-4 w-4 sm:h-7 sm:w-7" />
                </div>
                <span className="inline-block rounded-full bg-amber-100 dark:bg-amber-950/60 px-2 sm:px-3 py-0.5 text-[10px] sm:text-xs font-bold text-[#7c2d12] dark:text-amber-300">
                  <span className="sm:hidden">#3 Perunggu</span>
                  <span className="hidden sm:inline">Peringkat 3 • Perunggu</span>
                </span>
                <h3 className="text-[11px] sm:text-base font-bold text-slate-900 dark:text-white truncate">
                  {top3[2].nama_tampilan}
                </h3>
                <p className="text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                  {top3[2].ujian_judul}
                </p>
                {top3[2].email && (
                  <p className="hidden sm:block text-[11px] text-slate-400 dark:text-slate-500 truncate">
                    {top3[2].email}
                  </p>
                )}
              </div>

              <div className="mt-2 sm:mt-4 pt-2 sm:pt-3 border-t border-slate-200 dark:border-slate-800">
                <div className="text-base sm:text-2xl font-black tabular-nums text-slate-900 dark:text-white leading-tight">
                  {top3[2].nilai}
                </div>
                <div className="flex items-center justify-center gap-1 text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 sm:mt-1 font-medium font-mono">
                  <Clock className="h-2.5 w-2.5 sm:h-3.5 sm:w-3.5 text-[#2563eb] shrink-0" />
                  <span className="truncate">{formatDurasiSingkat(top3[2].durasi_detik)}</span>
                </div>
              </div>
            </div>
          ) : (
            <div aria-hidden="true" />
          )}
        </div>
      )}

      {/* ==================================================================== *
       *  TABEL DETAIL ADMIN DATA LENGKAP                                     *
       * ==================================================================== */}
      <div className="glass-card rounded-2xl overflow-hidden shadow-xs">
        <div className="border-b border-slate-100 dark:border-slate-800 px-5 py-4 bg-slate-50/60 dark:bg-slate-800/60 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-[#2563eb]" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Daftar Peringkat Peserta ({peringkatTersaring.length} Peserta)
            </h2>
          </div>
          <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 px-3 py-1 rounded-full">
            Data Penuh Administrator
          </span>
        </div>

        {sedangMuat ? (
          <div className="p-16 text-center text-sm font-medium text-slate-500 dark:text-slate-400">
            <RefreshCw className="mx-auto h-7 w-7 animate-spin text-[#2563eb]" />
            <p className="mt-2 font-semibold">Memuat data papan peringkat...</p>
          </div>
        ) : errorPesan ? (
          <div className="p-8 text-center text-sm font-semibold text-rose-600 dark:text-rose-400">
            {errorPesan}
          </div>
        ) : peringkatTersaring.length === 0 ? (
          <div className="p-16 text-center space-y-2">
            <Trophy className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
            <p className="text-base font-bold text-slate-800 dark:text-slate-200">
              Tidak ada data yang cocok dengan kriteria
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Coba ganti filter ujian, periode, atau kata kunci pencarian.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/75 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3.5 text-center">Peringkat</th>
                  <th className="px-5 py-3.5">Nama & Identitas Peserta</th>
                  <th className="px-5 py-3.5">Mata Ujian</th>
                  <th className="px-5 py-3.5 text-center">Skor Akhir</th>
                  <th className="px-5 py-3.5 text-center">Durasi</th>
                  <th className="px-5 py-3.5 text-center">Percobaan</th>
                  <th className="px-5 py-3.5">Waktu Selesai</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                {peringkatTersaring.map((item) => {
                  const adalahTop3 = item.peringkat <= 3;
                  return (
                    <tr
                      key={`${item.peserta_id}-${item.peringkat}`}
                      className={`transition-colors hover:bg-slate-50/60 dark:hover:bg-slate-800/50 ${
                        item.peringkat === 1
                          ? "bg-orange-50/25 dark:bg-orange-950/20"
                          : item.peringkat === 2
                          ? "bg-slate-50/50 dark:bg-slate-800/30"
                          : item.peringkat === 3
                          ? "bg-amber-50/20 dark:bg-amber-950/20"
                          : ""
                      }`}
                    >
                      {/* Peringkat */}
                      <td className="px-5 py-4 text-center">
                        {item.peringkat === 1 ? (
                          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#ea580c] text-white font-black text-sm shadow-xs">
                            1
                          </span>
                        ) : item.peringkat === 2 ? (
                          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-slate-600 text-white font-black text-sm shadow-xs">
                            2
                          </span>
                        ) : item.peringkat === 3 ? (
                          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#9a3412] text-white font-black text-sm shadow-xs">
                            3
                          </span>
                        ) : (
                          <span className="text-sm font-bold text-slate-600 dark:text-slate-400">
                            #{item.peringkat}
                          </span>
                        )}
                      </td>

                      {/* Peserta */}
                      <td className="px-5 py-4">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {item.nama_asli || item.nama_tampilan}
                        </div>
                        {item.email && (
                          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                            {item.email}
                          </div>
                        )}
                      </td>

                      {/* Ujian */}
                      <td className="px-5 py-4">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {item.ujian_judul || "Semua Ujian"}
                        </div>
                      </td>

                      {/* Nilai */}
                      <td className="px-5 py-4 text-center">
                        <span
                          className={`text-base font-black ${
                            adalahTop3 ? "text-[#ea580c]" : "text-slate-900 dark:text-white"
                          }`}
                        >
                          {item.nilai}
                        </span>
                      </td>

                      {/* Durasi */}
                      <td className="px-5 py-4 text-center text-xs font-semibold text-slate-600 dark:text-slate-400 font-mono">
                        {formatDurasiSingkat(item.durasi_detik)}
                      </td>

                      {/* Jumlah Percobaan */}
                      <td className="px-5 py-4 text-center text-xs font-semibold text-slate-600 dark:text-slate-400">
                        {item.jumlah_percobaan}x
                      </td>

                      {/* Waktu Selesai */}
                      <td className="px-5 py-4 text-xs text-slate-500 dark:text-slate-400">
                        {formatTanggalWIB(item.waktu_selesai)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
