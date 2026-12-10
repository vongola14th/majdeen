import Link from "next/link";
import { ArrowLeft, Trophy } from "lucide-react";
import AppShellPeserta from "@/components/AppShellPeserta";
import LeaderboardPublik from "@/components/LeaderboardPublik";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { ambilPengaturanSitus } from "@/lib/pengaturan";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export default async function LeaderboardPage() {
  const adminDb = buatKlienSupabaseAdmin();

  const [sesi, pengaturan, { data: daftarUjianRaw }] = await Promise.all([
    dapatkanPenggunaSaatIni(),
    ambilPengaturanSitus(),
    adminDb
      .from("ujian")
      .select("id, judul")
      .eq("status", "terbit")
      .order("created_at", { ascending: false }),
  ]);

  const daftarUjian = (daftarUjianRaw || []) as Array<{ id: string; judul: string }>;

  return (
    <AppShellPeserta
      namaSitus={pengaturan.nama_situs}
      logoUrl={pengaturan.logo_url}
      namaPengguna={sesi?.profil.nama_lengkap || null}
      peran={sesi?.profil.peran || "peserta"}
    >
      <div className="space-y-4 sm:space-y-6">
        {/* Header Title */}
        <div className="glass-card rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-xl sm:rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
              <Trophy className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg font-black text-slate-900 dark:text-white sm:text-2xl truncate">
                Papan Peringkat Prestasi
              </h1>
              <p className="mt-0.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400 line-clamp-2 sm:line-clamp-none">
                Peringkat capaian prestasi peserta berdasarkan nilai tertinggi dan kecepatan pengerjaan ulangan.
              </p>
            </div>
          </div>
        </div>

        {/* Konten Leaderboard */}
        <LeaderboardPublik daftarUjianAwal={daftarUjian} />
      </div>
    </AppShellPeserta>
  );
}
