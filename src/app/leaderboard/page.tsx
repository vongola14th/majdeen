import { Trophy } from "lucide-react";
import AppShellPeserta from "@/components/AppShellPeserta";
import HeaderHalamanAdmin from "@/components/HeaderHalamanAdmin";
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
        <HeaderHalamanAdmin
          badge="Peringkat"
          ikon={<Trophy className="h-3 w-3" />}
          judul="Papan Peringkat"
          deskripsi="Peringkat peserta berdasarkan nilai tertinggi dan kecepatan pengerjaan."
        />

        {/* Konten Leaderboard */}
        <LeaderboardPublik daftarUjianAwal={daftarUjian} />
      </div>
    </AppShellPeserta>
  );
}
