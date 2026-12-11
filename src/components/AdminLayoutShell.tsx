"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, BookOpen, BarChart3, Settings, Menu } from "lucide-react";
import AdminSidebar from "./AdminSidebar";
import AdminTopbar from "./AdminTopbar";
import BannerMigrasiAdmin from "./BannerMigrasiAdmin";
import BannerUpdateVersi, { type InfoVersiRilis } from "./BannerUpdateVersi";
import ModalAktivasiGoogleAdmin from "./ModalAktivasiGoogleAdmin";
import RippleGrid from "./ui/RippleGrid";
import PenjagaBackPwa from "./PenjagaBackPwa";
import type { PeranPengguna } from "@/types/database";

interface AdminLayoutShellProps {
  namaSitus: string;
  namaPengguna: string | null;
  peran: PeranPengguna;
  email?: string | null;
  googleAktif?: boolean;
  children: React.ReactNode;
}

export default function AdminLayoutShell({
  namaSitus,
  namaPengguna,
  peran,
  email,
  googleAktif = true,
  children,
}: AdminLayoutShellProps) {
  const pathname = usePathname();
  const [mobileTerbuka, setMobileTerbuka] = useState(false);
  const [adalahModeGelap, setAdalahModeGelap] = useState(false);
  const [modalGoogleTerbuka, setModalGoogleTerbuka] = useState(false);
  const [infoVersi, setInfoVersi] = useState<InfoVersiRilis | null>(null);
  const [modalVersiTerbuka, setModalVersiTerbuka] = useState(false);
  const [pesanBelumDibaca, setPesanBelumDibaca] = useState(0);
  const adalahAdmin = peran === "admin";

  useEffect(() => {
    if (!adalahAdmin) return;
    let aktif = true;
    fetch("/api/admin/versi", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: InfoVersiRilis | null) => {
        if (aktif && data) {
          setInfoVersi(data);
        }
      })
      .catch(() => {});
    return () => {
      aktif = false;
    };
  }, [adalahAdmin]);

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

  return (
    <div className="min-h-dvh bg-[#f2f6fc] dark:bg-[#050914] text-slate-900 dark:text-slate-100 transition-colors duration-200 relative overflow-x-clip">
      <PenjagaBackPwa ruteRoot="/admin" />
      {/* Lapisan RippleGrid + Ambient Mesh (Fixed ke viewport agar konsisten di Light & Dark Mode) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden z-0"
      >
        <RippleGrid
          color={adalahModeGelap ? "#60a5fa" : "#2563eb"}
          variant="lines"
          cellSize={44}
          lineWidth={1}
          glow={0.5}
          rippleStrength={0.8}
          autoRipple="center"
          rippleInterval={3.2}
          fade={0.35}
          opacity={adalahModeGelap ? 0.48 : 0.35}
          lightMode={!adalahModeGelap}
          mouseInteraction={true}
          clickRipple={true}
        />

        {/* Mesh Pastel Lembut (Light Mode) */}
        <div className="dark:hidden absolute -top-24 left-1/5 h-[380px] w-[380px] rounded-full bg-sky-200/50 blur-[110px]" />
        <div className="dark:hidden absolute top-1/3 -right-16 h-[340px] w-[340px] rounded-full bg-blue-200/40 blur-[110px]" />

        {/* Ambient Glow (Dark Mode) */}
        <div className="hidden dark:block absolute -top-24 left-1/5 h-[420px] w-[420px] rounded-full bg-blue-500/20 blur-[120px]" />
        <div className="hidden dark:block absolute top-1/3 -right-16 h-[360px] w-[360px] rounded-full bg-cyan-500/12 blur-[120px]" />
        <div className="hidden dark:block absolute bottom-0 left-1/4 h-[380px] w-[380px] rounded-full bg-indigo-500/18 blur-[130px]" />
      </div>

      {/* Sidebar Navigasi Admin */}
      <AdminSidebar
        namaSitus={namaSitus}
        namaPengguna={namaPengguna}
        peran={peran}
        email={email}
        mobileTerbuka={mobileTerbuka}
        onTutupMobile={() => setMobileTerbuka(false)}
        onUbahPesanBelumDibaca={setPesanBelumDibaca}
      />

      {/* Area Konten Utama */}
      <div className="relative z-[1] lg:pl-64 flex flex-col min-h-dvh min-w-0 transition-all duration-200">
        <AdminTopbar
          namaSitus={namaSitus}
          onBukaMobile={() => setMobileTerbuka(true)}
          infoVersi={adalahAdmin ? infoVersi : null}
          onBukaInfoVersi={() => setModalVersiTerbuka(true)}
        />
        <main className="flex-1 w-full max-w-7xl mx-auto p-3.5 sm:p-6 lg:p-8 pb-24 lg:pb-8 min-w-0">
          {adalahAdmin && (
            <ModalAktivasiGoogleAdmin
              googleAktifAwal={googleAktif}
              onTerbukaChange={setModalGoogleTerbuka}
            />
          )}
          {adalahAdmin && (
            <BannerUpdateVersi
              info={infoVersi}
              tampilkanBanner={!modalGoogleTerbuka}
              modalTerbuka={modalVersiTerbuka}
              onUbahModal={setModalVersiTerbuka}
            />
          )}
          {adalahAdmin && !modalGoogleTerbuka && <BannerMigrasiAdmin />}
          {children}
        </main>
      </div>

      {/* Bottom Navbar Khusus Mobile Admin (< 1024px) */}
      <nav
        aria-label="Navigasi Bawah Admin Mobile"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-16 border-t border-white/60 dark:border-white/[0.12] bg-white/70 dark:bg-slate-950/60 backdrop-blur-md backdrop-saturate-150 px-2 shadow-[0_-8px_30px_rgba(0,0,0,0.08)] dark:shadow-[0_-8px_32px_rgba(0,0,0,0.5)]"
      >
        <div
          className={`grid h-full items-center ${
            adalahAdmin ? "grid-cols-5" : "grid-cols-3"
          }`}
        >
          <Link
            href="/admin"
            className={`flex flex-col items-center justify-center gap-1 py-1 transition-colors ${
              pathname === "/admin"
                ? "text-blue-600 dark:text-blue-400 font-bold"
                : "text-slate-500 dark:text-slate-400 font-medium"
            }`}
          >
            <LayoutDashboard className="h-5 w-5" />
            <span className="text-[10px] tracking-tight">Dasbor</span>
          </Link>

          <Link
            href="/admin/ujian"
            className={`flex flex-col items-center justify-center gap-1 py-1 transition-colors ${
              pathname.startsWith("/admin/ujian")
                ? "text-blue-600 dark:text-blue-400 font-bold"
                : "text-slate-500 dark:text-slate-400 font-medium"
            }`}
          >
            <BookOpen className="h-5 w-5" />
            <span className="text-[10px] tracking-tight">Ujian</span>
          </Link>

          {adalahAdmin && (
            <Link
              href="/admin/hasil"
              className={`flex flex-col items-center justify-center gap-1 py-1 transition-colors ${
                pathname.startsWith("/admin/hasil")
                  ? "text-blue-600 dark:text-blue-400 font-bold"
                  : "text-slate-500 dark:text-slate-400 font-medium"
              }`}
            >
              <BarChart3 className="h-5 w-5" />
              <span className="text-[10px] tracking-tight">Hasil</span>
            </Link>
          )}

          {adalahAdmin && (
            <Link
              href="/admin/pengaturan"
              className={`flex flex-col items-center justify-center gap-1 py-1 transition-colors ${
                pathname.startsWith("/admin/pengaturan")
                  ? "text-blue-600 dark:text-blue-400 font-bold"
                  : "text-slate-500 dark:text-slate-400 font-medium"
              }`}
            >
              <Settings className="h-5 w-5" />
              <span className="text-[10px] tracking-tight">Atur</span>
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileTerbuka((v) => !v)}
            aria-expanded={mobileTerbuka}
            className={`flex flex-col items-center justify-center gap-1 py-1 font-medium cursor-pointer transition-colors ${
              mobileTerbuka
                ? "text-blue-600 dark:text-blue-400 font-bold"
                : "text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400"
            }`}
          >
            <span className="relative inline-flex">
              <Menu className="h-5 w-5" />
              {pesanBelumDibaca > 0 && !mobileTerbuka && (
                <span
                  aria-label="Ada pesan belum dibaca"
                  className="absolute -top-0.5 -right-1 h-2.5 w-2.5 rounded-full bg-rose-600 ring-2 ring-white dark:ring-slate-950"
                />
              )}
            </span>
            <span className="text-[10px] tracking-tight">Menu</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
