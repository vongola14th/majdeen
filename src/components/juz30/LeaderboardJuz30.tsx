"use client";

import { useEffect, useState, useCallback } from "react";
import { Trophy, Crown, Star, Flame, EyeOff, RefreshCw, ShieldCheck } from "lucide-react";
import { DAFTAR_SURAT_JUZ30 } from "@/lib/juz30";
import type { ModeJuz30 } from "@/lib/juz30/tipe";

interface BarisPeringkatJuz30 {
  peringkat: number;
  peserta_id: string;
  nama: string;
  adalah_saya: boolean;
  tampil_anonim: boolean;
  surat_tuntas: number;
  poin_bobot: number;
  bintang_surat?: number;
  kesalahan_terkecil?: number;
  xp: number;
  streak_hari: number;
}

export default function LeaderboardJuz30({
  tampilAnonimAwal,
  adalahDemoAdmin,
  onUbahAnonim,
}: {
  tampilAnonimAwal: boolean;
  adalahDemoAdmin: boolean;
  onUbahAnonim: (nilaiBaru: boolean) => void;
}) {
  const [mode, setMode] = useState<ModeJuz30>("murojaah");
  const [surat, setSurat] = useState<string>("semua");
  const [memuat, setMemuat] = useState(true);
  const [aktif, setAktif] = useState(true);
  const [pesanNonaktif, setPesanNonaktif] = useState<string | null>(null);
  const [daftar, setDaftar] = useState<BarisPeringkatJuz30[]>([]);
  const [posisiSaya, setPosisiSaya] = useState<BarisPeringkatJuz30 | null>(null);
  const [tampilAnonim, setTampilAnonim] = useState(tampilAnonimAwal);
  const [sedangSimpanAnonim, setSedangSimpanAnonim] = useState(false);

  const muatLeaderboard = useCallback(async () => {
    setMemuat(true);
    try {
      const res = await fetch(
        `/api/juz30/leaderboard?mode=${mode}&surat=${encodeURIComponent(surat)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (!res.ok) {
        setAktif(false);
        setPesanNonaktif(data.error || "Gagal memuat papan peringkat.");
        return;
      }
      setAktif(Boolean(data.aktif));
      setPesanNonaktif(data.pesan || null);
      setDaftar(data.daftar || []);
      setPosisiSaya(data.posisi_saya || null);
    } catch {
      setAktif(false);
      setPesanNonaktif("Tidak dapat terhubung ke server.");
    } finally {
      setMemuat(false);
    }
  }, [mode, surat]);

  useEffect(() => {
    void muatLeaderboard();
  }, [muatLeaderboard]);

  const tanganiToggleAnonim = async (nilaiBaru: boolean) => {
    if (adalahDemoAdmin) return;
    setSedangSimpanAnonim(true);
    setTampilAnonim(nilaiBaru);
    try {
      const res = await fetch("/api/juz30/preferensi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tampil_anonim: nilaiBaru }),
      });
      if (res.ok) {
        onUbahAnonim(nilaiBaru);
        void muatLeaderboard();
      } else {
        setTampilAnonim(!nilaiBaru);
      }
    } catch {
      setTampilAnonim(!nilaiBaru);
    } finally {
      setSedangSimpanAnonim(false);
    }
  };

  const daftarSuratPendekKePanjang = [...DAFTAR_SURAT_JUZ30.surat].reverse();
  const top3 = daftar.slice(0, 3);
  const sisa = daftar.slice(3);

  return (
    <div className="space-y-4">
      {/* Bar Kontrol Mode, Filter Surat, & Privasi Hamba Allah */}
      <div className="glass-card rounded-2xl p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Sub-Tab Mode: Murojaah (Emas) vs Menghafal (Biru) */}
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800/80 p-1">
            <button
              type="button"
              onClick={() => setMode("murojaah")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                mode === "murojaah"
                  ? "bg-amber-500 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Murojaah (Emas)
            </button>
            <button
              type="button"
              onClick={() => setMode("menghafal")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                mode === "menghafal"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Menghafal (Biru)
            </button>
          </div>

          <select
            value={surat}
            onChange={(e) => setSurat(e.target.value)}
            aria-label="Filter cakupan surat"
            className="min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:border-emerald-500 focus:outline-none"
          >
            <option value="semua">Semua Juz 30 (37 Surat)</option>
            {daftarSuratPendekKePanjang.map((s) => (
              <option key={s.nomor} value={String(s.nomor)}>
                {s.nomor}. {s.nama_latin} ({s.jumlah_kata} kata)
              </option>
            ))}
          </select>
        </div>

        {/* Opsi Tampil Anonim ("Hamba Allah") */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={tampilAnonim}
              disabled={sedangSimpanAnonim || adalahDemoAdmin}
              onChange={(e) => tanganiToggleAnonim(e.target.checked)}
              className="h-4 w-4 rounded accent-emerald-600"
            />
            <EyeOff className="h-3.5 w-3.5 text-slate-400" />
            <span>
              Tampil sebagai <strong>&ldquo;Hamba Allah&rdquo;</strong> di papan peringkat
            </span>
          </label>

          <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
            <span>Anti-ganda &amp; khusus peserta</span>
          </span>
        </div>
      </div>

      {memuat ? (
        <div className="glass-card rounded-3xl p-10 flex flex-col items-center justify-center gap-2 text-slate-500 dark:text-slate-400">
          <RefreshCw className="h-6 w-6 animate-spin text-emerald-600" />
          <p className="text-xs font-semibold">Memuat papan peringkat...</p>
        </div>
      ) : !aktif ? (
        <div className="glass-card rounded-3xl p-8 text-center space-y-2">
          <Trophy className="h-8 w-8 mx-auto text-slate-400" />
          <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
            Papan Peringkat Belum Diaktifkan
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {pesanNonaktif ||
              "Admin dapat mengaktifkan Papan Peringkat Juz 30 melalui menu Pengaturan Situs."}
          </p>
        </div>
      ) : daftar.length === 0 ? (
        <div className="glass-card rounded-3xl p-8 text-center space-y-2">
          <Trophy className="h-8 w-8 mx-auto text-amber-500/80" />
          <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
            Belum Ada Data Peringkat
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Jadilah yang pertama menyelesaikan surat di mode{" "}
            {mode === "murojaah" ? "Murojaah" : "Menghafal"}!
          </p>
        </div>
      ) : (
        <>
          {/* Podium Top 3 */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3 items-end pt-2">
            {[top3[1], top3[0], top3[2]].map((item, idxPos) => {
              if (!item) return <div key={`kosong-${idxPos}`} />;
              const adalahJuara1 = item.peringkat === 1;
              const warnaRing =
                item.peringkat === 1
                  ? "border-amber-400 bg-gradient-to-b from-amber-50 to-white dark:from-amber-950/50 dark:to-slate-900"
                  : item.peringkat === 2
                  ? "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"
                  : "border-orange-300 dark:border-orange-800 bg-white dark:bg-slate-900";

              return (
                <div
                  key={item.peserta_id}
                  className={`relative rounded-2xl border-2 p-2.5 sm:p-4 text-center shadow-sm ${warnaRing} ${
                    adalahJuara1 ? "pb-5 sm:pb-6 -mt-3" : ""
                  }`}
                >
                  {adalahJuara1 && (
                    <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 flex h-7 w-7 items-center justify-center rounded-full bg-amber-400 text-amber-950 shadow-md">
                      <Crown className="h-4 w-4" />
                    </div>
                  )}
                  <div className="text-[11px] font-black uppercase tracking-wider text-slate-400 mt-1">
                    #{item.peringkat}
                  </div>
                  <p className="mt-1 text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                    {item.nama}
                    {item.adalah_saya && (
                      <span className="ml-1 text-[10px] text-emerald-600 dark:text-emerald-400">
                        (Anda)
                      </span>
                    )}
                  </p>
                  <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-amber-100/80 dark:bg-amber-900/40 px-2 py-0.5 text-[11px] font-extrabold text-amber-800 dark:text-amber-300">
                    <Star className="h-3 w-3 fill-current" />
                    <span>
                      {surat === "semua"
                        ? `${item.surat_tuntas} surat`
                        : `${item.bintang_surat ?? 0}★`}
                    </span>
                  </div>
                  <p className="mt-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                    Bobot {item.poin_bobot} • {item.xp} XP
                  </p>
                </div>
              );
            })}
          </div>

          {/* Daftar #4 s.d. #20 */}
          {sisa.length > 0 && (
            <div className="glass-card rounded-2xl divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
              {sisa.map((item) => (
                <div
                  key={item.peserta_id}
                  className={`flex items-center justify-between gap-3 px-4 py-3 ${
                    item.adalah_saya ? "bg-emerald-50/70 dark:bg-emerald-950/30" : ""
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 text-center text-xs font-black text-slate-400">
                      #{item.peringkat}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                        {item.nama}
                        {item.adalah_saya && (
                          <span className="ml-1.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                            Anda
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Bobot {item.poin_bobot} • {item.xp} XP
                        {item.streak_hari > 0 && (
                          <span className="ml-1.5 inline-flex items-center gap-0.5 text-orange-600 dark:text-orange-400">
                            <Flame className="h-3 w-3 inline" />
                            {item.streak_hari}h
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-700 dark:text-slate-200">
                    <Star
                      className={`h-3.5 w-3.5 fill-current ${
                        mode === "murojaah" ? "text-amber-500" : "text-blue-500"
                      }`}
                    />
                    {surat === "semua"
                      ? `${item.surat_tuntas} surat`
                      : `${item.bintang_surat ?? 0}★`}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Sticky Card Posisimu jika di luar Top 20 */}
          {posisiSaya && posisiSaya.peringkat > 20 && (
            <div className="rounded-2xl border-2 border-emerald-400/70 bg-emerald-50/90 dark:bg-emerald-950/50 px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="rounded-xl bg-emerald-600 text-white px-2.5 py-1 text-xs font-black">
                  #{posisiSaya.peringkat}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-emerald-950 dark:text-emerald-200 truncate">
                    Posisimu Saat Ini
                  </p>
                  <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80">
                    {surat === "semua"
                      ? `${posisiSaya.surat_tuntas} surat tuntas`
                      : `${posisiSaya.bintang_surat ?? 0} bintang`}{" "}
                    • Bobot {posisiSaya.poin_bobot} • {posisiSaya.xp} XP
                  </p>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
