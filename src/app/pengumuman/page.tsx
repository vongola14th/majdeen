import { wajibLogin } from "@/lib/auth";
import { ambilPengaturanSitus } from "@/lib/pengaturan";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import AppShellPeserta from "@/components/AppShellPeserta";
import MadingPengumuman from "@/components/MadingPengumuman";
import type { Pengumuman } from "@/types/database";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Pengumuman & Jadwal Kegiatan",
};

export default async function HalamanMadingPengumuman() {
  const [{ profil }, pengaturan] = await Promise.all([
    wajibLogin({ wajibProfilLengkap: true }),
    ambilPengaturanSitus(),
  ]);

  const adminDb = buatKlienSupabaseAdmin();
  const sekarangIso = new Date().toISOString();

  const { data } = await adminDb
    .from("pengumuman")
    .select("*")
    .eq("aktif", true)
    .lte("mulai_tayang", sekarangIso)
    .or(`berakhir_pada.is.null,berakhir_pada.gte.${sekarangIso}`)
    .order("disematkan", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(20);

  return (
    <AppShellPeserta
      namaSitus={pengaturan.nama_situs}
      logoUrl={pengaturan.logo_url}
      namaPengguna={profil.nama_lengkap}
      peran={profil.peran}
    >
      <MadingPengumuman daftarAktifAwal={(data || []) as Pengumuman[]} />
    </AppShellPeserta>
  );
}
