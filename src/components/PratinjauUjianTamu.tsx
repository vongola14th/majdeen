"use client";

import { useState } from "react";
import Link from "next/link";
import {
  GraduationCap,
  Clock,
  BookOpen,
  Award,
  Lock,
  AlertCircle,
} from "lucide-react";
import SakelarTema from "@/components/SakelarTema";
import { buatKlienSupabaseBrowser } from "@/lib/supabase/client";
import type { ArahTeks } from "@/types/database";

export interface DataPratinjauSoal {
  pertanyaan_html: string;
  pertanyaan_dir: ArahTeks;
  gambar_soal_url: string | null;
  pilihan: Array<{
    label: "A" | "B" | "C" | "D";
    html: string;
    dir: ArahTeks;
    gambar_url: string | null;
  }>;
}

export interface PratinjauUjianTamuProps {
  namaSitus: string;
  ujian: {
    id: string;
    judul: string;
    deskripsi: string | null;
    durasi_menit: number;
    timer_aktif: boolean;
    jumlah_soal_tampil: number;
    nilai_kelulusan: number;
  };
  soalPertama: DataPratinjauSoal | null;
}

export default function PratinjauUjianTamu({
  namaSitus,
  ujian,
  soalPertama,
}: PratinjauUjianTamuProps) {
  const supabase = buatKlienSupabaseBrowser();
  const [memuatGoogle, setMemuatGoogle] = useState(false);
  const [pesanError, setPesanError] = useState<string | null>(null);

  async function tanganiLoginGoogle() {
    setPesanError(null);
    setMemuatGoogle(true);
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : process.env.NEXT_PUBLIC_SITE_URL || "";

    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(
          `/ujian/${ujian.id}/persiapan`
        )}`,
      },
    });

    if (error) {
      setPesanError("Gagal membuka login Google. Silakan coba lagi.");
      setMemuatGoogle(false);
    }
  }

  return (
    <div className="min-h-dvh bg-[#f4f7fb] dark:bg-[#090d16] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Header Ringkas */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-[#0d121f]/90 backdrop-blur-xl px-4 py-3">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-700 to-indigo-600 text-white shadow-sm">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <span className="text-sm font-black tracking-tight text-slate-900 dark:text-white block">
                {namaSitus}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 block -mt-0.5">
                Pratinjau Ujian
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <SakelarTema ringkas />
            <Link
              href={`/login?lanjut=${encodeURIComponent(`/ujian/${ujian.id}/persiapan`)}`}
              className="rounded-xl bg-blue-600 hover:bg-blue-500 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition-colors"
            >
              Masuk
            </Link>
          </div>
        </div>
      </header>

      {/* Konten Utama */}
      <main className="flex-1 mx-auto w-full max-w-3xl px-4 py-6 sm:py-8 space-y-5">
        {/* Header Informasi Ujian */}
        <div className="glass-card shadow-kartu-bawah rounded-2xl p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/60 px-3 py-1 text-[11px] font-bold text-blue-700 dark:text-blue-300">
              <BookOpen className="h-3.5 w-3.5" />
              Soal #1 dari {ujian.jumlah_soal_tampil}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 px-3 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              <Clock className="h-3.5 w-3.5" />
              {ujian.timer_aktif ? `${ujian.durasi_menit} Menit` : "Bebas Waktu"}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 px-3 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              <Award className="h-3.5 w-3.5" />
              KKM {ujian.nilai_kelulusan}
            </span>
          </div>

          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
            {ujian.judul}
          </h1>
          {ujian.deskripsi && (
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {ujian.deskripsi}
            </p>
          )}
        </div>

        {/* Kartu Soal Nomor 1 */}
        <div className="relative overflow-hidden rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl">
          <div className="p-5 sm:p-7 space-y-5 pb-52 select-none">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1 text-xs font-extrabold text-white shadow-xs">
                Soal Nomor 1
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-400">
                <Lock className="h-3.5 w-3.5" />
                Mode Pratinjau
              </span>
            </div>

            {soalPertama ? (
              <>
                {soalPertama.gambar_soal_url && (
                  <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={soalPertama.gambar_soal_url}
                      alt="Ilustrasi soal nomor 1"
                      className="max-h-56 w-auto mx-auto rounded-xl object-contain"
                    />
                  </div>
                )}

                <div
                  dir={soalPertama.pertanyaan_dir}
                  className={`prose prose-slate dark:prose-invert max-w-none text-base sm:text-lg font-medium leading-relaxed ${
                    soalPertama.pertanyaan_dir === "rtl"
                      ? "font-arabic-naskh text-xl leading-loose text-right"
                      : ""
                  }`}
                  dangerouslySetInnerHTML={{ __html: soalPertama.pertanyaan_html }}
                />

                {/* Pilihan Jawaban A, B, C, D */}
                <div className="space-y-2.5 pt-2">
                  {soalPertama.pilihan.map((opsi) => (
                    <div
                      key={opsi.label}
                      className="flex items-start gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-3.5"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-black text-slate-700 dark:text-slate-200 shadow-2xs">
                        {opsi.label}
                      </span>
                      <div
                        dir={opsi.dir}
                        className={`flex-1 text-sm sm:text-base text-slate-700 dark:text-slate-200 pt-1 ${
                          opsi.dir === "rtl" ? "font-arabic-naskh text-right text-lg" : ""
                        }`}
                        dangerouslySetInnerHTML={{ __html: opsi.html }}
                      />
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
                Masuk terlebih dahulu untuk mulai mengerjakan paket ujian ini.
              </p>
            )}
          </div>
        </div>
      </main>

      {/* ================================================================== */}
      {/* OVERLAY 50% BAWAH LAYAR: GRADUAL BLUR BERTINGKAT + TOMBOL GMAIL    */}
      {/* (Memblur seluruh kartu soal, jawaban, & border di belakang CTA)    */}
      {/* ================================================================== */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-20 h-[58dvh]"
      >
        {/* 10 lapis gradual blur mikro bertingkat (0.4px -> 14px) agar transisi super halus tanpa garis patah di Firefox/Chrome/Safari */}
        {[
          { tinggi: "100%", blur: "0.4px" },
          { tinggi: "93%", blur: "0.8px" },
          { tinggi: "86%", blur: "1.3px" },
          { tinggi: "79%", blur: "2px" },
          { tinggi: "72%", blur: "3px" },
          { tinggi: "65%", blur: "4.5px" },
          { tinggi: "58%", blur: "6.5px" },
          { tinggi: "50%", blur: "9px" },
          { tinggi: "42%", blur: "12px" },
          { tinggi: "34%", blur: "15px" },
        ].map((lapis, idx) => (
          <div
            key={idx}
            className="absolute inset-x-0 bottom-0"
            style={{
              height: lapis.tinggi,
              backdropFilter: `blur(${lapis.blur})`,
              WebkitBackdropFilter: `blur(${lapis.blur})`,
            }}
          />
        ))}
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#f4f7fb] via-[#f4f7fb]/65 to-transparent dark:from-[#090d16] dark:via-[#090d16]/65 dark:to-transparent"
        />
      </div>

      {/* Kotak CTA Login Gmail melayang di atas area gradual blur */}
      <div className="fixed inset-x-0 bottom-14 sm:bottom-20 z-30 px-4 sm:px-6 flex flex-col items-center justify-end text-center pointer-events-none">
        <div className="animate-melayang-halus pointer-events-auto relative overflow-hidden w-full max-w-md rounded-2xl border border-slate-200/90 dark:border-slate-700/80 bg-white/92 dark:bg-slate-900/92 backdrop-blur-xl p-5 sm:p-6 shadow-[0_34px_40px_-16px_rgba(15,23,42,0.48),0_18px_22px_-12px_rgba(15,23,42,0.32)] dark:shadow-[0_36px_44px_-14px_rgba(0,0,0,0.98),0_20px_24px_-10px_rgba(0,0,0,0.88)] space-y-3.5">
          {/* Cahaya lembut di bagian atas dalam card */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-blue-400/90 to-transparent dark:via-sky-300/85"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-14 left-1/2 -translate-x-1/2 h-28 w-64 rounded-full bg-blue-500/20 dark:bg-sky-400/25 blur-2xl"
          />

          <div className="relative z-10">
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
              Masuk untuk Mengerjakan Soal Ini
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Login cepat dengan akun Gmail Anda untuk menjawab soal, melihat skor, dan menyimpan riwayat ujian.
            </p>
          </div>

          {pesanError && (
            <div
              role="alert"
              className="flex items-center justify-center gap-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/60 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{pesanError}</span>
            </div>
          )}

          <button
            type="button"
            onClick={tanganiLoginGoogle}
            disabled={memuatGoogle}
            className="flex h-12 w-full items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 px-4 text-sm font-bold text-white shadow-lg shadow-blue-600/25 transition-all disabled:opacity-60 cursor-pointer"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white">
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
            </span>
            <span>
              {memuatGoogle
                ? "Mengarahkan ke Google..."
                : "Masuk dengan Google (Gmail)"}
            </span>
          </button>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Atau{" "}
            <Link
              href={`/login?lanjut=${encodeURIComponent(`/ujian/${ujian.id}/persiapan`)}`}
              className="font-bold text-blue-600 dark:text-blue-400 hover:underline"
            >
              masuk menggunakan email &amp; kata sandi
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
