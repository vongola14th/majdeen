import DesainerSertifikat from "@/components/DesainerSertifikat";
import { wajibLogin } from "@/lib/auth";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import { ambilPengaturanSitusSegar } from "@/lib/pengaturan";
import { ELEMEN_DEFAULT_SERTIFIKAT } from "@/lib/sertifikat";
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

  const template: TemplateSertifikat = (templateData as TemplateSertifikat) || {
    id: "default-template",
    nama: "Template Sertifikat Standar",
    adalah_bawaan: true,
    aktif: true,
    latar_path: "/sertifikat-dummy.png",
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
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
          Desainer Template Sertifikat Canvas
        </h1>
        <p className="mt-1 text-base text-slate-600 dark:text-slate-400">
          Atur tata letak elemen sertifikat, seret langsung koordinat X/Y di canvas, sesuaikan tipografi 15 Google Fonts, dan uji pratinjau cetak PDF secara real-time.
        </p>
      </div>

      <DesainerSertifikat
        templateAwal={template}
        daftarContohLulus={daftarContohLulus}
        logoUrl={pengaturanSitus.logo_url}
      />
    </div>
  );
}
