"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  MapPin,
  Megaphone,
  X,
} from "lucide-react";
import {
  INFO_KATEGORI_PENGUMUMAN,
  formatTanggalWib,
  hitungLabelCountdownKegiatan,
} from "@/lib/pengumuman-ui";
import type { Pengumuman } from "@/types/database";

const KUNCI_STORAGE = "arkana_popup_dilihat_v1";
const KUNCI_SESSION_STORAGE = "arkana_popup_sesi_v1";
const BATAS_RETENSI_MS = 90 * 24 * 60 * 60 * 1000;
const SATU_HARI_MS = 24 * 60 * 60 * 1000;

function bacaRiwayatSesi(): Set<string> {
  try {
    const raw = window.sessionStorage.getItem(KUNCI_SESSION_STORAGE);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? new Set(parsed.filter((v): v is string => typeof v === "string"))
      : new Set();
  } catch {
    return new Set();
  }
}

function simpanRiwayatSesi(ids: string[]) {
  try {
    const sesi = bacaRiwayatSesi();
    for (const id of ids) {
      sesi.add(id);
    }
    window.sessionStorage.setItem(
      KUNCI_SESSION_STORAGE,
      JSON.stringify(Array.from(sesi))
    );
  } catch {
    // Abaikan jika sessionStorage diblokir
  }
}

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

