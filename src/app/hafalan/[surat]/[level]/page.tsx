import { redirect } from "next/navigation";
import ArenaBermainJuz30 from "@/components/juz30/ArenaBermainJuz30";
import { wajibLogin } from "@/lib/auth";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import {
  buatDaftarLevelSurat,
  cekSuratTerbuka,
  muatDataSuratJuz30,
} from "@/lib/juz30";
import { cekSkemaJuz30Tersedia } from "@/lib/juz30/server";
import type { ModeJuz30 } from "@/lib/juz30/tipe";

export const dynamic = "force-dynamic";

export default async function HalamanArenaJuz30({
  params,
  searchParams,
}: {
  params: Promise<{ surat: string; level: string }>;
  searchParams: Promise<{ mode?: string }>;
}) {
  const [{ profil }, p, sp] = await Promise.all([
    wajibLogin(),
    params,
    searchParams,
  ]);

  const nomorSurat = Number(p.surat);
  const nomorLevel = Number(p.level);
  const mode: ModeJuz30 = sp.mode === "murojaah" ? "murojaah" : "menghafal";

  if (!Number.isInteger(nomorSurat) || nomorSurat < 78 || nomorSurat > 114) {
    redirect("/hafalan");
  }

  const surat = await muatDataSuratJuz30(nomorSurat);
  if (!surat) redirect("/hafalan");

  const daftarLevel = buatDaftarLevelSurat(surat);
  const level = daftarLevel.find((l) => l.nomor_level === nomorLevel);
  if (!level) redirect("/hafalan");

  // Cek kunci 5 surat awal untuk peserta non-staf
  const adalahStaf = profil.peran === "admin" || profil.peran === "editor_soal";
  if (!adalahStaf) {
    const adminDb = buatKlienSupabaseAdmin();
    const tersedia = await cekSkemaJuz30Tersedia(adminDb);
    if (!tersedia) redirect("/hafalan");

    const { data: progresLulus } = await adminDb
      .from("progres_juz30")
      .select("nomor_surat")
      .eq("peserta_id", profil.id)
      .gte("bintang", 1);

    const setLulus = new Set<number>(
      (progresLulus || []).map((r: { nomor_surat: number }) => r.nomor_surat)
    );
    const akses = cekSuratTerbuka(nomorSurat, setLulus);
    if (!akses.terbuka) {
      redirect("/hafalan");
    }
  }

  const namaDepan = (profil.nama_lengkap || profil.email || "Peserta")
    .trim()
    .split(/\s+/)[0];

  return (
    <ArenaBermainJuz30
      key={`${surat.nomor}-${level.nomor_level}-${mode}`}
      surat={surat}
      level={level}
      totalLevelSurat={daftarLevel.length}
      modeAwal={mode}
      namaDepan={namaDepan}
      adalahDemoAdmin={false}
    />
  );
}
