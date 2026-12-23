"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUp, ChevronRight, Home, Share2 } from "lucide-react";
import SakelarTema from "./SakelarTema";
import TombolPushNotifikasi from "./TombolPushNotifikasi";
import ModalShareWeb from "./ModalShareWeb";
import type { InfoVersiRilis } from "./BannerUpdateVersi";

interface AdminTopbarProps {
  namaSitus: string;
  onBukaMobile?: () => void;
  infoVersi?: InfoVersiRilis | null;
  onBukaInfoVersi?: () => void;
}

export default function AdminTopbar({
  namaSitus,
  infoVersi,
  onBukaInfoVersi,
}: AdminTopbarProps) {
  const pathname = usePathname();
  const [modalShareWebTerbuka, setModalShareWebTerbuka] = useState(false);

  // Susun breadcrumb berdasarkan rute saat ini
  const dapatkanBreadcrumb = () => {
    const bagian: { label: string; href?: string }[] = [
      { label: "Dasbor", href: "/admin" },
    ];

    if (pathname === "/admin/materi" || pathname.startsWith("/admin/materi/")) {
      bagian.push({ label: "Kelas & Materi" });
    } else if (pathname === "/admin/ujian") {
      bagian.push({ label: "Ujian & Bank Soal" });
    } else if (pathname.includes("/admin/ujian/") && pathname.endsWith("/soal")) {
      bagian.push({ label: "Ujian", href: "/admin/ujian" });
      bagian.push({ label: "Kelola Soal" });
    } else if (pathname === "/admin/pesan") {
      bagian.push({ label: "Pesan Peserta" });
    } else if (pathname === "/admin/pengumuman") {
      bagian.push({ label: "Pengumuman & Mading" });
    } else if (pathname === "/admin/notifikasi") {
      bagian.push({ label: "Push Notifikasi" });
    } else if (pathname === "/admin/hasil") {
      bagian.push({ label: "Hasil & Percobaan" });
    } else if (pathname === "/admin/leaderboard") {
      bagian.push({ label: "Papan Peringkat" });
    } else if (pathname === "/admin/sertifikat") {
      bagian.push({ label: "Template Sertifikat" });
    } else if (pathname === "/admin/pengguna") {
      bagian.push({ label: "Pengguna & Peran" });
    } else if (pathname === "/admin/pengaturan") {
      bagian.push({ label: "Pengaturan Situs" });
    }

    return bagian;
  };

  const remahRoti = dapatkanBreadcrumb();

  return (
    <header className="sticky top-0 z-20 h-16 border-b border-slate-200/70 dark:border-white/[0.08] bg-white/60 dark:bg-slate-950/45 backdrop-blur-md backdrop-saturate-150 px-4 sm:px-6 lg:px-8 flex items-center justify-between transition-colors duration-200">
      {/* Sisi Kiri: Breadcrumbs */}
      <div className="flex items-center gap-3 min-w-0">
        {/* Breadcrumb Navigasi */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs">
          <Link
            href="/admin"
            className="flex items-center text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 transition-colors"
          >
            <Home className="h-3.5 w-3.5" />
          </Link>

          {remahRoti.map((item, idx) => {
            const terakhir = idx === remahRoti.length - 1;
            return (
              <div key={item.label} className="flex items-center gap-1.5">
                <ChevronRight className="h-3 w-3 text-slate-400 dark:text-slate-600 shrink-0" />
                {terakhir || !item.href ? (
                  <span className="font-semibold text-slate-900 dark:text-white truncate max-w-[140px] sm:max-w-none">
                    {item.label}
                  </span>
                ) : (
                  <Link
                    href={item.href}
                    className="text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 transition-colors truncate max-w-[100px] sm:max-w-none"
                  >
                    {item.label}
                  </Link>
                )}
              </div>
            );
          })}
        </nav>
      </div>

      {/* Sisi Kanan: Versi, Status Sistem & Sakelar Tema */}
      <div className="flex items-center gap-2 sm:gap-2.5">
        {infoVersi?.aktif &&
          (infoVersi.adaUpdate ? (
            <button
              type="button"
              onClick={onBukaInfoVersi}
              title={`Pembaruan tersedia: v${infoVersi.versiTerbaru}. Klik untuk lihat changelog & cara update`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-300/80 dark:border-blue-700/70 text-[11px] font-bold text-[#2563eb] dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors cursor-pointer"
            >
              <ArrowUp className="h-3 w-3 animate-bounce" />
              <span>
                v{infoVersi.versiSaatIni} → v{infoVersi.versiTerbaru}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onBukaInfoVersi}
              title="Lihat catatan rilis (Changelog)"
              className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-full bg-slate-100/80 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/60 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700/70 transition-colors cursor-pointer"
            >
              v{infoVersi.versiSaatIni}
            </button>
          ))}

        {/* Status Indikator */}
        <div className="hidden sm:inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800/50 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>Sistem Aktif</span>
        </div>

        {/* Bagikan Website Utama */}
        <button
          type="button"
          onClick={() => setModalShareWebTerbuka(true)}
          title="Bagikan tautan website utama"
          aria-label="Bagikan tautan website utama"
          className="inline-flex h-8 w-8 sm:h-auto sm:w-auto items-center justify-center gap-1.5 sm:px-2.5 sm:py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-800/60 text-xs font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors cursor-pointer"
        >
          <Share2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
          <span className="hidden sm:inline">Bagikan Web</span>
        </button>

        {/* Tombol Push Notifikasi & Sakelar Tema */}
        <TombolPushNotifikasi ringkas />
        <SakelarTema ringkas />
      </div>

      <ModalShareWeb
        terbuka={modalShareWebTerbuka}
        namaSitus={namaSitus}
        onTutup={() => setModalShareWebTerbuka(false)}
      />
    </header>
  );
}
