"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeftRight,
  BookOpen,
  Trophy,
  Award,
  User,
  LogOut,
  GraduationCap,
  LayoutDashboard,
  ShieldCheck,
  ChevronRight,
  Sparkles,
  BookMarked,
  Megaphone,
} from "lucide-react";
import { buatKlienSupabaseBrowser } from "@/lib/supabase/client";
import type { PeranPengguna } from "@/types/database";
import SakelarTema from "./SakelarTema";
import TombolPushNotifikasi from "./TombolPushNotifikasi";
import BannerPushMelayang from "./BannerPushMelayang";
import TombolTanyaUstadzMelayang from "./TombolTanyaUstadzMelayang";
import TombolJuz30Melayang from "./juz30/TombolJuz30Melayang";
import KreditArkana from "./KreditArkana";
import PenjagaBackPwa from "./PenjagaBackPwa";
import RippleGrid from "./ui/RippleGrid";

interface AppShellPesertaProps {
  children: React.ReactNode;
  namaSitus: string;
  logoUrl?: string | null;
  namaPengguna?: string | null;
  peran: PeranPengguna;
  tanyaUstadzAktif?: boolean;
  minigameJuz30Aktif?: boolean;
}

function dapatkanInisial(nama?: string | null): string {
  if (!nama) return "AR";
  const kata = nama.trim().split(" ");
  if (kata.length >= 2) {
    return (kata[0][0] + kata[1][0]).toUpperCase();
  }
  return kata[0].slice(0, 2).toUpperCase();
}

