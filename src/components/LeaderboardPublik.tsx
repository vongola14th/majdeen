"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Trophy,
  Medal,
  Clock,
  Calendar,
  Filter,
  RefreshCw,
  Search,
  CheckCircle2,
  TrendingUp,
  Award,
} from "lucide-react";
import { dapatkanInfoGrade } from "@/lib/grade";

export interface ItemPeringkat {
  peringkat: number;
  peserta_id: string;
  nama_tampilan: string;
  nilai: number;
  grade?: string | null;
  durasi_detik: number;
  waktu_selesai: string;
  lulus: boolean;
  jumlah_percobaan: number;
  ujian_judul?: string;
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
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function LeaderboardPublik({
  daftarUjianAwal,
}: {
  daftarUjianAwal: Array<{ id: string; judul: string }>;
}) {
  const [periode, setPeriode] = useState<"mingguan" | "bulanan">("mingguan");
  const [ujianId, setUjianId] = useState<string>("semua");
  const [modeNilai, setModeNilai] = useState<"terbaru" | "rata_rata">("terbaru");
  const [kataKunci, setKataKunci] = useState("");

  const [papanPeringkat, setPapanPeringkat] = useState<ItemPeringkat[]>([]);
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
        throw new Error(json.error || "Gagal memuat papan peringkat.");
      }

