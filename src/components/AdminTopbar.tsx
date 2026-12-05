"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Home } from "lucide-react";
import SakelarTema from "./SakelarTema";

interface AdminTopbarProps {
  namaSitus: string;
  onBukaMobile?: () => void;
}

export default function AdminTopbar({}: AdminTopbarProps) {
  const pathname = usePathname();

  // Susun breadcrumb berdasarkan rute saat ini
  const dapatkanBreadcrumb = () => {
    const bagian: { label: string; href?: string }[] = [
      { label: "Dasbor", href: "/admin" },
    ];

    if (pathname === "/admin/ujian") {
      bagian.push({ label: "Ujian & Bank Soal" });
    } else if (pathname.includes("/admin/ujian/") && pathname.endsWith("/soal")) {
      bagian.push({ label: "Ujian", href: "/admin/ujian" });
      bagian.push({ label: "Kelola Soal" });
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

      {/* Sisi Kanan: Status Sistem & Sakelar Tema */}
      <div className="flex items-center gap-3">
        {/* Status Indikator */}
        <div className="hidden sm:inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800/50 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>Sistem Aktif</span>
        </div>

        {/* Sakelar Tema */}
        <SakelarTema ringkas />
      </div>
    </header>
  );
}
