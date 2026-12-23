"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookMarked,
  CheckCircle2,
  Clock,
  FileText,
  Headphones,
  KeyRound,
  Lock,
  Play,
  ShieldCheck,
  Sparkles,
  Video,
  X,
  Loader2,
  AlertCircle,
  Globe,
  Layers,
  Award,
} from "lucide-react";
import type { AlasanKunciMateri, StatusGerbangUjian } from "@/lib/jalur-belajar";
import type { JenisMediaMateri, ModeAksesKelas, ModeAlurKelas, StatusKelas } from "@/types/database";

export interface ItemMateriKatalog {
  id: string;
  judul: string;
  urutan: number;
  jenis_media: JenisMediaMateri;
  durasi_detik: number | null;
  punya_pdf: boolean;
  punya_audio: boolean;
  jadwal_rilis: string | null;
  sudah_rilis: boolean;
  terbuka: boolean;
  alasan_kunci: AlasanKunciMateri;
  materi_penghambat_judul: string | null;
  ujian_penghambat_judul: string | null;
  persen_simak: number;
  selesai_simak: boolean;
  tuntas_jalur: boolean;
  gerbang: StatusGerbangUjian | null;
}

export interface ItemKelasKatalog {
  id: string;
  judul: string;
  deskripsi: string | null;
  mode_akses: ModeAksesKelas;
  mode_alur: ModeAlurKelas;
  status: StatusKelas;
  total_materi: number;
  total_tuntas: number;
  persen_kelas: number;
  materi: ItemMateriKatalog[];
}

function formatDurasi(detik: number | null): string {
  if (!detik || detik <= 0) return "";
  const jam = Math.floor(detik / 3600);
  const mnt = Math.floor((detik % 3600) / 60);
  const sisa = detik % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return jam > 0 ? `${jam}:${pad(mnt)}:${pad(sisa)}` : `${pad(mnt)}:${pad(sisa)}`;
}

