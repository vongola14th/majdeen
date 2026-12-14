"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Heart,
  Star,
  Lightbulb,
  Volume2,
  VolumeX,
  Flame,
  RotateCcw,
  ChevronRight,
  Flag,
  Pause,
  Play,
  AlertTriangle,
  Sparkles,
  CheckCircle2,
  X,
  Share2,
} from "lucide-react";
import ModalShareJuz30, { type KonteksShareJuz30 } from "./ModalShareJuz30";
import {
  INDEKS_KATA_JUZ30,
  URUTAN_WAJIB_AWAL,
  ambilAturanUkuranLevel,
  angkaArabIndik,
  apakahKataCocok,
  buatOpsiUbinKata,
  getarRingan,
  hitungBintangDanXp,
  hitungMultiplierCombo,
  putarSfxBenar,
  putarSfxMenang,
  putarSfxSalah,
} from "@/lib/juz30";
import type {
  DataSuratJuz30,
  DefinisiLevelJuz30,
  ModeJuz30,
  OpsiUbinKata,
} from "@/lib/juz30/tipe";

const KUNCI_SFX = "arkana_juz30_sfx_aktif";
const KUNCI_RETRY_QUEUE = "arkana_juz30_retry_queue";

interface TokenRata {
  indeks: number;
  nomorAyat: number;
  indeksDalamAyat: number;
  adalahAkhirAyat: boolean;
  teksAsli: string;
  kataSebelumnya: string | null;
}

