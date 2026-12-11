"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  Loader2,
  MapPin,
  Megaphone,
  Pin,
  Search,
} from "lucide-react";
import {
  INFO_KATEGORI_PENGUMUMAN,
  formatTanggalWib,
  hitungLabelCountdownKegiatan,
} from "@/lib/pengumuman-ui";
import type { KategoriPengumuman, Pengumuman } from "@/types/database";

export default function MadingPengumuman({
  daftarAktifAwal,
}: {
  daftarAktifAwal: Pengumuman[];
}) {
  const [mode, setMode] = useState<"aktif" | "riwayat">("aktif");
  const [kategori, setKategori] = useState<string>("semua");
  const [cari, setCari] = useState("");
  const [items, setItems] = useState<Pengumuman[]>(daftarAktifAwal);
  const [sedangMuat, setSedangMuat] = useState(false);
  const [punyaLagi, setPunyaLagi] = useState(daftarAktifAwal.length >= 20);

  const muatDaftar = useCallback(
    async (offsetBaru = 0, tambah = false) => {
      setSedangMuat(true);
      try {
        const params = new URLSearchParams({
          mode,
          limit: "20",
          offset: String(offsetBaru),
        });
        if (kategori !== "semua") params.set("kategori", kategori);
        if (cari.trim()) params.set("cari", cari.trim());

        const res = await fetch(`/api/pengumuman?${params.toString()}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (res.ok) {
          const baru = (data.pengumuman || []) as Pengumuman[];
          setItems((prev) => (tambah ? [...prev, ...baru] : baru));
          setPunyaLagi(Boolean(data.punya_lagi));
        }
      } finally {
        setSedangMuat(false);
      }
    },
    [mode, kategori, cari]
  );

  useEffect(() => {
    if (mode === "aktif" && kategori === "semua" && !cari.trim()) {
      setItems(daftarAktifAwal);
      setPunyaLagi(daftarAktifAwal.length >= 20);
      return;
    }
    const timer = window.setTimeout(() => {
      muatDaftar(0, false);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [mode, kategori, cari, daftarAktifAwal, muatDaftar]);

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header Mading */}
      <div className="glass-card rounded-3xl p-5 sm:p-7 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 dark:bg-blue-950/60 px-3 py-1 text-xs font-bold text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800/60">
              <Megaphone className="h-3.5 w-3.5" />
              Majalah Dinding &amp; Informasi
            </span>
            <h1 className="mt-2 text-2xl font-black text-slate-900 dark:text-white">
              Pengumuman &amp; Jadwal Kegiatan
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Pusat informasi kajian, himbauan, dan berita terbaru lembaga.
            </p>
          </div>

          <Link
            href="/ujian"
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-blue-400 shrink-0 self-start"
          >
            <span>← Kembali ke Ulangan</span>
          </Link>
        </div>

        {/* Tab Aktif / Riwayat + Pencarian */}
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between pt-2 border-t border-slate-200/70 dark:border-slate-800">
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 self-start">
            <button
              type="button"
              onClick={() => setMode("aktif")}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                mode === "aktif"
                  ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              Aktif
            </button>
            <button
              type="button"
              onClick={() => setMode("riwayat")}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                mode === "riwayat"
                  ? "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-xs"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              Riwayat Sebelumnya
            </button>
          </div>

          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              placeholder="Cari pengumuman atau kajian..."
              className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 pl-9 pr-3 text-xs text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Filter Kategori */}
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "semua", label: "Semua" },
              { id: "kajian", label: "Kegiatan" },
              { id: "himbauan", label: "Himbauan" },
              { id: "berita", label: "Berita" },
              { id: "penting", label: "Penting" },
            ] as Array<{ id: "semua" | KategoriPengumuman; label: string }>
          ).map((kat) => (
            <button
              key={kat.id}
              type="button"
              onClick={() => setKategori(kat.id)}
              className={`px-3 py-1 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                kategori === kat.id
                  ? "bg-blue-600 border-blue-600 text-white"
                  : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-blue-400"
              }`}
            >
              {kat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Daftar Kartu */}
      {sedangMuat && items.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center text-sm text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2 text-blue-600" />
          Memuat pengumuman...
        </div>
      ) : items.length === 0 ? (
        <div className="glass-card rounded-3xl p-10 text-center space-y-2">
          <Megaphone className="h-8 w-8 mx-auto text-slate-400" />
          <p className="text-sm font-bold text-slate-800 dark:text-white">
            Tidak Ada Pengumuman
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {mode === "aktif"
              ? "Belum ada pengumuman aktif untuk kategori ini."
              : "Belum ada arsip pengumuman sebelumnya."}
          </p>
        </div>
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2">
          {items.map((item) => {
            const infoKat =
              INFO_KATEGORI_PENGUMUMAN[item.kategori] ||
              INFO_KATEGORI_PENGUMUMAN.himbauan;
            const countdown =
              item.tipe === "kegiatan"
                ? hitungLabelCountdownKegiatan(item.waktu_kegiatan)
                : null;

            return (
              <Link
                key={item.id}
                href={`/pengumuman/${item.id}`}
                prefetch={true}
                className="glass-card hover-lift rounded-2xl p-4 flex items-start gap-3.5 transition-all group"
              >
                <div
                  className={`h-20 w-20 shrink-0 overflow-hidden rounded-xl border flex items-center justify-center ${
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
                    <Calendar className="h-7 w-7" />
                  ) : (
                    <Megaphone className="h-7 w-7" />
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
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
                    {countdown && (
                      <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                        • {countdown}
                      </span>
                    )}
                  </div>

                  <h2 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 line-clamp-2 leading-snug">
                    {item.judul}
                  </h2>

                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                    {item.isi_ringkas}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1 truncate">
                      {item.tipe === "kegiatan" && item.lokasi_kegiatan ? (
                        <>
                          <MapPin className="h-3 w-3 shrink-0" />
                          <span className="truncate">{item.lokasi_kegiatan}</span>
                        </>
                      ) : (
                        formatTanggalWib(item.mulai_tayang)
                      )}
                    </span>
                    <span className="inline-flex items-center gap-1 font-bold text-blue-600 dark:text-blue-400 shrink-0">
                      Baca <ArrowRight className="h-3 w-3" />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {punyaLagi && (
        <div className="text-center pt-2">
          <button
            type="button"
            disabled={sedangMuat}
            onClick={() => muatDaftar(items.length, true)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-blue-400 cursor-pointer disabled:opacity-50"
          >
            {sedangMuat && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Muat Lebih Banyak</span>
          </button>
        </div>
      )}
    </div>
  );
}
