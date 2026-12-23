"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  LayoutDashboard,
  BookOpen,
  BookMarked,
  MessageSquareText,
  Bell,
  BarChart3,
  Trophy,
  Award,
  Users,
  Settings,
  LogOut,
  GraduationCap,
  X,
  ExternalLink,
  ShieldCheck,
  ArrowLeftRight,
  Megaphone,
} from "lucide-react";
import { buatKlienSupabaseBrowser } from "@/lib/supabase/client";
import KreditArkana from "@/components/KreditArkana";
import type { PeranPengguna } from "@/types/database";

interface AdminSidebarProps {
  namaSitus: string;
  namaPengguna: string | null;
  peran: PeranPengguna;
  email?: string | null;
  mobileTerbuka: boolean;
  onTutupMobile: () => void;
  onUbahPesanBelumDibaca?: (jumlah: number) => void;
}

export default function AdminSidebar({
  namaSitus,
  namaPengguna,
  peran,
  email,
  mobileTerbuka,
  onTutupMobile,
  onUbahPesanBelumDibaca,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = buatKlienSupabaseBrowser();
  const adalahAdmin = peran === "admin";
  const [pesanBelumDibaca, setPesanBelumDibaca] = useState(0);

  const muatJumlahPesanBelumDibaca = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/pesan?ringkasan=1", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = await res.json();
      const jumlahBaru = Number(json.belum_dibaca || 0);
      setPesanBelumDibaca((prev) => {
        if (jumlahBaru !== prev) {
          window.dispatchEvent(new CustomEvent("arkana:pesan-baru-masuk"));
        }
        return jumlahBaru;
      });
      onUbahPesanBelumDibaca?.(jumlahBaru);
    } catch {
      // Abaikan
    }
  }, [onUbahPesanBelumDibaca]);

  useEffect(() => {
    muatJumlahPesanBelumDibaca();

    const tanganiEvent = () => {
      muatJumlahPesanBelumDibaca();
    };
    const tanganiVisibility = () => {
      if (document.visibilityState === "visible") {
        muatJumlahPesanBelumDibaca();
      }
    };
    const tanganiSwMessage = (event: MessageEvent) => {
      if (event.data?.type === "ARKANA_PUSH_MASUK") {
        muatJumlahPesanBelumDibaca();
      }
    };

    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        muatJumlahPesanBelumDibaca();
      }
    }, 15000);

    window.addEventListener("arkana:pesan-diubah", tanganiEvent);
    window.addEventListener("focus", tanganiEvent);
    document.addEventListener("visibilitychange", tanganiVisibility);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("message", tanganiSwMessage);
    }

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("arkana:pesan-diubah", tanganiEvent);
      window.removeEventListener("focus", tanganiEvent);
      document.removeEventListener("visibilitychange", tanganiVisibility);
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("message", tanganiSwMessage);
      }
    };
  }, [muatJumlahPesanBelumDibaca]);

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

  const semuaMenu = [
    {
      href: "/admin",
      label: "Dasbor Utama",
      labelSingkat: "Dasbor",
      ikon: LayoutDashboard,
      tepat: true,
      tampil: true,
      grup: "Utama",
    },
    {
      href: "/admin/materi",
      label: "Kelas & Materi",
      labelSingkat: "Materi",
      ikon: BookMarked,
      tepat: false,
      tampil: true,
      grup: "Akademik",
    },
    {
      href: "/admin/ujian",
      label: "Ujian & Bank Soal",
      labelSingkat: "Ujian",
      ikon: BookOpen,
      tepat: false,
      tampil: true,
      grup: "Akademik",
    },
    {
      href: "/admin/hasil",
      label: "Hasil & Percobaan",
      labelSingkat: "Hasil",
      ikon: BarChart3,
      tepat: false,
      tampil: adalahAdmin,
      grup: "Akademik",
    },
    {
      href: "/admin/leaderboard",
      label: "Papan Peringkat",
      labelSingkat: "Peringkat",
      ikon: Trophy,
      tepat: false,
      tampil: adalahAdmin,
      grup: "Akademik",
    },
    {
      href: "/admin/sertifikat",
      label: "Template Sertifikat",
      labelSingkat: "Sertifikat",
      ikon: Award,
      tepat: false,
      tampil: adalahAdmin,
      grup: "Akademik",
    },
    {
      href: "/admin/pesan",
      label: "Masukan & Pertanyaan",
      labelSingkat: "Pesan",
      ikon: MessageSquareText,
      tepat: false,
      tampil: true,
      badge: pesanBelumDibaca > 0 ? pesanBelumDibaca : undefined,
      grup: "Komunikasi",
    },
    {
      href: "/admin/pengumuman",
      label: "Pengumuman & Mading",
      labelSingkat: "Pengumuman",
      ikon: Megaphone,
      tepat: false,
      tampil: adalahAdmin,
      grup: "Komunikasi",
    },
    {
      href: "/admin/notifikasi",
      label: "Push Notifikasi",
      labelSingkat: "Notifikasi",
      ikon: Bell,
      tepat: false,
      tampil: adalahAdmin,
      grup: "Komunikasi",
    },
    {
      href: "/admin/pengguna",
      label: "Pengguna & Peran",
      labelSingkat: "Pengguna",
      ikon: Users,
      tepat: false,
      tampil: adalahAdmin,
      grup: "Sistem",
    },
    {
      href: "/admin/pengaturan",
      label: "Pengaturan Situs",
      labelSingkat: "Pengaturan",
      ikon: Settings,
      tepat: false,
      tampil: adalahAdmin,
      grup: "Sistem",
    },
  ];

  const daftarMenu = semuaMenu.filter((m) => m.tampil);

  const renderKontenNav = (tutupSaatKlik: boolean) => (
    <div className="flex h-full flex-col justify-between overflow-y-auto p-4 select-none">
      <div className="space-y-6">
        {/* Logo & Identitas */}
        <div className="flex items-center justify-between px-2">
          <Link
            href="/admin"
            onClick={() => tutupSaatKlik && onTutupMobile()}
            className="group flex items-center gap-3 transition-opacity hover:opacity-90"
          >
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-2xl shadow-md shadow-blue-500/20 ring-1 ring-white/20 transition-transform duration-300 group-hover:scale-105 bg-gradient-to-tr from-blue-700 to-indigo-600 p-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/arkana.webp"
                alt="ArkanaCBT"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="truncate text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                ArkanaCBT
              </span>
              <div className="flex items-center gap-1">
                <ShieldCheck className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {adalahAdmin ? "Admin Panel" : "Editor Soal"}
                </span>
              </div>
            </div>
          </Link>

          {tutupSaatKlik && (
            <button
              type="button"
              onClick={onTutupMobile}
              aria-label="Tutup menu navigasi"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Menu Navigasi Modul */}
        <div className="space-y-1">
          <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Modul Manajemen
          </p>
          <nav className="space-y-1">
            {daftarMenu.map((item, idx) => {
              const aktif = item.tepat
                ? pathname === item.href
                : pathname === item.href || pathname.startsWith(item.href + "/");
              const Ikon = item.ikon;
              const grupSebelumnya = idx > 0 ? daftarMenu[idx - 1].grup : item.grup;
              const tampilkanHeaderGrup =
                idx > 0 && item.grup !== grupSebelumnya && item.grup !== "Utama";

              return (
                <div key={item.href}>
                  {tampilkanHeaderGrup && (
                    <div
                      role="separator"
                      className="my-2 mx-2 h-px bg-slate-200/80 dark:bg-white/[0.08]"
                    />
                  )}
                  <Link
                    href={item.href}
                    onClick={() => tutupSaatKlik && onTutupMobile()}
                    className={`group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-medium transition-all duration-200 ${
                      aktif
                        ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-600/25 font-semibold"
                        : "text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-white/[0.06] hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    <Ikon
                      className={`h-4 w-4 shrink-0 transition-colors duration-200 ${
                        aktif
                          ? "text-white"
                          : "text-slate-400 group-hover:text-slate-700 dark:text-slate-500 dark:group-hover:text-slate-300"
                      }`}
                    />
                    <span className="truncate flex-1">{item.label}</span>
                    {"badge" in item && item.badge ? (
                      <span className="ml-auto rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-black text-white shadow-xs tabular-nums">
                        {item.badge > 99 ? "99+" : item.badge}
                      </span>
                    ) : null}
                  </Link>
                </div>
              );
            })}
          </nav>
        </div>

        {/* Tautan Portal Peserta */}
        <div className="pt-2">
          <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Akses Cepat
          </p>
          <Link
            href="/ujian"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white transition-all duration-200"
          >
            <div className="flex items-center gap-3">
              <ExternalLink className="h-4 w-4 text-slate-400 dark:text-slate-500" />
              <span>Portal Peserta</span>
            </div>
            <span className="rounded-md bg-slate-200/70 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-400">
              Baru
            </span>
          </Link>
        </div>
      </div>

      {/* Profil Admin & Tombol Keluar di Bawah */}
      <div className="pt-4 border-t border-slate-200/70 dark:border-slate-800/80 space-y-3">
        <div className="flex items-center gap-3 px-2 py-1.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/50 dark:border-slate-700/50">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-xs font-bold text-white shadow-xs">
            {inisialPengguna}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
              {namaPengguna || "Pengguna"}
            </p>
            <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
              {email || (adalahAdmin ? "Administrator" : "Editor Soal")}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={tanganiKeluar}
          className="flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200/60 dark:border-rose-900/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Keluar dari Akun</span>
        </button>

        <KreditArkana rataTengah ukuran="xs" jarakAtas="xs" />
      </div>
    </div>
  );

  return (
    <>
      {/* 1. Permanent Desktop Sidebar */}
      <aside
        aria-label="Navigasi Utama Admin"
        className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 z-30 border-r border-slate-200/75 dark:border-white/[0.08] bg-white/65 dark:bg-[#090e1c]/55 backdrop-blur-md backdrop-saturate-150 shadow-sm"
      >
        {renderKontenNav(false)}
      </aside>

      {/* 2. Mobile Icon-Grid Floating Menu (Muncul di Atas Bottom Navbar, Navbar Tetap Terlihat) */}
      <AnimatePresence>
        {mobileTerbuka && (
          <>
            {/* Backdrop Gelap & Blur di Belakang Navbar (z-30 < z-40 navbar) */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-30 lg:hidden bg-slate-950/55 backdrop-blur-sm"
              onClick={onTutupMobile}
              aria-hidden="true"
            />

            {/* Floating Icon-Grid Card di Atas Navbar (bottom-20, z-50) */}
            <div className="pointer-events-none fixed inset-x-0 bottom-20 z-50 lg:hidden flex justify-center px-4">
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-label="Menu Navigasi Admin"
                initial={{ opacity: 0, scale: 0.9, y: 16 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 16 }}
                transition={{ type: "spring", stiffness: 380, damping: 28 }}
                className="pointer-events-auto origin-bottom w-full max-w-[360px] rounded-[2rem] bg-white/95 dark:bg-[#0f172a]/95 backdrop-blur-2xl border border-slate-200/80 dark:border-white/10 p-5 shadow-[0_24px_70px_-16px_rgba(15,23,42,0.5)]"
              >
              {/* Grid 4 Kolom Squircle Icon + 1 Kata Label */}
              <div className="grid grid-cols-4 gap-x-2.5 gap-y-4">
                {daftarMenu.map((item) => {
                  const aktif = item.tepat
                    ? pathname === item.href
                    : pathname === item.href ||
                      pathname.startsWith(item.href + "/");
                  const Ikon = item.ikon;

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onTutupMobile}
                      className="group flex flex-col items-center gap-1.5 focus:outline-none"
                    >
                      <span
                        className={`relative flex h-14 w-14 items-center justify-center rounded-2xl transition-all duration-200 active:scale-95 ${
                          aktif
                            ? "bg-gradient-to-tr from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-600/30"
                            : "bg-slate-100/95 dark:bg-white/[0.08] text-slate-800 dark:text-slate-100 group-hover:bg-slate-200/80 dark:group-hover:bg-white/[0.14]"
                        }`}
                      >
                        <Ikon className="h-6 w-6" strokeWidth={1.8} />
                        {"badge" in item && item.badge ? (
                          <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-black text-white ring-2 ring-white dark:ring-[#0f172a]">
                            {item.badge > 99 ? "99+" : item.badge}
                          </span>
                        ) : null}
                      </span>
                      <span
                        className={`text-[11px] leading-tight text-center tracking-tight ${
                          aktif
                            ? "font-bold text-blue-600 dark:text-blue-400"
                            : "font-medium text-slate-700 dark:text-slate-300"
                        }`}
                      >
                        {item.labelSingkat}
                      </span>
                    </Link>
                  );
                })}

                {/* Portal Peserta (Icon Swap) */}
                <Link
                  href="/ujian"
                  onClick={onTutupMobile}
                  className="group flex flex-col items-center gap-1.5 focus:outline-none"
                >
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100/95 dark:bg-white/[0.08] text-slate-800 dark:text-slate-100 group-hover:bg-slate-200/80 dark:group-hover:bg-white/[0.14] transition-all duration-200 active:scale-95">
                    <ArrowLeftRight className="h-6 w-6" strokeWidth={1.8} />
                  </span>
                  <span className="text-[11px] font-medium leading-tight text-center tracking-tight text-slate-700 dark:text-slate-300">
                    Peserta
                  </span>
                </Link>

                {/* Keluar / Logout */}
                <button
                  type="button"
                  onClick={() => {
                    onTutupMobile();
                    tanganiKeluar();
                  }}
                  className="group flex flex-col items-center gap-1.5 focus:outline-none cursor-pointer"
                >
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 group-hover:bg-rose-100 dark:group-hover:bg-rose-500/25 transition-all duration-200 active:scale-95">
                    <LogOut className="h-6 w-6" strokeWidth={1.8} />
                  </span>
                  <span className="text-[11px] font-medium leading-tight text-center tracking-tight text-rose-600 dark:text-rose-400">
                    Keluar
                  </span>
                </button>
              </div>
              </motion.div>
            </div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
