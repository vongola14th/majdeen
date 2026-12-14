"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  Star,
  Lock,
  Flame,
  Volume2,
  VolumeX,
  Info,
  Trophy,
  BookOpen,
  ArrowUpDown,
  X,
  Play,
  Sparkles,
  CheckCircle2,
  ExternalLink,
  Share2,
} from "lucide-react";
import ModalShareJuz30 from "./ModalShareJuz30";
import {
  DAFTAR_SURAT_JUZ30,
  URUTAN_WAJIB_AWAL,
  cekSuratTerbuka,
  buatDaftarLevelSurat,
  muatDataSuratJuz30,
} from "@/lib/juz30";
import type {
  DefinisiLevelJuz30,
  MetaSuratJuz30,
  ModeJuz30,
  ProgresLevelBaris,
  StatistikJuz30Ringkas,
} from "@/lib/juz30/tipe";
import LeaderboardJuz30 from "./LeaderboardJuz30";

const KUNCI_SFX = "arkana_juz30_sfx_aktif";
const KUNCI_RETRY_QUEUE = "arkana_juz30_retry_queue";

export default function LobbyHafalanJuz30({
  namaPengguna,
  adalahStaf,
  adalahDemoAdmin,
  tersedia,
  aktif,
  leaderboardPublik,
  progresAwal,
  statistikAwal,
  petaJumlahLevelPerSurat,
}: {
  namaPengguna: string;
  adalahStaf: boolean;
  adalahDemoAdmin: boolean;
  tersedia: boolean;
  aktif: boolean;
  leaderboardPublik: boolean;
  progresAwal: ProgresLevelBaris[];
  statistikAwal: StatistikJuz30Ringkas;
  petaJumlahLevelPerSurat: Record<number, number>;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"peta" | "peringkat">("peta");
  const [modeDefault, setModeDefault] = useState<ModeJuz30>("menghafal");
  const [urutanMushaf, setUrutanMushaf] = useState(false);
  const [sfxAktif, setSfxAktif] = useState(false); // Default OFF (adab ruang kelas/masjid)
  const [modalInfoTerbuka, setModalInfoTerbuka] = useState(false);
  const [shareTerbuka, setShareTerbuka] = useState(false);

  const [progres, setProgres] = useState<ProgresLevelBaris[]>(progresAwal);
  const [statistik, setStatistik] = useState<StatistikJuz30Ringkas>(statistikAwal);

  // Modal pilih level saat klik surat
  const [suratDipilih, setSuratDipilih] = useState<MetaSuratJuz30 | null>(null);
  const [levelSuratDipilih, setLevelSuratDipilih] = useState<DefinisiLevelJuz30[]>([]);
  const [memuatLevel, setMemuatLevel] = useState(false);
  const [modeSheet, setModeSheet] = useState<ModeJuz30>("menghafal");
  const [sudahMount, setSudahMount] = useState(false);

  useEffect(() => {
    setSudahMount(true);
    try {
      setSfxAktif(localStorage.getItem(KUNCI_SFX) === "1");
    } catch {
      // Abaikan
    }

    // Flush antrean retry offline jika ada sesi tertunda saat koneksi pulih
    if (!adalahDemoAdmin) {
      try {
        const raw = localStorage.getItem(KUNCI_RETRY_QUEUE);
        if (raw) {
          const antrean = JSON.parse(raw) as Array<Record<string, unknown>>;
          if (Array.isArray(antrean) && antrean.length > 0) {
            void (async () => {
              const gagal: Array<Record<string, unknown>> = [];
              let adaBerhasil = false;
              for (const item of antrean) {
                try {
                  const res = await fetch("/api/juz30/selesai", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(item),
                  });
                  if (res.ok || res.status === 409 || res.status === 410 || res.status === 404) {
                    if (res.ok) adaBerhasil = true;
                  } else {
                    gagal.push(item);
                  }
                } catch {
                  gagal.push(item);
                }
              }
              if (gagal.length === 0) {
                localStorage.removeItem(KUNCI_RETRY_QUEUE);
              } else {
                localStorage.setItem(KUNCI_RETRY_QUEUE, JSON.stringify(gagal));
              }
              if (adaBerhasil) {
                const r = await fetch("/api/juz30/progres", { cache: "no-store" });
                if (r.ok) {
                  const d = await r.json();
                  if (Array.isArray(d.progres)) setProgres(d.progres);
                  if (d.statistik) setStatistik(d.statistik);
                }
              }
            })();
          }
        }
      } catch {
        // Abaikan
      }
    }
  }, [adalahDemoAdmin]);

  const toggleSfx = () => {
    const baru = !sfxAktif;
    setSfxAktif(baru);
    try {
      localStorage.setItem(KUNCI_SFX, baru ? "1" : "0");
    } catch {
      // Abaikan
    }
  };

  const setSuratLulus = useMemo(() => {
    const s = new Set<number>();
    for (const p of progres) {
      if (p.bintang >= 1) s.add(p.nomor_surat);
    }
    return s;
  }, [progres]);

  const limaAwalTuntas = useMemo(
    () => adalahStaf || URUTAN_WAJIB_AWAL.every((no) => setSuratLulus.has(no)),
    [adalahStaf, setSuratLulus]
  );

  const daftarSuratTampil = useMemo(() => {
    const semua = [...DAFTAR_SURAT_JUZ30.surat];
    if (urutanMushaf && limaAwalTuntas) {
      return semua; // 78 -> 114
    }
    return semua.reverse(); // Default 114 An-Nas -> 78 An-Naba'
  }, [urutanMushaf, limaAwalTuntas]);

  const totalBintangTerkumpul = useMemo(() => {
    return progres
      .filter((p) => p.mode === modeDefault)
      .reduce((acc, p) => acc + (p.bintang || 0), 0);
  }, [progres, modeDefault]);

  const bukaSheetSurat = async (meta: MetaSuratJuz30) => {
    setSuratDipilih(meta);
    setModeSheet(modeDefault);
    setMemuatLevel(true);
    try {
      const data = await muatDataSuratJuz30(meta.nomor);
      setLevelSuratDipilih(data ? buatDaftarLevelSurat(data) : []);
    } finally {
      setMemuatLevel(false);
    }
  };

  const namaDepan = (namaPengguna || "Peserta").trim().split(/\s+/)[0];
  const inisial = namaDepan.slice(0, 2).toUpperCase();

  if (!tersedia) {
    return (
      <div className="glass-card rounded-3xl p-8 text-center space-y-2">
        <BookOpen className="h-9 w-9 mx-auto text-emerald-600" />
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Mini-Game Hafalan Juz 30 Belum Dimigrasi
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          Jalankan migrasi <code>0013_minigame_juz30.sql</code> melalui banner Migrasi di dasbor Admin untuk mengaktifkan fitur ini.
        </p>
      </div>
    );
  }

  if (!aktif && !adalahStaf) {
    return (
      <div className="glass-card rounded-3xl p-8 text-center space-y-2">
        <BookOpen className="h-9 w-9 mx-auto text-slate-400" />
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Mini-Game Sedang Dinonaktifkan
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Admin sedang menonaktifkan fitur Mini-Game Hafalan Juz 30.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-8">
      {/* 1. TOP HUD CARD (2 Baris Rapi: Profil & Aksi di atas, Bar Statistik Berlabel di bawah) */}
      <div className="glass-card rounded-2xl p-3 sm:p-4 space-y-2.5">
        {/* Baris 1: Profil Kiri + 3 Tombol Aksi Kanan */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-xs font-black text-white shadow-xs">
              {inisial}
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                {namaDepan}
              </p>
              <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                Hafalan Juz 30
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleSfx}
              title={sfxAktif ? "Matikan Efek Suara" : "Nyalakan Efek Suara (Default Mati)"}
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-emerald-400 transition-colors cursor-pointer"
            >
              {sfxAktif ? <Volume2 className="h-4 w-4 text-emerald-600" /> : <VolumeX className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setShareTerbuka(true)}
              title="Bagikan Mini-Game"
              className="inline-flex h-8 sm:h-9 items-center gap-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/50 px-2.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors cursor-pointer"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Bagikan</span>
            </button>
            <button
              type="button"
              onClick={() => setModalInfoTerbuka(true)}
              title="Info & Sumber Teks Al-Qur'an"
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-blue-400 transition-colors cursor-pointer"
            >
              <Info className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Baris 2: 3 Kolom Statistik Berlabel */}
        <div className="grid grid-cols-3 divide-x divide-slate-200/80 dark:divide-slate-800 rounded-xl bg-slate-50/90 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800/80 py-2">
          <div className="flex items-center justify-center gap-1.5 px-2">
            <Trophy className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div className="min-w-0 leading-tight">
              <p className="text-xs font-black text-slate-900 dark:text-white">
                {statistik.surat_tuntas_emas}/37
              </p>
              <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                Tuntas Emas
              </p>
            </div>
          </div>

          <div className="flex items-center justify-center gap-1.5 px-2">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500 shrink-0" />
            <div className="min-w-0 leading-tight">
              <p className="text-xs font-black text-slate-900 dark:text-white">
                {totalBintangTerkumpul}
              </p>
              <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                Bintang
              </p>
            </div>
          </div>

          <div className="flex items-center justify-center gap-1.5 px-2">
            <Flame className="h-3.5 w-3.5 fill-orange-500 text-orange-500 shrink-0" />
            <div className="min-w-0 leading-tight">
              <p className="text-xs font-black text-slate-900 dark:text-white">
                {statistik.streak_hari}
              </p>
              <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                Hari Streak
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 2. TAB NAVIGASI (Peta Surat | Peringkat) + SAKLAR MODE */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="inline-flex rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setTab("peta")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
              tab === "peta"
                ? "bg-emerald-600 text-white shadow-xs"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Peta Surat</span>
          </button>
          {leaderboardPublik && (
            <button
              type="button"
              onClick={() => setTab("peringkat")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                tab === "peringkat"
                  ? "bg-amber-500 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Trophy className="h-3.5 w-3.5" />
              <span>Peringkat</span>
            </button>
          )}
        </div>

        {tab === "peta" && (
          <div className="flex items-center gap-2">
            {/* Switch Mode Menghafal vs Murojaah */}
            <div className="inline-flex rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 p-1">
              <button
                type="button"
                onClick={() => setModeDefault("menghafal")}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all cursor-pointer ${
                  modeDefault === "menghafal"
                    ? "bg-blue-600 text-white"
                    : "text-slate-600 dark:text-slate-300"
                }`}
              >
                Menghafal
              </button>
              <button
                type="button"
                onClick={() => setModeDefault("murojaah")}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all cursor-pointer ${
                  modeDefault === "murojaah"
                    ? "bg-amber-500 text-white"
                    : "text-slate-600 dark:text-slate-300"
                }`}
              >
                Murojaah
              </button>
            </div>

            {limaAwalTuntas && (
              <button
                type="button"
                onClick={() => setUrutanMushaf((v) => !v)}
                title="Ubah urutan surat"
                className="inline-flex h-8 items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:border-emerald-400 cursor-pointer"
              >
                <ArrowUpDown className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {urutanMushaf ? "78 → 114" : "114 → 78"}
                </span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* 3. KONTEN UTAMA */}
      {tab === "peringkat" && leaderboardPublik ? (
        <LeaderboardJuz30
          tampilAnonimAwal={statistik.tampil_anonim}
          adalahDemoAdmin={adalahDemoAdmin}
          onUbahAnonim={(v) => setStatistik((prev) => ({ ...prev, tampil_anonim: v }))}
        />
      ) : (
        <div className="space-y-3">
          {/* Banner Panduan Progresi 5 Surat Pertama */}
          {!limaAwalTuntas && (
            <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-800/60 bg-gradient-to-r from-emerald-50 to-teal-50/70 dark:from-emerald-950/40 dark:to-teal-950/30 px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <p className="text-xs font-semibold text-emerald-950 dark:text-emerald-200 leading-snug">
                  Selesaikan <strong>5 surat pertama</strong> (An-Nas s.d. An-Nashr) berurutan untuk membuka seluruh 32 surat Juz 30 lainnya secara bebas!
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-emerald-600 text-white px-2.5 py-0.5 text-[11px] font-black">
                {URUTAN_WAJIB_AWAL.filter((n) => setSuratLulus.has(n)).length}/5
              </span>
            </div>
          )}

          {/* Grid 3 Kolom Tactile (Referensi Al Qur'an Play) */}
          <div className="grid grid-cols-2 min-[380px]:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-3">
            {daftarSuratTampil.map((s, idx) => {
              const akses = adalahStaf
                ? { terbuka: true }
                : cekSuratTerbuka(s.nomor, setSuratLulus);
              const totalLevel = petaJumlahLevelPerSurat[s.nomor] || 1;
              const progresModeIni = progres.filter(
                (p) => p.nomor_surat === s.nomor && p.mode === modeDefault && p.bintang >= 1
              );
              const levelSelesai = progresModeIni.length;
              const persen = Math.min(100, Math.round((levelSelesai / totalLevel) * 100));
              const bintangSurat = progresModeIni.reduce((a, b) => a + b.bintang, 0);
              const maksBintang = totalLevel * 3;
              const sudahTuntasSemua = levelSelesai >= totalLevel;
              const nomorTampil = urutanMushaf && limaAwalTuntas ? s.nomor : idx + 1;

              return (
                <button
                  key={s.nomor}
                  type="button"
                  disabled={!akses.terbuka}
                  onClick={() => void bukaSheetSurat(s)}
                  title={!akses.terbuka ? akses.alasanTerkunci : `${s.nama_latin} (${s.jumlah_ayat} ayat)`}
                  className={`group relative rounded-2xl border p-3 text-center transition-all flex flex-col items-center justify-between min-h-[126px] ${
                    akses.terbuka
                      ? sudahTuntasSemua
                        ? modeDefault === "murojaah"
                          ? "bg-amber-50/70 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700/70 border-b-4 border-b-amber-400 dark:border-b-amber-600 hover:-translate-y-0.5 active:translate-y-0.5 cursor-pointer"
                          : "bg-blue-50/70 dark:bg-blue-950/30 border-blue-300 dark:border-blue-700/70 border-b-4 border-b-blue-400 dark:border-b-blue-600 hover:-translate-y-0.5 active:translate-y-0.5 cursor-pointer"
                        : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 border-b-4 border-b-slate-300 dark:border-b-slate-700 hover:border-emerald-400 hover:-translate-y-0.5 active:translate-y-0.5 cursor-pointer"
                      : "bg-slate-100/70 dark:bg-slate-900/40 border-slate-200/70 dark:border-slate-800/70 opacity-60 cursor-not-allowed"
                  }`}
                >
                  {/* Pojok Kanan Atas: Status Kunci / Centang */}
                  <div className="absolute top-2 right-2">
                    {!akses.terbuka ? (
                      <Lock className="h-3.5 w-3.5 text-slate-400" />
                    ) : sudahTuntasSemua ? (
                      <CheckCircle2
                        className={`h-4 w-4 ${
                          modeDefault === "murojaah" ? "text-amber-500" : "text-blue-500"
                        }`}
                      />
                    ) : null}
                  </div>

                  {/* Nomor Urut Besar */}
                  <span className="text-lg sm:text-xl font-black text-slate-900 dark:text-white leading-none">
                    {nomorTampil}
                  </span>

                  {/* Nama Arab & Latin */}
                  <div className="my-1 w-full">
                    <p
                      dir="rtl"
                      className="text-lg font-bold text-emerald-700 dark:text-emerald-400 leading-tight truncate"
                      style={{ fontFamily: "var(--font-mushaf), serif" }}
                    >
                      {s.nama_arab}
                    </p>
                    <p className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
                      {s.nama_latin}
                    </p>
                  </div>

                  {/* Progress Bar & Hitungan Level */}
                  <div className="w-full space-y-1">
                    <div className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          modeDefault === "murojaah" ? "bg-amber-400" : "bg-blue-500"
                        }`}
                        style={{ width: `${persen}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 dark:text-slate-400">
                      <span>
                        {levelSelesai}/{totalLevel} lv
                      </span>
                      <span className="inline-flex items-center gap-0.5">
                        <Star
                          className={`h-2.5 w-2.5 ${
                            bintangSurat > 0
                              ? modeDefault === "murojaah"
                                ? "fill-amber-400 text-amber-500"
                                : "fill-blue-500 text-blue-500"
                              : "text-slate-300 dark:text-slate-600"
                          }`}
                        />
                        {bintangSurat}/{maksBintang}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* MODAL PILIH LEVEL SURAT (Portal z-[75] di atas navbar mobile) */}
      {sudahMount &&
        suratDipilih &&
        createPortal(
          <div
            className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-4 pb-[max(4.5rem,env(safe-area-inset-bottom))] sm:pb-4"
            onClick={() => setSuratDipilih(null)}
          >
            <div
              className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[80dvh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header Modal Surat */}
              <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-gradient-to-r from-emerald-50/70 to-teal-50/40 dark:from-emerald-950/40 dark:to-slate-900">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg bg-emerald-600 text-white px-2 py-0.5 text-[11px] font-black">
                      QS {suratDipilih.nomor}
                    </span>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                      {suratDipilih.nama_latin}
                    </h3>
                    <span
                      dir="rtl"
                      className="text-xl font-bold text-emerald-700 dark:text-emerald-400"
                      style={{ fontFamily: "var(--font-mushaf), serif" }}
                    >
                      {suratDipilih.nama_arab}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {suratDipilih.arti} • {suratDipilih.jumlah_ayat} ayat • {suratDipilih.jumlah_kata} kata
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSuratDipilih(null)}
                  className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Pilih Mode di dalam Sheet */}
              <div className="px-5 pt-4">
                <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 dark:bg-slate-800/80 p-1">
                  <button
                    type="button"
                    onClick={() => setModeSheet("menghafal")}
                    className={`rounded-xl py-2 px-3 text-xs font-bold transition-all cursor-pointer ${
                      modeSheet === "menghafal"
                        ? "bg-blue-600 text-white shadow-xs"
                        : "text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    Menghafal
                  </button>
                  <button
                    type="button"
                    onClick={() => setModeSheet("murojaah")}
                    className={`rounded-xl py-2 px-3 text-xs font-bold transition-all cursor-pointer ${
                      modeSheet === "murojaah"
                        ? "bg-amber-500 text-white shadow-xs"
                        : "text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    Murojaah
                  </button>
                </div>
                <p className="mt-2 text-center text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {modeSheet === "menghafal"
                    ? "Dengan bantuan bayangan huruf tipis sebagai panduan."
                    : "Tanpa bantuan bayangan huruf — uji hafalan murni."}
                </p>
              </div>

              {/* Daftar Level */}
              <div className="p-4 sm:p-5 pb-6 space-y-2.5 overflow-y-auto">
                {memuatLevel ? (
                  <p className="py-6 text-center text-xs text-slate-400">
                    Menyiapkan daftar level...
                  </p>
                ) : (
                  levelSuratDipilih.map((lv) => {
                    const p = progres.find(
                      (x) =>
                        x.nomor_surat === suratDipilih.nomor &&
                        x.nomor_level === lv.nomor_level &&
                        x.mode === modeSheet
                    );
                    const bintang = p?.bintang || 0;

                    return (
                      <button
                        key={lv.nomor_level}
                        type="button"
                        onClick={() => {
                          router.push(
                            `/hafalan/${suratDipilih.nomor}/${lv.nomor_level}?mode=${modeSheet}`
                          );
                        }}
                        className={`w-full flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                          lv.adalah_full_surat
                            ? "border-amber-300 dark:border-amber-700/70 bg-amber-50/50 dark:bg-amber-950/25 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                            : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/50 hover:border-emerald-400"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                            {lv.judul}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {lv.jumlah_kata} kata
                            {lv.checkpoint_indeks.length > 0 && " • Dengan Checkpoint"}
                            {p ? ` • Terbaik ${p.xp_terbaik} XP` : " • Belum dimainkan"}
                          </p>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <div className="flex items-center gap-0.5">
                            {[1, 2, 3].map((n) => (
                              <Star
                                key={n}
                                className={`h-4 w-4 ${
                                  n <= bintang
                                    ? modeSheet === "murojaah"
                                      ? "fill-amber-400 text-amber-500"
                                      : "fill-blue-500 text-blue-600"
                                    : "text-slate-300 dark:text-slate-700"
                                }`}
                              />
                            ))}
                          </div>
                          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
                            <Play className="h-3.5 w-3.5 fill-current" />
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* MODAL INFO & LISENSI TANZIL CC BY 3.0 */}
      {sudahMount &&
        modalInfoTerbuka &&
        createPortal(
          <div
            className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
            onClick={() => setModalInfoTerbuka(false)}
          >
            <div
              className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Sumber Teks &amp; Aturan Main
                </h3>
                <button
                  type="button"
                  onClick={() => setModalInfoTerbuka(false)}
                  className="rounded-xl p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                <p>
                  <strong>Mode Menghafal:</strong> Bayangan huruf tipis membantu menghafal urutan kata (Bintang Biru).
                </p>
                <p>
                  <strong>Mode Murojaah:</strong> Tanpa bayangan dengan pengecoh lintas surat Juz 30 — raih <strong>3 Bintang Emas (Mutqin)</strong> dengan 0 salah &amp; tanpa hint!
                </p>
                <p>
                  <strong>Bebas Stres Waktu:</strong> Perolehan bintang 100% murni dari akurasi &amp; kemandirian. Kecepatan mengetuk hanya memberi bonus Combo &amp; XP.
                </p>
              </div>

              <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/50 dark:bg-emerald-950/30 p-3.5 text-[11px] text-slate-700 dark:text-slate-300 space-y-1">
                <p className="font-bold text-emerald-900 dark:text-emerald-300">
                  Sumber Teks Al-Qur&apos;an (Verbatim — CC BY 3.0)
                </p>
                <p>
                  Tanzil Quran Text (Uthmani, Version 1.1) — Copyright © 2007–2026 Tanzil Project.
                </p>
                <a
                  href="https://tanzil.net"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  <span>https://tanzil.net</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          </div>,
          document.body
        )}

      <ModalShareJuz30
        konteks={shareTerbuka ? { tipe: "peta" } : null}
        onTutup={() => setShareTerbuka(false)}
      />
    </div>
  );
}
