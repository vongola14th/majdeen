import Link from "next/link";
import { notFound } from "next/navigation";
import { Lock, BookMarked, Clock, ArrowLeft } from "lucide-react";
import SakelarTema from "@/components/SakelarTema";
import PersiapanUjian from "@/components/PersiapanUjian";
import { wajibLogin } from "@/lib/auth";
import { cekPrasyaratUjian } from "@/lib/akses-kelas";
import { ambilPengaturanSitus } from "@/lib/pengaturan";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import type { Ujian } from "@/types/database";

export const dynamic = "force-dynamic";

function dapatkanInisial(nama?: string | null): string {
  if (!nama) return "AR";
  const kata = nama.trim().split(" ");
  if (kata.length >= 2) {
    return (kata[0][0] + kata[1][0]).toUpperCase();
  }
  return kata[0].slice(0, 2).toUpperCase();
}

export default async function PersiapanUjianPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const adminDb = buatKlienSupabaseAdmin();
  const [{ id }, { profil }, pengaturan] = await Promise.all([
    params,
    wajibLogin({ wajibProfilLengkap: true }),
    ambilPengaturanSitus(),
  ]);
  const { data: ujianData, error } = await adminDb
    .from("ujian")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error || !ujianData) {
    notFound();
  }

  const ujian = ujianData as Ujian;
  const inisial = dapatkanInisial(profil.nama_lengkap);

  const [hasilPrasyarat, { count: jumlahSoalAktif }] = await Promise.all([
    cekPrasyaratUjian(
      adminDb,
      ujian.id,
      ujian.kelas_id,
      profil.id,
      profil.peran
    ),
    adminDb
      .from("soal")
      .select("id", { count: "exact", head: true })
      .eq("ujian_id", ujian.id)
      .eq("dihapus", false)
      .eq("status", "aktif"),
  ]);

  return (
    <div className="min-h-dvh bg-slate-50 dark:bg-[#090d16] text-slate-900 dark:text-slate-100 transition-colors duration-200">
      {/* Header Minimalis Terfokus Ujian: Bebas Navigasi Menu Luar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0d121f]/95 backdrop-blur-xl px-4 py-3 shadow-xs">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/ujian"
              className={`h-9 w-9 shrink-0 overflow-hidden rounded-xl shadow-sm ring-1 ${
                pengaturan.logo_url?.trim()
                  ? "ring-slate-200/80 dark:ring-white/20 bg-white dark:bg-slate-900"
                  : "ring-white/20 bg-gradient-to-tr from-blue-700 to-indigo-600 p-1"
              }`}
              title="Kembali ke Katalog"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={pengaturan.logo_url?.trim() || "/arkana.webp"}
                alt={pengaturan.nama_situs}
                className={`h-full w-full ${
                  pengaturan.logo_url?.trim() ? "object-cover" : "object-contain"
                }`}
              />
            </Link>
            <div>
              <span className="text-sm font-black tracking-tight text-slate-900 dark:text-white block">
                {pengaturan.nama_situs}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 block -mt-0.5">
                Ruang Persiapan Ujian
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <SakelarTema ringkas />
            <div className="flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-800">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-xs font-black text-white">
                {inisial}
              </div>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 hidden sm:inline max-w-[120px] truncate">
                {profil.nama_lengkap}
              </span>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-6 sm:py-8 space-y-6">
        {!hasilPrasyarat.diizinkan ? (
          <div className="glass-card rounded-3xl p-6 sm:p-10 border border-amber-200/80 dark:border-amber-800/60 shadow-xl space-y-5 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
              {hasilPrasyarat.alasan === "jeda_ulang_aktif" ? (
                <Clock className="h-8 w-8" />
              ) : (
                <Lock className="h-8 w-8" />
              )}
            </div>
            <div className="space-y-2 max-w-lg mx-auto">
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                {hasilPrasyarat.alasan === "butuh_gabung_kelas"
                  ? "Khusus Anggota Kelas"
                  : hasilPrasyarat.alasan === "materi_wajib_belum_selesai"
                  ? "Selesaikan Materi Prasyarat Terlebih Dahulu"
                  : hasilPrasyarat.alasan === "jeda_ulang_aktif"
                  ? "Jeda Muraja'ah Aktif"
                  : "Ujian Belum Dapat Diakses"}
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {hasilPrasyarat.pesan}
              </p>
            </div>

            {hasilPrasyarat.materiBelumSelesai &&
              hasilPrasyarat.materiBelumSelesai.length > 0 && (
                <div className="max-w-md mx-auto space-y-2 text-left">
                  {hasilPrasyarat.materiBelumSelesai.map((m) => (
                    <Link
                      key={m.id}
                      href={`/materi/${m.id}`}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/70 px-4 py-3 hover:border-blue-500 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <BookMarked className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
                        <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {m.judul}
                        </span>
                      </div>
                      <span className="shrink-0 rounded-full bg-blue-50 dark:bg-blue-950/60 px-2.5 py-0.5 text-xs font-bold text-blue-700 dark:text-blue-300">
                        {m.persen_simak}%
                      </span>
                    </Link>
                  ))}
                </div>
              )}

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                href="/materi"
                className="inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-blue-600/25 hover:bg-blue-500 transition-colors"
              >
                <BookMarked className="h-4 w-4" />
                <span>Buka Materi Belajar</span>
              </Link>
              <Link
                href="/ujian"
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-5 py-2.5 text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Kembali ke Katalog</span>
              </Link>
            </div>
          </div>
        ) : (
          <PersiapanUjian
            ujian={ujian}
            namaPeserta={profil.nama_lengkap || "Peserta"}
            emailPeserta={profil.email}
            jumlahSoalAktif={jumlahSoalAktif ?? undefined}
          />
        )}
      </main>
    </div>
  );
}
