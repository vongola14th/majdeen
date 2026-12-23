"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  motion,
  AnimatePresence,
  useScroll,
  useTransform,
  useSpring,
  useMotionValueEvent,
  type MotionValue,
} from "framer-motion";
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Check,
  Clock,
  EyeOff,
  FileSpreadsheet,
  GraduationCap,
  Lock,
  MessageCircleQuestion,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Star,
  Trophy,
  Wifi,
} from "lucide-react";
import SakelarTema from "@/components/SakelarTema";
import KreditArkana from "@/components/KreditArkana";
import GatewayFlow from "@/components/ui/gateway-flow";
import type { LandingSection, PengaturanSitus } from "@/types/database";

interface Props {
  pengaturan: PengaturanSitus;
  sections: LandingSection[];
  ujianPublik: Array<{ id: string; judul: string; deskripsi: string | null }>;
  sudahLogin: boolean;
}

function IkonGitHub({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

/* ========================================================================== *
 *  TEKS REVEAL KATA-PER-KATA (PINNED SCROLL)                                 *
 * ========================================================================== */
function KataReveal({
  kata,
  progres,
  rentang,
  aksen = false,
}: {
  kata: string;
  progres: MotionValue<number>;
  rentang: [number, number];
  aksen?: boolean;
}) {
  const opacity = useTransform(progres, rentang, [0.16, 1]);
  return (
    <span className="mr-[0.34em] mb-[0.18em] inline-block">
      <motion.span
        style={{ opacity }}
        className={
          aksen
            ? "italic text-orange-300 font-normal"
            : "text-white font-normal"
        }
      >
        {kata}
      </motion.span>
    </span>
  );
}

function NarasiJipingReveal({
  teks,
  progres,
}: {
  teks: string;
  progres: MotionValue<number>;
}) {
  const daftarKata = teks.split(" ");

  return (
    <p
      style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
      className="flex flex-wrap text-2xl sm:text-3xl lg:text-[2.65rem] leading-[1.38] tracking-[0.004em]"
    >
      {daftarKata.map((kata, i) => {
        const mulai = 0.05 + (i / daftarKata.length) * 0.7;
        const akhir = mulai + 0.7 / daftarKata.length;
        const bersih = kata.toLowerCase().replace(/[^a-z']/g, "");
        const aksen =
          bersih === "'jiping'" ||
          bersih === "kuping" ||
          bersih === "menguap" ||
          bersih === "catatan.";
        return (
          <KataReveal
            key={`${kata}-${i}`}
            kata={kata}
            progres={progres}
            rentang={[mulai, akhir]}
            aksen={aksen}
          />
        );
      })}
    </p>
  );
}

/* ========================================================================== *
 *  DATA DUMMY TERKURASI (PREVIEW REAL UI ANALISIS BUTIR SOAL)                *
 * ========================================================================== */
interface ButirSulitDummy {
  peringkat: number;
  soal: string;
  persen: number;
  rasio: string;
  level: "merah" | "oranye" | "hijau";
}

const DATA_ANALISIS: Record<
  "fikih" | "aqidah",
  {
    label: string;
    peserta: number;
    totalSoal: number;
    butir: ButirSulitDummy[];
  }
> = {
  fikih: {
    label: "Fikih Ibadah",
    peserta: 84,
    totalSoal: 10,
    butir: [
      {
        peringkat: 1,
        soal: "Apa perbedaan mendasar syarat sah dan syarat wajib shalat?",
        persen: 22,
        rasio: "18/84",
        level: "merah",
      },
      {
        peringkat: 2,
        soal: "Kapan sujud sahwi dilakukan sebelum salam menurut jumhur?",
        persen: 28,
        rasio: "24/84",
        level: "merah",
      },
      {
        peringkat: 3,
        soal: "Bagaimana ketentuan makmum masbuq yang mendapati imam ruku'?",
        persen: 46,
        rasio: "39/84",
        level: "oranye",
      },
      {
        peringkat: 4,
        soal: "Apa saja perkara yang membatalkan wudhu secara disepakati?",
        persen: 58,
        rasio: "49/84",
        level: "oranye",
      },
      {
        peringkat: 5,
        soal: "Manakah yang termasuk kategori air mutlak untuk bersuci?",
        persen: 79,
        rasio: "66/84",
        level: "hijau",
      },
      {
        peringkat: 6,
        soal: "Sebutkan urutan rukun wudhu yang wajib dipenuhi.",
        persen: 91,
        rasio: "76/84",
        level: "hijau",
      },
    ],
  },
  aqidah: {
    label: "Aqidah Dasar",
    peserta: 96,
    totalSoal: 10,
    butir: [
      {
        peringkat: 1,
        soal: "Apa dua syarat utama diterimanya amal ibadah seorang hamba?",
        persen: 24,
        rasio: "23/96",
        level: "merah",
      },
      {
        peringkat: 2,
        soal: "Bagaimana perbedaan tauhid rububiyah dan tauhid uluhiyah?",
        persen: 31,
        rasio: "30/96",
        level: "merah",
      },
      {
        peringkat: 3,
        soal: "Apa konsekuensi ucapan syahadat dalam ibadah harian?",
        persen: 52,
        rasio: "50/96",
        level: "oranye",
      },
      {
        peringkat: 4,
        soal: "Bagaimana sikap tawakkal yang benar disertai ikhtiar?",
        persen: 64,
        rasio: "61/96",
        level: "oranye",
      },
      {
        peringkat: 5,
        soal: "Apa bahaya riya terhadap keikhlasan amal ketaatan?",
        persen: 82,
        rasio: "79/96",
        level: "hijau",
      },
      {
        peringkat: 6,
        soal: "Sebutkan enam rukun iman yang wajib diyakini.",
        persen: 94,
        rasio: "90/96",
        level: "hijau",
      },
    ],
  },
};

const OPSI_DEMO = [
  { label: "A", teks: "Mencatat poin ushul lalu bermuroja'ah sebelum pekan berikutnya" },
  { label: "B", teks: "Cukup menyimak di majelis tanpa catatan maupun evaluasi" },
  { label: "C", teks: "Menyimpan rekaman kajian tanpa pernah dibuka kembali" },
];

const SOAL_ACAK_URUTAN = [
  [
    { id: "s1", kode: "Q-01", judul: "Syarat sah shalat berjamaah", tag: "Fikih" },
    { id: "s2", kode: "Q-02", judul: "Pembatal wudhu menurut jumhur", tag: "Thaharah" },
    { id: "s3", kode: "Q-03", judul: "Dua syarat diterimanya amal", tag: "Aqidah" },
    { id: "s4", kode: "Q-04", judul: "Tata cara sujud sahwi", tag: "Ibadah" },
  ],
  [
    { id: "s3", kode: "Q-03", judul: "Dua syarat diterimanya amal", tag: "Aqidah" },
    { id: "s1", kode: "Q-01", judul: "Syarat sah shalat berjamaah", tag: "Fikih" },
    { id: "s4", kode: "Q-04", judul: "Tata cara sujud sahwi", tag: "Ibadah" },
    { id: "s2", kode: "Q-02", judul: "Pembatal wudhu menurut jumhur", tag: "Thaharah" },
  ],
  [
    { id: "s4", kode: "Q-04", judul: "Tata cara sujud sahwi", tag: "Ibadah" },
    { id: "s2", kode: "Q-02", judul: "Pembatal wudhu menurut jumhur", tag: "Thaharah" },
    { id: "s1", kode: "Q-01", judul: "Syarat sah shalat berjamaah", tag: "Fikih" },
    { id: "s3", kode: "Q-03", judul: "Dua syarat diterimanya amal", tag: "Aqidah" },
  ],
];

const PESERTA_PROCTOR = [
  { inisial: "AF", nama: "Ahmad Fauzan", progres: "10/10", status: "selesai" as const },
  { inisial: "NR", nama: "Nadia Rahma", progres: "08/10", status: "fokus" as const },
  { inisial: "RP", nama: "Rizki Pratama", progres: "07/10", status: "peringatan" as const },
  { inisial: "BA", nama: "Bilal Al-Fatih", progres: "09/10", status: "fokus" as const },
  { inisial: "SA", nama: "Siti Aisyah", progres: "10/10", status: "selesai" as const },
  { inisial: "HZ", nama: "Hamzah Zaki", progres: "06/10", status: "fokus" as const },
];

/* ========================================================================== *
 *  LANDING PAGE EDITORIAL — LEGA, DEVICE MOCKUPS, CUTOUT PNG & PARALLAX      *
 * ========================================================================== */
export default function LandingBawaan({ pengaturan, sudahLogin }: Props) {
  const tujuanUtama = sudahLogin ? "/ujian" : "/login";

  // Navbar adaptif saat melewati Hero
  const [lewatHero, setLewatHero] = useState(false);
  const [gagalLatarVideo, setGagalLatarVideo] = useState(false);
  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, "change", (y) => {
    setLewatHero(y > 60);
  });

  // Interaktif Bagian 01 (Preview Real UI Analisis Butir Soal)
  const [tabAnalisis, setTabAnalisis] = useState<"fikih" | "aqidah">("fikih");

  // Auto-Choreography Bagian 03 (Stacked 3D Depth Cards — Auto-Play Show-Off di HP & Desktop)
  const [demoStep, setDemoStep] = useState(0);
  const [detikTimer, setDetikTimer] = useState(872); // 14:32

  useEffect(() => {
    const idTimer = setInterval(() => {
      setDetikTimer((s) => (s > 60 ? s - 1 : 872));
    }, 1000);
    const idDemo = setInterval(() => {
      setDemoStep((s) => (s + 1) % 3);
    }, 2600);
    return () => {
      clearInterval(idTimer);
      clearInterval(idDemo);
    };
  }, []);

  const menitStr = String(Math.floor(detikTimer / 60)).padStart(2, "0");
  const detikStr = String(detikTimer % 60).padStart(2, "0");
  const skalaFontAuto = demoStep === 1 ? "besar" : "normal";
  const opsiAktifAuto = demoStep === 0 ? "A" : demoStep === 1 ? "A" : "A";
  const soalAcakAktif = SOAL_ACAK_URUTAN[demoStep];
  const proctorAlertAktif = demoStep === 1;
  const proctorResetAktif = demoStep === 2;

  // 1. HERO + CURTAIN STACKING
  const curtainRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: progresCurtain } = useScroll({
    target: curtainRef,
    offset: ["start start", "end start"],
  });
  const heroScale = useSpring(
    useTransform(progresCurtain, [0, 0.55], [1, 0.92]),
    { stiffness: 90, damping: 24 }
  );
  const heroTextY = useTransform(progresCurtain, [0, 0.5], ["0%", "18%"]);
  const heroTextOpacity = useTransform(progresCurtain, [0, 0.42], [1, 0.12]);

  // 1B. HORIZONTAL SCROLL DECK (BAGIAN 01 — PINNED DI HP & DESKTOP + CONTINUOUS SOFT PARALLAX)
  const deckRef = useRef<HTMLElement>(null);
  const { scrollYProgress: progresDeckRaw } = useScroll({
    target: deckRef,
    offset: ["start start", "end end"],
  });
  const { scrollYProgress: progresDeckVertRaw } = useScroll({
    target: deckRef,
    offset: ["start end", "end start"],
  });
  const progresDeck = useSpring(progresDeckRaw, {
    stiffness: 110,
    damping: 26,
    mass: 0.35,
  });
  // Soft velvet spring untuk semua parallax PNG agar gerak sejak awal masuk hingga benar-benar keluar layar
  const progresDeckVert = useSpring(progresDeckVertRaw, {
    stiffness: 52,
    damping: 20,
    mass: 0.6,
  });
  // Track 180vw (2 slide @ 90vw): Slide 2 mengintip 10vw di kanan, lalu bergeser mulus ke Slide 2 di HP & Desktop
  const deckX = useTransform(progresDeck, [0.06, 0.92], ["0%", "-44.44%"]);
  // Depth Parallax Vertikal Kontinu: PNG di BELAKANG card (z-0, lambat) & di DEPAN card (z-30, cepat)
  const deckBgPngY = useTransform(progresDeckVert, [0, 1], [150, -170]);
  const deckBgPngRotate = useTransform(progresDeckVert, [0, 1], [-12, 12]);
  const deckFgPngY = useTransform(progresDeckVert, [0, 1], [190, -220]);
  const deckFgPngRotate = useTransform(progresDeckVert, [0, 1], [16, -16]);
  const [slideDeck, setSlideDeck] = useState<1 | 2>(1);
  useMotionValueEvent(progresDeckRaw, "change", (v) => {
    const target: 1 | 2 = v > 0.48 ? 2 : 1;
    if (target !== slideDeck) setSlideDeck(target);
  });

  // 2. PINNED SCROLL TEXT REVEAL (BAGIAN 02 — MINIMALIS + CONTINUOUS SOFT PNG KITAB)
  const jipingRef = useRef<HTMLElement>(null);
  const { scrollYProgress: progresJiping } = useScroll({
    target: jipingRef,
    offset: ["start start", "end end"],
  });
  const { scrollYProgress: progresJipingVertRaw } = useScroll({
    target: jipingRef,
    offset: ["start end", "end start"],
  });
  const progresJipingVert = useSpring(progresJipingVertRaw, {
    stiffness: 52,
    damping: 20,
    mass: 0.6,
  });
  const jipingBgX = useTransform(progresJipingVert, [0, 1], ["-6%", "6%"]);
  const kitabX = useTransform(progresJipingVert, [0, 1], [90, -90]);
  const kitabRotate = useTransform(progresJipingVert, [0, 1], [-8, 8]);
  const jipingTakeawayOpacity = useTransform(progresJiping, [0.76, 0.9], [0, 1]);
  const jipingTakeawayY = useTransform(progresJiping, [0.76, 0.9], [16, 0]);
  const jipingHintOpacity = useTransform(progresJiping, [0, 0.72, 0.85], [0.8, 0.8, 0]);

  // 3. STACKED 3D DEPTH CARDS (BAGIAN 03 — STICKY CARD STACK RAPI & DEEP DI HP & DESKTOP)
  const stackRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: progresStackRaw } = useScroll({
    target: stackRef,
    offset: ["start start", "end end"],
  });
  const progresStack = useSpring(progresStackRaw, {
    stiffness: 100,
    damping: 24,
    mass: 0.35,
  });
  const card1Scale = useTransform(progresStack, [0.02, 0.25, 0.96], [1, 0.94, 0.82]);
  const card1Y = useTransform(progresStack, [0.02, 0.25, 0.96], [0, -10, -28]);
  const card1Dim = useTransform(progresStack, [0.02, 0.25, 0.96], [0, 0.2, 0.55]);
  const card2Scale = useTransform(progresStack, [0.22, 0.48, 0.96], [1, 0.94, 0.85]);
  const card2Y = useTransform(progresStack, [0.22, 0.48, 0.96], [0, -10, -24]);
  const card2Dim = useTransform(progresStack, [0.22, 0.48, 0.96], [0, 0.2, 0.48]);
  const card3Scale = useTransform(progresStack, [0.45, 0.72, 0.96], [1, 0.94, 0.88]);
  const card3Y = useTransform(progresStack, [0.45, 0.72, 0.96], [0, -10, -20]);
  const card3Dim = useTransform(progresStack, [0.45, 0.72, 0.96], [0, 0.2, 0.4]);
  const card4Scale = useTransform(progresStack, [0.7, 0.96], [1, 0.93]);
  const card4Y = useTransform(progresStack, [0.7, 0.96], [0, -12]);
  const card4Dim = useTransform(progresStack, [0.7, 0.96], [0, 0.3]);

  // 4. EPILOG — TRUE MULTI-LAYER SOFT PARALLAX
  const epilogRef = useRef<HTMLElement>(null);
  const { scrollYProgress: progresEpilogRaw } = useScroll({
    target: epilogRef,
    offset: ["start end", "end end"],
  });
  const progresEpilog = useSpring(progresEpilogRaw, {
    stiffness: 52,
    damping: 20,
    mass: 0.6,
  });
  const epilogBgY = useTransform(progresEpilog, [0, 1], ["-20%", "20%"]);
  const epilogBgScale = useTransform(progresEpilog, [0, 1], [1.16, 1.0]);
  const lenteraY = useTransform(progresEpilog, [0, 1], [100, -55]);
  const lenteraRotate = useTransform(progresEpilog, [0, 1], [-8, 6]);

  const analisis = DATA_ANALISIS[tabAnalisis];

  /* ======================================================================== *
   *  SLIDE 01 & SLIDE 02 UNTUK HORIZONTAL SCROLL DECK (BAGIAN 01)            *
   * ======================================================================== */
  const slideAnalisis = (
    <div className="relative h-full w-full overflow-hidden flex items-center rounded-[1.5rem] sm:rounded-[2.25rem] backdrop-blur-2xl bg-white/80 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/10 p-4 sm:p-8 lg:p-10 shadow-[0_28px_80px_-24px_rgba(15,23,42,0.16)]">
      <div className="grid w-full min-w-0 gap-5 lg:gap-8 lg:grid-cols-12 items-center">
        {/* Kiri: Judul & Penjelasan Ringkas (Sama Seperti Slide 02) */}
        <div className="lg:col-span-4 min-w-0 w-full space-y-2.5 sm:space-y-4">
          <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.26em] text-[#2563eb] dark:text-blue-400">
            01.A · Untuk Pengajar
          </span>
          <h3
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            className="text-xl sm:text-3xl lg:text-[2.15rem] font-normal leading-[1.22] text-slate-900 dark:text-white"
          >
            Analisis Butir Soal{" "}
            <span className="italic text-slate-400 dark:text-slate-500">
              Otomatis dari Sistem.
            </span>
          </h3>
          <p className="text-[11px] sm:text-sm leading-[1.75] text-slate-600 dark:text-slate-300">
            Soal tersulit langsung diurutkan dari persentase benar terendah agar
            pengajar tahu persis materi yang perlu ditegaskan ulang.
          </p>
        </div>

        {/* Kanan: Preview Real UI Panel Admin ArkanaCBT (/admin/hasil → Analisis Soal) */}
        <div className="lg:col-span-8 min-w-0 w-full relative">
          <div className="w-full overflow-hidden rounded-2xl bg-[#070d1f] border border-slate-800/90 text-white shadow-[0_24px_65px_-16px_rgba(15,23,42,0.55)]">
            <div className="flex w-full min-w-0">
              {/* Mini Sidebar Real UI Admin (Desktop/Tablet) */}
              <aside className="hidden sm:flex w-36 shrink-0 flex-col justify-between border-r border-white/10 bg-[#050915] p-3 text-[10px]">
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#2563eb] text-white">
                      <GraduationCap className="h-3.5 w-3.5" />
                    </span>
                    <div className="leading-tight">
                      <p className="font-semibold text-[10px] text-white">ArkanaCBT</p>
                      <p className="text-[8px] tracking-wider text-slate-400">ADMIN PANEL</p>
                    </div>
                  </div>

                  <div className="space-y-1 text-slate-400">
                    <p className="px-2 py-1 rounded-md">Dasbor Utama</p>
                    <p className="px-2 py-1 rounded-md">Ujian &amp; Bank Soal</p>
                    <p className="px-2 py-1.5 rounded-lg bg-gradient-to-r from-[#2563eb] to-blue-500 text-white font-semibold shadow-[0_0_16px_rgba(37,99,235,0.45)]">
                      Hasil &amp; Percobaan
                    </p>
                    <p className="px-2 py-1 rounded-md">Papan Peringkat</p>
                    <p className="px-2 py-1 rounded-md">Template Sertifikat</p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-[9px] text-emerald-300 font-medium">Sistem Aktif</span>
                </div>
              </aside>

              {/* Area Konten Utama Real UI Analisis Soal */}
              <div
                className="flex-1 min-w-0 p-3 sm:p-4 space-y-3"
                style={{
                  backgroundImage:
                    "linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)",
                  backgroundSize: "22px 22px",
                }}
              >
                {/* Baris Tab + Chip Ujian */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#0c1428] p-1 text-[10px]">
                    <span className="px-2 py-0.5 text-slate-400">
                      Hasil Peserta{" "}
                      <span className="ml-0.5 rounded bg-white/10 px-1 text-[9px] text-slate-300">
                        {analisis.peserta}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-lg bg-[#2563eb] px-2.5 py-0.5 font-semibold text-white shadow-sm">
                      <BarChart3 className="h-3 w-3" />
                      Analisis Soal
                      <span className="rounded bg-white/20 px-1 text-[9px]">
                        {analisis.totalSoal}
                      </span>
                    </span>
                  </div>

                  {/* Chip Switcher Interaktif (Fikih Ibadah | Aqidah Dasar) */}
                  <div className="inline-flex items-center gap-1.5 text-[10px]">
                    <button
                      type="button"
                      onClick={() => setTabAnalisis("fikih")}
                      className={`rounded-lg px-2.5 py-1 font-medium transition-all cursor-pointer ${tabAnalisis === "fikih"
                          ? "bg-[#2563eb] text-white shadow-sm"
                          : "bg-white/[0.06] text-slate-300 hover:bg-white/10"
                        }`}
                    >
                      Fikih Ibadah
                    </button>
                    <button
                      type="button"
                      onClick={() => setTabAnalisis("aqidah")}
                      className={`rounded-lg px-2.5 py-1 font-medium transition-all cursor-pointer ${tabAnalisis === "aqidah"
                          ? "bg-[#2563eb] text-white shadow-sm"
                          : "bg-white/[0.06] text-slate-300 hover:bg-white/10"
                        }`}
                    >
                      Aqidah Dasar
                    </button>
                  </div>
                </div>

                {/* Panel Card Analisis Butir Soal (Soal Tersulit) */}
                <div className="rounded-xl border border-white/10 bg-[#0a1224]/90 p-3 sm:p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-blue-500/15 border border-blue-500/30 text-blue-400">
                        <BarChart3 className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[11px] sm:text-xs font-semibold text-white truncate">
                          Analisis Butir Soal (Soal Tersulit)
                        </p>
                        <p className="hidden sm:block text-[9px] text-slate-400 truncate">
                          Diurutkan dari persentase benar paling rendah untuk mendeteksi materi sulit.
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 text-[10px] text-slate-200">
                      {analisis.label}
                    </span>
                  </div>

                  {/* Grid 2 Kolom Peringkat Sulit #1 - #6 (HP tampil 4 item agar muat 100dvh, sm+ tampil 6 item) */}
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={tabAnalisis}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.22 }}
                      className="grid grid-cols-1 sm:grid-cols-2 gap-2"
                    >
                      {analisis.butir.map((b, idx) => {
                        const badgeClass =
                          b.level === "merah"
                            ? "bg-red-500/15 text-red-300 border-red-500/30"
                            : b.level === "oranye"
                              ? "bg-orange-500/15 text-orange-300 border-orange-500/30"
                              : "bg-emerald-500/15 text-emerald-300 border-emerald-500/30";
                        const barClass =
                          b.level === "merah"
                            ? "bg-gradient-to-r from-[#dc2626] to-rose-500"
                            : b.level === "oranye"
                              ? "bg-gradient-to-r from-[#ea580c] to-orange-400"
                              : "bg-gradient-to-r from-emerald-600 to-emerald-400";

                        return (
                          <div
                            key={`${tabAnalisis}-${b.peringkat}`}
                            className={`${idx >= 3 ? "hidden sm:block" : "block"
                              } rounded-lg border border-white/10 bg-[#0e172c]/90 p-2.5 space-y-1.5`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[9px] font-medium text-slate-400">
                                Peringkat Sulit #{b.peringkat}
                              </span>
                              <span
                                className={`rounded-full border px-1.5 py-0.5 font-mono text-[8.5px] font-semibold tabular-nums ${badgeClass}`}
                              >
                                {b.persen}% benar ({b.rasio})
                              </span>
                            </div>
                            <p className="text-[10.5px] leading-snug text-slate-100 line-clamp-1">
                              {b.soal}
                            </p>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                              <motion.div
                                initial={{ width: 0 }}
                                whileInView={{ width: `${b.persen}%` }}
                                viewport={{ once: true }}
                                transition={{
                                  duration: 0.75,
                                  delay: idx * 0.06,
                                  ease: [0.22, 1, 0.36, 1],
                                }}
                                className={`h-full rounded-full ${barClass}`}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const slideSertifikat = (
    <div className="relative h-full w-full flex items-center rounded-[1.75rem] sm:rounded-[2.25rem] backdrop-blur-2xl bg-white/80 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/10 p-6 sm:p-10 lg:p-12 shadow-[0_28px_80px_-24px_rgba(15,23,42,0.16)]">
      <div className="grid w-full gap-8 lg:grid-cols-12 items-center">
        <div className="lg:col-span-5 space-y-4">
          <span className="text-[11px] font-semibold uppercase tracking-[0.26em] text-emerald-700 dark:text-emerald-400">
            01.B · Untuk Peserta
          </span>
          <h3
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            className="text-2xl sm:text-3xl lg:text-4xl font-normal leading-[1.24] text-slate-900 dark:text-white"
          >
            Nilai Instan &amp; Sertifikat{" "}
            <span className="italic text-slate-400 dark:text-slate-500">
              Terverifikasi QR.
            </span>
          </h3>
          <p className="text-xs sm:text-sm leading-[1.85] text-slate-600 dark:text-slate-300">
            Selesai mengerjakan, peserta langsung melihat capaian muroja&apos;ah,
            papan peringkat, dan mengunduh sertifikat PDF/PNG yang keasliannya
            dapat dipindai publik.
          </p>
        </div>

        <div className="lg:col-span-7 relative py-4 sm:py-6">
          {/* Kartu Sertifikat Bergaya Fisik */}
          <div className="relative mx-auto max-w-md rounded-[1.5rem] bg-gradient-to-br from-[#0f172a] via-[#172554] to-[#080d1a] p-5 sm:p-7 text-white shadow-[0_28px_70px_-20px_rgba(15,23,42,0.5)] border border-white/15 -rotate-1 hover:rotate-0 transition-transform duration-700">
            <div className="rounded-xl border border-white/15 p-4 sm:p-6 space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="text-[10px] uppercase tracking-[0.26em] text-blue-200/80">
                    Sertifikat Kelulusan
                  </p>
                  <p
                    style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                    className="text-xl sm:text-2xl font-normal text-white"
                  >
                    Ahmad Fauzan
                  </p>
                  <p className="text-xs text-slate-300">
                    Evaluasi Fikih Thaharah &amp; Shalat
                  </p>
                </div>

                <div className="rounded-xl bg-white p-2 text-slate-900 shadow-lg shrink-0">
                  <QrCode className="h-11 w-11" />
                </div>
              </div>

              <div className="pt-4 border-t border-white/15 flex items-center justify-between text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
                  <ShieldCheck className="h-4 w-4" />
                  Nilai · 96 / 100
                </span>
                <span className="font-mono text-[11px] opacity-80">
                  PDF &amp; PNG
                </span>
              </div>
            </div>
          </div>

          {/* CUTOUT PNG — SEGEL VERIFIKASI 3D (NEMPEL IKUT SCROLL TANPA PARALLAX) */}
          <div className="pointer-events-none absolute -top-3 right-0 sm:right-2 z-30 w-20 sm:w-28 drop-shadow-[0_20px_28px_rgba(15,23,42,0.35)]">
            <Image
              src="/landing/obj-segel-verifikasi.png"
              alt="Segel verifikasi sertifikat"
              width={260}
              height={285}
              className="h-auto w-full object-contain"
            />
          </div>

          {/* Floating Mini Podium Pill */}
          <div className="relative sm:absolute sm:-bottom-1 sm:left-4 z-20 mt-4 sm:mt-0 inline-flex items-center gap-2.5 rounded-full backdrop-blur-2xl bg-white/95 dark:bg-[#0f172a]/95 border border-slate-200/80 dark:border-white/15 px-4 py-2 shadow-xl text-xs">
            <Trophy className="h-3.5 w-3.5 text-[#ea580c]" />
            <span className="font-semibold text-slate-900 dark:text-white">
              #1 Ahmad · 96
            </span>
            <span className="text-slate-300 dark:text-slate-600">|</span>
            <span className="text-slate-600 dark:text-slate-300">
              #2 Nadia · 92
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative min-h-dvh flex flex-col bg-[#f8f9fb] dark:bg-[#070b14] text-slate-900 dark:text-slate-100 selection:bg-[#1e3a8a] selection:text-white overflow-x-clip">
      {/* ==================================================================== *
       *  NAVBAR TRANSPARAN → FROSTED GLASS                                    *
       * ==================================================================== */}
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-all duration-500 ${lewatHero
            ? "backdrop-blur-2xl bg-white/80 dark:bg-[#070b14]/80 border-b border-slate-200/70 dark:border-white/10 text-slate-900 dark:text-white py-3.5"
            : "bg-transparent text-white py-6"
          }`}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 sm:px-10">
          <Link href="/" className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={pengaturan.logo_url?.trim() || "/arkana.webp"}
              alt={pengaturan.nama_situs}
              className={`h-8 w-8 rounded-lg shadow-xs ${pengaturan.logo_url?.trim()
                  ? "bg-white/95 object-cover p-0.5"
                  : "bg-gradient-to-tr from-blue-700 to-indigo-600 object-contain p-1 ring-1 ring-white/20"
                }`}
            />
            <span
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              className="whitespace-nowrap text-base sm:text-xl font-semibold tracking-[0.02em]"
            >
              {pengaturan.nama_situs}
            </span>
          </Link>

          <nav
            aria-label="Navigasi Utama"
            className="hidden md:flex items-center gap-9 text-[13px] font-medium tracking-[0.02em]"
          >
            <a href="#peta-pemahaman" className="opacity-75 hover:opacity-100 transition-opacity">
              Peta Pemahaman
            </a>
            <a href="#jebakan-jiping" className="opacity-75 hover:opacity-100 transition-opacity">
              Jebakan Jiping
            </a>
            <a href="#cara-kerja" className="opacity-75 hover:opacity-100 transition-opacity">
              Cara Kerja
            </a>
            {pengaturan.leaderboard_publik && (
              <Link href="/leaderboard" className="opacity-75 hover:opacity-100 transition-opacity">
                Peringkat
              </Link>
            )}
          </nav>

          <div className="flex items-center gap-3">
            <SakelarTema ringkas />
            <Link
              href={tujuanUtama}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 sm:px-5 py-2 text-xs sm:text-[13px] font-semibold transition-all ${lewatHero
                  ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90"
                  : "bg-white text-slate-950 hover:bg-blue-50"
                }`}
            >
              <span>{sudahLogin ? "Dasbor" : "Lihat Demo"}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* ================================================================== *
         *  HERO 100DVH FULL-BLEED + CURTAIN STACKING                          *
         * ================================================================== */}
        <div ref={curtainRef} className="relative">
          <section className="sticky top-0 z-10 h-[100dvh] w-full overflow-hidden bg-[#070b14]">
            <motion.div
              style={{ scale: heroScale }}
              className="absolute inset-0 will-change-transform"
            >
              {!pengaturan.hero_gambar_url && !gagalLatarVideo ? (
                <video
                  autoPlay
                  muted
                  loop
                  playsInline
                  preload="auto"
                  poster="/landing/hero-majelis.jpg"
                  onError={() => setGagalLatarVideo(true)}
                  className="h-full w-full object-cover object-center"
                >
                  <source src="/latar.webm?v=2" type="video/webm" />
                </video>
              ) : (
                <Image
                  src={pengaturan.hero_gambar_url || "/landing/hero-majelis.jpg"}
                  alt="Suasana mencatat kajian dan evaluasi digital"
                  fill
                  priority
                  fetchPriority="high"
                  sizes="100vw"
                  className="object-cover object-center"
                />
              )}
            </motion.div>

            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-b from-[#070b14]/60 via-[#070b14]/30 to-[#070b14]/88"
            />

            <motion.div
              style={{ y: heroTextY, opacity: heroTextOpacity }}
              className="relative z-10 mx-auto flex h-full max-w-6xl flex-col justify-end px-6 sm:px-10 pb-20 sm:pb-28 pt-28"
            >
              <div className="max-w-4xl space-y-7 sm:space-y-9">
                <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.3em] text-blue-200/90">
                  Evaluasi Kajian Intensif
                </p>

                <h1
                  style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                  className="text-[2.4rem] sm:text-6xl lg:text-[4.5rem] font-normal leading-[1.18] tracking-[0.005em] text-white"
                >
                  Lebih dari Sekadar{" "}
                  <span className="italic text-orange-300">&ldquo;Jiping&rdquo;</span>.
                  <br />
                  Ikat Ilmu dengan Muroja&apos;ah Terukur.
                </h1>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-8 pt-2">
                  <p className="max-w-md text-sm sm:text-base leading-[1.9] text-slate-200/85">
                    Pendamping kajian rutin agar peserta aktif mencatat dan
                    pengajar tahu persis materi mana yang belum mengakar.
                  </p>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <Link
                      href={tujuanUtama}
                      className="group inline-flex min-h-[50px] items-center gap-2.5 rounded-full bg-white text-slate-950 hover:bg-blue-50 px-6 sm:px-7 py-3 text-sm font-semibold transition-all"
                    >
                      <span>{sudahLogin ? "Buka Dasbor" : "Coba Sistem Evaluasi"}</span>
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </Link>

                    <a
                      href="https://github.com/azulzulzul/arkanacbt"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[50px] items-center gap-2 rounded-full backdrop-blur-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 px-5 sm:px-6 py-3 text-sm font-semibold text-emerald-100 transition-all"
                    >
                      <IkonGitHub className="h-4 w-4 text-emerald-300" />
                      <span>Install Gratis</span>
                      <ArrowUpRight className="h-3.5 w-3.5 opacity-80" />
                    </a>

                    <a
                      href="#peta-pemahaman"
                      className="hidden sm:inline-flex min-h-[50px] items-center gap-2 rounded-full backdrop-blur-xl bg-white/10 hover:bg-white/20 border border-white/25 px-5 py-3 text-sm font-medium text-white transition-all"
                    >
                      <span>Lihat Fitur</span>
                      <ArrowDown className="h-4 w-4" />
                    </a>
                  </div>
                </div>
              </div>
            </motion.div>
          </section>

          {/* ================================================================ *
           *  BAGIAN 01 — PINNED HORIZONTAL SCROLL DECK (HP & DESKTOP)         *
           *  + MULTI-LAYER VERTICAL PARALLAX PNG (BELAKANG & DEPAN CARD)      *
           * ================================================================ */}
          <section
            id="peta-pemahaman"
            ref={deckRef}
            className="relative z-20 scroll-mt-16 rounded-t-[2.25rem] sm:rounded-t-[3.25rem] bg-[#f8f9fb] dark:bg-[#090e1a] border-t border-white/70 dark:border-white/10 shadow-[0_-30px_90px_rgba(0,0,0,0.45)] h-[215dvh]"
          >
            <div className="sticky top-0 h-[100dvh] flex flex-col justify-center pt-16 sm:pt-20 pb-4 sm:pb-8 overflow-hidden">
              {/* DEPTH LAYER BELAKANG CARD (z-0, Parallax Vertikal Lambat — Terlihat Samar di Balik Frosted Glass) */}
              <motion.div
                style={{ y: deckBgPngY, rotate: deckBgPngRotate }}
                aria-hidden="true"
                className="pointer-events-none absolute -top-6 right-[-8%] sm:right-[4%] z-0 w-56 sm:w-80 lg:w-[400px] opacity-45 dark:opacity-55 will-change-transform"
              >
                <Image
                  src="/landing/obj-prisma-arsitektur.png"
                  alt=""
                  width={447}
                  height={560}
                  className="h-auto w-full object-contain"
                />
              </motion.div>

              {/* Header Editorial + Chapter Progress Indicator (Tampil di HP & Desktop) */}
              <div className="relative z-10 mx-auto w-full max-w-6xl px-5 sm:px-10 mb-4 sm:mb-7 flex flex-col sm:flex-row sm:items-end justify-between gap-2.5 sm:gap-4">
                <div className="space-y-1 sm:space-y-2">
                  <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.28em] text-[#2563eb] dark:text-blue-400">
                    01 — Peta Pemahaman
                  </span>
                  <h2
                    style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                    className="text-xl sm:text-4xl font-normal leading-[1.2] text-slate-900 dark:text-white"
                  >
                    Terpantau Langsung.{" "}
                    <span className="italic text-slate-400 dark:text-slate-500">
                      Tepat Sasaran.
                    </span>
                  </h2>
                </div>

                {/* Spatial Affordance: Counter 01/02 + Horizontal Progress Bar (HP & Desktop) */}
                <div className="flex flex-col sm:items-end gap-1.5 shrink-0">
                  <div className="flex items-center gap-2 sm:gap-3 text-[11px] sm:text-xs">
                    <span
                      className={`font-medium transition-colors ${slideDeck === 1
                          ? "text-slate-900 dark:text-white font-semibold"
                          : "text-slate-400"
                        }`}
                    >
                      Analisis Pengajar
                    </span>
                    <span className="text-slate-300 dark:text-slate-600">→</span>
                    <span
                      className={`font-medium transition-colors ${slideDeck === 2
                          ? "text-slate-900 dark:text-white font-semibold"
                          : "text-slate-400"
                        }`}
                    >
                      Sertifikat Peserta
                    </span>
                    <span className="ml-1 sm:ml-2 font-mono text-[11px] sm:text-xs font-semibold text-[#2563eb] dark:text-blue-400">
                      0{slideDeck} / 02
                    </span>
                  </div>
                  <div className="h-[2px] w-44 sm:w-56 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                    <motion.div
                      style={{ scaleX: progresDeck, transformOrigin: "0% 50%" }}
                      className="h-full w-full bg-gradient-to-r from-[#2563eb] via-orange-500 to-emerald-500"
                    />
                  </div>
                </div>
              </div>

              {/* MIDGROUND: PINNED HORIZONTAL TRACK (py-14 -my-14 agar shadow card tidak kepotong) */}
              <div className="relative z-10 w-full overflow-x-clip py-14 -my-14">
                <motion.div
                  style={{ x: deckX }}
                  className="flex w-[180%] items-stretch will-change-transform"
                >
                  {/* SLIDE 01 (90vw) */}
                  <div className="w-1/2 shrink-0 pl-4 pr-2.5 sm:pl-10 sm:pr-6 xl:pl-[max(2.5rem,calc((100vw-72rem)/2+2.5rem))] xl:pr-8">
                    {slideAnalisis}
                  </div>
                  {/* SLIDE 02 (90vw — Mengintip 10vw di Kanan Saat Slide 01 Aktif) */}
                  <div className="w-1/2 shrink-0 pl-2.5 pr-4 sm:pl-6 sm:pr-10 xl:pl-8 xl:pr-[max(2.5rem,calc((100vw-72rem)/2+2.5rem))]">
                    {slideSertifikat}
                  </div>
                </motion.div>
              </div>

              {/* DEPTH LAYER DEPAN CARD (z-30, Parallax Vertikal Cepat — Melayang di Depan Card!) */}
              <motion.div
                style={{ y: deckFgPngY, rotate: deckFgPngRotate }}
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-4 left-2 sm:left-[4%] z-30 w-16 sm:w-24 lg:w-28 drop-shadow-[0_24px_36px_rgba(15,23,42,0.38)] will-change-transform"
              >
                <Image
                  src="/landing/obj-prisma-arsitektur.png"
                  alt=""
                  width={447}
                  height={560}
                  className="h-auto w-full object-contain"
                />
              </motion.div>
            </div>
          </section>
        </div>

        {/* ================================================================== *
         *  BAGIAN 02 — PINNED SCROLL TEXT REVEAL (MINIMALIS + PNG KITAB)      *
         * ================================================================== */}
        <section
          id="jebakan-jiping"
          ref={jipingRef}
          className="relative z-20 scroll-mt-16 h-[240dvh] w-full bg-[#070b14]"
        >
          <div className="sticky top-0 h-[100dvh] w-full overflow-hidden flex items-center pt-20 sm:pt-24 pb-8 sm:pb-12">
            {/* Foto Latar Penuh dengan Parallax Horizontal Halus */}
            <motion.div
              aria-hidden="true"
              style={{ x: jipingBgX }}
              className="pointer-events-none absolute inset-y-0 -inset-x-24 will-change-transform"
            >
              <Image
                src="/landing/story-jiping.webp"
                alt=""
                fill
                loading="lazy"
                sizes="100vw"
                className="object-cover object-center opacity-50"
              />
            </motion.div>

            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#070b14]/88 via-[#070b14]/75 to-[#070b14]/92"
            />

            {/* FLOATING CUTOUT PNG — KITAB & PENA BERGERAK DENGAN PARALLAX HORIZONTAL */}
            <motion.div
              style={{ x: kitabX, rotate: kitabRotate }}
              aria-hidden="true"
              className="pointer-events-none hidden lg:block absolute right-[4%] xl:right-[7%] top-1/2 -translate-y-1/2 z-10 w-64 xl:w-80 drop-shadow-[0_40px_60px_rgba(0,0,0,0.65)] will-change-transform"
            >
              <Image
                src="/landing/obj-kitab-pena.png"
                alt=""
                width={560}
                height={500}
                className="h-auto w-full object-contain"
              />
            </motion.div>

            {/* Ruang Kosong Sangat Lega — Hanya 1 Narasi Tajam */}
            <div className="relative z-20 mx-auto w-full max-w-6xl px-6 sm:px-10">
              <div className="max-w-3xl space-y-6 sm:space-y-8">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-xs font-semibold uppercase tracking-[0.28em] text-orange-300">
                    02 — Mengapa Ini Dibutuhkan
                  </span>
                  <motion.span
                    style={{ opacity: jipingHintOpacity }}
                    className="text-xs text-slate-400"
                  >
                    Terus scroll ↓
                  </motion.span>
                </div>

                <NarasiJipingReveal
                  progres={progresJiping}
                  teks="Hadir di majelis, menyimak tenang, lalu pulang tanpa sebaris catatan. Kebiasaan 'jiping' — ngaji kuping — membuat faidah ilmu perlahan menguap sebelum sempat diamalkan."
                />

                {/* Garis Progres Tipis */}
                <div className="h-[2px] w-full max-w-md overflow-hidden rounded-full bg-white/10">
                  <motion.div
                    style={{ scaleX: progresJiping, transformOrigin: "0% 50%" }}
                    className="h-full w-full bg-gradient-to-r from-orange-400 via-blue-400 to-emerald-400"
                  />
                </div>

                {/* Satu Baris Ringkas Muncul Setelah Semua Kata Terungkap */}
                <motion.p
                  style={{ opacity: jipingTakeawayOpacity, y: jipingTakeawayY }}
                  className="text-sm sm:text-base tracking-[0.18em] uppercase text-slate-300"
                >
                  Catat · Muroja&apos;ah · Ukur Pemahaman
                </motion.p>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================== *
         *  BAGIAN 03 — STACKED 3D DEPTH CARDS (APPLE KEYNOTE STICKY STACK)    *
         *  (Jalan Identik di HP & Desktop + Auto-Choreography Show-Off)       *
         * ================================================================== */}
        <section
          id="cara-kerja"
          className="relative z-20 scroll-mt-16 bg-[#f4f6fa] dark:bg-[#070b14] pt-24 sm:pt-36 pb-0"
        >
          {/* Latar Gateway Flow Sticky (Dominan Terang di Light Mode, Dominan Gelap di Dark Mode) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0"
          >
            <div className="sticky top-0 h-[100dvh] w-full overflow-hidden">
              <GatewayFlow mode="auto" speed={1.05} density={0.95} />
            </div>
          </div>

          <div className="relative z-10 mx-auto max-w-6xl px-5 sm:px-10 space-y-14 sm:space-y-20">
            {/* Header Editorial Lega */}
            <div className="max-w-2xl space-y-4">
              <span className="text-xs font-semibold uppercase tracking-[0.28em] text-[#2563eb] dark:text-blue-400">
                03 — Cara Kerja Sistem
              </span>
              <h2
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                className="text-3xl sm:text-5xl font-normal leading-[1.2] text-slate-900 dark:text-white"
              >
                Tenang di Genggaman.
                <br />
                <span className="italic text-slate-400 dark:text-slate-500">
                  Jujur dalam Pengawasan.
                </span>
              </h2>
            </div>

            {/* CONTAINER 3 KARTU BERTUMPUK STICKY (pb-32 sm:pb-40 = ~1x scroll ketahan tanpa area kosong berlebih) */}
            <div ref={stackRef} className="relative space-y-14 sm:space-y-20 pb-32 sm:pb-40">
              {/* ============================================================ *
               *  KARTU 1 — RUANG BACA TENANG (HP MOCKUP AUTO-CHOREOGRAPHY)    *
               * ============================================================ */}
              <div className="sticky top-[max(5rem,calc(50dvh-265px))] sm:top-[max(6rem,calc(50dvh-235px))] z-10">
                <motion.div
                  style={{ scale: card1Scale, y: card1Y }}
                  className="relative min-h-[540px] sm:min-h-[470px] flex items-center overflow-hidden rounded-[2rem] sm:rounded-[2.5rem] bg-gradient-to-br from-[#0f172a] via-[#172554] to-[#0b1120] border border-white/15 p-6 sm:p-10 lg:p-12 text-white shadow-[0_32px_90px_-24px_rgba(15,23,42,0.55)] origin-top will-change-transform"
                >
                  {/* Dim overlay halus saat Kartu 2 & 3 naik menutupi */}
                  <motion.div
                    aria-hidden="true"
                    style={{ opacity: card1Dim }}
                    className="pointer-events-none absolute inset-0 z-30 bg-black"
                  />

                  <div className="relative z-10 grid w-full gap-8 lg:grid-cols-12 items-center">
                    {/* Kiri: Narasi Ringkas */}
                    <div className="lg:col-span-5 min-w-0 space-y-4">
                      <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-blue-300">
                        03.01 · Ruang Baca Peserta
                      </span>
                      <h3
                        style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                        className="text-2xl sm:text-4xl font-normal leading-[1.22] text-white"
                      >
                        Nyaman di Genggaman,{" "}
                        <span className="italic text-blue-200/80">
                          Aman Tanpa Sinyal.
                        </span>
                      </h3>
                      <p className="text-xs sm:text-sm leading-[1.85] text-slate-300">
                        Teks Arab-Latin jernih dengan pengatur huruf A-/A+ dan
                        cadangan jawaban offline otomatis di browser.
                      </p>
                      <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-medium">
                        <span className="rounded-full bg-white/10 border border-white/15 px-3 py-1 text-emerald-300">
                          ● Auto-save Offline
                        </span>
                        <span className="rounded-full bg-white/10 border border-white/15 px-3 py-1 text-blue-200">
                          A- / A+ Dinamis
                        </span>
                      </div>
                    </div>

                    {/* Kanan: Mockup HP Auto-Animating */}
                    <div className="lg:col-span-7 min-w-0 flex justify-center">
                      <div className="w-full max-w-[330px] rounded-[2.25rem] bg-[#060a14] p-2.5 shadow-2xl ring-1 ring-white/15">
                        <div className="overflow-hidden rounded-[1.75rem] bg-white dark:bg-[#0f172a] text-slate-900 dark:text-white">
                          <div className="flex items-center justify-between px-4 pt-2.5 pb-2 text-[10px] font-semibold text-slate-400">
                            <span>20:14</span>
                            <span className="h-3.5 w-16 rounded-full bg-slate-950" />
                            <span
                              className={`flex items-center gap-1 transition-colors ${demoStep === 2
                                  ? "text-orange-500"
                                  : "text-emerald-600 dark:text-emerald-400"
                                }`}
                            >
                              <Wifi className="h-3 w-3" />
                              {demoStep === 2 ? "Offline" : "Online"}
                            </span>
                          </div>

                          <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/10 px-4 py-2">
                            <span className="flex items-center gap-1 font-mono text-[11px] font-semibold text-[#1e3a8a] dark:text-blue-300">
                              <Clock className="h-3 w-3" />
                              {menitStr}:{detikStr}
                            </span>
                            <div className="inline-flex items-center gap-0.5 rounded-full bg-slate-100 dark:bg-white/10 p-0.5 text-[10px] font-semibold">
                              <span className="px-1.5 py-0.5 text-slate-400">A-</span>
                              <span
                                className={`rounded-full px-1.5 py-0.5 transition-all ${skalaFontAuto === "normal"
                                    ? "bg-white text-slate-950 shadow-xs"
                                    : "text-slate-400"
                                  }`}
                              >
                                A
                              </span>
                              <span
                                className={`rounded-full px-1.5 py-0.5 transition-all ${skalaFontAuto === "besar"
                                    ? "bg-[#2563eb] text-white shadow-xs"
                                    : "text-slate-400"
                                  }`}
                              >
                                A+
                              </span>
                            </div>
                          </div>

                          <div className="p-3.5 space-y-3">
                            <div className="flex h-4 items-center justify-between text-[10px] overflow-hidden">
                              <span className="font-mono text-slate-400">
                                SOAL 04 / 20
                              </span>
                              <motion.span
                                key={demoStep}
                                initial={{ opacity: 0, y: 4 }}
                                animate={{ opacity: 1, y: 0 }}
                                className={`font-semibold ${demoStep === 2
                                    ? "text-orange-600 dark:text-orange-400"
                                    : "text-emerald-600 dark:text-emerald-400"
                                  }`}
                              >
                                {demoStep === 2
                                  ? "✓ Cadangan Offline Aman"
                                  : demoStep === 1
                                    ? "✓ Teks Diperbesar (A+)"
                                    : "✓ Tersimpan Otomatis"}
                              </motion.span>
                            </div>

                            <div className="h-[82px] flex flex-col justify-center space-y-1 overflow-hidden">
                              <p
                                dir="rtl"
                                className={`font-serif text-slate-900 dark:text-white leading-tight transition-all duration-500 ${skalaFontAuto === "besar"
                                    ? "text-2xl"
                                    : "text-lg"
                                  }`}
                              >
                                قَيِّدُوا الْعِلْمَ بِالْكِتَابِ
                              </p>
                              <p
                                className={`font-medium leading-snug text-slate-700 dark:text-slate-200 transition-all duration-500 line-clamp-2 ${skalaFontAuto === "besar"
                                    ? "text-[13px]"
                                    : "text-xs"
                                  }`}
                              >
                                Langkah terbaik agar faidah kajian tidak menguap...
                              </p>
                            </div>

                            <div className="space-y-1.5">
                              {OPSI_DEMO.slice(0, 2).map((o) => {
                                const aktif = opsiAktifAuto === o.label;
                                return (
                                  <div
                                    key={o.label}
                                    className={`flex items-center gap-2 rounded-xl p-2.5 border transition-all ${aktif
                                        ? "border-[#2563eb] bg-blue-50/80 dark:bg-blue-500/15"
                                        : "border-slate-200/80 dark:border-white/10"
                                      }`}
                                  >
                                    <span
                                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ${aktif
                                          ? "bg-[#2563eb] text-white"
                                          : "bg-slate-100 dark:bg-white/10 text-slate-500"
                                        }`}
                                    >
                                      {aktif ? <Check className="h-3 w-3" /> : o.label}
                                    </span>
                                    <span className="text-[11px] leading-snug text-slate-700 dark:text-slate-200 line-clamp-1">
                                      {o.teks}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              </div>

              {/* ============================================================ *
               *  KARTU 2 — TANYA USTADZ PRIVAT & ANONIM (AUTO-CHOREOGRAPHY)   *
               * ============================================================ */}
              <div className="sticky top-[max(5.5rem,calc(50dvh-257px))] sm:top-[max(6.75rem,calc(50dvh-225px))] z-20">
                <motion.div
                  style={{ scale: card2Scale, y: card2Y }}
                  className="relative min-h-[540px] sm:min-h-[470px] flex items-center overflow-hidden rounded-[2rem] sm:rounded-[2.5rem] bg-gradient-to-br from-[#0f172a] via-[#1e1b4b] to-[#0a0f1d] border border-white/15 p-6 sm:p-10 lg:p-12 text-white shadow-[0_-18px_55px_rgba(0,0,0,0.4),0_32px_90px_-24px_rgba(15,23,42,0.65)] origin-top will-change-transform"
                >
                  <motion.div
                    aria-hidden="true"
                    style={{ opacity: card2Dim }}
                    className="pointer-events-none absolute inset-0 z-30 bg-black"
                  />

                  <div className="relative z-10 grid w-full gap-8 lg:grid-cols-12 items-center">
                    {/* Kiri: Narasi Ringkas */}
                    <div className="lg:col-span-5 min-w-0 space-y-4">
                      <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-indigo-300">
                        03.02 · Tanya Ustadz Privat
                      </span>
                      <h3
                        style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                        className="text-2xl sm:text-4xl font-normal leading-[1.22] text-white"
                      >
                        Bertanya Tanpa Sungkan,{" "}
                        <span className="italic text-indigo-200/85">
                          Privasi Tetap Terjaga.
                        </span>
                      </h3>
                      <p className="text-xs sm:text-sm leading-[1.85] text-slate-300">
                        Kirim pertanyaan seputar materi maupun persoalan pribadi
                        secara anonim. Identitas disembunyikan, dan balasan
                        ustadz diterima secara privat serta terarsip rapi.
                      </p>
                      <div className="inline-flex items-center gap-2 rounded-full bg-indigo-500/15 border border-indigo-400/30 px-3.5 py-1.5 text-[11px] font-mono text-indigo-200">
                        <EyeOff className="h-3.5 w-3.5" />
                        <span>Mode Anonim · 100% Privat</span>
                      </div>
                    </div>

                    {/* Kanan: Mockup UI Tanya Ustadz Anonim (Auto-Choreography 3 Fase) */}
                    <div className="lg:col-span-7 min-w-0 w-full">
                      <div className="w-full rounded-2xl border border-white/10 bg-[#0b1021]/90 p-4 sm:p-5 space-y-3.5 shadow-xl">
                        {/* Top Bar Mockup */}
                        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-500/20 border border-indigo-400/30 text-indigo-300">
                              <MessageCircleQuestion className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-white truncate">
                                Ruang Tanya Ustadz
                              </p>
                              <p className="font-mono text-[10px] text-slate-400">
                                Jalur Konsultasi Pribadi
                              </p>
                            </div>
                          </div>
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300 shrink-0">
                            <Lock className="h-3 w-3" />
                            <span>Privat</span>
                          </span>
                        </div>

                        {/* Toggle Mode Anonim */}
                        <div className="flex items-center justify-between gap-3 rounded-xl border border-indigo-400/25 bg-indigo-500/10 px-3.5 py-2.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <EyeOff className="h-3.5 w-3.5 text-indigo-300 shrink-0" />
                            <span className="text-[11px] font-medium text-indigo-100 truncate">
                              Kirim sebagai Anonim (Identitas Disembunyikan)
                            </span>
                          </div>
                          <span className="flex h-5 w-9 shrink-0 items-center justify-end rounded-full bg-indigo-500 p-0.5">
                            <span className="h-4 w-4 rounded-full bg-white shadow-xs" />
                          </span>
                        </div>

                        {/* Gelembung Pertanyaan Peserta */}
                        <div className="rounded-2xl rounded-tr-sm border border-white/10 bg-white/[0.05] p-3.5 space-y-1.5">
                          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                            <span className="text-indigo-300 font-semibold">
                              Penanya: Anonim
                            </span>
                            <span>19:42 WIB</span>
                          </div>
                          <p className="text-xs sm:text-[13px] leading-relaxed text-slate-100">
                            &ldquo;Ustadz, bagaimana adab terbaik menasihati
                            keluarga terkait ibadah tanpa membuat mereka
                            tersinggung?&rdquo;
                          </p>
                        </div>

                        {/* Status / Balasan Ustadz (Auto-Play sesuai demoStep) */}
                        <div className="min-h-[76px] flex items-center">
                          <AnimatePresence mode="wait">
                            {demoStep === 2 ? (
                              <motion.div
                                key="balasan-ustadz"
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -6 }}
                                transition={{ duration: 0.25 }}
                                className="w-full rounded-2xl rounded-tl-sm border border-emerald-400/30 bg-emerald-500/10 p-3.5 space-y-1.5"
                              >
                                <div className="flex items-center justify-between text-[10px] font-mono">
                                  <span className="text-emerald-300 font-semibold flex items-center gap-1">
                                    <Check className="h-3 w-3" />
                                    Dijawab Ustadz · Hanya Anda yang Melihat
                                  </span>
                                  <span className="text-slate-400">19:50 WIB</span>
                                </div>
                                <p className="text-xs leading-relaxed text-emerald-50/95">
                                  &ldquo;Mulailah dengan mendoakan mereka, pilih
                                  waktu berdua yang tenang, dan sampaikan dengan
                                  kata yang lembut penuh kasih sayang...&rdquo;
                                </p>
                              </motion.div>
                            ) : (
                              <motion.div
                                key={`status-privasi-${demoStep}`}
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -6 }}
                                transition={{ duration: 0.25 }}
                                className="w-full flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-[11px] text-slate-300"
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <ShieldCheck className="h-4 w-4 shrink-0 text-indigo-300" />
                                  <span className="truncate">
                                    {demoStep === 0
                                      ? "Nama & email Anda otomatis disamarkan sebelum terkirim"
                                      : "Pertanyaan diterima pengajar · Menunggu balasan privat"}
                                  </span>
                                </span>
                                <span className="font-mono text-[10px] text-indigo-300 shrink-0">
                                  {demoStep === 0 ? "Siap Kirim" : "Terkirim"}
                                </span>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              </div>

              {/* ============================================================ *
               *  KARTU 3 — ACAK SOAL ANTI-CONTEK (AUTO-SHUFFLE SPRING LOOP)   *
               * ============================================================ */}
              <div className="sticky top-[max(6rem,calc(50dvh-249px))] sm:top-[max(7.5rem,calc(50dvh-215px))] z-30">
                <motion.div
                  style={{ scale: card3Scale, y: card3Y }}
                  className="relative min-h-[540px] sm:min-h-[470px] flex items-center overflow-hidden rounded-[2rem] sm:rounded-[2.5rem] bg-gradient-to-br from-[#0c1222] via-[#111c36] to-[#080d1a] border border-white/15 p-6 sm:p-10 lg:p-12 text-white shadow-[0_-18px_55px_rgba(0,0,0,0.4),0_32px_90px_-24px_rgba(15,23,42,0.65)] origin-top will-change-transform"
                >
                  <motion.div
                    aria-hidden="true"
                    style={{ opacity: card3Dim }}
                    className="pointer-events-none absolute inset-0 z-30 bg-black"
                  />

                  <div className="relative z-10 grid w-full gap-8 lg:grid-cols-12 items-center">
                    {/* Kiri: Narasi Ringkas */}
                    <div className="lg:col-span-5 min-w-0 space-y-4">
                      <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-emerald-300">
                        03.03 · Acak Soal &amp; Opsi
                      </span>
                      <h3
                        style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                        className="text-2xl sm:text-4xl font-normal leading-[1.22] text-white"
                      >
                        Setiap Peserta Dapat{" "}
                        <span className="italic text-emerald-200/80">
                          Urutan Berbeda.
                        </span>
                      </h3>
                      <p className="text-xs sm:text-sm leading-[1.85] text-slate-300">
                        Nomor soal dan pilihan jawaban otomatis teracak unik per
                        peserta untuk menjaga kemurnian evaluasi.
                      </p>
                      <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-3.5 py-1.5 text-[11px] font-mono text-emerald-300">
                        <Shuffle className="h-3.5 w-3.5" />
                        <span>Peserta #{14 + demoStep} · Urutan Unik</span>
                      </div>
                    </div>

                    {/* Kanan: Kartu-Kartu Soal yang Otomatis Mengacak Posisi (Framer Layout Spring!) */}
                    <div className="lg:col-span-7 min-w-0 w-full">
                      <div className="w-full rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 sm:p-5 space-y-2.5">
                        <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-slate-400 pb-1">
                          <span className="truncate">SIMULASI PENGACAKAN LIVE</span>
                          <span className="shrink-0 text-emerald-300">● Acak Otomatis</span>
                        </div>

                        <div className="grid w-full min-w-0 gap-2.5">
                          {soalAcakAktif.map((item, idx) => (
                            <motion.div
                              key={item.id}
                              layout
                              transition={{
                                type: "spring",
                                stiffness: 240,
                                damping: 24,
                              }}
                              className="flex w-full min-w-0 overflow-hidden h-[58px] items-center justify-between gap-2.5 sm:gap-3 rounded-xl border border-white/10 bg-[#0f172a]/90 px-3 sm:px-4 shadow-md"
                            >
                              <div className="flex flex-1 items-center gap-2.5 sm:gap-3 min-w-0">
                                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#2563eb]/20 border border-blue-400/30 font-mono text-[11px] font-bold text-blue-300">
                                  #{idx + 1}
                                </span>
                                <div className="min-w-0">
                                  <p className="truncate text-xs sm:text-sm font-medium text-white">
                                    {item.judul}
                                  </p>
                                  <p className="font-mono text-[10px] text-slate-400">
                                    Bank Soal {item.kode}
                                  </p>
                                </div>
                              </div>
                              <span className="shrink-0 rounded-full bg-white/[0.07] px-2.5 py-0.5 text-[10px] font-medium text-slate-300">
                                {item.tag}
                              </span>
                            </motion.div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              </div>

              {/* ============================================================ *
               *  KARTU 4 — PENGAWASAN SENYAP (LIVE PROCTOR AUTO-CHOREOGRAPHY) *
               * ============================================================ */}
              <div className="sticky top-[max(6.5rem,calc(50dvh-241px))] sm:top-[max(8.25rem,calc(50dvh-205px))] z-40">
                <motion.div
                  style={{ scale: card4Scale, y: card4Y }}
                  className="relative min-h-[540px] sm:min-h-[470px] flex items-center overflow-hidden rounded-[2rem] sm:rounded-[2.5rem] bg-gradient-to-br from-[#0f172a] via-[#1a132b] to-[#090d16] border border-white/15 p-6 sm:p-10 lg:p-12 text-white shadow-[0_-22px_65px_rgba(0,0,0,0.5),0_32px_90px_-24px_rgba(15,23,42,0.75)] origin-top will-change-transform"
                >
                  <motion.div
                    aria-hidden="true"
                    style={{ opacity: card4Dim }}
                    className="pointer-events-none absolute inset-0 z-30 bg-black"
                  />
                  <div className="relative z-10 grid w-full gap-8 lg:grid-cols-12 items-center">
                    {/* Kiri: Narasi Ringkas */}
                    <div className="lg:col-span-5 min-w-0 space-y-4">
                      <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-orange-300">
                        03.04 · Pengawasan Senyap
                      </span>
                      <h3
                        style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                        className="text-2xl sm:text-4xl font-normal leading-[1.22] text-white"
                      >
                        Audit Otomatis &amp;{" "}
                        <span className="italic text-orange-200/85">
                          Kendali 1 Klik.
                        </span>
                      </h3>
                      <p className="text-xs sm:text-sm leading-[1.85] text-slate-300">
                        Perpindahan tab tercatat berstempel waktu tanpa
                        mengganggu peserta lain, lengkap dengan Reset sesi dan
                        ekspor Excel (.xlsx).
                      </p>
                      <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-medium">
                        <span className="rounded-full bg-orange-500/15 border border-orange-500/30 px-3 py-1 text-orange-300">
                          Deteksi Pindah Tab
                        </span>
                        <span className="rounded-full bg-white/10 border border-white/15 px-3 py-1 text-slate-200">
                          Ekspor .xlsx
                        </span>
                      </div>
                    </div>

                    {/* Kanan: Live Proctor Monitor Auto-Animating */}
                    <div className="lg:col-span-7 min-w-0 w-full">
                      <div className="overflow-hidden rounded-2xl bg-[#0b1120] border border-white/10 shadow-2xl">
                        {/* Top Bar */}
                        <div className="flex items-center justify-between border-b border-white/10 bg-[#070b14] px-4 py-2.5 text-[11px]">
                          <div className="flex items-center gap-2">
                            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                            <span className="font-mono text-slate-300">
                              Live Proctor · 42 Aktif
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold transition-all ${proctorResetAktif
                                  ? "bg-[#2563eb] text-white ring-2 ring-blue-400/50"
                                  : "bg-white/10 text-slate-300"
                                }`}
                            >
                              <RotateCcw className="h-3 w-3" />
                              Reset
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-600/90 px-2 py-1 text-[10px] font-semibold text-white">
                              <FileSpreadsheet className="h-3 w-3" />
                              .xlsx
                            </span>
                          </div>
                        </div>

                        <div className="p-4 space-y-3.5">
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                            {PESERTA_PROCTOR.map((p) => {
                              const kenaPeringatan =
                                p.status === "peringatan" && proctorAlertAktif;
                              return (
                                <div
                                  key={p.nama}
                                  className={`rounded-xl border p-2.5 space-y-1.5 transition-all duration-500 ${kenaPeringatan
                                      ? "bg-orange-500/15 border-orange-500/50 shadow-[0_0_20px_rgba(234,88,12,0.2)]"
                                      : "bg-white/[0.03] border-white/10"
                                    }`}
                                >
                                  <div className="flex items-center justify-between">
                                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-[10px] font-bold">
                                      {p.inisial}
                                    </span>
                                    <span
                                      className={`h-2 w-2 rounded-full ${kenaPeringatan
                                          ? "bg-[#ea580c] animate-ping"
                                          : p.status === "selesai"
                                            ? "bg-blue-400"
                                            : "bg-emerald-400"
                                        }`}
                                    />
                                  </div>
                                  <div>
                                    <p className="text-[11px] font-semibold truncate">
                                      {p.nama}
                                    </p>
                                    <p className="font-mono text-[9.5px] text-slate-400">
                                      {p.progres} ·{" "}
                                      <span
                                        className={
                                          kenaPeringatan
                                            ? "text-orange-300 font-semibold"
                                            : p.status === "selesai"
                                              ? "text-blue-300"
                                              : "text-emerald-300"
                                        }
                                      >
                                        {kenaPeringatan
                                          ? "1x Tab"
                                          : p.status === "selesai"
                                            ? "Selesai"
                                            : "Fokus"}
                                      </span>
                                    </p>
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {/* Live Audit Status Banner (Fixed Height agar Card Tidak Kedut-Kedut) */}
                          <div className="h-[42px] overflow-hidden flex items-center">
                            <AnimatePresence mode="wait">
                              <motion.div
                                key={demoStep}
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -6 }}
                                transition={{ duration: 0.25 }}
                                className={`w-full flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-[11px] ${proctorAlertAktif
                                    ? "bg-orange-500/15 border-orange-500/40 text-orange-200"
                                    : proctorResetAktif
                                      ? "bg-blue-500/15 border-blue-500/40 text-blue-200"
                                      : "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
                                  }`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  {proctorAlertAktif ? (
                                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-orange-400" />
                                  ) : (
                                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                                  )}
                                  <span className="truncate">
                                    {proctorAlertAktif
                                      ? "Rizki Pratama berpindah tab (1/3 batas)"
                                      : proctorResetAktif
                                        ? "Sesi Rizki Pratama di-reset 1 klik oleh pengajar"
                                        : "Seluruh 42 peserta dalam sesi bersih & fokus"}
                                  </span>
                                </div>
                                <span className="font-mono text-[10px] shrink-0 opacity-80">
                                  20:14 WIB
                                </span>
                              </motion.div>
                            </AnimatePresence>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              </div>

              {/* ============================================================ *
               *  KARTU 5 — MINI-GAME HAFALAN JUZ 30 (KILLING TIME BERMANFAAT) *
               * ============================================================ */}
              <div className="sticky top-[max(7rem,calc(50dvh-233px))] sm:top-[max(9rem,calc(50dvh-195px))] z-50">
                <div className="relative min-h-[540px] sm:min-h-[470px] flex items-center overflow-hidden rounded-[2rem] sm:rounded-[2.5rem] bg-gradient-to-br from-[#062c22] via-[#0b1f2a] to-[#070d17] border border-white/15 p-6 sm:p-10 lg:p-12 text-white shadow-[0_-24px_70px_rgba(0,0,0,0.55),0_32px_90px_-24px_rgba(6,44,34,0.8)]">
                  <div className="relative z-10 grid w-full gap-8 lg:grid-cols-12 items-center">
                    {/* Kiri: Narasi Ringkas */}
                    <div className="lg:col-span-5 min-w-0 space-y-4">
                      <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-amber-300">
                        03.05 · Mini-Game Hafalan Juz 30
                      </span>
                      <h3
                        style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                        className="text-2xl sm:text-4xl font-normal leading-[1.22] text-white"
                      >
                        Isi Waktu Luang,{" "}
                        <span className="italic text-emerald-200/85">
                          Hafalan Tetap Terjaga.
                        </span>
                      </h3>
                      <p className="text-xs sm:text-sm leading-[1.85] text-slate-300">
                        Selingan ringan yang tetap berpahala saat menunggu atau
                        beristirahat. Susun kata demi kata surat Juz 30 dalam
                        mode Menghafal maupun Murojaah, raih combo{" "}
                        <span className="italic text-amber-200">MasyaAllah!</span>{" "}
                        dan 3 bintang emas.
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-3 py-1 text-[11px] font-mono text-emerald-200">
                          <BookOpen className="h-3.5 w-3.5" />
                          <span>37 Surat Juz 30</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 border border-amber-400/30 px-3 py-1 text-[11px] font-mono text-amber-200">
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>Menghafal &amp; Murojaah</span>
                        </span>
                      </div>
                    </div>

                    {/* Kanan: Mini Mockup Papan Mushaf & 6 Ubin Juz 30 (Auto-Play) */}
                    <div className="lg:col-span-7 min-w-0 w-full">
                      <div className="w-full rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 sm:p-5 space-y-3 shadow-xl">
                        {/* HUD Atas Mini */}
                        <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                          <span className="text-emerald-200 font-semibold">
                            QS 114 · AN-NAS
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-0.5">
                              {[1, 2, 3].map((n) => (
                                <Star
                                  key={n}
                                  className="h-3 w-3 fill-amber-400 text-amber-400"
                                />
                              ))}
                            </span>
                            <span className="rounded-full bg-amber-400/20 border border-amber-400/40 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                              {demoStep === 2 ? "⚡ MasyaAllah! x5" : "Mode Murojaah"}
                            </span>
                          </div>
                        </div>

                        {/* Kartu Kertas Mushaf Mini */}
                        <div className="rounded-2xl border border-[#E7E0D0]/90 bg-[#FFFDF7] px-4 py-3.5 text-slate-900 shadow-inner space-y-2">
                          <div className="rounded-lg bg-gradient-to-r from-emerald-700 to-teal-600 py-1 text-center text-sm sm:text-base font-bold text-white" dir="rtl">
                            سورة الناس
                          </div>
                          <div
                            dir="rtl"
                            className="flex flex-wrap items-center justify-start gap-2 text-lg sm:text-xl font-bold leading-relaxed"
                          >
                            <span>قُلْ</span>
                            <span>أَعُوذُ</span>
                            <span>بِرَبِّ</span>
                            <motion.span
                              key={`slot-juz30-${demoStep}`}
                              initial={{ scale: 0.92 }}
                              animate={{ scale: 1 }}
                              className={`inline-flex items-center justify-center rounded-lg px-2.5 py-0.5 transition-colors ${demoStep >= 1
                                  ? "bg-emerald-100 text-emerald-900 ring-1 ring-emerald-400"
                                  : "bg-[#FEF08A] text-slate-900/20 ring-2 ring-amber-400"
                                }`}
                            >
                              ٱلنَّاسِ
                            </motion.span>
                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-emerald-600 text-xs text-emerald-700">
                              ١
                            </span>
                            <span className="text-slate-900/15">مَلِكِ</span>
                            <span className="text-slate-900/15">ٱلنَّاسِ</span>
                          </div>
                        </div>

                        {/* 6 Ubin Pilihan Kata (3x2) */}
                        <div className="grid grid-cols-3 gap-2" dir="rtl">
                          {[
                            { teks: "ٱلنَّاسِ", benar: true },
                            { teks: "ٱلْفَلَقِ", benar: false },
                            { teks: "صُدُورِ", benar: false },
                            { teks: "ٱلْخَنَّاسِ", benar: false },
                            { teks: "مَلِكِ", benar: false },
                            { teks: "إِلَٰهِ", benar: false },
                          ].map((u) => {
                            const disorot = u.benar && demoStep >= 1;
                            return (
                              <div
                                key={u.teks}
                                className={`flex h-10 sm:h-11 items-center justify-center rounded-xl border text-sm sm:text-base font-bold transition-all ${disorot
                                    ? "bg-emerald-500 border-emerald-300 border-b-[3px] border-b-emerald-700 text-white scale-[0.97]"
                                    : "bg-[#FEFCE8] border-amber-300 border-b-[3px] border-b-amber-400 text-slate-900"
                                  }`}
                              >
                                {u.teks}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================== *
         *  EPILOG — MULTI-LAYER CINEMATIC PARALLAX + FLOATING PNG LENTERA     *
         * ================================================================== */}
        <section
          id="mulai"
          ref={epilogRef}
          className="relative z-20 scroll-mt-16 min-h-[95dvh] w-full overflow-hidden flex items-center justify-center px-6 sm:px-10 pt-32 pb-24 bg-[#070b14]"
        >
          {/* LAYER 1: Foto Latar Penuh dengan Parallax Penuh 0→1 + Scale */}
          <motion.div
            aria-hidden="true"
            style={{ y: epilogBgY, scale: epilogBgScale }}
            className="pointer-events-none absolute -top-[25%] inset-x-0 h-[150%] will-change-transform"
          >
            <Image
              src="/landing/epilog-parallax.jpg"
              alt=""
              fill
              loading="lazy"
              sizes="100vw"
              className="object-cover object-center"
            />
          </motion.div>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070b14]/92 via-[#070b14]/45 to-[#070b14]/75"
          />

          {/* LAYER 2: Foreground Cutout PNG Lentera (Kecepatan Parallax Berbeda!) */}
          <motion.div
            style={{ y: lenteraY, rotate: lenteraRotate }}
            aria-hidden="true"
            className="pointer-events-none hidden md:block absolute right-[6%] lg:right-[10%] top-[16%] z-20 w-36 lg:w-48 drop-shadow-[0_30px_50px_rgba(0,0,0,0.65)] will-change-transform"
          >
            <Image
              src="/landing/obj-lentera-ilmu.png"
              alt=""
              width={421}
              height={560}
              className="h-auto w-full object-contain"
            />
          </motion.div>

          {/* LAYER 3: Kartu Kaca Frosted Minimalis & Lega */}
          <div className="relative z-10 w-full max-w-2xl rounded-[2.25rem] backdrop-blur-2xl bg-white/[0.1] border border-white/25 p-9 sm:p-16 text-center text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.3),0_32px_90px_rgba(0,0,0,0.65)] space-y-8">
            <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-blue-200">
              Siap Dipasang di HP (PWA)
            </p>

            <h2
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              className="text-3xl sm:text-5xl font-normal leading-[1.2] text-white"
            >
              Jadikan Setiap Majelis Ilmu Lebih Berbekas.
            </h2>

            <div className="pt-2 flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3">
              <Link
                href={tujuanUtama}
                className="group inline-flex min-h-[52px] w-full sm:w-auto items-center justify-center gap-2.5 rounded-full bg-white text-slate-950 hover:bg-blue-50 px-7 py-3 text-sm font-semibold transition-all"
              >
                <span>
                  {sudahLogin ? "Buka Ruang Ujian" : "Mulai Evaluasi Sekarang"}
                </span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Link>

              <a
                href="https://github.com/azulzulzul/arkanacbt"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[52px] w-full sm:w-auto items-center justify-center gap-2 rounded-full backdrop-blur-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 px-6 py-3 text-sm font-semibold text-emerald-100 transition-all"
              >
                <IkonGitHub className="h-4 w-4 text-emerald-300" />
                <span>Install Gratis (GitHub)</span>
                <ArrowUpRight className="h-3.5 w-3.5 opacity-80" />
              </a>

              {pengaturan.leaderboard_publik && (
                <Link
                  href="/leaderboard"
                  className="inline-flex min-h-[52px] w-full sm:w-auto items-center justify-center gap-2 rounded-full backdrop-blur-xl bg-white/10 hover:bg-white/20 border border-white/30 px-6 py-3 text-sm font-medium text-white transition-all"
                >
                  <Trophy className="h-4 w-4 text-orange-300" />
                  <span>Papan Peringkat</span>
                </Link>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Footer Minimalis */}
      <footer className="relative z-20 bg-[#070b14] border-t border-white/10 py-9 text-xs text-slate-400">
        <div className="mx-auto max-w-6xl px-6 sm:px-10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-4 text-center sm:text-left">
            <p>
              &copy; {new Date().getFullYear()} {pengaturan.nama_situs}. Evaluasi
              &amp; Muroja&apos;ah Kajian Terukur.
            </p>
            <KreditArkana varian="gelap" />
          </div>
          <div className="flex items-center gap-7">
            <a href="#peta-pemahaman" className="hover:text-white transition-colors">
              Peta Pemahaman
            </a>
            <a href="#jebakan-jiping" className="hover:text-white transition-colors">
              Jebakan Jiping
            </a>
            <a
              href="https://github.com/azulzulzul/arkanacbt"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors"
            >
              GitHub
            </a>
            <Link href={tujuanUtama} className="text-white font-semibold hover:underline">
              {sudahLogin ? "Dasbor" : "Masuk"}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
