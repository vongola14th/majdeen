import { notFound } from "next/navigation";
import { wajibLogin } from "@/lib/auth";
import { ambilPengaturanSitus } from "@/lib/pengaturan";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import AppShellPeserta from "@/components/AppShellPeserta";
import DetailPengumumanClient from "@/components/DetailPengumumanClient";
import type { Pengumuman } from "@/types/database";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const adminDb = buatKlienSupabaseAdmin();
  const { data } = await adminDb
    .from("pengumuman")
    .select("judul, isi_ringkas")
    .eq("id", id)
    .maybeSingle();

  return {
    title: data?.judul || "Detail Pengumuman",
    description: data?.isi_ringkas || undefined,
  };
}

export default async function HalamanDetailPengumuman({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, { profil }, pengaturan] = await Promise.all([
    params,
    wajibLogin({ wajibProfilLengkap: true }),
    ambilPengaturanSitus(),
  ]);

  const adminDb = buatKlienSupabaseAdmin();
  const { data } = await adminDb
    .from("pengumuman")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!data || (!data.aktif && profil.peran !== "admin")) {
    notFound();
  }

  return (
    <AppShellPeserta
      namaSitus={pengaturan.nama_situs}
      logoUrl={pengaturan.logo_url}
      namaPengguna={profil.nama_lengkap}
      peran={profil.peran}
    >
      <DetailPengumumanClient item={data as Pengumuman} />
    </AppShellPeserta>
  );
}
