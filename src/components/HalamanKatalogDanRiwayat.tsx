"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  History,
  Clock,
  Award,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  PlayCircle,
  Calendar,
  RotateCcw,
  Sparkles,
  GraduationCap,
  FileCheck2,
  ChevronRight,
  XCircle,
  PenLine,
  Share2,
} from "lucide-react";
import { dapatkanInfoGrade } from "@/lib/grade";
import RekamanMateriNonaktif from "@/components/RekamanMateriNonaktif";
import ModalShareUjian from "@/components/ModalShareUjian";
import ModalShareWeb from "@/components/ModalShareWeb";
import SlideshowPengumuman from "@/components/SlideshowPengumuman";
import PopupPengumumanCarousel from "@/components/PopupPengumumanCarousel";
import { Component as TombolKilau } from "@/components/ui/button";
import type { Pengumuman, PercobaanUjian, Ujian } from "@/types/database";

export interface ItemRiwayatPeserta {
  id: string;
  ujian_id: string;
  judul_ujian: string;
  nilai_kelulusan?: number;
  status: string;
  nilai: number;
  grade: string | null;
  lulus: boolean;
  jumlah_benar: number;
  total_soal: number;
  durasi_detik: number | null;
  waktu_mulai: string;
  waktu_selesai: string | null;
  sertifikat_id?: string | null;
}

interface HalamanKatalogDanRiwayatProps {
  daftarUjian: Ujian[];
  daftarRiwayat: ItemRiwayatPeserta[];
  percobaanPerUjian: Record<string, PercobaanUjian[]>;
  jumlahSoalPerUjian: Record<string, number>;
  totalSertifikatPeserta: number;
  totalDiikuti: number;
  totalLulus: number;
  sapaanWaktu: string;
  namaPeserta: string;
  namaSitus: string;
  daftarPengumumanAktif?: Pengumuman[];
  totalPengumumanAktif?: number;
}