export default function HalamanKatalogMateri({
  daftarKelas,
  kodeGabungAwal = null,
  adalahStaf = false,
}: {
  daftarKelas: ItemKelasKatalog[];
  kodeGabungAwal?: string | null;
  adalahStaf?: boolean;
}) {
  const router = useRouter();
  const [modalGabungTerbuka, setModalGabungTerbuka] = useState(Boolean(kodeGabungAwal));
  const [kodeInput, setKodeInput] = useState(kodeGabungAwal || "");
  const [pratinjauKelas, setPratinjauKelas] = useState<{
    id: string;
    judul: string;
    deskripsi: string | null;
    sudah_anggota: boolean;
  } | null>(null);
  const [memuatPratinjau, setMemuatPratinjau] = useState(false);
  const [memuatGabung, setMemuatGabung] = useState(false);
  const [errorGabung, setErrorGabung] = useState<string | null>(null);
  const [suksesGabung, setSuksesGabung] = useState<string | null>(null);

  // Tutup modal Gabung Kelas dengan Escape
  useEffect(() => {
    if (!modalGabungTerbuka) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalGabungTerbuka(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalGabungTerbuka]);

  // Jika dibuka lewat /materi?kode=XXXXXXXX, muat pratinjau tanpa mutasi GET
  useEffect(() => {
    if (!kodeGabungAwal || kodeGabungAwal.length !== 8) return;
    let aktif = true;
    setMemuatPratinjau(true);
    fetch(`/api/materi/gabung?kode=${encodeURIComponent(kodeGabungAwal)}`)
      .then((r) => r.json().then((d) => ({ ok: r.ok, data: d })))
      .then(({ ok, data }) => {
        if (!aktif) return;
        if (ok && data.kelas) {
          setPratinjauKelas({
            ...data.kelas,
            sudah_anggota: Boolean(data.sudah_anggota),
          });
        } else {
          setErrorGabung(data.error || "Kode kelas tidak valid.");
        }
      })
      .catch(() => {
        if (aktif) setErrorGabung("Gagal memeriksa kode kelas.");
      })
      .finally(() => {
        if (aktif) setMemuatPratinjau(false);
      });
    return () => {
      aktif = false;
    };
  }, [kodeGabungAwal]);

  async function tanganiGabungKelas(e: React.FormEvent) {
    e.preventDefault();
    setErrorGabung(null);
    setSuksesGabung(null);
    const bersih = kodeInput.toUpperCase().replace(/[^A-Z0-9]/g, "").trim();
    if (bersih.length !== 8) {
      setErrorGabung("Kode gabung harus terdiri dari 8 karakter huruf/angka.");
      return;
    }

    setMemuatGabung(true);
    try {
      const res = await fetch("/api/materi/gabung", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kode: bersih }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorGabung(data.error || "Gagal bergabung ke kelas.");
        setMemuatGabung(false);
        return;
      }
      setSuksesGabung(data.pesan || "Berhasil bergabung ke kelas!");
      setMemuatGabung(false);
      setTimeout(() => {
        setModalGabungTerbuka(false);
        router.replace("/materi");
        router.refresh();
      }, 900);
    } catch {
      setErrorGabung("Gangguan koneksi. Silakan coba lagi.");
      setMemuatGabung(false);
    }
  }

  const totalMateriSemua = daftarKelas.reduce((s, k) => s + k.total_materi, 0);
  const totalTuntasSemua = daftarKelas.reduce((s, k) => s + k.total_tuntas, 0);
  const persenTotal =
    totalMateriSemua > 0
      ? Math.round((totalTuntasSemua / totalMateriSemua) * 100)
      : 0;

  return (
    <div className="space-y-4 sm:space-y-7">
      {/* Hero Banner — Ringkas di Mobile, Lega di Desktop */}
      <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#1e3a8a] p-4 sm:p-7 text-white shadow-xl border border-slate-800">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-blue-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -left-16 -bottom-16 h-56 w-56 rounded-full bg-indigo-500/20 blur-3xl" />

        <div className="relative z-10 flex flex-col gap-3 sm:gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1 max-w-2xl">
            <h1 className="text-lg sm:text-2xl md:text-3xl font-black tracking-tight">
              Materi Belajar &amp; Kelas
            </h1>
            <p className="hidden sm:block text-sm text-slate-300 leading-relaxed">
              Simak rekaman kajian, ringkasan, dan lampiran PDF secara runtut lalu
              uji pemahaman Anda lewat evaluasi terhubung.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setErrorGabung(null);
              setSuksesGabung(null);
              setPratinjauKelas(null);
              setModalGabungTerbuka(true);
            }}
            className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl sm:rounded-2xl bg-white px-4 py-2 text-xs sm:text-sm font-bold text-slate-900 shadow-lg hover:bg-blue-50 transition-all active:scale-95 cursor-pointer shrink-0"
          >
            <KeyRound className="h-4 w-4 text-blue-600" />
            <span>Gabung Kelas Privat</span>
          </button>
        </div>

        {/* Statistik Ringkas 3 Kolom Padat */}
        <div className="relative z-10 mt-3.5 sm:mt-5 grid grid-cols-3 gap-2 sm:gap-3 border-t border-white/10 pt-3 sm:pt-4">
          <div className="rounded-xl sm:rounded-2xl bg-white/10 px-2.5 py-2 sm:px-3.5 sm:py-2.5 backdrop-blur-md">
            <p className="text-[10px] sm:text-[11px] font-semibold text-blue-200 truncate">
              Kelas Aktif
            </p>
            <p className="text-base sm:text-2xl font-black tabular-nums">
              {daftarKelas.length}
            </p>
          </div>
          <div className="rounded-xl sm:rounded-2xl bg-white/10 px-2.5 py-2 sm:px-3.5 sm:py-2.5 backdrop-blur-md">
            <p className="text-[10px] sm:text-[11px] font-semibold text-blue-200 truncate">
              Tuntas
            </p>
            <p className="text-base sm:text-2xl font-black tabular-nums">
              {totalTuntasSemua}/{totalMateriSemua}
            </p>
          </div>
          <div className="rounded-xl sm:rounded-2xl bg-white/10 px-2.5 py-2 sm:px-3.5 sm:py-2.5 backdrop-blur-md">
            <p className="text-[10px] sm:text-[11px] font-semibold text-blue-200 truncate">
              Progres
            </p>
            <p className="text-base sm:text-2xl font-black tabular-nums">
              {persenTotal}%
            </p>
          </div>
        </div>
      </div>

      {/* Daftar Kelas */}
      {daftarKelas.length === 0 ? (
        <div className="glass-card rounded-2xl sm:rounded-3xl p-6 sm:p-10 text-center space-y-3 border border-slate-200/80 dark:border-slate-800">
          <div className="mx-auto flex h-12 w-12 sm:h-16 sm:w-16 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
            <BookMarked className="h-6 w-6 sm:h-8 sm:w-8" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
              Belum Ada Kelas Tersedia
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Jika Anda memiliki kode undangan Kelas Privat, klik tombol{" "}
              <strong>Gabung Kelas Privat</strong> di atas.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4 sm:space-y-6">
          {daftarKelas.map((kelas) => (
            <section
              key={kelas.id}
              className="glass-card rounded-2xl sm:rounded-3xl p-3.5 sm:p-6 border border-slate-200/80 dark:border-white/[0.08] shadow-lg space-y-3.5 sm:space-y-5"
            >
              {/* Header Kelas */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 sm:gap-4 border-b border-slate-200/70 dark:border-slate-800 pb-3 sm:pb-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] sm:text-[11px] font-bold ${
                        kelas.mode_akses === "tertutup"
                          ? "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60"
                          : "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60"
                      }`}
                    >
                      {kelas.mode_akses === "tertutup" ? (
                        <Lock className="h-3 w-3" />
                      ) : (
                        <Globe className="h-3 w-3" />
                      )}
                      {kelas.mode_akses === "tertutup" ? "Privat" : "Publik"}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 text-[10px] sm:text-[11px] font-bold text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60">
                      <Layers className="h-3 w-3" />
                      {kelas.mode_alur === "bertingkat"
                        ? "Bertingkat"
                        : "Bebas"}
                    </span>
                    {adalahStaf && kelas.status !== "terbit" && (
                      <span className="rounded-full bg-slate-200 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600 dark:text-slate-300">
                        {kelas.status}
                      </span>
                    )}
                  </div>
                  <h2 className="text-base sm:text-xl font-black text-slate-900 dark:text-white leading-snug">
                    {kelas.judul}
                  </h2>
                  {kelas.deskripsi && (
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 line-clamp-2 sm:line-clamp-none">
                      {kelas.deskripsi}
                    </p>
                  )}
                </div>

                {/* Progress Bar Kelas */}
                <div className="sm:w-52 shrink-0 space-y-1">
                  <div className="flex items-center justify-between text-[11px] sm:text-xs font-bold">
                    <span className="text-slate-500 dark:text-slate-400">
                      {kelas.total_tuntas}/{kelas.total_materi} Tuntas
                    </span>
                    <span className="text-blue-600 dark:text-blue-400 tabular-nums">
                      {kelas.persen_kelas}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-600 to-emerald-500 transition-all duration-500"
                      style={{ width: `${kelas.persen_kelas}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Daftar Materi dalam Kelas */}
              {kelas.materi.length === 0 ? (
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 py-2">
                  Belum ada materi yang diterbitkan pada kelas ini.
                </p>
              ) : (
                <div className="space-y-2">
                  {kelas.materi.map((m, idx) => {
                    const IkonMedia =
                      m.jenis_media === "video"
                        ? Video
                        : m.jenis_media === "audio"
                        ? Headphones
                        : FileText;

                    const pesanKunci =
                      m.alasan_kunci === "belum_rilis" && m.jadwal_rilis
                        ? `Tersedia ${new Date(m.jadwal_rilis).toLocaleString("id-ID")}`
                        : m.alasan_kunci === "gerbang_sebelumnya_belum_lulus"
                        ? `Lulus ujian "${m.ujian_penghambat_judul || m.materi_penghambat_judul}" dulu`
                        : m.alasan_kunci === "materi_sebelumnya_belum_selesai"
                        ? `Selesaikan "${m.materi_penghambat_judul}" dulu`
                        : null;

                    const kontenBaris = (
                      <div
                        className={`flex items-center justify-between gap-2.5 sm:gap-3 rounded-xl sm:rounded-2xl border p-3 sm:p-4 transition-all ${
                          m.tuntas_jalur
                            ? "border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20 hover:border-emerald-400"
                            : m.terbuka
                            ? "border-slate-200/80 dark:border-slate-800 bg-white/75 dark:bg-slate-900/60 hover:border-blue-400 dark:hover:border-blue-500/70 hover:shadow-md"
                            : "border-slate-200/60 dark:border-slate-800/60 bg-slate-100/70 dark:bg-slate-900/30 opacity-75"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0 flex-1">
                          <div
                            className={`flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl font-black text-xs ${
                              m.tuntas_jalur
                                ? "bg-emerald-600 text-white"
                                : m.terbuka
                                ? "bg-blue-600/10 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400"
                                : "bg-slate-200 dark:bg-slate-800 text-slate-500"
                            }`}
                          >
                            {m.tuntas_jalur ? (
                              <CheckCircle2 className="h-4 w-4 sm:h-5 sm:w-5" />
                            ) : !m.terbuka ? (
                              <Lock className="h-4 w-4" />
                            ) : (
                              <span>{idx + 1}</span>
                            )}
                          </div>

                          <div className="min-w-0 flex-1 space-y-0.5 sm:space-y-1">
                            <h3 className="text-xs sm:text-base font-bold text-slate-900 dark:text-white truncate">
                              {m.judul}
                            </h3>
                            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400">
                              <span className="inline-flex items-center gap-1 font-semibold capitalize">
                                <IkonMedia className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-blue-500" />
                                {m.jenis_media}
                              </span>
                              {m.durasi_detik ? (
                                <span className="inline-flex items-center gap-0.5 tabular-nums">
                                  <Clock className="h-3 w-3" />
                                  {formatDurasi(m.durasi_detik)}
                                </span>
                              ) : null}
                              {m.punya_pdf && (
                                <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-semibold">
                                  PDF
                                </span>
                              )}
                              {m.punya_audio && m.jenis_media === "video" && (
                                <span className="hidden sm:inline rounded-md bg-indigo-50 dark:bg-indigo-950/60 px-1.5 py-0.5 font-semibold text-indigo-600 dark:text-indigo-300">
                                  Audio Hemat
                                </span>
                              )}
                              {m.gerbang && (
                                <span
                                  className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-bold ${
                                    m.gerbang.lulus
                                      ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                                      : "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300"
                                  }`}
                                >
                                  <Award className="h-3 w-3" />
                                  {m.gerbang.lulus ? "Lulus" : "Ujian"}
                                </span>
                              )}
                            </div>
                            {pesanKunci && (
                              <p className="text-[10px] sm:text-[11px] font-semibold text-amber-700 dark:text-amber-400 truncate">
                                🔒 {pesanKunci}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                          {m.terbuka ? (
                            <>
                              {m.persen_simak > 0 && !m.selesai_simak && (
                                <span className="rounded-full bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 text-[10px] sm:text-xs font-bold text-blue-700 dark:text-blue-300 tabular-nums">
                                  {m.persen_simak}%
                                </span>
                              )}
                              <span className="inline-flex min-h-[36px] sm:min-h-[40px] items-center gap-1 rounded-xl bg-blue-600 px-2.5 sm:px-3.5 py-1.5 text-[11px] sm:text-xs font-bold text-white shadow-sm">
                                <Play className="h-3 w-3 sm:h-3.5 sm:w-3.5 fill-current" />
                                <span className="hidden xs:inline sm:inline">
                                  {m.selesai_simak
                                    ? "Ulangi"
                                    : m.persen_simak > 0
                                    ? "Lanjut"
                                    : "Simak"}
                                </span>
                              </span>
                            </>
                          ) : (
                            <span className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-slate-200/80 dark:bg-slate-800 px-2.5 py-1.5 text-[11px] sm:text-xs font-bold text-slate-500 dark:text-slate-400">
                              <Lock className="h-3.5 w-3.5" />
                              <span className="hidden sm:inline">Terkunci</span>
                            </span>
                          )}
                        </div>
                      </div>
                    );

                    return m.terbuka ? (
                      <Link key={m.id} href={`/materi/${m.id}`} className="block">
                        {kontenBaris}
                      </Link>
                    ) : (
                      <div key={m.id}>{kontenBaris}</div>
                    );
                  })}
                </div>
              )}
            </section>
          ))}
        </div>
      )}

      {/* Modal Konfirmasi / Input Gabung Kelas Privat */}
      {modalGabungTerbuka && (
        <div
          onClick={() => setModalGabungTerbuka(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-2xl space-y-4 sm:space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl sm:rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">
                    Gabung Kelas Privat
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Masukkan 8 karakter kode undangan dari pengajar.
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Tutup modal"
                onClick={() => setModalGabungTerbuka(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {memuatPratinjau && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                <span>Memeriksa informasi kelas...</span>
              </div>
            )}

            {pratinjauKelas && (
              <div className="rounded-2xl border border-blue-200 dark:border-blue-800/60 bg-blue-50/70 dark:bg-blue-950/40 p-4 space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Konfirmasi Kelas Tujuan
                </p>
                <p className="text-sm font-black text-slate-900 dark:text-white">
                  {pratinjauKelas.judul}
                </p>
                {pratinjauKelas.deskripsi && (
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {pratinjauKelas.deskripsi}
                  </p>
                )}
                {pratinjauKelas.sudah_anggota && (
                  <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 pt-1">
                    Anda sudah tergabung di kelas ini.
                  </p>
                )}
              </div>
            )}

            {errorGabung && (
              <div className="flex items-start gap-2 rounded-2xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 p-3 text-xs font-semibold text-rose-700 dark:text-rose-300">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{errorGabung}</span>
              </div>
            )}

            {suksesGabung && (
              <div className="flex items-start gap-2 rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 p-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{suksesGabung}</span>
              </div>
            )}

            <form onSubmit={tanganiGabungKelas} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Kode Gabung (8 Karakter)
                </label>
                <input
                  type="text"
                  maxLength={8}
                  value={kodeInput}
                  onChange={(e) =>
                    setKodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))
                  }
                  placeholder="CONTOH: K7M9P2XQ"
                  className="h-12 w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 text-center font-mono text-lg font-black tracking-[0.25em] text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/20"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalGabungTerbuka(false)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={memuatGabung}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-600/25 hover:bg-blue-500 disabled:opacity-60 cursor-pointer"
                >
                  {memuatGabung && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Gabung Sekarang</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
