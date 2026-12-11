"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  Check,
  ExternalLink,
  MapPin,
  Share2,
} from "lucide-react";
import {
  INFO_KATEGORI_PENGUMUMAN,
  formatTanggalWib,
  hitungLabelCountdownKegiatan,
} from "@/lib/pengumuman-ui";
import type { Pengumuman } from "@/types/database";

export default function DetailPengumumanClient({
  item,
}: {
  item: Pengumuman;
}) {
  const [tersalin, setTersalin] = useState(false);

  const infoKat =
    INFO_KATEGORI_PENGUMUMAN[item.kategori] ||
    INFO_KATEGORI_PENGUMUMAN.himbauan;
  const countdown =
    item.tipe === "kegiatan"
      ? hitungLabelCountdownKegiatan(item.waktu_kegiatan)
      : null;

  const salinTautan = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setTersalin(true);
      window.setTimeout(() => setTersalin(false), 2500);
    } catch {
      // Abaikan jika clipboard tidak tersedia
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Bar Navigasi Atas */}
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/pengumuman"
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 px-3.5 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-blue-400"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Semua Pengumuman</span>
        </Link>

        <button
          type="button"
          onClick={salinTautan}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 px-3.5 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-blue-400 cursor-pointer"
        >
          {tersalin ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-600" />
              <span className="text-emerald-600">Tautan Disalin</span>
            </>
          ) : (
            <>
              <Share2 className="h-3.5 w-3.5" />
              <span>Bagikan</span>
            </>
          )}
        </button>
      </div>

      {/* Kartu Konten Utama */}
      <article className="glass-card rounded-3xl overflow-hidden shadow-sm border border-slate-200/80 dark:border-white/[0.1]">
        {/* Poster Ukuran Penuh Anti-Crop */}
        {item.gambar_url && (
          <div className="bg-slate-950/5 dark:bg-black/30 p-3 sm:p-5 border-b border-slate-200/70 dark:border-slate-800">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.gambar_url}
              alt={item.judul}
              className="w-full max-h-[65vh] object-contain mx-auto rounded-2xl"
            />
            <div className="mt-2 text-center">
              <a
                href={item.gambar_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                <span>Buka Poster Ukuran Penuh</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        )}

        <div className="p-5 sm:p-8 space-y-5">
          {/* Badge Kategori & Tanggal */}
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold ${infoKat.kelasBadge}`}
            >
              {infoKat.label}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Diterbitkan {formatTanggalWib(item.mulai_tayang)}
            </span>
          </div>

          <h1 className="text-xl sm:text-3xl font-black text-slate-900 dark:text-white leading-tight">
            {item.judul}
          </h1>

          {/* Kartu Jadwal Kegiatan */}
          {item.tipe === "kegiatan" && item.waktu_kegiatan && (
            <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-bold text-emerald-800 dark:text-emerald-300">
                  <Calendar className="h-4 w-4 shrink-0" />
                  <span>{formatTanggalWib(item.waktu_kegiatan, true)} WIB</span>
                </div>
                {item.lokasi_kegiatan && (
                  <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <span>{item.lokasi_kegiatan}</span>
                  </div>
                )}
              </div>
              {countdown && (
                <span className="inline-flex items-center rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-black text-white self-start sm:self-center">
                  {countdown}
                </span>
              )}
            </div>
          )}

          {/* Isi WYSIWYG (Sudah Disanitasi Server) */}
          <div
            dir="auto"
            className="prose prose-sm sm:prose-base dark:prose-invert max-w-none text-slate-700 dark:text-slate-200 leading-relaxed"
            dangerouslySetInnerHTML={{ __html: item.isi_html }}
          />

          {/* Tombol Aksi CTA */}
          {item.tautan_url && (
            <div className="pt-4 border-t border-slate-200/70 dark:border-slate-800">
              <a
                href={item.tautan_url}
                target={item.tautan_url.startsWith("http") ? "_blank" : undefined}
                rel={
                  item.tautan_url.startsWith("http")
                    ? "noopener noreferrer"
                    : undefined
                }
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-blue-600 hover:bg-blue-700 px-6 py-2.5 text-sm font-bold text-white shadow-md shadow-blue-600/20 transition-all"
              >
                <span>{item.tautan_label || "Buka Tautan"}</span>
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          )}
        </div>
      </article>
    </div>
  );
}