export default function AppShellPeserta({
  children,
  namaSitus,
  logoUrl,
  namaPengguna,
  peran,
  tanyaUstadzAktif,
  minigameJuz30Aktif,
}: AppShellPesertaProps) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = buatKlienSupabaseBrowser();
  const [sedangKeluar, setSedangKeluar] = useState(false);
  const [tampilTooltipMateri, setTampilTooltipMateri] = useState(false);
  const [adalahModeGelap, setAdalahModeGelap] = useState(false);
  const [adminPillTerbuka, setAdminPillTerbuka] = useState(false);
  const timerTooltipRef = useRef<NodeJS.Timeout | null>(null);
  const adminPillRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!adminPillTerbuka) return;
    const tanganiKlikLuar = (e: MouseEvent | TouchEvent) => {
      if (
        adminPillRef.current &&
        !adminPillRef.current.contains(e.target as Node)
      ) {
        setAdminPillTerbuka(false);
      }
    };
    document.addEventListener("mousedown", tanganiKlikLuar);
    document.addEventListener("touchstart", tanganiKlikLuar);
    return () => {
      document.removeEventListener("mousedown", tanganiKlikLuar);
      document.removeEventListener("touchstart", tanganiKlikLuar);
    };
  }, [adminPillTerbuka]);

  useEffect(() => {
    const cekTema = () => {
      setAdalahModeGelap(document.documentElement.classList.contains("dark"));
    };
    cekTema();
    const observer = new MutationObserver(cekTema);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => observer.disconnect();
  }, []);

  function tanganiKlikMateri(e: React.MouseEvent) {
    e.preventDefault();
    if (timerTooltipRef.current) clearTimeout(timerTooltipRef.current);
    setTampilTooltipMateri(true);
    timerTooltipRef.current = setTimeout(() => {
      setTampilTooltipMateri(false);
    }, 2400);
  }

  async function tanganiKeluar() {
    setSedangKeluar(true);
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const inisial = dapatkanInisial(namaPengguna);
  const adalahStaf = peran === "admin" || peran === "editor_soal";

  // Menu Desktop Sidebar (Terfokus & Presisi)
  const navItemsDesktop = [
    {
      href: "/ujian",
      label: "Katalog & Riwayat Ulangan",
      sublabel: "Bank soal, pengerjaan & riwayat",
      ikon: BookOpen,
      aktif: pathname === "/ujian" || pathname.startsWith("/ujian/"),
    },
    {
      href: "/pengumuman",
      label: "Mading & Pengumuman",
      sublabel: "Info kajian & berita",
      ikon: Megaphone,
      aktif: pathname === "/pengumuman" || pathname.startsWith("/pengumuman/"),
    },
    {
      href: "/sertifikat",
      label: "Sertifikat Kelulusan",
      sublabel: "Koleksi & unduh kredensial",
      ikon: Award,
      aktif: pathname === "/sertifikat" || pathname.startsWith("/sertifikat/"),
    },
    {
      href: "/leaderboard",
      label: "Papan Peringkat",
      sublabel: "Capaian prestasi berkala",
      ikon: Trophy,
      aktif: pathname === "/leaderboard",
    },
    {
      href: "/profil",
      label: "Pengaturan Akun",
      sublabel: "Data profil & keamanan",
      ikon: User,
      aktif: pathname === "/profil" || pathname.startsWith("/profil/"),
    },
  ];

  return (
    <div className="min-h-dvh bg-[#f2f6fc] dark:bg-[#050914] text-slate-900 dark:text-slate-100 flex transition-colors duration-200 relative overflow-x-clip">
      {/* Lapisan RippleGrid + Ambient Mesh (Fixed ke viewport agar posisi grid & cahaya tidak bergeser saat tinggi konten tab berubah) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden z-0"
      >
        {/* RippleGrid Interaktif (Pengganti Dot & Grid Statis) */}
        <RippleGrid
          color={adalahModeGelap ? "#60a5fa" : "#2563eb"}
          variant="lines"
          cellSize={44}
          lineWidth={1}
          glow={0.55}
          rippleStrength={0.9}
          autoRipple="center"
          rippleInterval={3}
          fade={0.35}
          opacity={adalahModeGelap ? 0.55 : 0.42}
          lightMode={!adalahModeGelap}
          mouseInteraction={true}
          clickRipple={true}
        />

        {/* Mesh Pastel Lembut (Light Mode) */}
        <div className="dark:hidden absolute -top-24 left-1/5 h-[380px] w-[380px] rounded-full bg-sky-200/55 blur-[110px]" />
        <div className="dark:hidden absolute top-1/3 -right-16 h-[340px] w-[340px] rounded-full bg-blue-200/45 blur-[110px]" />
        <div className="dark:hidden absolute bottom-0 left-1/3 h-[320px] w-[320px] rounded-full bg-indigo-200/35 blur-[110px]" />

        {/* Ambient Glow (Dark Mode) — lebih hidup agar efek kaca terasa nyata */}
        <div className="hidden dark:block absolute -top-24 left-1/5 h-[420px] w-[420px] rounded-full bg-blue-500/25 blur-[120px]" />
        <div className="hidden dark:block absolute top-1/3 -right-16 h-[360px] w-[360px] rounded-full bg-cyan-500/15 blur-[120px]" />
        <div className="hidden dark:block absolute bottom-0 left-1/4 h-[380px] w-[380px] rounded-full bg-indigo-500/20 blur-[130px]" />
      </div>

      {/* ==================================================================== */}
      {/* 1. FIXED LEFT SIDEBAR (DESKTOP >= 1024px)                            */}
      {/* ==================================================================== */}
      <aside className="hidden lg:flex w-64 fixed inset-y-0 left-0 z-30 flex-col justify-between border-r border-slate-200/75 dark:border-white/[0.1] bg-white/65 dark:bg-[#090e1c]/45 backdrop-blur-md backdrop-saturate-150 shadow-sm">
        {/* Header Sidebar: Brand & Identitas */}
        <div className="p-5 border-b border-slate-100 dark:border-slate-800/80">
          <Link
            href="/ujian"
            prefetch={true}
            className="group flex items-center gap-3 transition-opacity hover:opacity-95"
          >
            <div
              className={`h-10 w-10 shrink-0 overflow-hidden rounded-2xl shadow-md shadow-blue-500/20 ring-1 transition-transform group-hover:scale-105 ${
                logoUrl?.trim()
                  ? "ring-slate-200/80 dark:ring-white/20 bg-white dark:bg-slate-900"
                  : "ring-white/20 bg-gradient-to-tr from-blue-700 to-indigo-600 p-1"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={logoUrl?.trim() || "/arkana.webp"}
                alt={namaSitus}
                className={`h-full w-full ${
                  logoUrl?.trim() ? "object-cover" : "object-contain"
                }`}
              />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-base font-black tracking-tight text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate">
                {namaSitus}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                Portal Peserta
              </span>
            </div>
          </Link>
        </div>

        {/* Navigasi Utama Sidebar */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5">
          <p className="px-3 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Menu Pembelajaran
          </p>

          {navItemsDesktop.map((item) => {
            const Ikon = item.ikon;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                className={`group flex items-center gap-3 px-3.5 py-3 rounded-2xl text-xs font-bold transition-all ${
                  item.aktif
                    ? "bg-blue-600 text-white shadow-md shadow-blue-600/25"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-xl transition-transform group-hover:scale-105 ${
                    item.aktif
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400"
                  }`}
                >
                  <Ikon className="h-4 w-4" />
                </div>
                <div className="flex flex-col min-w-0 flex-1">
                  <span className="truncate">{item.label}</span>
                  <span
                    className={`text-[10px] font-normal truncate ${
                      item.aktif
                        ? "text-blue-100"
                        : "text-slate-500 dark:text-slate-400"
                    }`}
                  >
                    {item.sublabel}
                  </span>
                </div>
              </Link>
            );
          })}

          {/* Pintasan Mini-Game Hafalan Juz 30 di Desktop Sidebar */}
          {minigameJuz30Aktif !== false && (
            <Link
              href="/hafalan"
              prefetch={true}
              className={`group flex items-center gap-3 px-3.5 py-3 rounded-2xl text-xs font-bold transition-all ${
                pathname === "/hafalan" || pathname.startsWith("/hafalan/")
                  ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/25"
                  : "text-slate-600 dark:text-slate-400 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/30 hover:text-emerald-800 dark:hover:text-emerald-300"
              }`}
            >
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-xl transition-transform group-hover:scale-105 ${
                  pathname === "/hafalan" || pathname.startsWith("/hafalan/")
                    ? "bg-white/20 text-white"
                    : "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400"
                }`}
              >
                <Sparkles className="h-4 w-4" />
              </div>
              <div className="flex flex-col min-w-0 flex-1">
                <span className="truncate">Hafalan Juz 30</span>
                <span
                  className={`text-[10px] font-normal truncate ${
                    pathname === "/hafalan" || pathname.startsWith("/hafalan/")
                      ? "text-emerald-100"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  Mini-game susun ayat
                </span>
              </div>
            </Link>
          )}

          {/* Menu Materi (Coming Soon dengan Tooltip) */}
          <div className="relative pt-1">
            {tampilTooltipMateri && (
              <div
                role="status"
                className="absolute -top-9 left-4 z-50 animate-bounce rounded-xl bg-slate-900/95 dark:bg-white/95 text-white dark:text-slate-900 px-3 py-1.5 text-[11px] font-black shadow-xl border border-slate-700/80 dark:border-slate-300/80 whitespace-nowrap pointer-events-none transition-all flex items-center gap-1.5"
              >
                <Sparkles className="h-3 w-3 text-blue-400 dark:text-blue-600 shrink-0" />
                <span>Fitur Segera Hadir!</span>
                <div className="absolute -bottom-1 left-4 w-2 h-2 bg-slate-900/95 dark:bg-white/95 rotate-45" />
              </div>
            )}
            <button
              type="button"
              onClick={tanganiKlikMateri}
              className="w-full group flex items-center justify-between px-3.5 py-3 rounded-2xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                  <BookMarked className="h-4 w-4" />
                </div>
                <div className="flex flex-col text-left min-w-0">
                  <span className="truncate">Materi Belajar</span>
                  <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400 truncate">
                    Modul & rangkuman
                  </span>
                </div>
              </div>
              <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800/80">
                Segera
              </span>
            </button>
          </div>

          {adalahStaf && (
            <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800/80">
              <p className="px-3 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Staf & Pengajar
              </p>
              <Link
                href="/admin"
                prefetch={true}
                className="group flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white transition-all"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 group-hover:scale-105 transition-transform">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <div className="flex flex-col min-w-0 flex-1">
                  <span className="truncate">Panel Administrator</span>
                  <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400 truncate">
                    Kelola ujian & peserta
                  </span>
                </div>
              </Link>
            </div>
          )}
        </div>

        {/* Footer Sidebar: Notifikasi, Tema, Profil & Keluar */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800/80 space-y-3">
          <TombolPushNotifikasi />
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Tampilan Layar
            </span>
            <SakelarTema ringkas />
          </div>

          <div className="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60">
            <Link
              href="/profil"
              prefetch={true}
              className="flex items-center gap-2.5 min-w-0 flex-1 group"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-xs font-black text-white shrink-0 group-hover:scale-105 transition-transform">
                {inisial}
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-bold text-slate-900 dark:text-white truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                  {namaPengguna || "Peserta"}
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 capitalize truncate">
                  {peran.replace("_", " ")}
                </span>
              </div>
            </Link>

            <button
              type="button"
              onClick={tanganiKeluar}
              disabled={sedangKeluar}
              className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-white dark:hover:bg-slate-700 transition-colors shrink-0 cursor-pointer"
              title="Keluar dari akun"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
          <KreditArkana rataTengah ukuran="xs" jarakAtas="sm" />
        </div>
      </aside>

      {/* ==================================================================== */}
      {/* 2. TOPBAR KHUSUS MOBILE (< 1024px) - GLASSMORPHISM                   */}
      {/* ==================================================================== */}
      <header className="lg:hidden fixed top-0 inset-x-0 z-30 h-14 border-b border-white/60 dark:border-white/[0.1] bg-white/50 dark:bg-slate-950/35 backdrop-blur-md backdrop-saturate-150 px-4 flex items-center justify-between shadow-[0_4px_20px_rgba(15,23,42,0.05)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.4)]">
        <Link href="/ujian" prefetch={true} className="flex items-center gap-2.5">
          <div
            className={`h-8 w-8 shrink-0 overflow-hidden rounded-xl shadow-sm ring-1 ${
              logoUrl?.trim()
                ? "ring-slate-200/80 dark:ring-white/20 bg-white dark:bg-slate-900"
                : "ring-white/20 bg-gradient-to-tr from-blue-700 to-indigo-600 p-1"
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={logoUrl?.trim() || "/arkana.webp"}
              alt={namaSitus}
              className={`h-full w-full ${
                logoUrl?.trim() ? "object-cover" : "object-contain"
              }`}
            />
          </div>
          <span className="text-sm font-black tracking-tight text-slate-900 dark:text-white truncate max-w-[160px]">
            {namaSitus}
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <TombolPushNotifikasi ringkas />
          <SakelarTema ringkas />
          <Link
            href="/profil"
            prefetch={true}
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-blue-500 transition-colors"
          >
            {inisial}
          </Link>
        </div>
      </header>

      {/* ==================================================================== */}
      {/* 3. KONTEN UTAMA APLIKASI                                             */}
      {/* ==================================================================== */}
      <div className="relative z-[1] flex-1 flex flex-col min-w-0 lg:pl-64 pt-14 lg:pt-0 pb-28 lg:pb-8">
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {children}
        </main>
        <footer className="lg:hidden pb-4 pt-1 text-center">
          <KreditArkana rataTengah ukuran="xs" />
        </footer>
      </div>

      <PenjagaBackPwa ruteRoot="/ujian" />
      <BannerPushMelayang />
      {/* ==================================================================== */}
      {/* 4. FIXED MOBILE BOTTOM NAVBAR (< 1024px) - GLASSMORPHISM             */}
      {/* ==================================================================== */}
      <nav
        aria-label="Navigasi Bawah Mobile"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-16 border-t border-white/60 dark:border-white/[0.12] bg-white/55 dark:bg-slate-950/35 backdrop-blur-md backdrop-saturate-150 px-2 shadow-[0_-8px_30px_rgba(0,0,0,0.08)] dark:shadow-[0_-8px_32px_rgba(0,0,0,0.5)]"
      >
        <div className="grid grid-cols-5 h-full items-center relative">
          {/* Slot 1: Materi Belajar (Coming Soon dengan Tooltip) */}
          <div className="relative flex flex-col items-center justify-center">
            {tampilTooltipMateri && (
              <div
                role="status"
                className="absolute -top-11 left-1 z-50 animate-bounce rounded-xl bg-slate-900/95 dark:bg-white/95 text-white dark:text-slate-900 px-3 py-1.5 text-[11px] font-black shadow-xl border border-slate-700/80 dark:border-slate-300/80 whitespace-nowrap pointer-events-none transition-all flex items-center gap-1.5"
              >
                <Sparkles className="h-3 w-3 text-blue-400 dark:text-blue-600 shrink-0" />
                <span>Fitur Segera Hadir!</span>
                <div className="absolute -bottom-1 left-7 w-2 h-2 bg-slate-900/95 dark:bg-white/95 rotate-45" />
              </div>
            )}
            <button
              type="button"
              onClick={tanganiKlikMateri}
              className="flex flex-col items-center justify-center gap-1 text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 active:scale-95 transition-all cursor-pointer w-full py-1"
              title="Materi Pembelajaran (Segera Hadir)"
            >
              <div className="relative">
                <BookMarked className="h-5 w-5" />
                <span className="absolute -top-0.5 -right-1 h-2 w-2 rounded-full bg-blue-500 ring-2 ring-white dark:ring-[#0d121f]" />
              </div>
              <span className="text-[10px] tracking-tight font-medium">Materi</span>
            </button>
          </div>

          {/* Slot 2: Papan Peringkat */}
          <Link
            href="/leaderboard"
            prefetch={true}
            className={`flex flex-col items-center justify-center gap-1 transition-colors ${
              pathname === "/leaderboard"
                ? "text-blue-600 dark:text-blue-400 font-bold"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Trophy className="h-5 w-5" />
            <span className="text-[10px] tracking-tight">Peringkat</span>
          </Link>

          {/* Slot 3: TENGAH & FLOATING ELEVATED BUTTON -> ULANGAN */}
          <div className="flex justify-center items-center -mt-6">
            <Link
              href="/ujian"
              prefetch={true}
              className="group flex flex-col items-center justify-center focus:outline-none"
              title="Katalog Ulangan"
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-700 via-blue-600 to-indigo-600 text-white shadow-xl shadow-blue-600/40 ring-4 ring-white dark:ring-[#090d16] transition-transform active:scale-95 group-hover:scale-105">
                <BookOpen className="h-7 w-7 stroke-[2.3]" />
              </div>
              <span className="text-[11px] font-black uppercase tracking-wider text-blue-600 dark:text-blue-400 mt-1">
                Ulangan
              </span>
            </Link>
          </div>

          {/* Slot 4: Sertifikat (Rute Mandiri Langsung) */}
          <Link
            href="/sertifikat"
            prefetch={true}
            className={`flex flex-col items-center justify-center gap-1 transition-colors ${
              pathname === "/sertifikat" || pathname.startsWith("/sertifikat/")
                ? "text-blue-600 dark:text-blue-400 font-bold"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Award className="h-5 w-5" />
            <span className="text-[10px] tracking-tight">Sertifikat</span>
          </Link>

          {/* Slot 5: Akun / Profil (Langsung Buka Pengaturan Akun) */}
          <Link
            href="/profil"
            prefetch={true}
            className={`flex flex-col items-center justify-center gap-1 transition-colors ${
              pathname === "/profil" || pathname.startsWith("/profil/")
                ? "text-blue-600 dark:text-blue-400 font-bold"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <User className="h-5 w-5" />
            <span className="text-[10px] tracking-tight">Akun</span>
          </Link>
        </div>
      </nav>

      {/* Kontainer Tumpukan FAB Bersama (Anti Tabrakan: Mini-Game Juz 30 + Tanya Ustadz / Switch-to-Admin) */}
      <div className="fixed right-4 bottom-20 lg:right-6 lg:bottom-6 z-40 flex flex-col items-end gap-2.5">
        {/* Slot Atas: Mini-Game Hafalan Juz 30 */}
        <TombolJuz30Melayang aktifDariServer={minigameJuz30Aktif} />

        {/* Slot Bawah (Peserta): Tanya Ustadz */}
        {!adalahStaf && (
          <TombolTanyaUstadzMelayang
            dalamWadah
            aktifAwal={tanyaUstadzAktif}
          />
        )}

        {/* Slot Bawah (Staf Mobile): Switch-to-Admin */}
        {adalahStaf && (
          <div ref={adminPillRef} className="lg:hidden">
            <motion.div
              animate={{ y: [0, -6, 0] }}
              transition={{ repeat: Infinity, duration: 2.8, ease: "easeInOut" }}
            >
              <motion.button
                type="button"
                layout
                onClick={() => {
                  if (!adminPillTerbuka) {
                    setAdminPillTerbuka(true);
                  } else {
                    setAdminPillTerbuka(false);
                    router.push("/admin");
                  }
                }}
                aria-label={
                  adminPillTerbuka
                    ? "Masuk ke Portal Admin"
                    : "Tampilkan tombol Portal Admin"
                }
                transition={{ type: "spring", stiffness: 420, damping: 30 }}
                className="flex h-12 items-center gap-2 rounded-full bg-gradient-to-tr from-blue-700 via-blue-600 to-indigo-600 px-3.5 text-white shadow-[0_12px_30px_-6px_rgba(37,99,235,0.65)] ring-2 ring-white/85 dark:ring-slate-900/90 backdrop-blur-md cursor-pointer active:scale-95"
              >
                <ArrowLeftRight className="h-5 w-5 shrink-0" />
                <AnimatePresence initial={false}>
                  {adminPillTerbuka && (
                    <motion.span
                      initial={{ opacity: 0, width: 0 }}
                      animate={{ opacity: 1, width: "auto" }}
                      exit={{ opacity: 0, width: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden whitespace-nowrap pr-1 text-xs font-bold tracking-wide"
                    >
                      Admin
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>
            </motion.div>
          </div>
        )}
      </div>
    </div>
  );
}
