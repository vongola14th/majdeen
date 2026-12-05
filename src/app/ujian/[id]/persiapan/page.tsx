import Link from "next/link";
import { notFound } from "next/navigation";
import { GraduationCap, ArrowLeft, ShieldCheck } from "lucide-react";
import SakelarTema from "@/components/SakelarTema";
import PersiapanUjian from "@/components/PersiapanUjian";
import { wajibLogin } from "@/lib/auth";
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

  return (
    <div className="min-h-dvh bg-slate-50 dark:bg-[#090d16] text-slate-900 dark:text-slate-100 transition-colors duration-200">
      {/* Header Minimalis Terfokus Ujian: Bebas Navigasi Menu Luar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0d121f]/95 backdrop-blur-xl px-4 py-3 shadow-xs">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/ujian"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-700 to-blue-500 text-white shadow-sm"
              title="Kembali ke Katalog"
            >
              <GraduationCap className="h-5 w-5" />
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
        <PersiapanUjian
          ujian={ujian}
          namaPeserta={profil.nama_lengkap || "Peserta"}
          emailPeserta={profil.email}
        />
      </main>
    </div>
  );
}
