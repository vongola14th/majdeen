"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Menu,
  X,
  LogOut,
  User,
  GraduationCap,
  BookOpen,
  History,
  Trophy,
  Award,
  Users,
  Settings,
  BarChart3,
  LayoutDashboard,
} from "lucide-react";
import { buatKlienSupabaseBrowser } from "@/lib/supabase/client";
import type { PeranPengguna } from "@/types/database";
import SakelarTema from "./SakelarTema";

interface NavbarAplikasiProps {
  namaSitus: string;
  namaPengguna: string | null;
  peran: PeranPengguna;
}

export default function NavbarAplikasi({
  namaSitus,
  namaPengguna,
  peran,
}: NavbarAplikasiProps) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = buatKlienSupabaseBrowser();
  const [menuTerbuka, setMenuTerbuka] = useState(false);

  const menuPeserta = [
    { href: "/ujian", label: "Daftar Ujian", ikon: BookOpen },
    { href: "/profil", label: "Area Member", ikon: User },
    { href: "/leaderboard", label: "Papan Peringkat", ikon: Trophy },
  ];

  const menuEditor = [
    { href: "/admin", label: "Dasbor", ikon: LayoutDashboard },
    { href: "/admin/ujian", label: "Ujian & Soal", ikon: BookOpen },
    { href: "/profil", label: "Profil", ikon: User },
  ];

  const menuAdmin = [
    { href: "/admin", label: "Dasbor", ikon: LayoutDashboard },
    { href: "/admin/ujian", label: "Ujian", ikon: BookOpen },
    { href: "/admin/hasil", label: "Hasil", ikon: BarChart3 },
    { href: "/admin/leaderboard", label: "Peringkat", ikon: Trophy },
    { href: "/admin/sertifikat", label: "Sertifikat", ikon: Award },
    { href: "/admin/pengguna", label: "Pengguna", ikon: Users },
    { href: "/admin/pengaturan", label: "Pengaturan", ikon: Settings },
  ];

  const daftarMenu =
    peran === "admin"
      ? menuAdmin
      : peran === "editor_soal"
      ? menuEditor
      : menuPeserta;

  async function tanganiKeluar() {
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  const inisialPengguna =
    (namaPengguna || "A")
      .trim()
      .split(" ")
      .map((s) => s[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "A";

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#0f172a]/95 backdrop-blur-md text-white shadow-md shadow-slate-950/20">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-2.5 sm:px-6">
        {/* Brand Logo & Name */}
        <Link
          href={peran === "peserta" ? "/ujian" : "/admin"}
          className="group flex items-center gap-2.5 transition-opacity hover:opacity-95"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-700 to-blue-500 text-white shadow-md shadow-blue-500/25 ring-1 ring-white/20 transition-transform group-hover:scale-105">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div className="flex flex-col">
            <span className="text-base font-extrabold tracking-tight text-white group-hover:text-blue-300 transition-colors">
              {namaSitus}
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 -mt-0.5">
              {peran === "admin"
                ? "Portal Admin"
                : peran === "editor_soal"
                ? "Editor Soal"
                : "Portal Peserta"}
            </span>
          </div>
        </Link>

        {/* Navigasi Desktop */}
        <nav className="hidden items-center gap-1 lg:flex">
          {daftarMenu.map((item) => {
            const aktif =
              pathname === item.href ||
              (item.href !== "/admin" &&
                item.href !== "/ujian" &&
                pathname.startsWith(item.href));
            const Ikon = item.ikon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
                  aktif
                    ? "bg-blue-600 text-white shadow-sm shadow-blue-600/30"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                <Ikon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Profil Singkat & Tombol Keluar (Desktop) */}
        <div className="hidden items-center gap-3 lg:flex">
          <SakelarTema ringkas />

          <div className="flex items-center gap-2 pl-2 border-l border-slate-800">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-800 text-xs font-bold text-blue-300 border border-slate-700">
              {inisialPengguna}
            </div>
            <div className="flex flex-col text-left">
              <span className="max-w-[120px] truncate text-xs font-bold text-white">
                {namaPengguna || "Pengguna"}
              </span>
              <span className="text-[10px] text-slate-400 capitalize">
                {peran.replace("_", " ")}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={tanganiKeluar}
            title="Keluar dari akun"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-slate-300 border border-slate-700/80 hover:bg-rose-500/10 hover:text-rose-300 hover:border-rose-500/30 transition-all cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Keluar</span>
          </button>
        </div>

        {/* Tombol Hamburger Menu HP */}
        <button
          type="button"
          onClick={() => setMenuTerbuka(!menuTerbuka)}
          aria-label={menuTerbuka ? "Tutup menu navigasi" : "Buka menu navigasi"}
          className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-700 transition-colors lg:hidden cursor-pointer"
        >
          {menuTerbuka ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Laci Menu HP */}
      {menuTerbuka && (
        <div className="border-t border-slate-800 bg-[#0f172a] px-4 py-4 lg:hidden space-y-3">
          {/* Card Info User HP & Tema */}
          <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-800/80 p-3 border border-slate-700/80">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 text-sm font-bold text-white shadow-md shadow-blue-600/30 shrink-0">
                {inisialPengguna}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-white">
                  {namaPengguna || "Pengguna"}
                </p>
                <p className="text-xs text-slate-400 capitalize">
                  Peran: {peran.replace("_", " ")}
                </p>
              </div>
            </div>
            <SakelarTema ringkas />
          </div>

          {/* Navigasi HP */}
          <nav className="flex flex-col gap-1.5 pt-1">
            {daftarMenu.map((item) => {
              const aktif = pathname === item.href;
              const Ikon = item.ikon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuTerbuka(false)}
                  className={`flex min-h-[48px] items-center gap-3 rounded-xl px-3.5 text-sm font-semibold transition-all ${
                    aktif
                      ? "bg-blue-600 text-white shadow-md shadow-blue-600/30"
                      : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
                  }`}
                >
                  <Ikon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}

            <button
              type="button"
              onClick={tanganiKeluar}
              className="flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3.5 text-sm font-semibold text-rose-300 hover:bg-rose-500/10 hover:text-rose-200 transition-all mt-2 pt-2 border-t border-slate-800 cursor-pointer"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span>Keluar dari Akun</span>
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
