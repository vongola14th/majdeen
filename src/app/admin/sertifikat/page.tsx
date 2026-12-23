import { Award } from "lucide-react";
import DesainerSertifikat from "@/components/DesainerSertifikat";
import HeaderHalamanAdmin from "@/components/HeaderHalamanAdmin";
import { wajibLogin } from "@/lib/auth";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import { ambilPengaturanSitusSegar } from "@/lib/pengaturan";
import {
  ELEMEN_DEFAULT_SERTIFIKAT,
  LATAR_DEFAULT_SERTIFIKAT,
} from "@/lib/sertifikat";
import type { TemplateSertifikat } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminSertifikatPage() {
  await wajibLogin({
    peranDiizinkan: ["admin", "editor_soal"],
    wajibProfilLengkap: true,
  });

  const adminDb = buatKlienSupabaseAdmin();

  // 1. Ambil template sertifikat aktif
  let { data: templateData } = await adminDb
    .from("template_sertifikat")
    .select("*")
    .eq("aktif", true)
    .maybeSingle();

  if (!templateData) {
    const { data: firstTemplate } = await adminDb
      .from("template_sertifikat")
      .select("*")
      .limit(1)
      .maybeSingle();
    templateData = firstTemplate;
  }

  const templateMentah = templateData as TemplateSertifikat | null;
  const latarEfektif =
    !templateMentah?.latar_path ||
    templateMentah.latar_path === "/sertifikat-dummy.png"
      ? LATAR_DEFAULT_SERTIFIKAT
      : templateMentah.latar_path;

  const template: TemplateSertifikat = templateMentah
    ? {
        ...templateMentah,
        latar_path: latarEfektif,
      }
    : {
        id: "default-template",
        nama: "Template Sertifikat Standar",
        adalah_bawaan: true,
        aktif: true,
        latar_path: LATAR_DEFAULT_SERTIFIKAT,
        lebar_asli: 1754,
        tinggi_asli: 1240,
        elemen_json: ELEMEN_DEFAULT_SERTIFIKAT,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

  // 2. Ambil contoh peserta lulus & logo situs untuk pratinjau
  const [{ data: pesertaLulusRaw }, pengaturanSitus] = await Promise.all([
    adminDb
      .from("percobaan_ujian")
      .select(
        "id, nilai, waktu_selesai, profil:peserta_id(nama_lengkap, email), ujian:ujian_id(judul)"
      )
      .eq("status", "selesai")
      .eq("lulus", true)
      .order("waktu_selesai", { ascending: false })
      .limit(15),
    ambilPengaturanSitusSegar(),
  ]);

  const daftarContohLulus = (pesertaLulusRaw || []).map((p: any) => ({
    id: p.id,
    nama_peserta: p.profil?.nama_lengkap || "Peserta Contoh",
    email_peserta: p.profil?.email || "peserta@arkana.id",
    judul_ujian: p.ujian?.judul || "Ujian Pembelajaran",
    nilai: Number(p.nilai) || 100,
    tanggal_lulus: p.waktu_selesai || new Date().toISOString(),
  }));

  return (
    <div className="space-y-6">
      <HeaderHalamanAdmin
        badge="Sertifikat"
        ikon={<Award className="h-3 w-3" />}
        judul="Ubah Tampilan Sertifikat"
        deskripsi="Atur latar, tata letak teks, font, dan QR verifikasi sertifikat."
      />

      <DesainerSertifikat
        templateAwal={template}
        daftarContohLulus={daftarContohLulus}
        logoUrl={pengaturanSitus.logo_url}
        namaSitus={pengaturanSitus.nama_situs}
      />
    </div>
  );
}