export default function ArenaBermainJuz30({
  surat,
  level,
  totalLevelSurat,
  modeAwal,
  namaDepan,
  adalahDemoAdmin,
}: {
  surat: DataSuratJuz30;
  level: DefinisiLevelJuz30;
  totalLevelSurat: number;
  modeAwal: ModeJuz30;
  namaDepan: string;
  adalahDemoAdmin: boolean;
}) {
  const router = useRouter();
  const mode: ModeJuz30 = modeAwal;
  const aturan = useMemo(
    () => ambilAturanUkuranLevel(level.jumlah_kata),
    [level.jumlah_kata]
  );

  // Ratakan seluruh kata level menjadi urutan linear (RTL saat dirender)
  const daftarToken: TokenRata[] = useMemo(() => {
    const out: TokenRata[] = [];
    let idx = 0;
    let prevWord: string | null = null;
    for (const ayat of level.ayat) {
      for (let i = 0; i < ayat.kata.length; i++) {
        out.push({
          indeks: idx,
          nomorAyat: ayat.nomor,
          indeksDalamAyat: i,
          adalahAkhirAyat: i === ayat.kata.length - 1,
          teksAsli: ayat.kata[i],
          kataSebelumnya: prevWord,
        });
        prevWord = ayat.kata[i];
        idx += 1;
      }
    }
    return out;
  }, [level.ayat]);

  const nyawaAwal =
    mode === "murojaah" ? aturan.nyawaMurojaah : aturan.nyawaMenghafal;
  const batasCepatMs = mode === "murojaah" ? 2500 : 3000;

  // State Gameplay
  const [indeksAktif, setIndeksAktif] = useState(0);
  const [nyawa, setNyawa] = useState(nyawaAwal);
  const [sisaHint, setSisaHint] = useState(aturan.kuotaHint);
  const [jumlahHintDipakai, setJumlahHintDipakai] = useState(0);
  const [jumlahSalah, setJumlahSalah] = useState(0);
  const [salahBerturutSlot, setSalahBerturutSlot] = useState(0);
  const [ayatSalahSet, setAyatSalahSet] = useState<number[]>([]);
  const [combo, setCombo] = useState(0);
  const [comboCepat, setComboCepat] = useState(0);
  const [comboMaks, setComboMaks] = useState(0);
  const [jumlahCepat, setJumlahCepat] = useState(0);
  const [pakaiCheckpoint, setPakaiCheckpoint] = useState(false);
  const [checkpointTercapai, setCheckpointTercapai] = useState(0);

  // State UI & Feedback
  const [sfxAktif, setSfxAktif] = useState(false); // Default OFF
  const [ubinSalahId, setUbinSalahId] = useState<string | null>(null);
  const [ubinSorotHintId, setUbinSorotHintId] = useState<string | null>(null);
  const [tampilIntipMurojaah, setTampilIntipMurojaah] = useState(false);
  const [sedangGracefulPeek, setSedangGracefulPeek] = useState(false);
  const [feedbackMelayang, setFeedbackMelayang] = useState<{
    id: number;
    teks: string;
  } | null>(null);
  const [popUpComboCepat, setPopUpComboCepat] = useState<{
    id: number;
    teks: string;
    subTeks: string;
    tema: "emerald" | "amber" | "rose" | "gold";
  } | null>(null);

  // State Lifecycle & Modal
  const [statusGame, setStatusGame] = useState<"main" | "menang" | "kalah">("main");
  const [terjeda, setTerjeda] = useState(false);
  const [konfirmasiKeluar, setKonfirmasiKeluar] = useState(false);
  const [modalLaporTerbuka, setModalLaporTerbuka] = useState(false);
  const [catatanLapor, setCatatanLapor] = useState("");
  const [sedangKirimLapor, setSedangKirimLapor] = useState(false);
  const [pesanLapor, setPesanLapor] = useState<string | null>(null);
  const [konteksShare, setKonteksShare] = useState<KonteksShareJuz30 | null>(null);

  // State Server Session & Hasil Resmi
  const sesiIdRef = useRef<string | null>(null);
  const waktuSlotMulaiRef = useRef<number>(Date.now());
  const jedaMulaiRef = useRef<number | null>(null);
  const slotAktifRef = useRef<HTMLSpanElement | null>(null);
  const [hasilServer, setHasilServer] = useState<{
    bintang: 1 | 2 | 3;
    akurasiPersen: number;
    xp: number;
    gelarMutqin: boolean;
    pesanSync?: string;
  } | null>(null);
  const [sedangSimpanHasil, setSedangSimpanHasil] = useState(false);

  // Mulai sesi server-side saat masuk level
  const mulaiSesiServer = useCallback(async () => {
    if (adalahDemoAdmin) {
      sesiIdRef.current = null;
      return;
    }
    try {
      const res = await fetch("/api/juz30/mulai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nomor_surat: surat.nomor,
          nomor_level: level.nomor_level,
          mode,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        sesiIdRef.current = data.sesi_id || null;
      }
    } catch {
      // Tetap bisa bermain secara lokal jika sempat glitch jaringan
    }
  }, [adalahDemoAdmin, surat.nomor, level.nomor_level, mode]);

  useEffect(() => {
    try {
      setSfxAktif(localStorage.getItem(KUNCI_SFX) === "1");
    } catch {
      // Abaikan
    }
    void mulaiSesiServer();
    waktuSlotMulaiRef.current = Date.now();
  }, [mulaiSesiServer]);

  // Auto-Pause saat app ke background (visibilitychange) agar timer speed bonus terjeda
  useEffect(() => {
    const onVisChange = () => {
      if (statusGame !== "main") return;
      if (document.hidden) {
        jedaMulaiRef.current = Date.now();
        setTerjeda(true);
      }
    };
    document.addEventListener("visibilitychange", onVisChange);
    return () => document.removeEventListener("visibilitychange", onVisChange);
  }, [statusGame]);

  // Back guard HP/PWA agar tidak tak sengaja keluar di tengah sesi
  useEffect(() => {
    if (statusGame !== "main") return;
    window.history.pushState({ juz30Arena: true }, "", window.location.href);
    const onPopState = () => {
      if (statusGame === "main" && indeksAktif > 0) {
        window.history.pushState({ juz30Arena: true }, "", window.location.href);
        setKonfirmasiKeluar(true);
      } else {
        router.push("/hafalan");
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [statusGame, indeksAktif, router]);

  // Auto-hide pop-up kartun combo kecepatan agar selalu bersih & tidak mengganggu
  useEffect(() => {
    if (!popUpComboCepat) return;
    const timer = setTimeout(() => setPopUpComboCepat(null), 1150);
    return () => clearTimeout(timer);
  }, [popUpComboCepat]);

  // Auto-scroll lembut menjaga baris aktif selalu menempel dekat panel ubin di bawah
  useEffect(() => {
    if (slotAktifRef.current) {
      slotAktifRef.current.scrollIntoView({
        behavior: "smooth",
        block: "end",
      });
    }
  }, [indeksAktif]);

  const tokenAktif = daftarToken[indeksAktif] || null;

  // Generate 6 ubin kata unik setiap kali kata aktif berganti (re-shuffle tiap langkah!)
  const opsiUbin: OpsiUbinKata[] = useMemo(() => {
    if (!tokenAktif) return [];
    return buatOpsiUbinKata({
      kataTarget: tokenAktif.teksAsli,
      kataSebelumnya: tokenAktif.kataSebelumnya,
      nomorSurat: surat.nomor,
      mode,
      indeks: INDEKS_KATA_JUZ30,
      jumlahUbin: 6,
    });
  }, [tokenAktif, surat.nomor, mode]);

  // Estimasi bintang live di HUD (murni akurasi & kemandirian!)
  const bintangLive = useMemo(() => {
    return hitungBintangDanXp({
      totalKata: daftarToken.length,
      jumlahSalah,
      jumlahHint: jumlahHintDipakai,
      jumlahCepat,
      comboMaks,
      pakaiCheckpoint,
      mode,
    }).bintang;
  }, [
    daftarToken.length,
    jumlahSalah,
    jumlahHintDipakai,
    jumlahCepat,
    comboMaks,
    pakaiCheckpoint,
    mode,
  ]);

  const simpanHasilKeServer = useCallback(
    async (metrik: {
      jumlahSalahFinal: number;
      jumlahHintFinal: number;
      jumlahCepatFinal: number;
      comboMaksFinal: number;
      pakaiCheckpointFinal: boolean;
      ayatSalahFinal: number[];
    }) => {
      const lokal = hitungBintangDanXp({
        totalKata: daftarToken.length,
        jumlahSalah: metrik.jumlahSalahFinal,
        jumlahHint: metrik.jumlahHintFinal,
        jumlahCepat: metrik.jumlahCepatFinal,
        comboMaks: metrik.comboMaksFinal,
        pakaiCheckpoint: metrik.pakaiCheckpointFinal,
        mode,
      });

      if (adalahDemoAdmin || !sesiIdRef.current) {
        setHasilServer({
          ...lokal,
          pesanSync: adalahDemoAdmin
            ? "Mode Demo Admin — hasil tidak disimpan ke database."
            : undefined,
        });
        return;
      }

      setSedangSimpanHasil(true);
      const payload = {
        sesi_id: sesiIdRef.current,
        jumlah_salah: metrik.jumlahSalahFinal,
        jumlah_hint: metrik.jumlahHintFinal,
        jumlah_cepat: metrik.jumlahCepatFinal,
        combo_maks: metrik.comboMaksFinal,
        pakai_checkpoint: metrik.pakaiCheckpointFinal,
        ayat_salah: metrik.ayatSalahFinal,
      };

      try {
        const res = await fetch("/api/juz30/selesai", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (res.ok && data.hasil) {
          setHasilServer({
            bintang: data.hasil.bintang,
            akurasiPersen: data.hasil.akurasiPersen,
            xp: data.hasil.xp,
            gelarMutqin: data.hasil.gelarMutqin,
          });
        } else {
          setHasilServer({
            ...lokal,
            pesanSync: data.error || "Tersimpan secara lokal.",
          });
        }
      } catch {
        // Offline retry queue di localStorage
        try {
          const lama = JSON.parse(localStorage.getItem(KUNCI_RETRY_QUEUE) || "[]");
          const baru = [...(Array.isArray(lama) ? lama : []), payload].slice(-10);
          localStorage.setItem(KUNCI_RETRY_QUEUE, JSON.stringify(baru));
        } catch {
          // Abaikan
        }
        setHasilServer({
          ...lokal,
          pesanSync: "Koneksi terputus — hasil diantrekan & otomatis tersinkron saat online.",
        });
      } finally {
        setSedangSimpanHasil(false);
      }
    },
    [adalahDemoAdmin, daftarToken.length, mode]
  );

  const tanganiPilihUbin = (ubin: OpsiUbinKata) => {
    if (statusGame !== "main" || terjeda || !tokenAktif) return;

    const benar = apakahKataCocok(ubin.label, tokenAktif.teksAsli);

    if (benar) {
      const selisihMs = Date.now() - waktuSlotMulaiRef.current;
      const dapatCepat = !sedangGracefulPeek && selisihMs <= batasCepatMs;
      const comboBaru = sedangGracefulPeek ? 0 : combo + 1;
      const comboCepatBaru = dapatCepat ? comboCepat + 1 : 0;
      const comboMaksBaru = Math.max(comboMaks, comboBaru);
      const jumlahCepatBaru = jumlahCepat + (dapatCepat ? 1 : 0);

      const adalahMilestoneCepat = comboCepatBaru >= 5 && comboCepatBaru % 5 === 0;
      putarSfxBenar(sfxAktif, adalahMilestoneCepat ? comboBaru + 4 : Math.max(1, comboBaru));
      getarRingan(adalahMilestoneCepat ? [15, 25, 22] : 15);

      if (adalahMilestoneCepat) {
        const konfigurasi =
          comboCepatBaru >= 20
            ? { teks: "MasyaAllah!", subTeks: `👑 ${comboCepatBaru}× CEPAT!`, tema: "gold" as const }
            : comboCepatBaru >= 15
              ? { teks: "MasyaAllah!", subTeks: `🔥 ${comboCepatBaru}× CEPAT!`, tema: "rose" as const }
              : comboCepatBaru >= 10
                ? { teks: "MasyaAllah!", subTeks: `🌟 ${comboCepatBaru}× CEPAT!`, tema: "amber" as const }
                : { teks: "MasyaAllah!", subTeks: `⚡ ${comboCepatBaru}× CEPAT!`, tema: "emerald" as const };
        setPopUpComboCepat({ id: Date.now(), ...konfigurasi });
      } else {
        const { label: labelCombo } = hitungMultiplierCombo(comboBaru);
        if (comboBaru >= 5 && comboBaru % 5 === 0 && labelCombo) {
          setFeedbackMelayang({ id: Date.now(), teks: `🔥 x${comboBaru} ${labelCombo}` });
        } else if (dapatCepat) {
          setFeedbackMelayang({ id: Date.now(), teks: "+Cepat!" });
        }
      }

      const indeksBerikut = indeksAktif + 1;

      // Cek apakah melewati checkpoint baru
      if (level.checkpoint_indeks.includes(indeksBerikut)) {
        setCheckpointTercapai(indeksBerikut);
        setFeedbackMelayang({ id: Date.now(), teks: "✓ Checkpoint Tercapai!" });
      }

      setCombo(comboBaru);
      setComboCepat(comboCepatBaru);
      setComboMaks(comboMaksBaru);
      setJumlahCepat(jumlahCepatBaru);
      setSalahBerturutSlot(0);
      setSedangGracefulPeek(false);
      setTampilIntipMurojaah(false);
      setUbinSorotHintId(null);
      setUbinSalahId(null);
      waktuSlotMulaiRef.current = Date.now();

      if (indeksBerikut >= daftarToken.length) {
        setIndeksAktif(indeksBerikut);
        setStatusGame("menang");
        const est = hitungBintangDanXp({
          totalKata: daftarToken.length,
          jumlahSalah,
          jumlahHint: jumlahHintDipakai,
          jumlahCepat: jumlahCepatBaru,
          comboMaks: comboMaksBaru,
          pakaiCheckpoint,
          mode,
        });
        putarSfxMenang(sfxAktif, est.bintang);
        void simpanHasilKeServer({
          jumlahSalahFinal: jumlahSalah,
          jumlahHintFinal: jumlahHintDipakai,
          jumlahCepatFinal: jumlahCepatBaru,
          comboMaksFinal: comboMaksBaru,
          pakaiCheckpointFinal: pakaiCheckpoint,
          ayatSalahFinal: ayatSalahSet,
        });
      } else {
        setIndeksAktif(indeksBerikut);
      }
    } else {
      // Salah tap ubin
      putarSfxSalah(sfxAktif);
      getarRingan([30, 20, 30]);
      setUbinSalahId(ubin.id);
      setTimeout(() => setUbinSalahId((curr) => (curr === ubin.id ? null : curr)), 420);

      const salahBaru = jumlahSalah + 1;
      const nyawaBaru = Math.max(0, nyawa - 1);
      const salahSlotBaru = salahBerturutSlot + 1;

      setJumlahSalah(salahBaru);
      setNyawa(nyawaBaru);
      setCombo(0);
      setComboCepat(0);
      setSalahBerturutSlot(salahSlotBaru);
      setAyatSalahSet((prev) =>
        prev.includes(tokenAktif.nomorAyat) ? prev : [...prev, tokenAktif.nomorAyat]
      );

      if (nyawaBaru === 0) {
        setStatusGame("kalah");
        return;
      }

      // Graceful Peek (Murojaah): 2x salah berturut di slot sama -> kilasan kata benar 0,8 detik
      if (mode === "murojaah" && salahSlotBaru >= 2) {
        setSedangGracefulPeek(true);
        setTampilIntipMurojaah(true);
        setTimeout(() => setTampilIntipMurojaah(false), 850);
      }
    }
  };

  const tanganiHint = () => {
    if (statusGame !== "main" || terjeda || sisaHint <= 0 || !tokenAktif) return;
    setSisaHint((s) => s - 1);
    setJumlahHintDipakai((h) => h + 1);

    if (mode === "menghafal") {
      const benar = opsiUbin.find((u) => u.adalahBenar);
      if (benar) {
        setUbinSorotHintId(benar.id);
        setTimeout(() => setUbinSorotHintId(null), 1600);
      }
    } else {
      // Murojaah: intip bayangan tipis 1,2 detik
      setTampilIntipMurojaah(true);
      setTimeout(() => setTampilIntipMurojaah(false), 1200);
    }
  };

  const tanganiUlangi = () => {
    setIndeksAktif(0);
    setNyawa(nyawaAwal);
    setSisaHint(aturan.kuotaHint);
    setJumlahHintDipakai(0);
    setJumlahSalah(0);
    setSalahBerturutSlot(0);
    setAyatSalahSet([]);
    setCombo(0);
    setComboCepat(0);
    setComboMaks(0);
    setPopUpComboCepat(null);
    setJumlahCepat(0);
    setPakaiCheckpoint(false);
    setCheckpointTercapai(0);
    setSedangGracefulPeek(false);
    setTampilIntipMurojaah(false);
    setHasilServer(null);
    setStatusGame("main");
    waktuSlotMulaiRef.current = Date.now();
    void mulaiSesiServer();
  };

  const tanganiLanjutCheckpoint = () => {
    setIndeksAktif(checkpointTercapai);
    setNyawa(nyawaAwal);
    setSalahBerturutSlot(0);
    setCombo(0);
    setComboCepat(0);
    setPakaiCheckpoint(true);
    setSedangGracefulPeek(false);
    setTampilIntipMurojaah(false);
    setStatusGame("main");
    waktuSlotMulaiRef.current = Date.now();
  };

  const tanganiLanjutBerikutnya = () => {
    if (level.nomor_level < totalLevelSurat) {
      router.push(`/hafalan/${surat.nomor}/${level.nomor_level + 1}?mode=${mode}`);
      return;
    }
    // Pindah ke surat berikutnya dalam urutan pendek -> panjang (114 -> 78)
    const idxWajib = URUTAN_WAJIB_AWAL.indexOf(
      surat.nomor as (typeof URUTAN_WAJIB_AWAL)[number]
    );
    if (idxWajib >= 0 && idxWajib < URUTAN_WAJIB_AWAL.length - 1) {
      router.push(`/hafalan/${URUTAN_WAJIB_AWAL[idxWajib + 1]}/1?mode=${mode}`);
      return;
    }
    if (surat.nomor > 78) {
      router.push(`/hafalan/${surat.nomor - 1}/1?mode=${mode}`);
      return;
    }
    router.push("/hafalan");
  };

  const tanganiKirimLapor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catatanLapor.trim() || catatanLapor.trim().length < 3) return;
    setSedangKirimLapor(true);
    setPesanLapor(null);
    try {
      const res = await fetch("/api/juz30/lapor-teks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nomor_surat: surat.nomor,
          nomor_ayat: tokenAktif?.nomorAyat || level.ayat_mulai,
          kata_indeks: tokenAktif?.indeksDalamAyat ?? null,
          catatan: catatanLapor.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPesanLapor(data.error || "Gagal mengirim laporan.");
      } else {
        setPesanLapor(data.pesan || "Laporan berhasil dikirim.");
        setCatatanLapor("");
      }
    } catch {
      setPesanLapor("Gagal terhubung ke server.");
    } finally {
      setSedangKirimLapor(false);
    }
  };

  const toggleSfx = () => {
    const baru = !sfxAktif;
    setSfxAktif(baru);
    try {
      localStorage.setItem(KUNCI_SFX, baru ? "1" : "0");
    } catch {
      // Abaikan
    }
  };

  const persenProgres = Math.round((indeksAktif / Math.max(1, daftarToken.length)) * 100);
  const infoCombo = hitungMultiplierCombo(combo);
  const bintangFinal = hasilServer?.bintang ?? bintangLive;

  // Ayat yang salah untuk modal evaluasi konstruktif saat kalah
  const daftarAyatEvaluasi = useMemo(() => {
    return level.ayat
      .filter((a) => ayatSalahSet.includes(a.nomor))
      .slice(0, 3);
  }, [level.ayat, ayatSalahSet]);

  return (
    <div className="h-dvh w-full flex flex-col overflow-hidden bg-slate-100 dark:bg-[#090d16] text-slate-900 dark:text-slate-100 select-none pb-[env(safe-area-inset-bottom)]">
      {/* 1. TOP BAR & LIVE HUD */}
      <header className="shrink-0 bg-white/90 dark:bg-slate-900/90 border-b border-slate-200/80 dark:border-slate-800 px-3 sm:px-5 pt-2.5 pb-2.5 space-y-2 backdrop-blur-md">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() =>
              statusGame === "main" && indeksAktif > 0
                ? setKonfirmasiKeluar(true)
                : router.push("/hafalan")
            }
            aria-label="Kembali ke Peta Surat"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-emerald-400 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          <div className="min-w-0 text-center">
            <p className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
              {surat.nama_latin} • {level.judul}
            </p>
            <span
              className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                mode === "murojaah"
                  ? "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300"
                  : "bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300"
              }`}
            >
              Mode {mode === "murojaah" ? "Murojaah" : "Menghafal"}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleSfx}
              title={sfxAktif ? "Matikan Efek Suara" : "Nyalakan Efek Suara"}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              {sfxAktif ? (
                <Volume2 className="h-4 w-4 text-emerald-600" />
              ) : (
                <VolumeX className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setPesanLapor(null);
                setModalLaporTerbuka(true);
              }}
              title="Laporkan Kesalahan Teks Mushaf"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-amber-600 cursor-pointer"
            >
              <Flag className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Baris HUD: Nyawa + Progress Bar 3 Bintang + Combo */}
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          {/* Nyawa */}
          <div className="flex items-center gap-0.5 shrink-0" aria-label={`Sisa ${nyawa} nyawa`}>
            {Array.from({ length: nyawaAwal }).map((_, i) => (
              <Heart
                key={i}
                className={`h-4 w-4 transition-transform ${
                  i < nyawa
                    ? "fill-rose-500 text-rose-500 scale-100"
                    : "text-slate-300 dark:text-slate-700 scale-90"
                }`}
              />
            ))}
          </div>

          {/* Progress Bar + Indikator Bintang Live */}
          <div className="flex-1 flex items-center gap-2 min-w-0">
            <div className="flex-1 h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  mode === "murojaah"
                    ? "bg-gradient-to-r from-emerald-500 to-amber-400"
                    : "bg-gradient-to-r from-blue-500 to-emerald-500"
                }`}
                style={{ width: `${persenProgres}%` }}
              />
            </div>
            <div className="flex items-center gap-0.5 shrink-0" title="Estimasi bintang saat ini">
              {[1, 2, 3].map((n) => (
                <Star
                  key={n}
                  className={`h-3.5 w-3.5 ${
                    n <= bintangLive
                      ? mode === "murojaah"
                        ? "fill-amber-400 text-amber-500"
                        : "fill-blue-500 text-blue-600"
                      : "text-slate-300 dark:text-slate-700"
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Combo Badge */}
          <div
            className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-black transition-all ${
              combo >= 10
                ? "bg-amber-400 text-amber-950 shadow-sm"
                : combo >= 5
                ? "bg-orange-100 dark:bg-orange-950/60 text-orange-700 dark:text-orange-300"
                : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
            }`}
          >
            <Flame className="h-3 w-3" />
            <span>x{combo}</span>
            {infoCombo.multiplier > 1 && (
              <span className="hidden sm:inline text-[10px]">
                (×{infoCombo.multiplier})
              </span>
            )}
          </div>
        </div>
      </header>

      {/* 2. AREA MUSHAF (Tinggi natural untuk surat pendek, otomatis scroll untuk surat panjang) */}
      <main className="relative flex-initial min-h-0 flex flex-col px-3 sm:px-5 pt-3 pb-1.5">
        <div className="w-full max-w-2xl mx-auto flex flex-col min-h-0 max-h-full">
          {/* Pop-Up Kartun Milestone Combo Kecepatan (MasyaAllah! / Tabarakallah! / dst.) */}
          <AnimatePresence>
            {popUpComboCepat && (
              <motion.div
                key={popUpComboCepat.id}
                initial={{ opacity: 0, scale: 0.35, y: 24, rotate: -8 }}
                animate={{
                  opacity: [0, 1, 1, 0],
                  scale: [0.35, 1.16, 0.97, 1.04],
                  y: [24, -6, -12, -26],
                  rotate: [-8, 2, -2, -1],
                }}
                exit={{ opacity: 0, scale: 0.85, y: -32 }}
                transition={{ duration: 1.1, times: [0, 0.24, 0.78, 1], ease: "easeOut" }}
                className="pointer-events-none fixed inset-x-0 top-[34%] z-40 flex items-center justify-center px-4"
              >
                <div className="relative flex flex-col items-center">
                  {/* Partikel Bintang & Mini-Confetti Radial */}
                  {[
                    { dx: -92, dy: -46, rot: -45, warna: "#FBBF24", bentuk: "star" },
                    { dx: 96, dy: -42, rot: 40, warna: "#10B981", bentuk: "star" },
                    { dx: -108, dy: 8, rot: -70, warna: "#38BDF8", bentuk: "confetti" },
                    { dx: 110, dy: 12, rot: 65, warna: "#F43F5E", bentuk: "confetti" },
                    { dx: -68, dy: -68, rot: -25, warna: "#34D399", bentuk: "dot" },
                    { dx: 72, dy: -64, rot: 30, warna: "#F59E0B", bentuk: "dot" },
                    { dx: -76, dy: 44, rot: -55, warna: "#FBBF24", bentuk: "confetti" },
                    { dx: 78, dy: 42, rot: 55, warna: "#A855F7", bentuk: "confetti" },
                    { dx: 0, dy: -74, rot: 15, warna: "#FDE047", bentuk: "star" },
                    { dx: 0, dy: 58, rot: -20, warna: "#34D399", bentuk: "dot" },
                  ].map((p, idx) => (
                    <motion.span
                      key={idx}
                      initial={{ x: 0, y: 0, scale: 0, opacity: 1, rotate: 0 }}
                      animate={{
                        x: p.dx,
                        y: p.dy,
                        scale: [0, 1.2, 0.8, 0],
                        opacity: [1, 1, 0.9, 0],
                        rotate: p.rot * 2.5,
                      }}
                      transition={{ duration: 0.9, ease: "easeOut", delay: 0.04 }}
                      className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
                      style={{ color: p.warna }}
                    >
                      {p.bentuk === "star" ? (
                        <span className="block text-xl sm:text-2xl leading-none drop-shadow-xs">
                          ✦
                        </span>
                      ) : p.bentuk === "confetti" ? (
                        <span
                          className="block h-2.5 w-4 rounded-[3px] shadow-xs"
                          style={{ backgroundColor: p.warna }}
                        />
                      ) : (
                        <span
                          className="block h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: p.warna }}
                        />
                      )}
                    </motion.span>
                  ))}

                  {/* Stiker Teks Kartun Tebal dengan Outline Putih + 3D Drop Shadow */}
                  <div
                    className={`relative rounded-3xl border-[3px] border-white px-6 py-2 shadow-[0_10px_0_rgba(15,23,42,0.18),0_18px_32px_rgba(15,23,42,0.22)] ${
                      popUpComboCepat.tema === "gold"
                        ? "bg-gradient-to-b from-yellow-300 via-amber-400 to-amber-500 text-amber-950"
                        : popUpComboCepat.tema === "rose"
                          ? "bg-gradient-to-b from-fuchsia-500 via-rose-500 to-orange-500 text-white"
                          : popUpComboCepat.tema === "amber"
                            ? "bg-gradient-to-b from-amber-400 via-orange-500 to-orange-600 text-white"
                            : "bg-gradient-to-b from-emerald-400 via-emerald-500 to-teal-600 text-white"
                    }`}
                  >
                    <span
                      className="block text-2xl sm:text-3xl font-black tracking-tight leading-none select-none"
                      style={{
                        textShadow:
                          popUpComboCepat.tema === "gold"
                            ? "0 2px 0 rgba(255,255,255,0.85)"
                            : "0 3px 0 rgba(15,23,42,0.28)",
                      }}
                    >
                      {popUpComboCepat.teks}
                    </span>
                  </div>

                  {/* Pill Sub-Label Kecepatan */}
                  <span className="-mt-2.5 z-10 rounded-full border-2 border-white bg-slate-900 px-3 py-0.5 text-[11px] font-black tracking-wide text-amber-300 shadow-md">
                    {popUpComboCepat.subTeks}
                  </span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Floating Feedback Combo / Checkpoint */}
          <AnimatePresence>
            {feedbackMelayang && (
              <motion.div
                key={feedbackMelayang.id}
                initial={{ opacity: 0, y: 10, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -12 }}
                onAnimationComplete={() =>
                  setTimeout(() => setFeedbackMelayang(null), 700)
                }
                className="pointer-events-none fixed left-1/2 top-28 z-30 -translate-x-1/2 rounded-full bg-emerald-600 text-white px-3.5 py-1 text-xs font-black shadow-lg"
              >
                {feedbackMelayang.teks}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Kartu Kertas Mushaf */}
          <div className="flex flex-col max-h-full min-h-0 rounded-2xl sm:rounded-3xl border border-[#E7E0D0] dark:border-slate-800 bg-[#FFFDF7] dark:bg-[#131A29] shadow-md overflow-hidden">
            {/* Header Surat Ramping & Konsisten (agar posisi ubin tidak melompat saat mulai) */}
            <div className="shrink-0 px-3.5 sm:px-6 pt-3 sm:pt-4 space-y-2 pb-1">
              <div className="rounded-xl sm:rounded-2xl bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-600 py-1.5 sm:py-2 px-4 text-center shadow-xs">
                <h1
                  dir="rtl"
                  className="text-xl sm:text-3xl font-bold text-white leading-tight"
                  style={{ fontFamily: "var(--font-mushaf), serif" }}
                >
                  سورة {surat.nama_arab}
                </h1>
              </div>
              {level.tampilkan_basmalah ? (
                <p
                  dir="rtl"
                  className="text-center text-lg sm:text-2xl font-bold text-emerald-900 dark:text-emerald-300/90 leading-snug"
                  style={{ fontFamily: "var(--font-mushaf), serif" }}
                >
                  {surat.basmalah}
                </p>
              ) : (
                <div className="text-center">
                  <span className="inline-block rounded-full bg-amber-100/80 dark:bg-slate-800 px-3 py-0.5 text-[11px] font-bold text-amber-900 dark:text-slate-300">
                    Lanjutan Ayat {level.ayat_mulai}–{level.ayat_akhir}
                  </span>
                </div>
              )}
            </div>

            {/* Jendela Teks Ayat Mengalir RTL (dengan gradasi pudar halus di tepi atas) */}
            <div className="relative flex-1 min-h-0 overflow-y-auto px-3.5 sm:px-6 pt-2 pb-3.5 sm:pb-5">
              {/* Gradien pudar tepi atas agar baris lama menghilang halus */}
              <div
                aria-hidden="true"
                className="pointer-events-none sticky top-0 -mx-3.5 sm:-mx-6 h-4 -mb-4 z-10 bg-gradient-to-b from-[#FFFDF7] dark:from-[#131A29] to-transparent"
              />
              <div
                dir="rtl"
                className="text-right text-[23px] sm:text-[28px] font-bold leading-[2.3] tracking-normal"
                style={{
                  fontFamily: "var(--font-mushaf), serif",
                  backgroundImage:
                    "repeating-linear-gradient(to bottom, transparent 0, transparent calc(2.3em - 1px), rgba(148,163,184,0.22) calc(2.3em - 1px), rgba(148,163,184,0.22) 2.3em)",
                }}
              >
              {daftarToken.map((tok) => {
                const sudahTerisi = tok.indeks < indeksAktif;
                const adalahAktif = tok.indeks === indeksAktif;

                return (
                  <span key={tok.indeks} className="inline">
                    {sudahTerisi ? (
                      <span className="inline-block px-1 text-slate-900 dark:text-slate-50">
                        {tok.teksAsli}
                      </span>
                    ) : adalahAktif ? (
                      <span
                        ref={slotAktifRef}
                        className="inline-block scroll-mb-4 mx-1 px-2.5 py-0.5 rounded-xl bg-[#FEF08A] dark:bg-amber-400/25 ring-2 ring-amber-400/80 text-slate-900 dark:text-amber-100 transition-all min-w-[2.5rem] text-center"
                      >
                        {mode === "menghafal" ? (
                          <span className="opacity-15">{tok.teksAsli}</span>
                        ) : tampilIntipMurojaah ? (
                          <span className="opacity-35">{tok.teksAsli}</span>
                        ) : (
                          <span className="opacity-0 pointer-events-none" aria-hidden="true">
                            {tok.teksAsli}
                          </span>
                        )}
                      </span>
                    ) : mode === "menghafal" ? (
                      // Mode Menghafal: bayangan huruf lebih tipis (~10% opasitas)
                      <span className="inline-block px-1 text-slate-900/10 dark:text-slate-100/10">
                        {tok.teksAsli}
                      </span>
                    ) : (
                      // Mode Murojaah: ruang kata tetap terukur (0 layout shift) tapi huruf 100% tak terlihat
                      <span
                        className="inline-block px-1 text-transparent pointer-events-none"
                        aria-hidden="true"
                      >
                        {tok.teksAsli}
                      </span>
                    )}

                    {/* Bulatan Nomor Ayat Arab selalu tampil di kedua mode */}
                    {tok.adalahAkhirAyat && (
                      <span className="inline-flex items-center justify-center mx-1.5 h-7 min-w-7 px-1.5 rounded-full border-2 border-emerald-600/70 dark:border-emerald-400/60 text-sm font-bold text-emerald-700 dark:text-emerald-300 align-middle">
                        {angkaArabIndik(tok.nomorAyat)}
                      </span>
                    )}
                  </span>
                );
              })}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* 3. WORD BANK PANEL (Kartu mengambang dekat di bawah mushaf, sisa ruang jatuh ke bawah) */}
      <section className="shrink-0 px-3 sm:px-5 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="max-w-2xl mx-auto rounded-2xl sm:rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 sm:px-4 py-3 shadow-sm space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-extrabold text-slate-600 dark:text-slate-300">
              👆 Ketuk kata berikutnya ({indeksAktif}/{daftarToken.length})
            </span>

            {/* Tombol Hint Lampu */}
            <button
              type="button"
              onClick={tanganiHint}
              disabled={sisaHint <= 0 || statusGame !== "main"}
              title={
                mode === "menghafal"
                  ? "Sorot jawaban benar (membatasi maks. 2 Bintang)"
                  : "Intip bayangan kata aktif 1,2 detik (membatasi maks. 2 Bintang Emas)"
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/50 px-2.5 py-1 text-xs font-black text-amber-800 dark:text-amber-300 hover:bg-amber-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <Lightbulb className="h-3.5 w-3.5 fill-amber-400 text-amber-600" />
              <span>{sisaHint}</span>
            </button>
          </div>

          {/* Grid 3 Kolom x 2 Baris (Anti fat-finger di HP 360px) */}
          <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
            {opsiUbin.map((ubin) => {
              const adalahSalah = ubinSalahId === ubin.id;
              const adalahSorotHint = ubinSorotHintId === ubin.id;
              const panjang = ubin.label.length;

              return (
                <motion.button
                  key={ubin.id}
                  type="button"
                  disabled={statusGame !== "main" || terjeda}
                  onClick={() => tanganiPilihUbin(ubin)}
                  animate={
                    adalahSalah
                      ? { x: [0, -6, 6, -4, 4, 0] }
                      : adalahSorotHint
                      ? { scale: [1, 1.05, 1] }
                      : { x: 0, scale: 1 }
                  }
                  transition={{ duration: 0.35 }}
                  dir="rtl"
                  style={{ fontFamily: "var(--font-mushaf), serif" }}
                  className={`min-h-[62px] sm:min-h-[68px] rounded-2xl border px-1.5 py-1.5 font-bold leading-[1.85] text-center transition-all active:translate-y-0.5 cursor-pointer flex items-center justify-center overflow-visible ${
                    panjang >= 15
                      ? "text-[16px] sm:text-[20px]"
                      : panjang >= 12
                      ? "text-[18px] sm:text-[22px]"
                      : "text-[21px] sm:text-[25px]"
                  } ${
                    adalahSalah
                      ? "bg-rose-50 dark:bg-rose-950/60 border-rose-400 border-b-4 border-b-rose-500 text-rose-700 dark:text-rose-200"
                      : adalahSorotHint
                      ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-400 border-b-4 border-b-emerald-500 text-emerald-900 dark:text-emerald-200 ring-2 ring-emerald-400/50"
                      : "bg-[#FFFBEB] dark:bg-slate-800 border-amber-200/90 dark:border-slate-700 border-b-4 border-b-amber-300/90 dark:border-b-slate-950 text-slate-900 dark:text-white hover:bg-amber-50 dark:hover:bg-slate-700"
                  }`}
                >
                  <span className="whitespace-nowrap">{ubin.label}</span>
                </motion.button>
              );
            })}
          </div>
        </div>
      </section>

      {/* OVERLAY PAUSE (Auto-Pause saat pindah tab/app) */}
      {terjeda && statusGame === "main" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-xs rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 text-center space-y-4 shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600">
              <Pause className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                Permainan Dijeda
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Timer kelancaran ikut berhenti. Siap melanjutkan?
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (jedaMulaiRef.current) {
                  const lamaJeda = Date.now() - jedaMulaiRef.current;
                  waktuSlotMulaiRef.current += lamaJeda;
                  jedaMulaiRef.current = null;
                }
                setTerjeda(false);
              }}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 hover:bg-emerald-500 py-3 text-sm font-extrabold text-white shadow-md cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Lanjutkan</span>
            </button>
          </div>
        </div>
      )}

      {/* MODAL KONFIRMASI KELUAR */}
      {konfirmasiKeluar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4">
          <div className="w-full max-w-xs rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 text-center space-y-4 shadow-2xl">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              Keluar dari Level Ini?
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Progres sesi yang sedang berjalan belum disimpan.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setKonfirmasiKeluar(false)}
                className="rounded-2xl border border-slate-200 dark:border-slate-700 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Lanjut Main
              </button>
              <button
                type="button"
                onClick={() => router.push("/hafalan")}
                className="rounded-2xl bg-rose-600 hover:bg-rose-500 py-2.5 text-xs font-bold text-white cursor-pointer"
              >
                Keluar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL KEMENANGAN PERSONAL (Victory Pop-up) */}
      {statusGame === "menang" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 text-center space-y-4 shadow-2xl"
          >
            {/* Avatar Inisial */}
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-xl font-black text-white shadow-lg ring-4 ring-emerald-100 dark:ring-emerald-950/60">
              {namaDepan.slice(0, 2).toUpperCase()}
            </div>

            <div>
              <h2 className="text-xl font-black text-slate-900 dark:text-white">
                {bintangFinal === 3
                  ? `Hebat, ${namaDepan}!`
                  : bintangFinal === 2
                  ? `Mantap, ${namaDepan}!`
                  : `Lulus, ${namaDepan}!`}
              </h2>
              {hasilServer?.gelarMutqin && (
                <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 px-2.5 py-0.5 text-[11px] font-black text-amber-800 dark:text-amber-300">
                  <Sparkles className="h-3 w-3" />
                  Gelar Mutqin • 3 Bintang Emas
                </span>
              )}
            </div>

            {/* 3 Bintang Besar Melengkung */}
            <div className="flex items-end justify-center gap-3 py-1">
              {[1, 2, 3].map((n) => {
                const aktifBintang = n <= bintangFinal;
                const adalahTengah = n === 2;
                return (
                  <motion.div
                    key={n}
                    initial={{ scale: 0, rotate: -20 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ delay: n * 0.12, type: "spring", stiffness: 260 }}
                    className={adalahTengah ? "-translate-y-2" : ""}
                  >
                    <Star
                      className={`${adalahTengah ? "h-12 w-12" : "h-10 w-10"} ${
                        aktifBintang
                          ? mode === "murojaah"
                            ? "fill-amber-400 text-amber-500 drop-shadow"
                            : "fill-blue-500 text-blue-600 drop-shadow"
                          : "text-slate-200 dark:text-slate-700"
                      }`}
                    />
                  </motion.div>
                );
              })}
            </div>

            {/* Ringkasan 1 Baris */}
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-xs font-bold text-slate-600 dark:text-slate-300">
              {sedangSimpanHasil ? (
                <span>Menyimpan hasil...</span>
              ) : (
                <span>
                  Akurasi {hasilServer?.akurasiPersen ?? 100}% • Combo Max x{comboMaks} • +
                  {hasilServer?.xp ?? 0} XP
                </span>
              )}
            </div>

            {bintangFinal < 3 && jumlahSalah === 0 && !pakaiCheckpoint && (
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {jumlahHintDipakai > 0
                  ? "Tips 3★: selesaikan tanpa memakai bantuan Hint."
                  : mode === "murojaah"
                  ? "Tips 3★: jawab minimal 50% kata dengan cepat & lancar."
                  : null}
              </p>
            )}

            {hasilServer?.pesanSync && (
              <p className="text-[11px] text-amber-600 dark:text-amber-400">
                {hasilServer.pesanSync}
              </p>
            )}

            {/* 2 Tombol Tactile Berdampingan */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={tanganiLanjutBerikutnya}
                className="inline-flex items-center justify-center gap-1 rounded-2xl bg-emerald-600 hover:bg-emerald-500 border-b-4 border-emerald-700 py-3 text-sm font-black text-white active:translate-y-0.5 cursor-pointer"
              >
                <span>Lanjut</span>
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={tanganiUlangi}
                className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-blue-100 dark:bg-slate-800 hover:bg-blue-200 dark:hover:bg-slate-700 border-b-4 border-blue-200 dark:border-slate-950 py-3 text-sm font-black text-blue-800 dark:text-slate-100 active:translate-y-0.5 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Ulangi</span>
              </button>
            </div>

            {/* Tombol Bagikan Hasil ke Medsos */}
            <button
              type="button"
              onClick={() =>
                setKonteksShare({
                  tipe: "hasil",
                  nomorSurat: surat.nomor,
                  namaSuratLatin: surat.nama_latin,
                  mode,
                  bintang: bintangFinal,
                  akurasi: hasilServer?.akurasiPersen ?? 100,
                  xp: hasilServer?.xp ?? 0,
                  comboMaks,
                  namaDepan,
                })
              }
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 py-2.5 text-xs sm:text-sm font-extrabold text-emerald-700 dark:text-emerald-300 transition-colors cursor-pointer"
            >
              <Share2 className="h-4 w-4" />
              <span>Bagikan Hasil ke Medsos</span>
            </button>

            {/* CTA ke Mode Murojaah setelah lulus Menghafal >= 2 Bintang */}
            {mode === "menghafal" && bintangFinal >= 2 && (
              <button
                type="button"
                onClick={() =>
                  router.push(`/hafalan/${surat.nomor}/${level.nomor_level}?mode=murojaah`)
                }
                className="w-full text-xs font-extrabold text-amber-600 dark:text-amber-400 hover:underline pt-1 cursor-pointer"
              >
                Sudah lancar? Coba Mode Murojaah (Bintang Emas) →
              </button>
            )}

            <button
              type="button"
              onClick={() => router.push("/hafalan")}
              className="text-[11px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 cursor-pointer"
            >
              Kembali ke Peta Surat
            </button>
          </motion.div>
        </div>
      )}

      {/* MODAL KONSTRUKTIF SAAT NYAWA HABIS */}
      {statusGame === "kalah" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-2xl max-h-[88dvh] overflow-y-auto">
            <div className="text-center space-y-1">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <h2 className="text-base font-black text-slate-900 dark:text-white">
                Belum Tuntas — Yuk Perkuat Dulu
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Simak kembali ayat yang sempat keliru agar makin melekat:
              </p>
            </div>

            {daftarAyatEvaluasi.length > 0 && (
              <div className="space-y-2">
                {daftarAyatEvaluasi.map((a) => (
                  <div
                    key={a.nomor}
                    className="rounded-2xl border border-amber-200/80 dark:border-amber-800/60 bg-[#FFFDF7] dark:bg-slate-800/70 p-3"
                  >
                    <p className="text-[10px] font-bold text-amber-700 dark:text-amber-400 mb-1">
                      Ayat {a.nomor}
                    </p>
                    <p
                      dir="rtl"
                      className="text-right text-xl font-bold text-slate-900 dark:text-white leading-loose"
                      style={{ fontFamily: "var(--font-mushaf), serif" }}
                    >
                      {a.teks}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2">
              {aturan.pakaiCheckpoint && checkpointTercapai > 0 && (
                <button
                  type="button"
                  onClick={tanganiLanjutCheckpoint}
                  className="w-full rounded-2xl bg-amber-500 hover:bg-amber-400 py-2.5 text-xs font-black text-white shadow-sm cursor-pointer"
                >
                  Lanjut dari Checkpoint (Kata ke-{checkpointTercapai + 1})
                </button>
              )}

              <button
                type="button"
                onClick={tanganiUlangi}
                className="w-full rounded-2xl bg-emerald-600 hover:bg-emerald-500 py-3 text-sm font-black text-white shadow-sm cursor-pointer"
              >
                Coba Lagi dari Awal
              </button>

              {mode === "murojaah" && (
                <button
                  type="button"
                  onClick={() =>
                    router.push(`/hafalan/${surat.nomor}/${level.nomor_level}?mode=menghafal`)
                  }
                  className="w-full rounded-2xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 py-2.5 text-xs font-extrabold text-blue-700 dark:text-blue-300 cursor-pointer"
                >
                  Latihan di Mode Menghafal Dulu
                </button>
              )}

              <button
                type="button"
                onClick={() => router.push("/hafalan")}
                className="w-full py-1.5 text-xs font-bold text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                Kembali ke Peta Surat
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL LAPOR KESALAHAN TEKS MUSHAF */}
      {modalLaporTerbuka && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4"
          onClick={() => setModalLaporTerbuka(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Laporkan Kesalahan Teks
              </h3>
              <button
                type="button"
                onClick={() => setModalLaporTerbuka(false)}
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              QS {surat.nomor} {surat.nama_latin} • Ayat{" "}
              {tokenAktif?.nomorAyat || level.ayat_mulai}
            </p>

            <form onSubmit={tanganiKirimLapor} className="space-y-3">
              <textarea
                rows={3}
                required
                minLength={3}
                maxLength={500}
                value={catatanLapor}
                onChange={(e) => setCatatanLapor(e.target.value)}
                placeholder="Jelaskan huruf/harakat yang terlihat kurang tepat..."
                className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
              />
              {pesanLapor && (
                <p className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>{pesanLapor}</span>
                </p>
              )}
              <button
                type="submit"
                disabled={sedangKirimLapor || adalahDemoAdmin}
                className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 py-2.5 text-xs font-extrabold text-white disabled:opacity-50 cursor-pointer"
              >
                {sedangKirimLapor ? "Mengirim..." : "Kirim Laporan"}
              </button>
            </form>
          </div>
        </div>
      )}

      <ModalShareJuz30
        konteks={konteksShare}
        onTutup={() => setKonteksShare(null)}
      />
    </div>
  );
}