function formatTanggalIndo(isoString: string | null): string {
  if (!isoString) return "—";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDurasi(detik: number | null): string {
  if (!detik || detik <= 0) return "—";
  const mnt = Math.floor(detik / 60);
  const dtk = detik % 60;
  return `${mnt}m ${dtk}d`;
}

type VarianKartuStatus = "info" | "sukses" | "peringatan" | "gagal";

function dapatkanTemaKartu(varian: VarianKartuStatus) {
  switch (varian) {
    case "info":
      return {
        glow: "bg-gradient-to-r from-sky-400/25 via-blue-400/10 to-transparent dark:from-blue-500/25 dark:via-blue-500/10 dark:to-transparent",
        ikonBox:
          "bg-white/95 dark:bg-blue-950/70 text-sky-600 dark:text-blue-400 border border-sky-200/80 dark:border-blue-500/40 shadow-[0_4px_12px_rgba(14,165,233,0.18)] dark:shadow-[0_0_16px_rgba(59,130,246,0.3)]",
        Ikon: PenLine,
      };
    case "sukses":
      return {
        glow: "bg-gradient-to-r from-emerald-400/25 via-emerald-400/10 to-transparent dark:from-emerald-500/25 dark:via-emerald-500/10 dark:to-transparent",
        ikonBox:
          "bg-white/95 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 border border-emerald-200/80 dark:border-emerald-500/40 shadow-[0_4px_12px_rgba(16,185,129,0.2)] dark:shadow-[0_0_16px_rgba(52,211,153,0.3)]",
        Ikon: CheckCircle2,
      };
    case "peringatan":
      return {
        glow: "bg-gradient-to-r from-orange-400/25 via-orange-400/10 to-transparent dark:from-orange-500/25 dark:via-orange-500/10 dark:to-transparent",
        ikonBox:
          "bg-white/95 dark:bg-orange-950/70 text-orange-600 dark:text-orange-400 border border-orange-200/80 dark:border-orange-500/40 shadow-[0_4px_12px_rgba(249,115,22,0.2)] dark:shadow-[0_0_16px_rgba(251,146,60,0.3)]",
        Ikon: BookOpen,
      };
    case "gagal":
      return {
        glow: "bg-gradient-to-r from-rose-400/25 via-rose-400/10 to-transparent dark:from-rose-500/25 dark:via-rose-500/10 dark:to-transparent",
        ikonBox:
          "bg-white/95 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400 border border-rose-200/80 dark:border-rose-500/40 shadow-[0_4px_12px_rgba(244,63,94,0.2)] dark:shadow-[0_0_16px_rgba(244,63,94,0.3)]",
        Ikon: XCircle,
      };
  }
}

export default function HalamanKatalogDanRiwayat({
  daftarUjian,
  daftarRiwayat,
  percobaanPerUjian,
  jumlahSoalPerUjian,
  totalSertifikatPeserta,
  totalDiikuti,
  totalLulus,
  sapaanWaktu,
  namaPeserta,
  namaSitus,
  daftarPengumumanAktif = [],
  totalPengumumanAktif = 0,
}: HalamanKatalogDanRiwayatProps) {
  const [tabAktif, setTabAktif] = useState<"katalog" | "riwayat">("katalog");
  const [ujianDibagikan, setUjianDibagikan] = useState<{
    id: string;
    judul: string;
  } | null>(null);
  const [modalShareWebTerbuka, setModalShareWebTerbuka] = useState(false);
  const sekarang = new Date();

  // Periksa apakah ada ulangan aktif yang sedang berlangsung
  const ulanganSedangBerlangsung = daftarUjian.find((u) => {
    const list = percobaanPerUjian[u.id] || [];
    return list.some((p) => p.status === "berlangsung");
  });

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Popup Pengumuman Carousel (1x sesuai frekuensi) */}
      <PopupPengumumanCarousel daftarAktif={daftarPengumumanAktif} />

      {/* ============================================================== */}
      {/* 1. HERO BANNER RINGKAS & MODERN                                */}
      {/* ============================================================== */}
      <section
        aria-label="Ringkasan Belajar"
        className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#1e3a8a] p-5 sm:p-6 text-white shadow-xl shadow-slate-900/10 border border-slate-800"
      >
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-blue-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -left-16 -bottom-16 h-64 w-64 rounded-full bg-indigo-500/15 blur-3xl" />

        <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setModalShareWebTerbuka(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 px-3 py-1 text-[11px] font-bold text-emerald-300 border border-emerald-400/35 backdrop-blur-md transition-colors cursor-pointer"
              >
                <Share2 className="h-3 w-3 text-emerald-400" />
                <span>Ajak Teman Murojaah</span>
              </button>
            </div>

            <h1 className="text-xl font-black tracking-tight sm:text-3xl text-white">
              {sapaanWaktu}, <span className="text-blue-300">{namaPeserta}</span>
            </h1>
          </div>

          {/* Tombol Lanjutkan Ulangan Aktif (jika ada sesi menggantung) */}
          {ulanganSedangBerlangsung && (
            <div className="shrink-0 pt-1 sm:pt-0">
              <Link
                href={`/ujian/${ulanganSedangBerlangsung.id}`}
                prefetch={true}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-orange-600 px-5 py-2 text-xs sm:text-sm font-bold text-white shadow-lg shadow-orange-600/30 hover:bg-orange-500 transition-all active:scale-[0.98]"
              >
                <PlayCircle className="h-4 w-4" />
                <span>Lanjutkan Ulangan Aktif</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Slideshow Pengumuman & Jadwal Kegiatan (Split Thumbnail 1:1) */}
      <SlideshowPengumuman
        daftarAktif={daftarPengumumanAktif}
        totalSemuaAktif={totalPengumumanAktif}
      />

      {/* ============================================================== */}
      {/* 2. STATISTIK RINGKAS CAPAIAN                                  */}
      {/* ============================================================== */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <div
          style={{ animationDelay: "50ms" }}
          className="animate-stagger glass-card stat-card-blue shadow-kartu-stat hover:-translate-y-1 relative overflow-hidden rounded-xl sm:rounded-2xl p-3.5 sm:p-5 transition-all duration-200"
        >
          <div className="relative z-10 pr-10 sm:pr-14">
            <span className="block text-[10px] sm:text-xs font-bold uppercase tracking-wider text-blue-900/70 dark:text-slate-400">
              Ulangan Tersedia
            </span>
            <div className="mt-2 sm:mt-3 flex flex-wrap items-baseline gap-1.5 sm:gap-2">
              <span className="text-xl sm:text-3xl font-black tabular-nums text-slate-900 dark:text-white tracking-tight">
                {daftarUjian.length}
              </span>
              <span className="text-[10px] sm:text-xs font-semibold text-slate-600 dark:text-slate-400">
                Paket Aktif
              </span>
            </div>
          </div>
          <BookOpen
            strokeWidth={1.6}
            className="pointer-events-none absolute -right-2 -bottom-2 sm:-right-2.5 sm:-bottom-2.5 h-16 w-16 sm:h-24 sm:w-24 text-blue-500/75 dark:text-blue-400/25 transition-transform duration-300"
          />
        </div>

        <div
          style={{ animationDelay: "100ms" }}
          className="animate-stagger glass-card stat-card-indigo shadow-kartu-stat hover:-translate-y-1 relative overflow-hidden rounded-xl sm:rounded-2xl p-3.5 sm:p-5 transition-all duration-200"
        >
          <div className="relative z-10 pr-10 sm:pr-14">
            <span className="block text-[10px] sm:text-xs font-bold uppercase tracking-wider text-indigo-900/70 dark:text-slate-400">
              Ulangan Diikuti
            </span>
            <div className="mt-2 sm:mt-3 flex flex-wrap items-baseline gap-1.5 sm:gap-2">
              <span className="text-xl sm:text-3xl font-black tabular-nums text-slate-900 dark:text-white tracking-tight">
                {totalDiikuti}
              </span>
              <span className="text-[10px] sm:text-xs font-semibold text-slate-600 dark:text-slate-400">
                Dari {daftarUjian.length} Ulangan
              </span>
            </div>
          </div>
          <FileCheck2
            strokeWidth={1.6}
            className="pointer-events-none absolute -right-2 -bottom-2 sm:-right-2.5 sm:-bottom-2.5 h-16 w-16 sm:h-24 sm:w-24 text-indigo-500/75 dark:text-indigo-400/25 transition-transform duration-300"
          />
        </div>

        <div
          style={{ animationDelay: "150ms" }}
          className="animate-stagger glass-card stat-card-emerald shadow-kartu-stat hover:-translate-y-1 relative overflow-hidden rounded-xl sm:rounded-2xl p-3.5 sm:p-5 transition-all duration-200"
        >
          <div className="relative z-10 pr-10 sm:pr-14">
            <span className="block text-[10px] sm:text-xs font-bold uppercase tracking-wider text-emerald-900/70 dark:text-slate-400">
              Lulus KKM
            </span>
            <div className="mt-2 sm:mt-3 flex flex-wrap items-baseline gap-1.5 sm:gap-2">
              <span className="text-xl sm:text-3xl font-black tabular-nums text-slate-900 dark:text-white tracking-tight">
                {totalLulus}
              </span>
              <span className="text-[10px] sm:text-xs font-bold text-emerald-700 dark:text-emerald-400 bg-white/70 dark:bg-emerald-950/60 px-1.5 sm:px-2 py-0.5 rounded-md border border-emerald-200/80 dark:border-emerald-800/60">
                {totalDiikuti > 0
                  ? `${Math.round((totalLulus / totalDiikuti) * 100)}% Kelulusan`
                  : "Siap"}
              </span>
            </div>
          </div>
          <GraduationCap
            strokeWidth={1.6}
            className="pointer-events-none absolute -right-2 -bottom-2 sm:-right-2.5 sm:-bottom-2.5 h-16 w-16 sm:h-24 sm:w-24 text-emerald-500/75 dark:text-emerald-400/25 transition-transform duration-300"
          />
        </div>

        <div
          style={{ animationDelay: "200ms" }}
          className="animate-stagger glass-card stat-card-orange shadow-kartu-stat hover:-translate-y-1 relative overflow-hidden rounded-xl sm:rounded-2xl p-3.5 sm:p-5 transition-all duration-200"
        >
          <div className="relative z-10 pr-10 sm:pr-14">
            <span className="block text-[10px] sm:text-xs font-bold uppercase tracking-wider text-orange-900/70 dark:text-slate-400">
              Sertifikat Diraih
            </span>
            <div className="mt-2 sm:mt-3 flex flex-wrap items-baseline gap-1.5 sm:gap-2">
              <span className="text-xl sm:text-3xl font-black tabular-nums text-slate-900 dark:text-white tracking-tight">
                {totalSertifikatPeserta}
              </span>
              <Link
                href="/sertifikat"
                prefetch={true}
                className="text-[10px] sm:text-xs font-bold text-orange-700 dark:text-blue-400 hover:underline inline-flex items-center gap-0.5"
              >
                <span>Lihat Sertifikat</span>
                <ChevronRight className="h-3 w-3" />
              </Link>
            </div>
          </div>
          <Award
            strokeWidth={1.6}
            className="pointer-events-none absolute -right-2 -bottom-2 sm:-right-2.5 sm:-bottom-2.5 h-16 w-16 sm:h-24 sm:w-24 text-orange-500/75 dark:text-orange-400/25 transition-transform duration-300"
          />
        </div>
      </div>

      {/* ============================================================== */}
      {/* 3. SEGMENTED TAB SWITCHER: KATALOG vs RIWAYAT SAYA             */}
      {/* ============================================================== */}
      <div className="w-full">
        <div className="relative grid grid-cols-2 w-full sm:w-fit p-1.5 rounded-2xl bg-slate-200/80 dark:bg-slate-800/80 border border-slate-300/70 dark:border-slate-700/80 backdrop-blur-md">
          {/* Indikator Geser Animasi */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute top-1.5 bottom-1.5 left-1.5 w-[calc(50%-0.375rem)] rounded-xl bg-white dark:bg-blue-600 shadow-sm transition-transform duration-300 ease-out ${
              tabAktif === "riwayat" ? "translate-x-full" : "translate-x-0"
            }`}
          />

          <button
            type="button"
            onClick={() => setTabAktif("katalog")}
            className={`relative z-10 min-h-[42px] px-3 sm:px-5 py-2 text-xs sm:text-sm font-bold rounded-xl transition-colors duration-200 flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer ${
              tabAktif === "katalog"
                ? "text-blue-600 dark:text-white"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <BookOpen className="h-4 w-4 shrink-0" />
            <span className="truncate">Katalog Ulangan</span>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-black transition-colors duration-200 ${
                tabAktif === "katalog"
                  ? "bg-blue-50 text-blue-600 dark:bg-blue-700 dark:text-white"
                  : "bg-slate-300/80 dark:bg-slate-700 text-slate-700 dark:text-slate-300"
              }`}
            >
              {daftarUjian.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTabAktif("riwayat")}
            className={`relative z-10 min-h-[42px] px-3 sm:px-5 py-2 text-xs sm:text-sm font-bold rounded-xl transition-colors duration-200 flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer ${
              tabAktif === "riwayat"
                ? "text-blue-600 dark:text-white"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <History className="h-4 w-4 shrink-0" />
            <span className="truncate">Riwayat Saya</span>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-black transition-colors duration-200 ${
                tabAktif === "riwayat"
                  ? "bg-blue-50 text-blue-600 dark:bg-blue-700 dark:text-white"
                  : "bg-slate-300/80 dark:bg-slate-700 text-slate-700 dark:text-slate-300"
              }`}
            >
              {daftarRiwayat.length}
            </span>
          </button>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 4. KONTEN TAB 1: KATALOG ULANGAN                               */}
      {/* ============================================================== */}
      {tabAktif === "katalog" && (
        <section className="space-y-4">
          {daftarUjian.length === 0 ? (
            <div className="glass-card rounded-3xl p-12 text-center space-y-4">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400">
                <Clock className="h-8 w-8" />
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Belum Ada Ulangan yang Diterbitkan
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  Silakan periksa kembali saat pengajar atau administrator telah menerbitkan paket ulangan baru.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {daftarUjian.map((ujian, index) => {
                const totalSoal =
                  jumlahSoalPerUjian[ujian.id] !== undefined
                    ? Math.min(
                        jumlahSoalPerUjian[ujian.id],
                        ujian.jumlah_soal_tampil || 20
                      )
                    : ujian.jumlah_soal_tampil;

                const riwayatPercobaan = percobaanPerUjian[ujian.id] || [];
                const percobaanAktif = riwayatPercobaan.find(
                  (p) => p.status === "berlangsung"
                );
                const percobaanTerakhir = riwayatPercobaan[0];
                const jumlahSelesai = riwayatPercobaan.filter(
                  (p) => p.status !== "dianulir"
                ).length;

                // Periksa batas maksimal percobaan
                const habisPercobaan =
                  ujian.maks_percobaan !== null &&
                  ujian.maks_percobaan > 0 &&
                  jumlahSelesai >= ujian.maks_percobaan &&
                  !percobaanAktif;

                // Periksa jadwal
                let jadwalBelumMulai = false;
                let jadwalSudahTutup = false;
                let pesanJadwal = "";
                if (ujian.mode_jadwal === "terjadwal") {
                  if (ujian.jadwal_mulai && sekarang < new Date(ujian.jadwal_mulai)) {
                    jadwalBelumMulai = true;
                    pesanJadwal = `Dibuka: ${formatTanggalIndo(ujian.jadwal_mulai)}`;
                  } else if (
                    ujian.jadwal_selesai &&
                    sekarang > new Date(ujian.jadwal_selesai)
                  ) {
                    jadwalSudahTutup = true;
                    pesanJadwal = `Ditutup: ${formatTanggalIndo(ujian.jadwal_selesai)}`;
                  }
                }

                // Info grade kelulusan
                const infoGradeTerakhir = percobaanTerakhir?.grade
                  ? dapatkanInfoGrade(percobaanTerakhir.grade)
                  : null;

                const nilaiTerakhir = percobaanTerakhir
                  ? Math.round(Number(percobaanTerakhir.nilai || 0))
                  : null;
                const nilaiKkm = ujian.nilai_kelulusan;

                // Tentukan varian kartu: Lulus Mepet (<= 5 poin di atas KKM) -> oranye; Lulus -> hijau; Belum Lulus -> merah
                const lulusMepet = Boolean(
                  percobaanTerakhir?.lulus &&
                    nilaiTerakhir !== null &&
                    nilaiTerakhir - nilaiKkm <= 5
                );
                let varianKartu: VarianKartuStatus = "info";
                if (percobaanAktif) {
                  varianKartu = "peringatan";
                } else if (percobaanTerakhir && nilaiTerakhir !== null) {
                  if (lulusMepet) {
                    varianKartu = "peringatan";
                  } else if (percobaanTerakhir.lulus) {
                    varianKartu = "sukses";
                  } else {
                    varianKartu = "gagal";
                  }
                }
                const temaKartu = dapatkanTemaKartu(varianKartu);
                const IkonKartu = temaKartu.Ikon;

                return (
                  <div
                    key={ujian.id}
                    style={{ animationDelay: `${index * 40}ms` }}
                    className="animate-stagger glass-card-katalog shadow-kartu-bawah relative rounded-2xl p-3.5 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 lg:gap-4 hover:border-blue-400/70 dark:hover:border-blue-500/50 transition-all duration-200 group"
                  >
                    {/* Efek cahaya lembut sisi kiri di dalam kartu (tanpa meluber keluar) */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-2xl overflow-hidden z-0"
                    >
                      <div className={`h-full w-2/3 sm:w-1/2 ${temaKartu.glow}`} />
                    </div>

                    {/* SISI KIRI: Ikon, Info Paket & Metadata */}
                    <div className="relative z-[1] flex items-start gap-3 sm:gap-4 min-w-0 flex-1">
                      <div
                        className={`flex h-11 w-11 items-center justify-center rounded-xl shrink-0 group-hover:scale-105 transition-transform mt-0.5 ${temaKartu.ikonBox}`}
                      >
                        <IkonKartu className="h-5 w-5 stroke-[2.2]" />
                      </div>

                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3
                            className={`text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors ${
                              !ujian.deskripsi?.trim()
                                ? "text-lg sm:text-xl font-extrabold tracking-tight"
                                : "text-sm sm:text-base font-bold"
                            }`}
                          >
                            {ujian.judul}
                          </h3>

                          {percobaanAktif ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 dark:bg-orange-950/60 px-2.5 py-0.5 text-[11px] font-bold text-orange-700 dark:text-orange-400 border border-orange-200 dark:border-orange-800/60">
                              <span className="h-1.5 w-1.5 rounded-full bg-orange-500 animate-pulse" />
                              Sedang Dikerjakan
                            </span>
                          ) : percobaanTerakhir ? (
                            percobaanTerakhir.lulus ? (
                              lulusMepet ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 dark:bg-orange-950/60 px-2.5 py-0.5 text-[11px] font-bold text-orange-700 dark:text-orange-400 border border-orange-200 dark:border-orange-800/60">
                                  <CheckCircle2 className="h-3 w-3 text-orange-600 dark:text-orange-400" />
                                  Lulus Mepet
                                  {infoGradeTerakhir && (
                                    <span className="font-arabic-amiri font-bold text-orange-800 dark:text-orange-300">
                                      ({infoGradeTerakhir.arab})
                                    </span>
                                  )}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60">
                                  <CheckCircle2 className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                                  Lulus KKM
                                  {infoGradeTerakhir && (
                                    <span className="font-arabic-amiri font-bold text-emerald-800 dark:text-emerald-300">
                                      ({infoGradeTerakhir.arab})
                                    </span>
                                  )}
                                </span>
                              )
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 dark:bg-rose-950/60 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60">
                                <AlertCircle className="h-3 w-3 text-rose-600 dark:text-rose-400" />
                                Belum Lulus
                              </span>
                            )
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 dark:bg-blue-950/60 px-2.5 py-0.5 text-[11px] font-bold text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800/60">
                              <Sparkles className="h-3 w-3 text-blue-500" />
                              Baru • Tersedia
                            </span>
                          )}
                        </div>

                        {ujian.deskripsi && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                            {ujian.deskripsi}
                          </p>
                        )}

                        {/* Infografis Kompak 1 Baris di Mobile */}
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] sm:text-xs">
                          <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800/80 px-2 py-0.5 font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            <BookOpen className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                            {totalSoal} Soal
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800/80 px-2 py-0.5 font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            <Clock className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                            {ujian.timer_aktif ? `${ujian.durasi_menit}m` : "Bebas"}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                            <Award className="h-3 w-3" />
                            KKM {nilaiKkm}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800/80 px-2 py-0.5 font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            <RotateCcw className="h-3 w-3 text-indigo-600 dark:text-indigo-400" />
                            {ujian.maks_percobaan !== null && ujian.maks_percobaan > 0
                              ? `${jumlahSelesai}/${ujian.maks_percobaan}x`
                              : "Bebas"}
                          </span>
                          {ujian.mode_jadwal === "terjadwal" && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-orange-50 dark:bg-orange-950/60 px-2 py-0.5 font-bold text-orange-600 dark:text-orange-400 whitespace-nowrap">
                              <Calendar className="h-3 w-3" />
                              {pesanJadwal || "Terjadwal"}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* SISI KANAN: Skor/Status di Kiri + Tombol Aksi Konsisten di Kanan */}
                    <div className="relative z-[1] flex items-center justify-between lg:justify-end gap-3 pt-2.5 lg:pt-0 border-t lg:border-t-0 border-slate-100 dark:border-slate-800/80 shrink-0">
                      {percobaanTerakhir ? (
                        <div className="flex flex-col items-start lg:items-end pr-2">
                          <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 tracking-wider">
                            Skor Terakhir
                          </span>
                          <span
                            className={`text-base font-black tabular-nums ${
                              lulusMepet
                                ? "text-orange-600 dark:text-orange-400"
                                : percobaanTerakhir.lulus
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-rose-600 dark:text-rose-400"
                            }`}
                          >
                            {nilaiTerakhir}{" "}
                            <span className="text-xs font-semibold text-slate-400">/ 100</span>
                          </span>
                        </div>
                      ) : (
                        <div className="flex flex-col items-start lg:items-end pr-2">
                          <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 tracking-wider">
                            Status
                          </span>
                          <span className="text-xs font-bold text-blue-600 dark:text-blue-400">
                            Belum Dikerjakan
                          </span>
                        </div>
                      )}

                      <div className="ml-auto lg:ml-0 flex items-center gap-2">
                        {percobaanAktif ? (
                          <Link
                            href={`/ujian/${ujian.id}`}
                            prefetch={true}
                            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-orange-600/30 hover:bg-orange-500 transition-all active:scale-[0.98]"
                          >
                            <PlayCircle className="h-4 w-4" />
                            <span>Lanjutkan</span>
                          </Link>
                        ) : habisPercobaan ? (
                          <span className="inline-flex min-h-[40px] items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                            Percobaan Habis
                          </span>
                        ) : jadwalSudahTutup ? (
                          <span className="inline-flex min-h-[40px] items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                            Ditutup
                          </span>
                        ) : jadwalBelumMulai ? (
                          <Link
                            href={`/ujian/${ujian.id}/persiapan`}
                            prefetch={true}
                            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-blue-200 dark:border-blue-800/60 bg-blue-50 dark:bg-blue-950/60 px-3.5 py-2 text-xs font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-all active:scale-[0.98]"
                          >
                            <Clock className="h-3.5 w-3.5" />
                            <span>Ruang Tunggu</span>
                          </Link>
                        ) : percobaanTerakhir ? (
                          <Link
                            href={`/ujian/${ujian.id}/persiapan`}
                            prefetch={true}
                            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-blue-600/25 hover:bg-blue-500 transition-all active:scale-[0.98]"
                          >
                            <span>Ulangi</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        ) : (
                          <TombolKilau
                            href={`/ujian/${ujian.id}/persiapan`}
                            title="Mulai"
                            icon={<ArrowRight />}
                            size="compact"
                          />
                        )}

                        <RekamanMateriNonaktif tipe="tombol" kompak judulUjian={ujian.judul} />

                        <button
                          type="button"
                          onClick={() =>
                            setUjianDibagikan({ id: ujian.id, judul: ujian.judul })
                          }
                          title="Bagikan Ujian"
                          aria-label="Bagikan Ujian"
                          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-slate-700 hover:text-blue-600 dark:hover:text-blue-400 hover:border-blue-200 dark:hover:border-blue-700 transition-colors cursor-pointer"
                        >
                          <Share2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ============================================================== */}
      {/* 5. KONTEN TAB 2: RIWAYAT SAYA (DIPINDAHKAN DARI PROFIL)        */}
      {/* ============================================================== */}
      {tabAktif === "riwayat" && (
        <section className="space-y-3">
          {daftarRiwayat.length === 0 ? (
            <div className="glass-card rounded-3xl p-8 sm:p-12 text-center space-y-4">
              <div className="mx-auto flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
                <History className="h-7 w-7 sm:h-8 sm:w-8" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  Belum Ada Riwayat Pengerjaan
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  Seluruh riwayat pengerjaan, skor perolehan, dan audit jawaban Anda akan tercatat di sini setelah menyelesaikan ulangan.
                </p>
              </div>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setTabAktif("katalog")}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-blue-600/30 hover:bg-blue-500 transition-all active:scale-[0.98] cursor-pointer"
                >
                  <BookOpen className="h-4 w-4" />
                  <span>Mulai Mengerjakan Sekarang</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {daftarRiwayat.map((item, index) => {
                const infoGrade = dapatkanInfoGrade(item.grade);
                const adalahDianulir = item.status === "dianulir";
                const nilaiBulat = Math.round(Number(item.nilai || 0));
                const kkm = item.nilai_kelulusan ?? 70;
                const lulusMepet =
                  !adalahDianulir && item.lulus && nilaiBulat - kkm <= 5;

                const varianRiwayat: VarianKartuStatus = adalahDianulir
                  ? "gagal"
                  : lulusMepet
                  ? "peringatan"
                  : item.lulus
                  ? "sukses"
                  : "gagal";

                const temaRiwayat = dapatkanTemaKartu(varianRiwayat);
                const IkonRiwayat = temaRiwayat.Ikon;

                return (
                  <div
                    key={item.id}
                    style={{ animationDelay: `${index * 40}ms` }}
                    className="animate-stagger glass-card-katalog shadow-kartu-bawah relative hover:-translate-y-0.5 rounded-2xl p-3.5 sm:p-4 transition-all duration-200 flex flex-col md:flex-row md:items-center justify-between gap-2.5 md:gap-4 group"
                  >
                    {/* Efek cahaya lembut sisi kiri di dalam kartu */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-2xl overflow-hidden z-0"
                    >
                      <div className={`h-full w-2/3 sm:w-1/2 ${temaRiwayat.glow}`} />
                    </div>

                    <div className="relative z-[1] flex items-start gap-3 min-w-0 flex-1">
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-xl shrink-0 mt-0.5 ${temaRiwayat.ikonBox}`}
                      >
                        <IkonRiwayat className="h-5 w-5 stroke-[2.2]" />
                      </div>

                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2 md:justify-start">
                          <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                            {item.judul_ujian}
                          </h4>

                          {adalahDianulir ? (
                            <span className="shrink-0 rounded-full bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 text-[11px] font-bold text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60">
                              Dianulir
                            </span>
                          ) : item.lulus ? (
                            lulusMepet ? (
                              <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-orange-50 dark:bg-orange-950/60 px-2 py-0.5 text-[11px] font-bold text-orange-700 dark:text-orange-400 border border-orange-200 dark:border-orange-800/60">
                                <CheckCircle2 className="h-3 w-3 text-orange-600 dark:text-orange-400" />
                                Lulus Mepet
                              </span>
                            ) : (
                              <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60">
                                <CheckCircle2 className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                                Lulus KKM
                              </span>
                            )
                          ) : (
                            <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 text-[11px] font-bold text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60">
                              <XCircle className="h-3 w-3 text-rose-600 dark:text-rose-400" />
                              Belum Lulus
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                            {formatTanggalIndo(item.waktu_selesai || item.waktu_mulai)}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3 text-indigo-600 dark:text-indigo-400" />
                            {formatDurasi(item.durasi_detik)}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                            {item.jumlah_benar}/{item.total_soal} benar
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Nilai & Tombol Pembahasan / Hasil */}
                    <div className="relative z-[1] flex items-center justify-between md:justify-end gap-4 pt-2 md:pt-0 border-t md:border-t-0 border-slate-200/60 dark:border-white/[0.08]">
                      <div className="flex items-baseline gap-2 md:block md:text-right">
                        <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tabular-nums tracking-tight leading-none">
                          {nilaiBulat}
                        </div>
                        {infoGrade.grade && (
                          <div className="text-[11px] sm:text-xs font-bold text-emerald-600 dark:text-emerald-400 font-arabic-amiri">
                            {infoGrade.arab} ({infoGrade.label})
                          </div>
                        )}
                      </div>

                      <Link
                        href={`/ujian/${item.ujian_id}/hasil?percobaan_id=${item.id}`}
                        prefetch={true}
                        className="inline-flex min-h-[38px] sm:min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-800/90 px-3.5 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-blue-600 dark:hover:text-blue-400 transition-colors shadow-xs"
                      >
                        <span>Pembahasan</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      <ModalShareUjian
        ujian={ujianDibagikan}
        onTutup={() => setUjianDibagikan(null)}
      />

      <ModalShareWeb
        terbuka={modalShareWebTerbuka}
        namaSitus={namaSitus}
        onTutup={() => setModalShareWebTerbuka(false)}
      />
    </div>
  );
}