      setPapanPeringkat(json.papan_peringkat || []);
      if (json.daftar_ujian) {
        setDaftarUjian(json.daftar_ujian);
      }
    } catch (err: unknown) {
      setErrorPesan(
        err instanceof Error ? err.message : "Terjadi kesalahan saat memuat data."
      );
    } finally {
      setSedangMuat(false);
    }
  }, [periode, modeNilai, ujianId]);

  useEffect(() => {
    muatData();
  }, [muatData]);

  // Filter pencarian nama
  const peringkatTersaring = papanPeringkat.filter((item) =>
    kataKunci.trim()
      ? item.nama_tampilan.toLowerCase().includes(kataKunci.trim().toLowerCase())
      : true
  );

  const top3 = peringkatTersaring.slice(0, 3);
  const sisaPeringkat = peringkatTersaring.slice(3);

  return (
    <div className="space-y-6">
      {/* ==================================================================== *
       *  FILTER & PENGATURAN TAMPILAN (Compact Mobile-First >= 44px)          *
       * ==================================================================== */}
      <div className="glass-card rounded-2xl sm:rounded-3xl p-3 sm:p-5 space-y-2.5 sm:space-y-3.5 shadow-xl border border-slate-200/80 dark:border-slate-800">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          {/* Tab Periode Mingguan vs Bulanan */}
          <div className="flex rounded-xl sm:rounded-2xl bg-slate-100 dark:bg-slate-800/80 p-1 min-h-[44px] border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setPeriode("mingguan")}
              className={`flex-1 rounded-lg sm:rounded-xl px-3 py-1.5 text-xs sm:text-sm font-bold transition-all min-h-[36px] flex items-center justify-center gap-1.5 ${
                periode === "mingguan"
                  ? "bg-[#2563eb] text-white shadow-md shadow-blue-500/20"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Calendar className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span>Minggu Ini</span>
            </button>
            <button
              type="button"
              onClick={() => setPeriode("bulanan")}
              className={`flex-1 rounded-lg sm:rounded-xl px-3 py-1.5 text-xs sm:text-sm font-bold transition-all min-h-[36px] flex items-center justify-center gap-1.5 ${
                periode === "bulanan"
                  ? "bg-[#2563eb] text-white shadow-md shadow-blue-500/20"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Calendar className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span>Bulan Ini</span>
            </button>
          </div>

          {/* Filter Dropdown Ujian & Mode Nilai (2 kolom sejajar di mobile) */}
          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 sm:gap-3">
            {/* Filter Ujian */}
            <div className="min-w-0 sm:w-60">
              <select
                value={ujianId}
                onChange={(e) => setUjianId(e.target.value)}
                aria-label="Filter Ujian"
                className="w-full min-h-[44px] rounded-xl sm:rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white focus:border-[#2563eb] focus:outline-none focus:ring-2 focus:ring-blue-500/20 truncate"
              >
                <option value="semua">Semua Ujian</option>
                {daftarUjian.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.judul}
                  </option>
                ))}
              </select>
            </div>

            {/* Mode Nilai */}
            <div className="min-w-0 sm:w-48">
              <select
                value={modeNilai}
                onChange={(e) =>
                  setModeNilai(e.target.value as "terbaru" | "rata_rata")
                }
                aria-label="Mode Nilai"
                className="w-full min-h-[44px] rounded-xl sm:rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white focus:border-[#2563eb] focus:outline-none focus:ring-2 focus:ring-blue-500/20 truncate"
              >
                <option value="terbaru">Nilai Terakhir</option>
                <option value="rata_rata">Nilai Rata-rata</option>
              </select>
            </div>
          </div>
        </div>

        {/* Bar Pencarian Nama Peserta + Tombol Segarkan sejajar */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={kataKunci}
              onChange={(e) => setKataKunci(e.target.value)}
              placeholder="Cari nama peserta..."
              className="w-full min-h-[44px] rounded-xl sm:rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 py-2 pl-9 pr-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#2563eb] focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <button
            type="button"
            onClick={muatData}
            disabled={sedangMuat}
            aria-label="Segarkan Papan Peringkat"
            title="Segarkan Papan Peringkat"
            className="tombol-sekunder shrink-0 !min-h-[44px] !min-w-[44px] !px-3 !rounded-xl sm:!rounded-2xl"
          >
            <RefreshCw className={`h-4 w-4 ${sedangMuat ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline text-sm">Segarkan</span>
          </button>
        </div>
      </div>

      {/* ==================================================================== *
       *  PODIUM 3 BESAR COMPACT 3-KOLOM (2 — 1 — 3) MOBILE & DESKTOP          *
       * ==================================================================== */}
      {!sedangMuat && top3.length > 0 && !kataKunci && (
        <div className="grid grid-cols-3 items-end gap-2 sm:gap-4 pt-2">
          {/* Juara 2 (Kiri — Perak / Slate Metallic) */}
          {top3[1] ? (
            <div className="min-w-0 glass-card rounded-2xl sm:rounded-3xl p-2.5 sm:p-5 min-h-[164px] sm:min-h-[236px] text-center border-2 border-slate-300/80 dark:border-slate-600/60 relative flex flex-col justify-between shadow-md">
              <div className="space-y-1 sm:space-y-2">
                <div className="mx-auto flex h-8 w-8 sm:h-12 sm:w-12 items-center justify-center rounded-xl sm:rounded-2xl bg-slate-600 text-white shadow-md">
                  <Medal className="h-4 w-4 sm:h-6 sm:w-6" />
                </div>
                <span className="inline-block rounded-full bg-slate-100 dark:bg-slate-800 px-2 sm:px-3 py-0.5 text-[10px] sm:text-xs font-bold text-slate-700 dark:text-slate-300">
                  <span className="sm:hidden">#2 Perak</span>
                  <span className="hidden sm:inline">Peringkat 2 • Perak</span>
                </span>
                <h3 className="text-[11px] sm:text-base font-bold text-slate-900 dark:text-white truncate">
                  {top3[1].nama_tampilan}
                </h3>
                <p className="text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                  {top3[1].ujian_judul}
                </p>
              </div>

              <div className="mt-2 sm:mt-4 pt-2 sm:pt-3 border-t border-slate-200 dark:border-slate-800">
                <div className="text-base sm:text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white leading-tight">
                  {top3[1].nilai}
                </div>
                <div className="flex items-center justify-center gap-1 text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 sm:mt-1 font-medium">
                  <Clock className="h-2.5 w-2.5 sm:h-3.5 sm:w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                  <span className="truncate">{formatDurasiSingkat(top3[1].durasi_detik)}</span>
                </div>
              </div>
            </div>
          ) : (
            <div aria-hidden="true" />
          )}

          {/* Juara 1 (Tengah Lebih Tinggi — Emas / Amber Elegan #ea580c) */}
          {top3[0] && (
            <div className="min-w-0 glass-card rounded-2xl sm:rounded-3xl p-2.5 sm:p-6 min-h-[188px] sm:min-h-[264px] text-center border-2 border-orange-500 bg-gradient-to-b from-orange-50/80 via-white/90 to-orange-50/40 dark:from-orange-950/55 dark:via-slate-900/90 dark:to-orange-950/30 relative flex flex-col justify-between shadow-xl shadow-orange-500/10">
              <div className="space-y-1 sm:space-y-2">
                <div className="mx-auto flex h-10 w-10 sm:h-14 sm:w-14 items-center justify-center rounded-xl sm:rounded-2xl bg-[#ea580c] text-white shadow-lg shadow-orange-600/30">
                  <Trophy className="h-5 w-5 sm:h-7 sm:w-7" />
                </div>
                <span className="inline-block rounded-full bg-orange-100 dark:bg-orange-900/60 px-2 sm:px-3 py-0.5 text-[10px] sm:text-xs font-black text-[#c2410c] dark:text-orange-300 border border-orange-200 dark:border-orange-800/60">
                  <span className="sm:hidden">#1 Emas</span>
                  <span className="hidden sm:inline">Peringkat 1 • Emas</span>
                </span>
                <h3 className="text-xs sm:text-lg font-black text-slate-900 dark:text-white truncate">
                  {top3[0].nama_tampilan}
                </h3>
                <p className="text-[10px] sm:text-xs text-[#ea580c] dark:text-orange-400 font-semibold truncate">
                  {top3[0].ujian_judul}
                </p>
              </div>

              <div className="mt-2 sm:mt-4 pt-2 sm:pt-3 border-t border-orange-200 dark:border-orange-900/60">
                <div className="text-xl sm:text-3xl font-black tabular-nums text-[#ea580c] dark:text-orange-400 leading-tight">
                  {top3[0].nilai}
                </div>
                <div className="flex items-center justify-center gap-1 text-[10px] sm:text-xs text-slate-600 dark:text-slate-400 mt-0.5 sm:mt-1 font-semibold">
                  <Clock className="h-2.5 w-2.5 sm:h-3.5 sm:w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                  <span className="truncate">{formatDurasiSingkat(top3[0].durasi_detik)}</span>
                </div>
              </div>
            </div>
          )}

          {/* Juara 3 (Kanan — Perunggu / Bronze Tembaga #9a3412) */}
          {top3[2] ? (
            <div className="min-w-0 glass-card rounded-2xl sm:rounded-3xl p-2.5 sm:p-5 min-h-[152px] sm:min-h-[224px] text-center border-2 border-amber-700/60 dark:border-amber-700/50 relative flex flex-col justify-between shadow-md">
              <div className="space-y-1 sm:space-y-2">
                <div className="mx-auto flex h-8 w-8 sm:h-12 sm:w-12 items-center justify-center rounded-xl sm:rounded-2xl bg-[#9a3412] text-white shadow-md">
                  <Medal className="h-4 w-4 sm:h-6 sm:w-6" />
                </div>
                <span className="inline-block rounded-full bg-amber-100 dark:bg-amber-950/60 px-2 sm:px-3 py-0.5 text-[10px] sm:text-xs font-bold text-[#7c2d12] dark:text-amber-400 border border-amber-200 dark:border-amber-800/60">
                  <span className="sm:hidden">#3 Perunggu</span>
                  <span className="hidden sm:inline">Peringkat 3 • Perunggu</span>
                </span>
                <h3 className="text-[11px] sm:text-base font-bold text-slate-900 dark:text-white truncate">
                  {top3[2].nama_tampilan}
                </h3>
                <p className="text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                  {top3[2].ujian_judul}
                </p>
              </div>

              <div className="mt-2 sm:mt-4 pt-2 sm:pt-3 border-t border-slate-200 dark:border-slate-800">
                <div className="text-base sm:text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white leading-tight">
                  {top3[2].nilai}
                </div>
                <div className="flex items-center justify-center gap-1 text-[10px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 sm:mt-1 font-medium">
                  <Clock className="h-2.5 w-2.5 sm:h-3.5 sm:w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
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
       *  TABEL LENGKAP PAPAN PERINGKAT                                       *
       * ==================================================================== */}
      <div className="glass-card rounded-3xl overflow-hidden shadow-xl border border-slate-200/80 dark:border-slate-800">
        <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-4 bg-slate-50/70 dark:bg-slate-900/70 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Peringkat Peserta ({peringkatTersaring.length} Peserta)
            </h2>
          </div>
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Tie-Break: Nilai &gt; Durasi &gt; Waktu Selesai
          </span>
        </div>

        {sedangMuat ? (
          <div className="p-12 text-center text-sm font-medium text-slate-500 dark:text-slate-400">
            Memuat data papan peringkat...
          </div>
        ) : errorPesan ? (
          <div className="p-8 text-center text-sm font-semibold text-rose-600 dark:text-rose-400">
            {errorPesan}
          </div>
        ) : peringkatTersaring.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <Trophy className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-700" />
            <p className="text-base font-bold text-slate-900 dark:text-white">
              Belum ada data pengerjaan pada periode ini
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Peringkat akan otomatis terisi setelah peserta menyelesaikan ujian.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50/80 dark:bg-slate-800/80 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3.5 px-4 text-center w-16">Peringkat</th>
                  <th className="py-3.5 px-4">Nama Peserta</th>
                  <th className="py-3.5 px-4 hidden md:table-cell">Ujian</th>
                  <th className="py-3.5 px-4 text-center w-28">Durasi</th>
                  <th className="py-3.5 px-4 text-right w-24">Nilai</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {peringkatTersaring.map((item) => {
                  let badgePeringkat = (
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300">
                      {item.peringkat}
                    </span>
                  );

                  if (item.peringkat === 1) {
                    badgePeringkat = (
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#ea580c] text-xs font-black text-white shadow-md">
                        1
                      </span>
                    );
                  } else if (item.peringkat === 2) {
                    badgePeringkat = (
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-slate-600 text-xs font-bold text-white shadow">
                        2
                      </span>
                    );
                  } else if (item.peringkat === 3) {
                    badgePeringkat = (
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-[#9a3412] text-xs font-bold text-white shadow">
                        3
                      </span>
                    );
                  }

                  return (
                    <tr
                      key={`${item.peserta_id}-${item.peringkat}`}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors min-h-[48px]"
                    >
                      <td className="py-3.5 px-4 text-center">
                        {badgePeringkat}
                      </td>

                      <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-white">
                        <div className="flex flex-col">
                          <span>{item.nama_tampilan}</span>
                          <span className="md:hidden text-xs text-slate-500 dark:text-slate-400 font-normal">
                            {item.ujian_judul}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300 hidden md:table-cell text-xs font-medium">
                        {item.ujian_judul}
                      </td>

                      <td className="py-3.5 px-4 text-center text-xs text-slate-500 dark:text-slate-400 font-medium">
                        {formatDurasiSingkat(item.durasi_detik)}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex flex-col items-end">
                          <span
                            className={`text-base font-black ${
                              item.peringkat === 1
                                ? "text-[#ea580c] dark:text-orange-400"
                                : item.nilai >= 70
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-slate-900 dark:text-white"
                            }`}
                          >
                            {item.nilai}
                          </span>
                          {item.lulus && item.grade && (
                            <span className="text-[10px] font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 px-1.5 py-0.5 rounded mt-0.5 border border-blue-200 dark:border-blue-900/40">
                              {dapatkanInfoGrade(item.grade).label}
                            </span>
                          )}
                        </div>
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
