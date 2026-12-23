import { Trophy } from "lucide-react";
import AppShellPeserta from "@/components/AppShellPeserta";
import HeaderHalamanAdmin from "@/components/HeaderHalamanAdmin";
import LeaderboardPublik from "@/components/LeaderboardPublik";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { ambilSetKelasDiakses } from "@/lib/akses-kelas";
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
      .select("id, judul, kelas_id")
      .eq("status", "terbit")
      .order("created_at", { ascending: false }),
  ]);

  const setKelasDiakses = await ambilSetKelasDiakses(
    adminDb,
    sesi?.user.id ?? null,
    sesi?.profil.peran ?? null
  );

  const daftarUjian = (daftarUjianRaw || [])
    .filter(
      (u: { id: string; judul: string; kelas_id?: string | null }) =>
        !u.kelas_id || setKelasDiakses.has(u.kelas_id)
    )
    .map((u: { id: string; judul: string }) => ({ id: u.id, judul: u.judul }));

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
