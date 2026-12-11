"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Megaphone,
  Pin,
} from "lucide-react";
import {
  INFO_KATEGORI_PENGUMUMAN,
  formatTanggalWib,
  hitungLabelCountdownKegiatan,
} from "@/lib/pengumuman-ui";
import type { Pengumuman } from "@/types/database";

interface SlideshowPengumumanProps {
  daftarAktif: Pengumuman[];
  totalSemuaAktif: number;
}

export default function SlideshowPengumuman({
  daftarAktif,
  totalSemuaAktif,
}: SlideshowPengumumanProps) {
  const slideItems = daftarAktif.slice(0, 5);
  const [indeks, setIndeks] = useState(0);
  const [jedaAuto, setJedaAuto] = useState(false);
  const sentuhAwalX = useRef<number | null>(null);

  const jumlah = slideItems.length;

  useEffect(() => {
    if (jumlah <= 1 || jedaAuto) return;
    const timer = window.setInterval(() => {
      setIndeks((prev) => (prev + 1) % jumlah);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [jumlah, jedaAuto]);

  if (jumlah === 0) return null;

  const aktifIndeks = indeks >= jumlah ? 0 : indeks;
  const item = slideItems[aktifIndeks];
  const infoKat =
    INFO_KATEGORI_PENGUMUMAN[item.kategori] ||
    INFO_KATEGORI_PENGUMUMAN.himbauan;
  const countdown =
    item.tipe === "kegiatan"
      ? hitungLabelCountdownKegiatan(item.waktu_kegiatan)
      : null;

  const geser = (arah: -1 | 1) => {
    setIndeks((prev) => (prev + arah + jumlah) % jumlah);
  };

  return (
    <section
      aria-label="Pengumuman dan Jadwal Kegiatan"
      onMouseEnter={() => setJedaAuto(true)}
      onMouseLeave={() => setJedaAuto(false)}
      onTouchStart={(e) => {
        setJedaAuto(true);
        sentuhAwalX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        const awal = sentuhAwalX.current;
        const akhir = e.changedTouches[0]?.clientX ?? null;
        sentuhAwalX.current = null;
        if (awal !== null && akhir !== null && jumlah > 1) {
          const selisih = akhir - awal;
          if (selisih > 42) geser(-1);
          else if (selisih < -42) geser(1);
        }
        window.setTimeout(() => setJedaAuto(false), 3000);
      }}
      className="relative mt-2 sm:mt-3 glass-card rounded-2xl p-3 sm:p-4 shadow-sm border border-slate-200/80 dark:border-white/[0.1]"
    >
      {/* Ikon 3D Megaphone Mengambang di Kanan Atas Card */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/megaphone-pengumuman.webp"
        alt=""
        aria-hidden="true"
        className="pointer-events-none select-none absolute -top-4 -right-1 sm:-top-5 sm:right-0 z-10 h-[68px] w-[68px] sm:h-20 sm:w-20 object-contain drop-shadow-[0_6px_12px_rgba(15,23,42,0.22)]"
      />
      <div className="flex items-start gap-3 sm:gap-4">
        {/* Thumbnail Kiri 1:1 (Anti-Crop) */}
        <Link
          href={`/pengumuman/${item.id}`}
          prefetch={true}
          className={`h-[74px] w-[74px] sm:h-[92px] sm:w-[92px] shrink-0 overflow-hidden rounded-xl border flex items-center justify-center transition-transform hover:scale-[1.03] ${
            item.gambar_url
              ? "border-slate-200/80 dark:border-slate-700/80 bg-slate-100 dark:bg-slate-800"
              : infoKat.kelasIkon
          }`}
        >
          {item.gambar_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.gambar_url}
              alt={item.judul}
              className="h-full w-full object-cover"
            />
          ) : item.tipe === "kegiatan" ? (
            <Calendar className="h-7 w-7 sm:h-8 sm:w-8" />
          ) : (
            <Megaphone className="h-7 w-7 sm:h-8 sm:w-8" />
          )}
        </Link>

        {/* Info Kanan */}
        <div className="min-w-0 flex-1 flex flex-col justify-between gap-1.5">
          {/* Baris Atas: Badge Kategori + Countdown + Navigasi */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <span
                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${infoKat.kelasBadge}`}
              >
                {infoKat.label}
              </span>
              {item.disematkan && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/60 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                  <Pin className="h-2.5 w-2.5" />
                  Pin
                </span>
              )}
              {countdown ? (
                <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold text-emerald-700 dark:text-emerald-400 truncate">
                  <Calendar className="h-3 w-3 shrink-0" />
                  {countdown}
                </span>
              ) : (
                <span className="text-[10px] sm:text-[11px] text-slate-400 dark:text-slate-500">
                  {formatTanggalWib(item.mulai_tayang)}
                </span>
              )}
            </div>

            {jumlah > 1 && (
              <div className="flex items-center gap-1 shrink-0 pr-14 sm:pr-16">
                <button
                  type="button"
                  onClick={() => geser(-1)}
                  aria-label="Pengumuman sebelumnya"
                  className="flex h-6 w-6 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:border-blue-400 cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => geser(1)}
                  aria-label="Pengumuman berikutnya"
                  className="flex h-6 w-6 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:border-blue-400 cursor-pointer"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Judul & Ringkasan */}
          <Link
            href={`/pengumuman/${item.id}`}
            prefetch={true}
            className="group block min-w-0"
          >
            <h2 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-1">
              {item.judul}
            </h2>
            <p className="mt-0.5 text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 line-clamp-1 sm:line-clamp-2">
              {item.isi_ringkas}
            </p>
          </Link>

          {/* Baris Bawah: Dots + Baca + Semua Info */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-2">
              <Link
                href={`/pengumuman/${item.id}`}
                prefetch={true}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline"
              >
                <span>Lihat Detail</span>
                <ArrowRight className="h-3 w-3" />
              </Link>

              {jumlah > 1 && (
                <div className="hidden sm:flex items-center gap-1 pl-1">
                  {slideItems.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setIndeks(idx)}
                      aria-label={`Slide ${idx + 1}`}
                      className={`h-1.5 rounded-full transition-all cursor-pointer ${
                        idx === aktifIndeks
                          ? "w-4 bg-blue-600 dark:bg-blue-400"
                          : "w-1.5 bg-slate-300 dark:bg-slate-700"
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>

            <Link
              href="/pengumuman"
              prefetch={true}
              className="text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 whitespace-nowrap"
            >
              Semua Info ({totalSemuaAktif}) →
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
