import { Trophy } from "lucide-react";
import LeaderboardAdmin from "@/components/LeaderboardAdmin";
import HeaderHalamanAdmin from "@/components/HeaderHalamanAdmin";
import { wajibLogin } from "@/lib/auth";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export default async function AdminLeaderboardPage() {
  await wajibLogin({
    peranDiizinkan: ["admin", "editor_soal"],
    wajibProfilLengkap: true,
  });

  const adminDb = buatKlienSupabaseAdmin();
  const { data: daftarUjianRaw } = await adminDb
    .from("ujian")
    .select("id, judul")
    .eq("status", "terbit")
    .order("created_at", { ascending: false });

  const daftarUjian = (daftarUjianRaw || []) as Array<{ id: string; judul: string }>;

  return (
    <div className="space-y-6">
      <HeaderHalamanAdmin
        badge="Peringkat"
        ikon={<Trophy className="h-3 w-3" />}
        judul="Papan Peringkat"
        deskripsi="Lihat peringkat peserta mingguan, bulanan, dan keseluruhan."
      />

      <LeaderboardAdmin daftarUjianAwal={daftarUjian} />
    </div>
  );
}
