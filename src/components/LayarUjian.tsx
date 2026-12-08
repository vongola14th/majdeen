"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Clock,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  ChevronLeft,
  ChevronRight,
  Send,
  ShieldAlert,
  Maximize2,
  Grid,
  X,
  Volume2,
  Loader2,
  ArrowLeft,
  WifiOff,
  Cloud,
} from "lucide-react";
import type {
  PercobaanUjian,
  SoalSiswa,
  Ujian,
} from "@/types/database";
import { parseDaftarJawaban } from "@/lib/jawaban";

interface JawabanState {
  jawaban_dipilih: string | null;
  ragu_ragu: boolean;
}

export default function LayarUjian({
  ujian,
  percobaanAwal,
  daftarSoal,
  jawabanAwal,
  namaPeserta,
  emailPeserta,
}: {
  ujian: Ujian;
  percobaanAwal: PercobaanUjian;
  daftarSoal: SoalSiswa[];
  jawabanAwal: Record<string, JawabanState>;
  namaPeserta: string;
  emailPeserta: string;
}) {
  const router = useRouter();

  // State Ujian
  const [percobaan, setPercobaan] = useState<PercobaanUjian>(percobaanAwal);
  const [indeksAktif, setIndeksAktif] = useState(0);
  const [jawabanSemua, setJawabanSemua] = useState<Record<string, JawabanState>>(
    jawabanAwal
  );

  // State Micro-Animation & Transisi Soal (Arkana 2026 Spec: Blur-In & Stagger Opsi)
  const [faseTransisi, setFaseTransisi] = useState<"idle" | "exiting" | "entering">("idle");

  const gantiKeSoal = useCallback(
    (targetIndeks: number) => {
      if (
        targetIndeks === indeksAktif ||
        targetIndeks < 0 ||
        targetIndeks >= daftarSoal.length ||
        faseTransisi === "exiting"
      ) {
        return;
      }

      // 1. Fase Keluar: seluruh soal & jawaban ngeblur dan transparan
      setFaseTransisi("exiting");

      // 2. Ganti indeks soal setelah animasi keluar selesai (220ms)
      setTimeout(() => {
        setIndeksAktif(targetIndeks);
        setFaseTransisi("entering");
        setTimeout(() => {
          setFaseTransisi("idle");
        }, 360);
      }, 220);
    },
    [daftarSoal.length, faseTransisi, indeksAktif]
  );

  // State Timer
  const [detikTersisa, setDetikTersisa] = useState<number>(() => {
    if (!percobaanAwal.batas_waktu) return 999999;
    const sisa = Math.floor(
      (new Date(percobaanAwal.batas_waktu).getTime() - Date.now()) / 1000
    );
    return Math.max(0, sisa);
  });

  // State Anti-Curang & Pelanggaran
  const [jumlahPelanggaran, setJumlahPelanggaran] = useState(
    percobaanAwal.jumlah_pelanggaran || 0
  );
  const [modalPelanggaran, setModalPelanggaran] = useState<{
    tampil: boolean;
    judul: string;
    pesan: string;
    terkunci: boolean;
  }>({
    tampil: false,
    judul: "",
    pesan: "",
    terkunci: false,
  });

  // State UI
  const [drawerNavigasi, setDrawerNavigasi] = useState(false);
  const [modalKumpul, setModalKumpul] = useState(false);
  const [sedangKumpul, setSedangKumpul] = useState(false);
  const [pesanSimpan, setPesanSimpan] = useState<string | null>(null);
  const [statusSimpan, setStatusSimpan] = useState<
    "tersimpan" | "menyimpan" | "offline"
  >("tersimpan");
  const [ukuranTeks, setUkuranTeks] = useState<"kecil" | "normal" | "besar">(
    "normal"
  );

  // Refs untuk debounce pelanggaran, swipe HP, wake lock, & antrean offline
  const waktuPelanggaranTerakhir = useRef<number>(0);
  const sedangProsesKumpul = useRef(false);
  const antreanOfflineRef = useRef<Set<string>>(new Set());
  const sentuhAwalRef = useRef<{ x: number; y: number } | null>(null);

  const soalAktif = daftarSoal[indeksAktif] || null;
  const jawabanAktif = soalAktif ? jawabanSemua[soalAktif.id] : undefined;

  /* ======================================================================== *
   *  FUNGSI PENGUMPULAN & PENILAIAN UJIAN                                    *
   * ======================================================================== */
  const tanganiKumpulUjian = useCallback(
    async (
      alasan: "selesai" | "auto_submit_waktu" | "auto_submit_pelanggaran" = "selesai"
    ) => {
      if (sedangProsesKumpul.current) return;
      sedangProsesKumpul.current = true;
      setSedangKumpul(true);

      try {
        // Susun payload jawaban terakhir
        const jawabanTerakhir = Object.entries(jawabanSemua).map(
          ([soalId, val]) => ({
            soal_id: soalId,
            jawaban_dipilih: val.jawaban_dipilih,
            ragu_ragu: val.ragu_ragu,
          })
        );

        const res = await fetch("/api/ujian/kumpul", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            percobaan_id: percobaan.id,
            alasan,
            jawaban_terakhir: jawabanTerakhir,
          }),
        });

        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.error || "Gagal mengumpulkan ujian.");
        }

        // Hapus cadangan lokal setelah berhasil dikumpulkan
        try {
          localStorage.removeItem(`arkana_autosave_${percobaan.id}`);
        } catch {
          // Abaikan
        }

        // Keluar dari fullscreen jika masih aktif
        try {
          if (document.fullscreenElement) {
            await document.exitFullscreen();
          }
        } catch {
          // Abaikan
        }

        // Arahkan ke halaman hasil dengan parameter percobaan_id & baru=1
        router.push(
          `/ujian/${ujian.id}/hasil?percobaan_id=${percobaan.id}&baru=1`
        );
      } catch (err: unknown) {
        alert(
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat mengumpulkan ujian."
        );
        sedangProsesKumpul.current = false;
        setSedangKumpul(false);
      }
    },
    [jawabanSemua, percobaan.id, router, ujian.id]
  );

  /* ======================================================================== *
   *  SISTEM ANTI-CURANG                                                      *
   * ======================================================================== */
  const catatPelanggaran = useCallback(
    async (jenis: string, keterangan: string) => {
      if (sedangProsesKumpul.current) return;

      // Debounce: abaikan jika dalam rentang 1500ms sudah ada deteksi yang sama
      const sekarang = Date.now();
      if (sekarang - waktuPelanggaranTerakhir.current < 1500) {
        return;
      }
      waktuPelanggaranTerakhir.current = sekarang;

      try {
        const res = await fetch("/api/ujian/pelanggaran", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            percobaan_id: percobaan.id,
            jenis,
            keterangan,
          }),
        });

        const json = await res.json();
        if (!res.ok) return;

        const batas = ujian.batas_pelanggaran || 3;
        const total = json.jumlah_pelanggaran ?? jumlahPelanggaran + 1;
        setJumlahPelanggaran(total);

        if (json.terkunci || total >= batas) {
          setModalPelanggaran({
            tampil: true,
            judul: "Ujian Terkunci Otomatis!",
            pesan: `Anda telah mencapai batas pelanggaran maksimal (${batas}x). Ujian Anda dikumpulkan secara otomatis oleh sistem.`,
            terkunci: true,
          });
          // Auto submit pelanggaran
          tanganiKumpulUjian("auto_submit_pelanggaran");
        } else {
          setModalPelanggaran({
            tampil: true,
            judul: `Peringatan Pelanggaran (${total}/${batas})`,
            pesan: `Terdeteksi: ${keterangan}. Mohon tetap fokus pada pengerjaan ujian. Jika mencapai ${batas} kali pelanggaran, ujian Anda akan otomatis dikunci.`,
            terkunci: false,
          });
        }
      } catch {
        // Abaikan kegagalan jaringan sementara
      }
    },
    [jumlahPelanggaran, percobaan.id, tanganiKumpulUjian, ujian.batas_pelanggaran]
  );

  useEffect(() => {
    if (sedangProsesKumpul.current) return;

    // 1. Deteksi Fullscreen Change
    const handleFullscreen = () => {
      if (!document.fullscreenElement && !sedangProsesKumpul.current) {
        catatPelanggaran(
          "keluar_fullscreen",
          "Meninggalkan mode layar penuh (fullscreen)"
        );
      }
    };

    // 2. Deteksi Visibility Change (Ganti tab)
    const handleVisibility = () => {
      if (document.hidden && !sedangProsesKumpul.current) {
        catatPelanggaran(
          "ganti_tab",
          "Membuka tab lain atau meminimalkan browser"
        );
      }
    };

    // 3. Deteksi Window Blur (Pindah ke aplikasi lain)
    const handleBlur = () => {
      if (!sedangProsesKumpul.current) {
        catatPelanggaran(
          "pindah_aplikasi",
          "Beralih fokus ke jendela atau aplikasi lain"
        );
      }
    };

    // 4. Blokir Klik Kanan, Copy, dan Cut
    const cegahAksi = (e: Event) => {
      e.preventDefault();
      return false;
    };

    // 5. Deteksi Tab Ganda via BroadcastChannel
    let broadcast: BroadcastChannel | null = null;
    try {
      broadcast = new BroadcastChannel(`arkana_ujian_${percobaan.id}`);
      broadcast.postMessage({ type: "TAB_BARU_DIBUKA", waktu: Date.now() });

      broadcast.onmessage = (event) => {
        if (event.data?.type === "TAB_BARU_DIBUKA" && !sedangProsesKumpul.current) {
          catatPelanggaran(
            "tab_ganda",
            "Membuka tab atau jendela ujian ganda"
          );
        }
      };
    } catch {
      // Browser tidak mendukung BroadcastChannel
    }

    document.addEventListener("fullscreenchange", handleFullscreen);
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("blur", handleBlur);
    document.addEventListener("contextmenu", cegahAksi);
    document.addEventListener("copy", cegahAksi);
    document.addEventListener("cut", cegahAksi);

    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreen);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("blur", handleBlur);
      document.removeEventListener("contextmenu", cegahAksi);
      document.removeEventListener("copy", cegahAksi);
      document.removeEventListener("cut", cegahAksi);
      if (broadcast) broadcast.close();
    };
  }, [catatPelanggaran, percobaan.id]);

  /* ======================================================================== *
   *  TIMER HITUNG MUNDUR SERVER                                              *
   * ======================================================================== */
  useEffect(() => {
    if (!ujian.timer_aktif || !percobaan.batas_waktu) return;

    const interval = setInterval(() => {
      const sekarang = Date.now();
      const batas = new Date(percobaan.batas_waktu!).getTime();
      const sisa = Math.max(0, Math.floor((batas - sekarang) / 1000));

      setDetikTersisa(sisa);

      if (sisa <= 0) {
        clearInterval(interval);
        tanganiKumpulUjian("auto_submit_waktu");
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [percobaan.batas_waktu, tanganiKumpulUjian, ujian.timer_aktif]);

  /* ======================================================================== *
   *  PENJAGA LAYAR TETAP MENYALA (SCREEN WAKE LOCK) UNTUK HP                 *
   * ======================================================================== */
  useEffect(() => {
    let wakeLock: WakeLockSentinel | null = null;
    let dibatalkan = false;

    const mintaWakeLock = async () => {
      if (
        dibatalkan ||
        sedangProsesKumpul.current ||
        typeof navigator === "undefined" ||
        !("wakeLock" in navigator)
      ) {
        return;
      }
      try {
        wakeLock = await navigator.wakeLock.request("screen");
        wakeLock.addEventListener("release", () => {
          wakeLock = null;
        });
      } catch {
        // Browser membatasi atau perangkat tidak mendukung Wake Lock
      }
    };

    const saatVisibilityKembali = () => {
      if (document.visibilityState === "visible" && !wakeLock) {
        void mintaWakeLock();
      }
    };

    void mintaWakeLock();
    document.addEventListener("visibilitychange", saatVisibilityKembali);

    return () => {
      dibatalkan = true;
      document.removeEventListener("visibilitychange", saatVisibilityKembali);
      if (wakeLock) {
        void wakeLock.release().catch(() => {});
      }
    };
  }, []);

  /* ======================================================================== *
   *  PREFERENSI UKURAN TEKS & PEMULIHAN AUTO-SAVE OFFLINE                    *
   * ======================================================================== */
  useEffect(() => {
    try {
      const tersimpanTeks = localStorage.getItem("arkana_ukuran_teks_ujian");
      if (
        tersimpanTeks === "kecil" ||
        tersimpanTeks === "normal" ||
        tersimpanTeks === "besar"
      ) {
        setUkuranTeks(tersimpanTeks);
      }

      const mentah = localStorage.getItem(`arkana_autosave_${percobaan.id}`);
      if (mentah) {
        const parsed = JSON.parse(mentah) as {
          jawaban?: Record<string, JawabanState>;
          pendingIds?: string[];
        };
        if (parsed.jawaban && Object.keys(parsed.jawaban).length > 0) {
          setJawabanSemua((prev) => ({ ...prev, ...parsed.jawaban }));
        }
        if (Array.isArray(parsed.pendingIds) && parsed.pendingIds.length > 0) {
          parsed.pendingIds.forEach((id) => antreanOfflineRef.current.add(id));
          setStatusSimpan(navigator.onLine ? "menyimpan" : "offline");
        }
      }
    } catch {
      // Abaikan jika localStorage tidak tersedia
    }
  }, [percobaan.id]);

  const ubahUkuranTeks = (ukuran: "kecil" | "normal" | "besar") => {
    setUkuranTeks(ukuran);
    try {
      localStorage.setItem("arkana_ukuran_teks_ujian", ukuran);
    } catch {
      // Abaikan
    }
  };

  /* ======================================================================== *
   *  PENYIMPANAN JAWABAN REAL-TIME + KETAHANAN OFFLINE (AUTO-SAVE)           *
   * ======================================================================== */
  const simpanKeLokal = useCallback(
    (dataJawaban: Record<string, JawabanState>) => {
      try {
        localStorage.setItem(
          `arkana_autosave_${percobaan.id}`,
          JSON.stringify({
            jawaban: dataJawaban,
            pendingIds: Array.from(antreanOfflineRef.current),
          })
        );
      } catch {
        // Abaikan jika penyimpanan lokal penuh
      }
    },
    [percobaan.id]
  );

  const simpanJawabanKeServer = useCallback(
    async (
      soalId: string,
      pilihan: string | null,
      ragu: boolean,
      snapshotJawaban?: Record<string, JawabanState>
    ) => {
      setStatusSimpan("menyimpan");
      try {
        const res = await fetch("/api/ujian/jawaban", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            percobaan_id: percobaan.id,
            soal_id: soalId,
            jawaban_dipilih: pilihan,
            ragu_ragu: ragu,
          }),
        });
        if (!res.ok) throw new Error("Gagal simpan");
        antreanOfflineRef.current.delete(soalId);
        if (snapshotJawaban) simpanKeLokal(snapshotJawaban);
        setStatusSimpan(
          antreanOfflineRef.current.size > 0 ? "offline" : "tersimpan"
        );
      } catch {
        antreanOfflineRef.current.add(soalId);
        if (snapshotJawaban) simpanKeLokal(snapshotJawaban);
        setStatusSimpan("offline");
      }
    },
    [percobaan.id, simpanKeLokal]
  );

  const sinkronkanAntreanOffline = useCallback(async () => {
    if (
      typeof navigator !== "undefined" &&
      (!navigator.onLine || antreanOfflineRef.current.size === 0)
    ) {
      return;
    }
    const daftarPending = Array.from(antreanOfflineRef.current);
    setStatusSimpan("menyimpan");
    for (const soalId of daftarPending) {
      const val = jawabanSemua[soalId];
      if (!val) {
        antreanOfflineRef.current.delete(soalId);
        continue;
      }
      await simpanJawabanKeServer(
        soalId,
        val.jawaban_dipilih,
        val.ragu_ragu,
        jawabanSemua
      );
    }
  }, [jawabanSemua, simpanJawabanKeServer]);

  useEffect(() => {
    const saatOnline = () => {
      void sinkronkanAntreanOffline();
    };
    const saatOffline = () => {
      setStatusSimpan("offline");
    };
    window.addEventListener("online", saatOnline);
    window.addEventListener("offline", saatOffline);
    if (typeof navigator !== "undefined" && navigator.onLine && antreanOfflineRef.current.size > 0) {
      void sinkronkanAntreanOffline();
    }
    return () => {
      window.removeEventListener("online", saatOnline);
      window.removeEventListener("offline", saatOffline);
    };
  }, [sinkronkanAntreanOffline]);

  const pilihJawaban = useCallback(
    (label: "A" | "B" | "C" | "D") => {
      if (!soalAktif) return;

      const jawabanSaatIni = jawabanSemua[soalAktif.id]?.jawaban_dipilih ?? null;
      const adalahMulti = (soalAktif.jumlah_kunci ?? 1) > 1;
      let pilihanBaru: string | null = null;

      if (!adalahMulti) {
        pilihanBaru = jawabanSaatIni === label ? null : label;
      } else {
        const daftarSaatIni = parseDaftarJawaban(jawabanSaatIni);
        const sudahAda = daftarSaatIni.includes(label);
        const daftarBaru = sudahAda
          ? daftarSaatIni.filter((h) => h !== label)
          : [...daftarSaatIni, label];
        const terurut = parseDaftarJawaban(daftarBaru);
        pilihanBaru = terurut.length > 0 ? terurut.join(",") : null;
      }

      const raguSaatIni = Boolean(jawabanSemua[soalAktif.id]?.ragu_ragu);

      const snapshotBaru: Record<string, JawabanState> = {
        ...jawabanSemua,
        [soalAktif.id]: {
          jawaban_dipilih: pilihanBaru,
          ragu_ragu: raguSaatIni,
        },
      };

      setJawabanSemua(snapshotBaru);
      simpanKeLokal(snapshotBaru);
      void simpanJawabanKeServer(
        soalAktif.id,
        pilihanBaru,
        raguSaatIni,
        snapshotBaru
      );
    },
    [jawabanSemua, simpanJawabanKeServer, simpanKeLokal, soalAktif]
  );

  const toggleRaguRagu = useCallback(() => {
    if (!soalAktif) return;

    const pilihanSaatIni = jawabanSemua[soalAktif.id]?.jawaban_dipilih ?? null;
    const raguBaru = !Boolean(jawabanSemua[soalAktif.id]?.ragu_ragu);

    const snapshotBaru: Record<string, JawabanState> = {
      ...jawabanSemua,
      [soalAktif.id]: {
        jawaban_dipilih: pilihanSaatIni,
        ragu_ragu: raguBaru,
      },
    };

    setJawabanSemua(snapshotBaru);
    simpanKeLokal(snapshotBaru);
    void simpanJawabanKeServer(
      soalAktif.id,
      pilihanSaatIni,
      raguBaru,
      snapshotBaru
    );
  }, [jawabanSemua, simpanJawabanKeServer, simpanKeLokal, soalAktif]);

  /* ======================================================================== *
   *  NAVIGASI CEPAT KEYBOARD SHORTCUT (DESKTOP: A-D / 1-4 / PANAH / R)       *
   * ======================================================================== */
  useEffect(() => {
    const tanganiKeyboard = (e: KeyboardEvent) => {
      if (
        modalKumpul ||
        drawerNavigasi ||
        modalPelanggaran.tampil ||
        sedangKumpul
      ) {
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const key = e.key.toLowerCase();
      if (key === "arrowleft") {
        e.preventDefault();
        gantiKeSoal(indeksAktif - 1);
      } else if (key === "arrowright") {
        e.preventDefault();
        gantiKeSoal(indeksAktif + 1);
      } else if (key === "r") {
        e.preventDefault();
        toggleRaguRagu();
      } else if (key === "a" || key === "1") {
        e.preventDefault();
        pilihJawaban("A");
      } else if (key === "b" || key === "2") {
        e.preventDefault();
        pilihJawaban("B");
      } else if (key === "c" || key === "3") {
        e.preventDefault();
        pilihJawaban("C");
      } else if (key === "d" || key === "4") {
        e.preventDefault();
        pilihJawaban("D");
      }
    };

    window.addEventListener("keydown", tanganiKeyboard);
    return () => window.removeEventListener("keydown", tanganiKeyboard);
  }, [
    drawerNavigasi,
    gantiKeSoal,
    indeksAktif,
    modalKumpul,
    modalPelanggaran.tampil,
    pilihJawaban,
    sedangKumpul,
    toggleRaguRagu,
  ]);

  /* ======================================================================== *
   *  RINGKASAN STATUS JAWABAN                                                *
   * ======================================================================== */
  const ringkasan = useMemo(() => {
    let dijawab = 0;
    let ragu = 0;
    for (const s of daftarSoal) {
      const j = jawabanSemua[s.id];
      if (j?.ragu_ragu) {
        ragu++;
      } else if (j?.jawaban_dipilih) {
        dijawab++;
      }
    }
    const belum = daftarSoal.length - dijawab - ragu;
    return { dijawab, ragu, belum };
  }, [daftarSoal, jawabanSemua]);

  const formatWaktu = (detik: number) => {
    const jam = Math.floor(detik / 3600);
    const mnt = Math.floor((detik % 3600) / 60);
    const dtk = detik % 60;
    const pad = (n: number) => String(n).padStart(2, "0");
    if (jam > 0) return `${pad(jam)}:${pad(mnt)}:${pad(dtk)}`;
    return `${pad(mnt)}:${pad(dtk)}`;
  };

  return (
    <div className="relative min-h-dvh bg-[#f4f7fb] dark:bg-[#090d16] flex flex-col select-none text-slate-900 dark:text-slate-100 transition-colors duration-200">
      {/* ==================================================================== *
       *  WATERMARK DINAMIS ANTI-BOCOR                                        *
       * ==================================================================== */}
      <div className="pointer-events-none fixed inset-0 z-30 overflow-hidden flex flex-wrap items-center justify-around opacity-[0.06] select-none">
        {Array.from({ length: 32 }).map((_, i) => (
          <div
            key={i}
            className="rotate-[-25deg] transform p-8 text-center text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap"
          >
            <p>{namaPeserta}</p>
            <p>{emailPeserta}</p>
          </div>
        ))}
      </div>

      {/* ==================================================================== *
       *  BAR ATAS (Sticky Header Ujian - Bersih & Fokus Ujian)               *
       * ==================================================================== */}
      <header className="sticky top-0 z-40 border-b border-slate-200/90 dark:border-slate-800/90 bg-white/95 dark:bg-[#090d16]/95 backdrop-blur-md px-3 sm:px-4 py-2.5 sm:py-3 shadow-xs">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 sm:gap-3">
          {/* Judul & Nomor Soal */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerNavigasi(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/90 px-2.5 sm:px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-100 hover:bg-blue-50 dark:hover:bg-blue-900/30 hover:border-blue-400 dark:hover:border-blue-500 transition-all shrink-0 cursor-pointer"
              title="Buka Daftar Nomor Soal"
            >
              <Grid className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span className="hidden sm:inline">Daftar Soal</span>
              <span className="font-black text-blue-600 dark:text-blue-400">
                #{indeksAktif + 1}<span className="text-slate-400 font-normal">/{daftarSoal.length}</span>
              </span>
            </button>

            <div className="min-w-0 hidden md:block">
              <h1 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {ujian.judul}
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Soal {indeksAktif + 1} dari {daftarSoal.length}
              </p>
            </div>
          </div>

          {/* Timer, Status Simpan, & Pelanggaran */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 flex-shrink-0">
            {/* Indikator Status Simpan / Offline Auto-Save */}
            <div
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-2 sm:px-2.5 py-1 text-[11px] font-bold border transition-colors ${
                statusSimpan === "offline"
                  ? "border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-300"
                  : statusSimpan === "menyimpan"
                  ? "border-blue-200 bg-blue-50 text-blue-600 dark:border-blue-800/60 dark:bg-blue-950/50 dark:text-blue-400"
                  : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-400"
              }`}
              title={
                statusSimpan === "offline"
                  ? "Koneksi terputus — jawaban tersimpan aman di perangkat dan otomatis disinkronkan saat online"
                  : statusSimpan === "menyimpan"
                  ? "Menyimpan jawaban ke server..."
                  : "Semua jawaban tersinkron dengan server"
              }
            >
              {statusSimpan === "offline" ? (
                <WifiOff className="h-3.5 w-3.5 shrink-0" />
              ) : statusSimpan === "menyimpan" ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
              ) : (
                <Cloud className="h-3.5 w-3.5 shrink-0" />
              )}
              <span className="hidden md:inline">
                {statusSimpan === "offline"
                  ? "Offline"
                  : statusSimpan === "menyimpan"
                  ? "Menyimpan..."
                  : "Tersimpan"}
              </span>
            </div>

            {/* Indikator Pelanggaran */}
            <div
              className={`inline-flex min-h-[40px] items-center gap-1 sm:gap-1.5 rounded-xl px-2 sm:px-2.5 py-1 text-xs font-bold border transition-colors ${
                jumlahPelanggaran > 0
                  ? "border-orange-300 bg-orange-50 text-orange-700 dark:bg-orange-950/60 dark:border-orange-800/80 dark:text-orange-400"
                  : "border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400"
              }`}
              title="Indikator Pelanggaran Anti-Curang"
            >
              <ShieldAlert className="h-3.5 w-3.5 text-orange-600 dark:text-orange-400 shrink-0" />
              <span className="tabular-nums">
                {jumlahPelanggaran}/{ujian.batas_pelanggaran || 3}
              </span>
            </div>

            {/* Timer */}
            {ujian.timer_aktif && (
              <div
                className={`inline-flex min-h-[40px] items-center gap-1 sm:gap-1.5 rounded-xl px-2.5 sm:px-3 py-1 text-xs sm:text-sm font-bold border tabular-nums ${
                  detikTersisa < 300
                    ? "border-red-300 bg-red-50 text-red-600 dark:border-red-800/60 dark:bg-red-950/40 dark:text-red-400 animate-pulse"
                    : "border-blue-200 bg-blue-50 text-blue-600 dark:border-blue-800/60 dark:bg-blue-950/40 dark:text-blue-400"
                }`}
              >
                <Clock className="h-3.5 w-3.5 shrink-0" />
                <span>{formatWaktu(detikTersisa)}</span>
              </div>
            )}

            {/* Tombol Kumpulkan */}
            <button
              type="button"
              onClick={() => setModalKumpul(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3 sm:px-4 py-1.5 text-xs sm:text-sm font-bold text-white shadow-sm transition-all hover:bg-emerald-700 active:scale-95 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              <span className="hidden xs:inline sm:inline">Kumpulkan</span>
            </button>
          </div>
        </div>
      </header>

      {/* ==================================================================== *
       *  KONTEN UTAMA SOAL & PILIHAN JAWABAN (Mobile-First)                  *
       * ==================================================================== */}
      <main
        onTouchStart={(e) => {
          if (e.touches.length !== 1) return;
          sentuhAwalRef.current = {
            x: e.touches[0].clientX,
            y: e.touches[0].clientY,
          };
        }}
        onTouchEnd={(e) => {
          if (!sentuhAwalRef.current || e.changedTouches.length !== 1) return;
          const dx = e.changedTouches[0].clientX - sentuhAwalRef.current.x;
          const dy = e.changedTouches[0].clientY - sentuhAwalRef.current.y;
          sentuhAwalRef.current = null;
          if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.5) {
            if (dx < 0) {
              gantiKeSoal(indeksAktif + 1);
            } else {
              gantiKeSoal(indeksAktif - 1);
            }
          }
        }}
        className="mx-auto w-full max-w-4xl flex-1 px-3 sm:px-6 pt-4 sm:pt-8 pb-28 sm:pb-32 space-y-4 sm:space-y-5"
      >
        {soalAktif ? (
          <div
            key={soalAktif.id}
            className={`space-y-4 will-change-transform ${
              faseTransisi === "exiting" ? "animate-soal-out" : ""
            }`}
          >
            {/* Kartu Pertanyaan: Meluncur dari atas ke bawah, blur transparan -> solid */}
            <div className="glass-card rounded-3xl p-4 sm:p-7 space-y-4 shadow-xl border border-slate-200/80 dark:border-slate-800 animate-soal-in">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-3">
                <span className="text-xs font-black uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Nomor Soal {indeksAktif + 1}
                </span>

                <div className="flex items-center gap-2">
                  {/* Pengaturan Ukuran Teks Soal (A- / A / A+) */}
                  <div
                    className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 p-0.5"
                    role="group"
                    aria-label="Ukuran teks soal"
                  >
                    {(
                      [
                        { id: "kecil", label: "A-", title: "Teks Kecil" },
                        { id: "normal", label: "A", title: "Teks Normal" },
                        { id: "besar", label: "A+", title: "Teks Besar" },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => ubahUkuranTeks(item.id)}
                        title={item.title}
                        className={`rounded-lg px-2 py-1 text-[11px] font-extrabold transition-colors cursor-pointer ${
                          ukuranTeks === item.id
                            ? "bg-white dark:bg-blue-600 text-blue-600 dark:text-white shadow-2xs"
                            : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>

                  {/* Tombol Ragu-ragu (Aksen ORANYE) */}
                  <button
                    type="button"
                    onClick={toggleRaguRagu}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all active:scale-95 cursor-pointer ${
                      jawabanAktif?.ragu_ragu
                        ? "border-[#ea580c] bg-[#ea580c] text-white shadow-sm ring-2 ring-orange-500/30"
                        : "border-orange-300 dark:border-orange-800/60 bg-orange-50 dark:bg-orange-950/40 text-[#ea580c] dark:text-orange-400 hover:bg-orange-100 dark:hover:bg-orange-950/60"
                    }`}
                  >
                    <HelpCircle className="h-3.5 w-3.5" />
                    <span>
                      {jawabanAktif?.ragu_ragu ? "Ragu-Ragu (Aktif)" : "Tandai Ragu"}
                    </span>
                  </button>
                </div>
              </div>

              {/* Teks Soal */}
              <div
                dir={soalAktif.pertanyaan_dir}
                className={`konten-soal leading-relaxed text-slate-900 dark:text-white font-medium ${
                  soalAktif.pertanyaan_dir === "rtl"
                    ? ukuranTeks === "kecil"
                      ? "font-[Amiri] text-lg sm:text-xl leading-loose"
                      : ukuranTeks === "besar"
                      ? "font-[Amiri] text-2xl sm:text-3xl leading-loose"
                      : "font-[Amiri] text-xl sm:text-2xl leading-loose"
                    : ukuranTeks === "kecil"
                    ? "text-xs sm:text-sm md:text-base"
                    : ukuranTeks === "besar"
                    ? "text-base sm:text-lg md:text-xl"
                    : "text-sm sm:text-base md:text-lg"
                }`}
                dangerouslySetInnerHTML={{ __html: soalAktif.pertanyaan_html }}
              />

              {/* Gambar Soal (jika ada) */}
              {soalAktif.gambar_soal_url && (
                <div className="pt-2">
                  <img
                    src={soalAktif.gambar_soal_url}
                    alt="Lampiran Soal"
                    className="max-h-80 w-auto rounded-2xl object-contain border border-slate-200 dark:border-slate-800 shadow-sm"
                  />
                </div>
              )}
            </div>

            {/* Kartu Pilihan Jawaban A, B, C, D: Meluncur naik bertahap satu demi satu */}
            <div className="space-y-2.5 sm:space-y-3">
              {(() => {
                const jumlahKunciSoal = soalAktif.jumlah_kunci ?? 1;
                const adalahMultiSoal = jumlahKunciSoal > 1;
                const daftarTerpilih = parseDaftarJawaban(
                  jawabanAktif?.jawaban_dipilih
                );

                return (
                  <>
                    {adalahMultiSoal ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/70 border border-blue-200 dark:border-blue-800/70 px-2.5 py-1 text-xs font-bold text-blue-700 dark:text-blue-300">
                          Pilih {jumlahKunciSoal} jawaban benar
                        </span>
                        <span
                          className={`text-xs font-bold tabular-nums ${
                            daftarTerpilih.length === jumlahKunciSoal
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-slate-500 dark:text-slate-400"
                          }`}
                        >
                          {daftarTerpilih.length}/{jumlahKunciSoal} dipilih
                        </span>
                      </div>
                    ) : (
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">
                        Pilih salah satu jawaban:
                      </p>
                    )}

                    {soalAktif.pilihan.map((opsi, idx) => {
                      const terpilih = daftarTerpilih.includes(opsi.label);
                      return (
                        <button
                          key={`${soalAktif.id}-${opsi.label}`}
                          type="button"
                          onClick={() => pilihJawaban(opsi.label)}
                          style={{ animationDelay: `${idx * 65}ms` }}
                          className={`
                            w-full text-left rounded-2xl border-2 p-3.5 sm:p-5
                            min-h-[54px] flex items-start gap-3 sm:gap-4 cursor-pointer
                            glass-option-2026 animate-opsi-stagger active:scale-[0.985] transition-all group
                            ${
                              terpilih
                                ? "border-blue-600 dark:border-blue-500 bg-blue-50/95 dark:bg-blue-950/80 text-blue-950 dark:text-blue-50 ring-2 ring-blue-500/30 scale-[1.008] shadow-md shadow-blue-500/10"
                                : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 text-slate-800 dark:text-slate-100 hover:border-blue-400 dark:hover:border-blue-500 hover:bg-blue-50/50 dark:hover:bg-slate-800/80"
                            }
                          `}
                        >
                          {/* Badge Huruf / Kotak Centang Multi */}
                          <span
                            className={`
                              flex-shrink-0 flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center ${
                                adalahMultiSoal ? "rounded-lg" : "rounded-xl"
                              } text-xs sm:text-sm font-black mt-0.5 transition-transform
                              ${
                                terpilih
                                  ? "bg-blue-600 text-white shadow-md shadow-blue-600/30 scale-105"
                                  : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300/80 dark:border-slate-700 group-hover:border-blue-400 dark:group-hover:border-blue-500"
                              }
                            `}
                          >
                            {adalahMultiSoal && terpilih ? "✓" : opsi.label}
                          </span>

                          {/* Isi Teks Jawaban */}
                          <div className="flex-1 min-w-0 pt-0.5 text-inherit">
                            <div
                              dir={opsi.dir}
                              className={`leading-relaxed text-inherit font-medium ${
                                opsi.dir === "rtl"
                                  ? ukuranTeks === "kecil"
                                    ? "font-[Amiri] text-base sm:text-lg"
                                    : ukuranTeks === "besar"
                                    ? "font-[Amiri] text-xl sm:text-2xl"
                                    : "font-[Amiri] text-lg sm:text-xl"
                                  : ukuranTeks === "kecil"
                                  ? "text-xs sm:text-sm"
                                  : ukuranTeks === "besar"
                                  ? "text-base sm:text-lg"
                                  : "text-sm sm:text-base"
                              }`}
                              dangerouslySetInnerHTML={{
                                __html:
                                  opsi.html ||
                                  `<span class="text-slate-400">Pilihan ${opsi.label}</span>`,
                              }}
                            />

                            {opsi.gambar_url && (
                              <div className="mt-2">
                                <img
                                  src={opsi.gambar_url}
                                  alt={`Pilihan ${opsi.label}`}
                                  className="max-h-40 rounded-xl object-contain border border-slate-200 dark:border-slate-800"
                                />
                              </div>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </>
                );
              })()}
            </div>
          </div>
        ) : (
          <div className="glass-card rounded-3xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Soal tidak ditemukan.
          </div>
        )}
      </main>

      {/* ==================================================================== *
       *  BAR BAWAH (Navigasi Sebelumnya & Selanjutnya - Mepet Bawah Viewport)*
       * ==================================================================== */}
      <footer className="fixed bottom-0 inset-x-0 z-40 border-t border-slate-200/80 dark:border-slate-800/80 bg-white/95 dark:bg-[#090d16]/95 backdrop-blur-md px-3 sm:px-6 py-2.5 sm:py-3.5 shadow-2xl">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => gantiKeSoal(indeksAktif - 1)}
            disabled={indeksAktif === 0 || faseTransisi === "exiting"}
            className="tombol-sekunder !min-h-[42px] sm:!min-h-[44px] !px-3 sm:!px-4 !text-xs sm:!text-sm disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
            <span className="hidden xs:inline sm:inline">Sebelumnya</span>
          </button>

          {/* Quick Indicator Mobile & Desktop */}
          <div className="flex items-center gap-1 sm:gap-2 text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span className="text-blue-600 dark:text-blue-400 font-bold">{ringkasan.dijawab} dijawab</span>
            {ringkasan.ragu > 0 && (
              <span className="text-orange-600 dark:text-orange-400 font-bold">• {ringkasan.ragu} ragu</span>
            )}
            <span className="text-slate-400 dark:text-slate-500">• {ringkasan.belum} kosong</span>
          </div>

          {indeksAktif < daftarSoal.length - 1 ? (
            <button
              type="button"
              onClick={() => gantiKeSoal(indeksAktif + 1)}
              disabled={faseTransisi === "exiting"}
              className="tombol-utama !min-h-[42px] sm:!min-h-[44px] !px-3 sm:!px-4 !text-xs sm:!text-sm disabled:opacity-40 cursor-pointer"
            >
              <span className="hidden xs:inline sm:inline">Selanjutnya</span>
              <span className="xs:hidden sm:hidden">Lanjut</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setModalKumpul(true)}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#16a34a] px-5 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-md hover:bg-[#15803d]"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Selesai</span>
            </button>
          )}
        </div>
      </footer>

      {/* ==================================================================== *
       *  DRAWER DAFTAR SOAL GRID                                             *
       * ==================================================================== */}
      {drawerNavigasi && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-5 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Daftar Nomor Soal
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Klik nomor untuk langsung berpindah soal
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerNavigasi(false)}
                className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Grid Tombol Nomor Soal */}
            <div className="grid grid-cols-5 sm:grid-cols-6 gap-2.5">
              {daftarSoal.map((s, idx) => {
                const j = jawabanSemua[s.id];
                const adaJawaban = Boolean(j?.jawaban_dipilih);
                const ragu = Boolean(j?.ragu_ragu);
                const aktif = idx === indeksAktif;

                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setDrawerNavigasi(false);
                      gantiKeSoal(idx);
                    }}
                    className={`
                      relative flex h-12 w-full items-center justify-center rounded-xl text-sm font-bold transition-all
                      ${aktif ? "ring-2 ring-offset-2 ring-[#2563eb]" : ""}
                      ${
                        ragu
                          ? "bg-[#ea580c] text-white shadow"
                          : adaJawaban
                          ? "bg-[#2563eb] text-white shadow"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700"
                      }
                    `}
                  >
                    <span>{idx + 1}</span>
                    {adaJawaban && !ragu && (
                      <span
                        className={`absolute bottom-1 opacity-85 truncate max-w-[90%] ${
                          (j.jawaban_dipilih?.length ?? 0) > 1
                            ? "text-[8px] tracking-tighter"
                            : "text-[10px]"
                        }`}
                      >
                        {j.jawaban_dipilih}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Legenda Warna */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-800 pt-4 text-xs font-semibold text-slate-600 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded bg-[#2563eb]" />
                Sudah Dijawab ({ringkasan.dijawab})
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded bg-[#ea580c]" />
                Ragu-Ragu ({ringkasan.ragu})
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800" />
                Belum ({ringkasan.belum})
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== *
       *  MODAL PERINGATAN PELANGGARAN ANTI-CURANG                            *
       * ==================================================================== */}
      {modalPelanggaran.tampil && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 p-6 shadow-2xl border-2 border-[#ea580c] space-y-4">
            <div className="flex items-start gap-3">
              <div
                className={`flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-2xl text-white shadow-md ${
                  modalPelanggaran.terkunci ? "bg-[#dc2626]" : "bg-[#ea580c]"
                }`}
              >
                <AlertTriangle className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  {modalPelanggaran.judul}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {modalPelanggaran.pesan}
                </p>
              </div>
            </div>

            {!modalPelanggaran.terkunci && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() =>
                    setModalPelanggaran({ ...modalPelanggaran, tampil: false })
                  }
                  className="tombol-utama w-full !min-h-[44px] !text-sm"
                >
                  Saya Mengerti, Kembali Mengerjakan
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================================================================== *
       *  MODAL KONFIRMASI KUMPULKAN UJIAN                                    *
       * ==================================================================== */}
      {modalKumpul && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-5">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-[#16a34a] dark:text-emerald-400">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Kumpulkan Ujian Sekarang?
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Pastikan Anda telah memeriksa kembali seluruh jawaban.
                </p>
              </div>
            </div>

            {/* Ringkasan status */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-4 grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Sudah Dijawab</p>
                <p className="text-xl font-bold text-[#2563eb] dark:text-blue-400">
                  {ringkasan.dijawab}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Ragu-Ragu</p>
                <p className="text-xl font-bold text-[#ea580c] dark:text-orange-400">
                  {ringkasan.ragu}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Belum Dijawab</p>
                <p className="text-xl font-bold text-[#dc2626] dark:text-red-400">
                  {ringkasan.belum}
                </p>
              </div>
            </div>

            {ringkasan.belum > 0 && (
              <p className="text-xs font-medium text-[#ea580c] dark:text-orange-300 bg-orange-50 dark:bg-orange-950/40 p-3 rounded-xl border border-orange-200 dark:border-orange-800/60">
                Perhatian: Masih ada {ringkasan.belum} nomor soal yang belum Anda jawab.
              </p>
            )}

            <div className="flex flex-col-reverse sm:flex-row items-center justify-center gap-3 pt-3 w-full">
              <button
                type="button"
                onClick={() => setModalKumpul(false)}
                disabled={sedangKumpul}
                className="tombol-sekunder w-full sm:w-auto !min-h-[44px] !px-5 !text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" />
                <span>Cek Kembali</span>
              </button>
              <button
                type="button"
                onClick={() => tanganiKumpulUjian("selesai")}
                disabled={sedangKumpul}
                className="inline-flex w-full sm:w-auto min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#16a34a] hover:bg-[#15803d] px-6 py-2.5 text-sm font-bold text-white shadow-md disabled:opacity-60 cursor-pointer active:scale-95 transition-all"
              >
                {sedangKumpul ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                    <span>Mengumpulkan...</span>
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4 shrink-0" />
                    <span>Ya, Kumpulkan Ujian</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