async function ekstrakWarnaTepiGambar(
  url: string
): Promise<{ kiri: string; kanan: string } | null> {
  try {
    const res = await fetch(
      `/api/pengumuman/warna?v=2&url=${encodeURIComponent(url)}`
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      kiri?: string | null;
      kanan?: string | null;
    };
    if (data.kiri && data.kanan) {
      return { kiri: data.kiri, kanan: data.kanan };
    }
    return null;
  } catch {
    return null;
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
  const [petaWarnaTepi, setPetaWarnaTepi] = useState<
    Record<string, { kiri: string; kanan: string } | null>
  >({});
  const sentuhAwalRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const urlAktif = itemPopup[indeks]?.gambar_url;
    if (!urlAktif || urlAktif in petaWarnaTepi) return;
    let aktif = true;
    void ekstrakWarnaTepiGambar(urlAktif).then((warna) => {
      if (!aktif) return;
      setPetaWarnaTepi((prev) => ({ ...prev, [urlAktif]: warna }));
    });
    return () => {
      aktif = false;
    };
  }, [itemPopup, indeks, petaWarnaTepi]);

  useEffect(() => {
    const kandidat = daftarAktif.filter((p) => p.tampilkan_popup);
    if (kandidat.length === 0) return;

    const riwayat = bacaRiwayatPopup();
    const riwayatSesi = bacaRiwayatSesi();
    const sekarang = Date.now();
    const perluTampil = kandidat.filter((p) => {
      if (p.frekuensi_popup === "selalu") {
        // Muncul 1x per sesi buka aplikasi (tidak muncul berulang saat bolak-balik menu)
        return !riwayatSesi.has(p.id);
      }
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

  if (typeof document === "undefined") return null;

  const tutupPopup = () => {
    const semuaId = itemPopup.map((i) => i.id);
    simpanRiwayatPopup(semuaId);
    simpanRiwayatSesi(semuaId);
    setTerbuka(false);
  };

  const item = itemPopup[indeks] || itemPopup[0];
  const infoKat = item
    ? INFO_KATEGORI_PENGUMUMAN[item.kategori] ||
      INFO_KATEGORI_PENGUMUMAN.himbauan
    : INFO_KATEGORI_PENGUMUMAN.himbauan;
  const countdown =
    item && item.tipe === "kegiatan"
      ? hitungLabelCountdownKegiatan(item.waktu_kegiatan)
      : null;

  const gradienHeaderTanpaGambar =
    item?.kategori === "penting"
      ? "from-rose-600 via-orange-600 to-amber-500"
      : item?.kategori === "kajian"
      ? "from-emerald-600 via-teal-600 to-cyan-600"
      : item?.kategori === "berita"
      ? "from-sky-600 via-blue-600 to-indigo-600"
      : "from-blue-600 via-indigo-600 to-violet-600";

  const tanganiTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (!touch) return;
    sentuhAwalRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const tanganiTouchEnd = (e: React.TouchEvent) => {
    const awal = sentuhAwalRef.current;
    sentuhAwalRef.current = null;
    if (!awal) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - awal.x;
    const dy = touch.clientY - awal.y;
    if (itemPopup.length > 1 && Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) {
        setIndeks((prev) => (prev + 1) % itemPopup.length);
      } else {
        setIndeks((prev) => (prev - 1 + itemPopup.length) % itemPopup.length);
      }
    }
  };

  return createPortal(
    <AnimatePresence>
      {terbuka && item && (
        <motion.div
          key="backdrop-popup-pengumuman"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: "easeOut" }}
          className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-sm sm:p-4"
          onClick={tutupPopup}
        >
          <motion.div
            key="sheet-popup-pengumuman"
            role="dialog"
            aria-modal="true"
            aria-label="Pengumuman Penting"
            initial={{ y: "100%", opacity: 0.6 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "100%", opacity: 0 }}
            transition={{
              type: "spring",
              damping: 32,
              stiffness: 360,
              mass: 0.85,
            }}
            onTouchStart={tanganiTouchStart}
            onTouchEnd={tanganiTouchEnd}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Area Visual Atas: Edge-to-Edge Poster atau Editorial Banner */}
            <div className="relative w-full overflow-hidden">
              {item.gambar_url ? (
                (() => {
                  const warnaTepi = petaWarnaTepi[item.gambar_url];
                  return (
                    <div
                      className="relative w-full overflow-hidden bg-white dark:bg-slate-900 flex items-center justify-center transition-colors duration-300"
                      style={
                        warnaTepi
                          ? {
                              backgroundImage: `linear-gradient(90deg, ${warnaTepi.kiri} 0%, ${warnaTepi.kanan} 100%)`,
                            }
                          : undefined
                      }
                    >
                      {/* Fallback blur hanya bila ekstraksi CORS benar-benar gagal (null) */}
                      {warnaTepi === null && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.gambar_url}
                          alt=""
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 h-full w-full object-cover scale-110 blur-2xl opacity-55 saturate-125"
                        />
                      )}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.gambar_url}
                        alt={item.judul}
                        className="relative z-[1] w-full max-h-[42dvh] object-contain"
                      />
                      {/* Scrim atas tipis agar badge & tombol tutup kaca selalu terbaca */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 top-0 z-[2] h-20 bg-gradient-to-b from-black/55 via-black/20 to-transparent"
                      />
                    </div>
                  );
                })()
              ) : (
                <div
                  className={`relative w-full h-28 sm:h-32 bg-gradient-to-br ${gradienHeaderTanpaGambar} overflow-hidden`}
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-4 -bottom-5 text-white/15 -rotate-12"
                  >
                    {item.tipe === "kegiatan" ? (
                      <Calendar className="h-28 w-28" />
                    ) : (
                      <Megaphone className="h-28 w-28" />
                    )}
                  </div>
                </div>
              )}

              {/* Indikator Handle Mobile mengambang di tepi atas */}
              <div
                aria-hidden="true"
                className="sm:hidden pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-10 h-1.5 w-11 rounded-full bg-white/65 backdrop-blur-xs shadow-xs"
              />

              {/* Kontrol Kaca Mengambang: Badge Kategori & Tombol Tutup */}
              <div className="absolute top-3.5 inset-x-4 z-10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="inline-flex items-center rounded-full bg-slate-950/55 backdrop-blur-md border border-white/20 px-3 py-1 text-[11px] font-bold text-white shadow-sm">
                    {infoKat.label}
                  </span>
                  {itemPopup.length > 1 && (
                    <span className="inline-flex items-center rounded-full bg-slate-950/55 backdrop-blur-md border border-white/20 px-2.5 py-1 text-[11px] font-bold text-white/90 tabular-nums shadow-sm">
                      {indeks + 1} / {itemPopup.length}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={tutupPopup}
                  aria-label="Tutup pengumuman"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-slate-950/55 hover:bg-slate-950/75 backdrop-blur-md border border-white/20 text-white shadow-sm transition-transform active:scale-95 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Konten Editorial */}
            <div className="p-5 sm:p-6 space-y-3.5">
              {item.tipe === "kegiatan" && item.waktu_kegiatan && (
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/70 dark:border-emerald-800/60 rounded-xl px-3 py-2">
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

              <div className="space-y-1.5">
                <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white leading-snug">
                  {item.judul}
                </h2>

                {item.isi_ringkas && (
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                    {item.isi_ringkas}
                  </p>
                )}
              </div>

              {/* Dot Indicator & Navigasi Carousel jika > 1 */}
              {itemPopup.length > 1 && (
                <div className="flex items-center justify-center gap-3 pt-0.5">
                  <button
                    type="button"
                    aria-label="Pengumuman sebelumnya"
                    onClick={() =>
                      setIndeks(
                        (prev) =>
                          (prev - 1 + itemPopup.length) % itemPopup.length
                      )
                    }
                    className="hidden sm:inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>

                  <div className="flex items-center gap-1.5">
                    {itemPopup.map((it, idx) => (
                      <button
                        key={it.id}
                        type="button"
                        aria-label={`Lihat pengumuman ${idx + 1}`}
                        onClick={() => setIndeks(idx)}
                        className={`h-1.5 rounded-full transition-all cursor-pointer ${
                          idx === indeks
                            ? "w-5 bg-blue-600 dark:bg-blue-400"
                            : "w-1.5 bg-slate-300 dark:bg-slate-700 hover:bg-slate-400"
                        }`}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    aria-label="Pengumuman berikutnya"
                    onClick={() =>
                      setIndeks((prev) => (prev + 1) % itemPopup.length)
                    }
                    className="hidden sm:inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* 1 CTA Utama Lebar Penuh di Thumb-Zone */}
              <div className="pt-1 space-y-2">
                {item.tautan_url ? (
                  <>
                    <a
                      href={item.tautan_url}
                      target={
                        item.tautan_url.startsWith("http") ? "_blank" : undefined
                      }
                      rel={
                        item.tautan_url.startsWith("http")
                          ? "noopener noreferrer"
                          : undefined
                      }
                      onClick={tutupPopup}
                      className="w-full inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 px-5 py-3 text-sm font-bold text-white shadow-md shadow-blue-600/25 transition-all active:scale-[0.98] cursor-pointer"
                    >
                      <span>{item.tautan_label || "Buka Tautan"}</span>
                      <ExternalLink className="h-4 w-4" />
                    </a>
                    <Link
                      href={`/pengumuman/${item.id}`}
                      onClick={tutupPopup}
                      className="block w-full text-center py-1 text-xs font-semibold text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 transition-colors"
                    >
                      Baca detail lengkap →
                    </Link>
                  </>
                ) : (
                  <Link
                    href={`/pengumuman/${item.id}`}
                    onClick={tutupPopup}
                    className="w-full inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 px-5 py-3 text-sm font-bold text-white shadow-md shadow-blue-600/25 transition-all active:scale-[0.98]"
                  >
                    <span>Baca Detail</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
