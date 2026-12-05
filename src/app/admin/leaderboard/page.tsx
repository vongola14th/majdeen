import LeaderboardAdmin from "@/components/LeaderboardAdmin";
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
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
          Papan Peringkat Peserta
        </h1>
        <p className="mt-1 text-base text-slate-600 dark:text-slate-400">
          Pantau peringkat mingguan dan bulanan peserta dengan data lengkap nama, skor, durasi pengerjaan, dan tingkat kelulusan.
        </p>
      </div>

      <LeaderboardAdmin daftarUjianAwal={daftarUjian} />
    </div>
  );
}
