"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  X,
  Award,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Clock,
  FileDown,
  FileText,
  Headphones,
  ListVideo,
  Lock,
  Play,
  ShieldAlert,
  Sparkles,
  Video,
  Loader2,
} from "lucide-react";
import type { CatatanMateri, Materi, ProgresMateri } from "@/types/database";
import PanelCatatanMateri from "@/components/materi/PanelCatatanMateri";
import KartuTanyaUstadz, {
  type ItemPertanyaanMateri,
} from "@/components/materi/KartuTanyaUstadz";
import { formatMenit as formatWaktu } from "@/lib/format-menit";
import { useVideoMini } from "@/lib/use-video-mini";

declare global {
  interface Window {
    YT?: {
      Player: new (
        el: string | HTMLElement,
        opts: {
          videoId: string;
          host?: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: (e: { target: YTPlayer }) => void;
            onStateChange?: (e: { data: number; target: YTPlayer }) => void;
            onPlaybackRateChange?: (e: { data: number; target: YTPlayer }) => void;
          };
        }
      ) => YTPlayer;
      PlayerState: { PLAYING: number; PAUSED: number; ENDED: number };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface YTPlayer {
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  pauseVideo: () => void;
  playVideo: () => void;
  setPlaybackRate: (rate: number) => void;
  getPlaybackRate: () => number;
  destroy: () => void;
}

interface UjianTerhubungItem {
  ujian_id: string;
  judul: string;
  nilai_kelulusan: number;
  jumlah_soal_tampil: number;
  durasi_menit: number;
  timer_aktif: boolean;
  wajib: boolean;
  gerbang: boolean;
  jeda_ulang_menit: number;
  lulus: boolean;
  sisa_jeda_detik: number;
}

function parseTimestampKeDetik(teks: string): number {
  const parts = teks.split(":").map((n) => parseInt(n, 10) || 0);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 0;
}

export default function PemutarMateriInteraktif({
  materi,
  kelas,
  progresAwal,
  catatanAwal,
  pertanyaanAwal = [],
  ujianTerhubung,
  materiBerikutnyaId,
  materiBerikutnyaTerbukaAwal = true,
  materiBerikutnyaAlasanKunci = null,
  detikRemedialAwal,
  adalahStaf,
}: {
  materi: Materi;
  kelas: {
    id: string;
    judul: string;
    mode_alur: "bebas" | "bertingkat";
    cek_hadir_menit: number | null;
  };
  progresAwal: ProgresMateri | null;
  catatanAwal: CatatanMateri[];
  pertanyaanAwal?: ItemPertanyaanMateri[];
  ujianTerhubung: UjianTerhubungItem[];
  materiBerikutnyaId: string | null;
  materiBerikutnyaTerbukaAwal?: boolean;
  materiBerikutnyaAlasanKunci?: string | null;
  detikRemedialAwal: number | null;
  adalahStaf: boolean;
}) {
  const router = useRouter();
  const [modeHematAudio, setModeHematAudio] = useState(
    materi.jenis_media === "audio"
  );
  const [persenSimak, setPersenSimak] = useState(progresAwal?.persen_simak ?? 0);
  const [selesai, setSelesai] = useState(Boolean(progresAwal?.selesai));
  const [detikTerjauh, setDetikTerjauh] = useState(
    progresAwal?.detik_ditonton ?? 0
  );
  const [posisiSekarang, setPosisiSekarang] = useState(
    detikRemedialAwal ?? progresAwal?.posisi_detik ?? 0
  );
  const [kecepatan, setKecepatan] = useState(1);
  const [peringatanSkip, setPeringatanSkip] = useState<string | null>(null);
  const [modalCekHadir, setModalCekHadir] = useState(false);
  const [modalMateriTerkunci, setModalMateriTerkunci] = useState(false);
  const [sedangPutarUi, setSedangPutarUi] = useState(false);

  // Tab aktif
  const [tabAktif, setTabAktif] = useState<
    "ringkasan" | "bab" | "transkrip" | "catatan"
  >("ringkasan");

  const [jumlahCatatan, setJumlahCatatan] = useState(catatanAwal.length);
  const [menandaiTeks, setMenandaiTeks] = useState(false);

  const [menulisCatatan, setMenulisCatatan] = useState(false);
  const {
    wadahRef: wadahVideoRef,
    mini: videoMini,
    tutup: tutupVideoMini,
    kembali: kembaliKeVideo,
  } = useVideoMini(
    materi.jenis_media === "video" && !modeHematAudio,
    sedangPutarUi || (menulisCatatan && tabAktif === "catatan")
  );

  const ytContainerRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayer | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const sedangPutarRef = useRef(false);
  const selesaiRef = useRef(selesai);
  const detikTerjauhRef = useRef(detikTerjauh);
  const posisiRef = useRef(posisiSekarang);
  const detikSejakCekHadirRef = useRef(0);

  useEffect(() => {
    selesaiRef.current = selesai;
  }, [selesai]);

  useEffect(() => {
    detikTerjauhRef.current = detikTerjauh;
  }, [detikTerjauh]);

  // Tutup modal Materi Terkunci dengan Escape
  useEffect(() => {
    if (!modalMateriTerkunci) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalMateriTerkunci(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalMateriTerkunci]);

  const tampilkanPeringatanSkip = useCallback((pesan: string) => {
    setPeringatanSkip(pesan);
    window.setTimeout(() => {
      setPeringatanSkip((prev) => (prev === pesan ? null : prev));
    }, 3500);
  }, []);

  const kirimProgres = useCallback(
    async (
      posisiDetik: number,
      deltaTonton: number,
      tandaiSelesaiTeks = false,
      pakaiBeacon = false
    ) => {
      if (adalahStaf) return;
      const payload = JSON.stringify({
        materi_id: materi.id,
        posisi_detik: Math.max(0, Math.floor(posisiDetik)),
        delta_tonton: Math.max(0, Math.floor(deltaTonton)),
        tandai_selesai_teks: tandaiSelesaiTeks,
      });

      if (pakaiBeacon && typeof navigator !== "undefined" && navigator.sendBeacon) {
        const blob = new Blob([payload], { type: "application/json" });
        navigator.sendBeacon("/api/materi/progres", blob);
        return;
      }

      try {
        const res = await fetch("/api/materi/progres", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
        });
        if (!res.ok) return;
        const json = await res.json();
        if (json.progres) {
          setPersenSimak(Number(json.progres.persen_simak ?? 0));
          setDetikTerjauh(Number(json.progres.detik_ditonton ?? 0));
          if (json.progres.selesai && !selesaiRef.current) {
            setSelesai(true);
            router.refresh();
          }
        }
      } catch {
        // Biarkan heartbeat berikutnya yang menyinkronkan
      }
    },
    [adalahStaf, materi.id, router]
  );

  const lompatKeDetik = useCallback(
    (target: number) => {
      const targetBersih = Math.max(0, Math.floor(target));
      if (
        !adalahStaf &&
        !selesaiRef.current &&
        targetBersih > detikTerjauhRef.current + 3
      ) {
        tampilkanPeringatanSkip(
          "Simak materi berurutan tanpa melompat ke depan agar progres tercatat sah."
        );
        return;
      }
      setPosisiSekarang(targetBersih);
      posisiRef.current = targetBersih;
      if (modeHematAudio && audioRef.current) {
        audioRef.current.currentTime = targetBersih;
      } else if (ytPlayerRef.current) {
        ytPlayerRef.current.seekTo(targetBersih, true);
      }
    },
    [adalahStaf, modeHematAudio, tampilkanPeringatanSkip]
  );

  // Inisialisasi YouTube IFrame Player (youtube-nocookie.com + client origin)
  useEffect(() => {
    if (materi.jenis_media !== "video" || modeHematAudio || !materi.youtube_video_id) {
      return;
    }

    let dibersihkan = false;
    const buatPemutar = () => {
      if (dibersihkan || !ytContainerRef.current || !window.YT?.Player) return;
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {}
      }

      const startSec = Math.max(0, Math.floor(posisiRef.current));
      ytPlayerRef.current = new window.YT.Player(ytContainerRef.current, {
        videoId: materi.youtube_video_id!,
        host: "https://www.youtube-nocookie.com",
        playerVars: {
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
          start: startSec,
          origin: window.location.origin,
        },
        events: {
          onReady: (e) => {
            if (startSec > 0) {
              e.target.seekTo(startSec, true);
            }
          },
          onStateChange: (e) => {
            const PLAYING = window.YT?.PlayerState.PLAYING ?? 1;
            const ENDED = window.YT?.PlayerState.ENDED ?? 0;
            if (e.data === PLAYING) {
              sedangPutarRef.current = true;
              setSedangPutarUi(true);
              const cur = Math.floor(e.target.getCurrentTime() || 0);
              void kirimProgres(cur, 0);
            } else {
              sedangPutarRef.current = false;
              setSedangPutarUi(false);
              const cur = Math.floor(e.target.getCurrentTime() || 0);
              if (e.data === ENDED) {
                void kirimProgres(materi.durasi_detik || cur, 15);
              } else {
                void kirimProgres(cur, 5);
              }
            }
          },
          onPlaybackRateChange: (e) => {
            if (e.data > 1.5) {
              e.target.setPlaybackRate(1.5);
              setKecepatan(1.5);
              tampilkanPeringatanSkip("Kecepatan putar maksimal dibatasi 1,5×.");
            } else {
              setKecepatan(e.data);
            }
          },
        },
      });
    };

    if (window.YT?.Player) {
      buatPemutar();
    } else {
      const prevCallback = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prevCallback?.();
        buatPemutar();
      };
      if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
        const tag = document.createElement("script");
        tag.src = "https://www.youtube.com/iframe_api";
        tag.async = true;
        document.body.appendChild(tag);
      }
    }

    return () => {
      dibersihkan = true;
      sedangPutarRef.current = false;
      setSedangPutarUi(false);
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {}
        ytPlayerRef.current = null;
      }
    };
  }, [
    materi.jenis_media,
    materi.youtube_video_id,
    materi.durasi_detik,
    modeHematAudio,
    kirimProgres,
    tampilkanPeringatanSkip,
  ]);

  // Loop 1 detik: cek anti-skip, update posisi, cek kehadiran; heartbeat setiap 15 detik
  useEffect(() => {
    if (materi.jenis_media === "teks") return;
    let detikAkumulasi = 0;

    const timer = window.setInterval(() => {
      if (!sedangPutarRef.current) return;

      let cur = posisiRef.current;
      if (modeHematAudio && audioRef.current) {
        cur = Math.floor(audioRef.current.currentTime || 0);
      } else if (ytPlayerRef.current) {
        try {
          cur = Math.floor(ytPlayerRef.current.getCurrentTime() || 0);
        } catch {
          return;
        }
      }

      // Kunci lompat ke depan jika belum selesai & bukan staf
      if (
        !adalahStaf &&
        !selesaiRef.current &&
        cur > detikTerjauhRef.current + 4
      ) {
        const balik = detikTerjauhRef.current;
        if (modeHematAudio && audioRef.current) {
          audioRef.current.currentTime = balik;
        } else if (ytPlayerRef.current) {
          ytPlayerRef.current.seekTo(balik, true);
        }
        tampilkanPeringatanSkip(
          "Simak materi secara berurutan tanpa melompat ke depan."
        );
        return;
      }

      posisiRef.current = cur;
      setPosisiSekarang(cur);
      if (cur > detikTerjauhRef.current) {
        detikTerjauhRef.current = cur;
        setDetikTerjauh(cur);
      }

      detikAkumulasi += 1;
      detikSejakCekHadirRef.current += 1;

      // Cek kehadiran periodik (jika diaktifkan di Kelas)
      if (
        !adalahStaf &&
        !selesaiRef.current &&
        kelas.cek_hadir_menit &&
        detikSejakCekHadirRef.current >= kelas.cek_hadir_menit * 60
      ) {
        detikSejakCekHadirRef.current = 0;
        sedangPutarRef.current = false;
        if (modeHematAudio && audioRef.current) {
          audioRef.current.pause();
        } else if (ytPlayerRef.current) {
          ytPlayerRef.current.pauseVideo();
        }
        setModalCekHadir(true);
        return;
      }

      if (detikAkumulasi >= 15) {
        detikAkumulasi = 0;
        void kirimProgres(cur, 15);
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [
    materi.jenis_media,
    modeHematAudio,
    adalahStaf,
    kelas.cek_hadir_menit,
    kirimProgres,
    tampilkanPeringatanSkip,
  ]);

  // Auto-pause video saat tab disembunyikan + sendBeacon saat keluar halaman
  useEffect(() => {
    const tanganiVisibility = () => {
      if (document.visibilityState === "hidden") {
        if (!modeHematAudio && ytPlayerRef.current && sedangPutarRef.current) {
          try {
            ytPlayerRef.current.pauseVideo();
          } catch {}
          sedangPutarRef.current = false;
        }
        void kirimProgres(posisiRef.current, 5, false, true);
      }
    };
    const tanganiPageHide = () => {
      void kirimProgres(posisiRef.current, 5, false, true);
    };
    document.addEventListener("visibilitychange", tanganiVisibility);
    window.addEventListener("pagehide", tanganiPageHide);
    return () => {
      document.removeEventListener("visibilitychange", tanganiVisibility);
      window.removeEventListener("pagehide", tanganiPageHide);
    };
  }, [modeHematAudio, kirimProgres]);

  async function tanganiTandaiSelesaiTeks() {
    setMenandaiTeks(true);
    await kirimProgres(1, 0, true, false);
    setSelesai(true);
    setPersenSimak(100);
    setMenandaiTeks(false);
    router.refresh();
  }

  function jedaPemutar() {
    if (modeHematAudio && audioRef.current) {
      audioRef.current.pause();
    } else if (ytPlayerRef.current) {
      try {
        ytPlayerRef.current.pauseVideo();
      } catch {}
    }
    sedangPutarRef.current = false;
    setSedangPutarUi(false);
  }

  function tanganiTogglePutarRingkas() {
    if (sedangPutarUi) {
      jedaPemutar();
    } else if (modeHematAudio && audioRef.current) {
      void audioRef.current.play();
    } else if (ytPlayerRef.current) {
      try {
        ytPlayerRef.current.playVideo();
      } catch {}
    }
  }

  // Parse transkrip dengan tautan lompat [mm:ss] atau [hh:mm:ss]
  const barisTranskrip = useMemo(() => {
    if (!materi.transkrip) return [];
    return materi.transkrip.split(/\r?\n/).filter((b) => b.trim().length > 0);
  }, [materi.transkrip]);

  const ubahKecepatan = (rate: number) => {
    const aman = Math.min(1.5, Math.max(0.75, rate));
    setKecepatan(aman);
    if (modeHematAudio && audioRef.current) {
      audioRef.current.playbackRate = aman;
    } else if (ytPlayerRef.current) {
      ytPlayerRef.current.setPlaybackRate(aman);
    }
  };

  return (
    <div className="space-y-3.5 sm:space-y-6">
      {/* Header Navigasi & Progres — Satu Baris Kompak di Mobile */}
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/materi"
          className="inline-flex min-h-[36px] items-center gap-1.5 text-xs sm:text-sm font-bold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 min-w-0"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" />
          <span className="truncate">{kelas.judul}</span>
        </Link>

        <div className="shrink-0">
          {selesai ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 px-2.5 py-1 text-[11px] sm:text-xs font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>Selesai ({persenSimak}%)</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/60 px-2.5 py-1 text-[11px] sm:text-xs font-bold text-blue-700 dark:text-blue-300 tabular-nums">
              <span>
                {persenSimak}% / {materi.ambang_selesai_persen}%
              </span>
            </span>
          )}
        </div>
      </div>

      {/* Kartu Judul & Pemutar Media — Edge-to-Edge di Mobile */}
      <div
        className={`-mx-4 sm:mx-0 sm:rounded-3xl glass-card overflow-hidden border-y sm:border border-slate-200/80 dark:border-white/[0.08] shadow-xl ${
          videoMini ? "relative z-20" : ""
        }`}
        // backdrop-filter membuat posisi fixed di dalamnya mengacu ke kartu, bukan layar.
        style={
          videoMini
            ? { backdropFilter: "none", WebkitBackdropFilter: "none" }
            : undefined
        }
      >
        <div className="px-4 py-3 sm:p-5 border-b border-slate-200/70 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
          <div className="space-y-0.5 min-w-0">
            <p className="hidden sm:block text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              {kelas.judul}
            </p>
            <h1 className="text-base sm:text-xl md:text-2xl font-black text-slate-900 dark:text-white leading-snug">
              {materi.judul}
            </h1>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2">
            {/* Saklar Mode Hemat Audio (jika video juga memiliki audio_path) */}
            {materi.jenis_media === "video" && materi.audio_path && (
              <button
                type="button"
                onClick={() => setModeHematAudio((v) => !v)}
                className={`inline-flex min-h-[40px] sm:min-h-[36px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold border transition-colors cursor-pointer ${
                  modeHematAudio
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-indigo-400"
                }`}
              >
                {modeHematAudio ? (
                  <>
                    <Video className="h-3.5 w-3.5" />
                    <span>Video</span>
                  </>
                ) : (
                  <>
                    <Headphones className="h-3.5 w-3.5" />
                    <span>Audio Hemat</span>
                  </>
                )}
              </button>
            )}

            {/* Pilihan Kecepatan (Maks 1.5x) — Target Sentuh >= 40-44px */}
            {materi.jenis_media !== "teks" && (
              <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 p-0.5 text-xs font-bold">
                {[1, 1.25, 1.5].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => ubahKecepatan(r)}
                    className={`min-h-[38px] min-w-[42px] rounded-lg px-2.5 py-1 transition-colors cursor-pointer ${
                      kecepatan === r
                        ? "bg-blue-600 text-white"
                        : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    {r}×
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Peringatan Anti-Skip */}
        {peringatanSkip && (
          <div className="bg-amber-50 dark:bg-amber-950/60 border-b border-amber-200 dark:border-amber-800 px-5 py-2.5 flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-300">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>{peringatanSkip}</span>
          </div>
        )}

        {/* Area Pemutar */}
        {materi.jenis_media === "video" && !modeHematAudio && (
          <div ref={wadahVideoRef} className="aspect-video w-full bg-slate-950">
            {/* Hanya gaya yang berubah: memindahkan iframe akan memuat ulang video. */}
            <div
              className={
                videoMini
                  ? "fixed inset-x-0 top-14 flex flex-col overflow-hidden bg-slate-950 shadow-2xl sm:left-auto sm:right-4 sm:top-[4.5rem] sm:w-[360px] sm:rounded-2xl sm:border sm:border-white/15 lg:right-6 lg:top-4"
                  : "h-full w-full"
              }
            >
              <div
                className={
                  videoMini
                    ? "flex h-9 items-center gap-1 pl-3 pr-1 text-white"
                    : "hidden"
                }
              >
                <span className="min-w-0 flex-1 truncate text-xs font-semibold">
                  {materi.judul}
                </span>
                <button
                  type="button"
                  onClick={kembaliKeVideo}
                  title="Kembali ke video besar"
                  aria-label="Kembali ke video besar"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={tutupVideoMini}
                  title="Tutup video mini"
                  aria-label="Tutup video mini"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className={videoMini ? "aspect-video w-full" : "h-full w-full"}>
                <div ref={ytContainerRef} className="h-full w-full" />
              </div>
            </div>
          </div>
        )}

        {(materi.jenis_media === "audio" || modeHematAudio) &&
          materi.audio_path && (
            <div className="p-6 sm:p-8 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white space-y-4">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/20 border border-indigo-400/30 text-indigo-300">
                  <Headphones className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                    Pemutar Audio Hemat Kuota
                  </p>
                  <p className="text-sm font-bold text-white">{materi.judul}</p>
                </div>
              </div>
              <audio
                ref={audioRef}
                controls
                controlsList="nodownload"
                src={`/api/materi/${materi.id}/audio`}
                className="w-full"
                onPlay={() => {
                  sedangPutarRef.current = true;
                  setSedangPutarUi(true);
                  const cur = Math.floor(audioRef.current?.currentTime || 0);
                  void kirimProgres(cur, 0);
                }}
                onPause={() => {
                  sedangPutarRef.current = false;
                  setSedangPutarUi(false);
                  const cur = Math.floor(audioRef.current?.currentTime || 0);
                  void kirimProgres(cur, 5);
                }}
                onEnded={() => {
                  sedangPutarRef.current = false;
                  setSedangPutarUi(false);
                  void kirimProgres(materi.durasi_detik || posisiRef.current, 15);
                }}
                onRateChange={(e) => {
                  const el = e.currentTarget;
                  if (el.playbackRate > 1.5) {
                    el.playbackRate = 1.5;
                    setKecepatan(1.5);
                    tampilkanPeringatanSkip("Kecepatan putar maksimal dibatasi 1,5×.");
                  }
                }}
              />
            </div>
          )}

        {materi.jenis_media === "teks" && (
          <div className="p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50/70 dark:bg-slate-900/50">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  Materi Bacaan / Modul Teks
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Pelajari ringkasan dan lampiran PDF di bawah, lalu tandai selesai.
                </p>
              </div>
            </div>
            {!selesai && !adalahStaf && (
              <button
                type="button"
                disabled={menandaiTeks}
                onClick={tanganiTandaiSelesaiTeks}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-md hover:bg-emerald-500 disabled:opacity-60 cursor-pointer"
              >
                {menandaiTeks ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                <span>Tandai Selesai Dibaca</span>
              </button>
            )}
          </div>
        )}

        {/* Bar Progres Visual */}
        {materi.jenis_media !== "teks" && (
          <div className="px-4 py-2.5 sm:px-5 sm:py-3 bg-slate-50/80 dark:bg-slate-900/60 border-t border-slate-200/70 dark:border-slate-800 flex items-center gap-3">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
              {formatWaktu(posisiSekarang)}
            </span>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-600 to-emerald-500 transition-all duration-500"
                style={{ width: `${persenSimak}%` }}
              />
            </div>
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
              {formatWaktu(materi.durasi_detik || 0)}
            </span>
          </div>
        )}
      </div>

      {Boolean(materi.tanya_ustadz_aktif) && !adalahStaf && (
        <KartuTanyaUstadz
          materiId={materi.id}
          pertanyaanAwal={pertanyaanAwal}
          bermedia={materi.jenis_media !== "teks"}
          posisiSekarang={posisiSekarang}
          onJeda={jedaPemutar}
          onLompat={lompatKeDetik}
        />
      )}

      {/* Panel Tab Active Learning — Tab 1 Baris Horizontal Scrollable di Mobile */}
      <div className="glass-card rounded-2xl sm:rounded-3xl p-3.5 sm:p-6 border border-slate-200/80 dark:border-white/[0.08] space-y-4">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-slate-200/80 dark:border-slate-800 pb-2.5">
          {(
            [
              {
                id: "catatan",
                label: `Catatanku (${jumlahCatatan})`,
                ikon: Bookmark,
              },
              {
                id: "ringkasan",
                label: materi.lampiran_pdf_path ? "Materi" : "Ringkasan",
                ikon: BookOpen,
              },
              {
                id: "bab",
                label: `Bab (${materi.bab_json?.length || 0})`,
                ikon: ListVideo,
              },
              { id: "transkrip", label: "Transkrip", ikon: FileText },
            ] as const
          ).map((t) => {
            const Ikon = t.ikon;
            const aktif = tabAktif === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTabAktif(t.id)}
                className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  aktif
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <Ikon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab 1: Ringkasan & PDF */}
        {tabAktif === "ringkasan" && (
          <div className="space-y-5">
            {materi.lampiran_pdf_path && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/60 dark:bg-blue-950/30 p-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
                    <FileDown className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                      Lampiran PDF Materi
                    </p>
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {materi.lampiran_nama || "Lampiran Materi.pdf"}
                    </p>
                  </div>
                </div>
                <a
                  href={`/api/materi/${materi.id}/pdf`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-500 shrink-0"
                >
                  <FileDown className="h-3.5 w-3.5" />
                  <span>Buka / Unduh PDF</span>
                </a>
              </div>
            )}

            {materi.ringkasan_html ? (
              <div
                dir={materi.ringkasan_dir || "auto"}
                className="konten-html text-sm sm:text-base leading-relaxed text-slate-800 dark:text-slate-200"
                dangerouslySetInnerHTML={{ __html: materi.ringkasan_html }}
              />
            ) : materi.lampiran_pdf_path ? null : (
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Belum ada ringkasan tertulis untuk materi ini.
              </p>
            )}
          </div>
        )}

        {/* Tab 2: Daftar Bab */}
        {tabAktif === "bab" && (
          <div className="space-y-2">
            {!materi.bab_json || materi.bab_json.length === 0 ? (
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Belum ada daftar bab pada materi ini.
              </p>
            ) : (
              materi.bab_json.map((bab, i) => (
                <button
                  key={`${bab.detik}-${i}`}
                  type="button"
                  onClick={() => lompatKeDetik(bab.detik)}
                  className="w-full flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 px-4 py-3 text-left hover:border-blue-400 transition-colors cursor-pointer"
                >
                  <span className="text-sm font-bold text-slate-800 dark:text-slate-100">
                    {bab.judul}
                  </span>
                  <span className="rounded-lg bg-blue-50 dark:bg-blue-950/60 px-2.5 py-1 font-mono text-xs font-bold text-blue-700 dark:text-blue-300">
                    {formatWaktu(bab.detik)}
                  </span>
                </button>
              ))
            )}
          </div>
        )}

        {/* Tab 3: Transkrip */}
        {tabAktif === "transkrip" && (
          <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
            {barisTranskrip.length === 0 ? (
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Transkrip belum tersedia untuk materi ini.
              </p>
            ) : (
              barisTranskrip.map((baris, idx) => {
                const match = baris.match(/^\[(\d{1,2}:\d{2}(?::\d{2})?)\]\s*(.*)$/);
                if (match) {
                  const dtk = parseTimestampKeDetik(match[1]);
                  return (
                    <div
                      key={idx}
                      className="flex items-start gap-2.5 text-xs sm:text-sm leading-relaxed"
                    >
                      <button
                        type="button"
                        onClick={() => lompatKeDetik(dtk)}
                        className="min-h-[36px] min-w-[52px] shrink-0 rounded-lg bg-blue-50 dark:bg-blue-950/60 px-2.5 py-1 font-mono text-[11px] font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-100 cursor-pointer"
                      >
                        {match[1]}
                      </button>
                      <p className="text-slate-700 dark:text-slate-200 pt-1.5">{match[2]}</p>
                    </div>
                  );
                }
                return (
                  <p
                    key={idx}
                    className="text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-200"
                  >
                    {baris}
                  </p>
                );
              })
            )}
          </div>
        )}

        {/* Tetap terpasang saat pindah tab agar ketikan tidak hilang */}
        <div className={tabAktif === "catatan" ? "" : "hidden"}>
          <PanelCatatanMateri
            materiId={materi.id}
            catatanAwal={catatanAwal}
            bermedia={materi.jenis_media !== "teks"}
            posisiSekarang={posisiSekarang}
            sedangPutar={sedangPutarUi}
            onLompat={lompatKeDetik}
            onTogglePutar={tanganiTogglePutarRingkas}
            onUbahJumlah={setJumlahCatatan}
            onUbahMenulis={setMenulisCatatan}
          />
        </div>
      </div>

      {/* Kartu Evaluasi & Gerbang KKM */}
      {ujianTerhubung.length > 0 && (
        <div className="glass-card rounded-2xl sm:rounded-3xl p-3.5 sm:p-6 border border-indigo-200/80 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/20 space-y-3">
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 sm:h-5 sm:w-5 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
              Evaluasi &amp; Ujian Terhubung
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3">
            {ujianTerhubung.map((u) => {
              const terkunciSimak = u.wajib && !selesai && !adalahStaf;
              const terkunciJeda = !u.lulus && u.sisa_jeda_detik > 0 && !adalahStaf;
              return (
                <div
                  key={u.ujian_id}
                  className="rounded-xl sm:rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/80 p-3.5 sm:p-4 flex flex-col justify-between gap-2.5 sm:gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {u.gerbang && (
                        <span className="rounded-full bg-amber-100 dark:bg-amber-950/70 px-2 py-0.5 text-[10px] font-black text-amber-700 dark:text-amber-300">
                          GERBANG KKM {u.nilai_kelulusan}
                        </span>
                      )}
                      {u.lulus && (
                        <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/70 px-2 py-0.5 text-[10px] font-black text-emerald-700 dark:text-emerald-300">
                          LULUS ✓
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {u.judul}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {u.jumlah_soal_tampil} soal •{" "}
                      {u.timer_aktif ? `${u.durasi_menit} menit` : "Bebas waktu"}
                    </p>
                  </div>

                  {terkunciSimak ? (
                    <span className="inline-flex min-h-[40px] items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 px-3 py-2 text-xs font-bold text-slate-500 text-center">
                      Selesaikan menyimak materi ({materi.ambang_selesai_persen}%) dulu
                    </span>
                  ) : terkunciJeda ? (
                    <span className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 px-3 py-2 text-xs font-bold text-amber-700 dark:text-amber-300">
                      <Clock className="h-3.5 w-3.5" />
                      Jeda muraja&apos;ah ({Math.ceil(u.sisa_jeda_detik / 60)} menit lagi)
                    </span>
                  ) : (
                    <Link
                      href={`/ujian/${u.ujian_id}/persiapan`}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-500 transition-colors"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>{u.lulus ? "Kerjakan Ulang" : "Kerjakan Evaluasi"}</span>
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Footer Navigasi Materi Berikutnya — Full-Width di Mobile agar Aman dari FAB */}
      {materiBerikutnyaId && (() => {
        const gerbangBelumLulus = ujianTerhubung.find((u) => u.gerbang && !u.lulus) || null;
        const bolehLanjut =
          adalahStaf ||
          kelas.mode_alur === "bebas" ||
          materiBerikutnyaTerbukaAwal ||
          (selesai && !gerbangBelumLulus && materiBerikutnyaAlasanKunci !== "belum_rilis");

        return (
          <div className="flex justify-end pb-2 sm:pb-0">
            {bolehLanjut ? (
              <Link
                href={`/materi/${materiBerikutnyaId}`}
                className="w-full sm:w-auto min-h-[46px] inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-3 text-xs sm:text-sm font-bold text-white shadow-lg shadow-blue-600/25 hover:from-blue-500 hover:to-indigo-500"
              >
                <span>Lanjut ke Materi Berikutnya</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setModalMateriTerkunci(true)}
                className="w-full sm:w-auto min-h-[46px] inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 px-5 py-3 text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Lock className="h-4 w-4 text-amber-500" />
                <span>Lanjut ke Materi Berikutnya</span>
              </button>
            )}
          </div>
        );
      })()}

      {/* Modal Informasi Materi Berikutnya Masih Terkunci */}
      {modalMateriTerkunci && (() => {
        const gerbangBelumLulus = ujianTerhubung.find((u) => u.gerbang && !u.lulus) || null;
        const terjeda = gerbangBelumLulus && gerbangBelumLulus.sisa_jeda_detik > 0;
        return (
          <div
            onClick={() => setModalMateriTerkunci(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
            role="dialog"
            aria-modal="true"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 text-center space-y-4 shadow-2xl"
            >
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
                <Lock className="h-7 w-7" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg font-black text-slate-900 dark:text-white">
                  Materi Masih Terkunci
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {materiBerikutnyaAlasanKunci === "belum_rilis"
                    ? "Materi berikutnya belum memasuki jadwal rilis."
                    : !selesai
                    ? `Selesaikan menyimak materi ini (${materi.ambang_selesai_persen}%) terlebih dahulu${
                        gerbangBelumLulus
                          ? `, lalu kerjakan ujian "${gerbangBelumLulus.judul}" hingga lulus KKM ${gerbangBelumLulus.nilai_kelulusan}`
                          : ""
                      }.`
                    : gerbangBelumLulus
                    ? terjeda
                      ? `Anda belum lulus ujian gerbang "${gerbangBelumLulus.judul}" (KKM ${gerbangBelumLulus.nilai_kelulusan}). Silakan muraja'ah selama ${Math.ceil(
                          gerbangBelumLulus.sisa_jeda_detik / 60
                        )} menit sebelum mengulang.`
                      : `Anda belum mengerjakan atau belum lulus ujian gerbang "${gerbangBelumLulus.judul}" (KKM ${gerbangBelumLulus.nilai_kelulusan}).`
                    : "Materi berikutnya belum dapat dibuka."}
                </p>
              </div>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
                {selesai && gerbangBelumLulus && !terjeda && (
                  <Link
                    href={`/ujian/${gerbangBelumLulus.ujian_id}/persiapan`}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-md hover:bg-indigo-500"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>Kerjakan Ujian Dulu</span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => setModalMateriTerkunci(false)}
                  className="w-full sm:w-auto rounded-2xl border border-slate-200 dark:border-slate-700 px-5 py-2.5 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Modal Cek Kehadiran */}
      {modalCekHadir && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 text-center space-y-4 shadow-2xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
              <Sparkles className="h-7 w-7" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-black text-slate-900 dark:text-white">
                Apakah Anda Masih Menyimak?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Klik tombol di bawah untuk melanjutkan pemutaran materi.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setModalCekHadir(false);
                sedangPutarRef.current = true;
                if (modeHematAudio && audioRef.current) {
                  void audioRef.current.play();
                } else if (ytPlayerRef.current) {
                  ytPlayerRef.current.playVideo();
                }
              }}
              className="w-full rounded-2xl bg-blue-600 py-3 text-sm font-bold text-white shadow-md hover:bg-blue-500 cursor-pointer"
            >
              Ya, Saya Masih Menyimak
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
