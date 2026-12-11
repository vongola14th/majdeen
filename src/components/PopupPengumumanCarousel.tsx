"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  MapPin,
  X,
} from "lucide-react";
import {
  INFO_KATEGORI_PENGUMUMAN,
  formatTanggalWib,
  hitungLabelCountdownKegiatan,
} from "@/lib/pengumuman-ui";
import type { Pengumuman } from "@/types/database";

const KUNCI_STORAGE = "arkana_popup_dilihat_v1";
const BATAS_RETENSI_MS = 90 * 24 * 60 * 60 * 1000;
const SATU_HARI_MS = 24 * 60 * 60 * 1000;

function bacaRiwayatPopup(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(KUNCI_STORAGE);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, number>;
    const batas = Date.now() - BATAS_RETENSI_MS;
    const bersih: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === "number" && v >= batas) {
        bersih[k] = v;
      }
    }
    return bersih;
  } catch {
    return {};
  }
}

function simpanRiwayatPopup(ids: string[]) {
  try {
    const lama = bacaRiwayatPopup();
    const sekarang = Date.now();
    for (const id of ids) {
      lama[id] = sekarang;
    }
    window.localStorage.setItem(KUNCI_STORAGE, JSON.stringify(lama));
  } catch {
    // Abaikan jika storage penuh/diblokir
  }
}

export default function PopupPengumumanCarousel({
  daftarAktif,
}: {
  daftarAktif: Pengumuman[];
}) {
  const [itemPopup, setItemPopup] = useState<Pengumuman[]>([]);
  const [indeks, setIndeks] = useState(0);
  const [terbuka, setTerbuka] = useState(false);

  useEffect(() => {
    const kandidat = daftarAktif.filter((p) => p.tampilkan_popup);
    if (kandidat.length === 0) return;

    const riwayat = bacaRiwayatPopup();
    const sekarang = Date.now();
    const perluTampil = kandidat.filter((p) => {
      if (p.frekuensi_popup === "selalu") return true;
      const terakhir = riwayat[p.id];
      if (!terakhir) return true;
      if (p.frekuensi_popup === "harian") {
        return sekarang - terakhir >= SATU_HARI_MS;
      }
      return false; // "sekali"
    });

    if (perluTampil.length === 0) return;

    const timer = window.setTimeout(() => {
      setItemPopup(perluTampil);
      setIndeks(0);
      setTerbuka(true);
    }, 600);

    return () => window.clearTimeout(timer);
  }, [daftarAktif]);

  if (!terbuka || itemPopup.length === 0) return null;

  const tutupPopup = () => {
    simpanRiwayatPopup(itemPopup.map((i) => i.id));
    setTerbuka(false);
  };

  const item = itemPopup[indeks] || itemPopup[0];
  const infoKat =
    INFO_KATEGORI_PENGUMUMAN[item.kategori] ||
    INFO_KATEGORI_PENGUMUMAN.himbauan;
  const countdown =
    item.tipe === "kegiatan"
      ? hitungLabelCountdownKegiatan(item.waktu_kegiatan)
      : null;

  return (
    <div
      className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center bg-slate-950/65 backdrop-blur-sm sm:p-4"
      onClick={tutupPopup}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pengumuman Penting"
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${infoKat.kelasBadge}`}
            >
              {infoKat.label}
            </span>
            {itemPopup.length > 1 && (
              <span className="text-[11px] font-bold text-slate-400">
                {indeks + 1} / {itemPopup.length}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={tutupPopup}
            aria-label="Tutup pengumuman"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Poster Utuh (Anti-Crop) */}
        {item.gambar_url && (
          <div className="px-5 pt-1">
            <div className="overflow-hidden rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-slate-950/5 dark:bg-black/30 flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.gambar_url}
                alt={item.judul}
                className="w-full max-h-[45vh] object-contain"
              />
            </div>
          </div>
        )}

        {/* Konten */}
        <div className="p-5 space-y-3">
          {item.tipe === "kegiatan" && item.waktu_kegiatan && (
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/70 dark:border-emerald-800/60 rounded-xl px-3 py-2">
              <Calendar className="h-4 w-4 shrink-0" />
              <span>{formatTanggalWib(item.waktu_kegiatan, true)} WIB</span>
              {countdown && (
                <span className="rounded-md bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {countdown}
                </span>
              )}
              {item.lokasi_kegiatan && (
                <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                  <MapPin className="h-3.5 w-3.5" />
                  {item.lokasi_kegiatan}
                </span>
              )}
            </div>
          )}

          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white leading-snug">
            {item.judul}
          </h2>

          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-4">
            {item.isi_ringkas}
          </p>

          {/* Aksi */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              {itemPopup.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setIndeks(
                        (prev) =>
                          (prev - 1 + itemPopup.length) % itemPopup.length
                      )
                    }
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setIndeks((prev) => (prev + 1) % itemPopup.length)
                    }
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 ml-auto">
              {item.tautan_url && (
                <a
                  href={item.tautan_url}
                  target={item.tautan_url.startsWith("http") ? "_blank" : undefined}
                  rel={
                    item.tautan_url.startsWith("http")
                      ? "noopener noreferrer"
                      : undefined
                  }
                  onClick={tutupPopup}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  <span>{item.tautan_label || "Buka Tautan"}</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
              <Link
                href={`/pengumuman/${item.id}`}
                onClick={tutupPopup}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-3.5 py-2 text-xs font-bold text-white"
              >
                <span>Baca Detail</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <button
                type="button"
                onClick={tutupPopup}
                className="min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
