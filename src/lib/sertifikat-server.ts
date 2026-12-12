import type { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import { dapatkanInfoGrade } from "@/lib/grade";
import { rapikanNamaPeserta } from "@/lib/nama";
import { buatPrefixKodeSertifikat } from "@/lib/sertifikat";
import type { Sertifikat, TemplateSertifikat } from "@/types/database";

function buatKodeSertifikat(namaSitus?: string): string {
  const prefix = buatPrefixKodeSertifikat(namaSitus);
  const acak = Math.random().toString(36).substring(2, 7).toUpperCase();
  const waktu = Date.now().toString(36).slice(-4).toUpperCase();
  return `${prefix}-${waktu}-${acak}`;
}

/**
 * Mengambil atau menerbitkan baris sertifikat di `public.sertifikat`
 * untuk percobaan ujian yang dinyatakan lulus (`lulus = true`).
 */
export async function pastikanSertifikatTerbit(
  adminDb: ReturnType<typeof buatKlienSupabaseAdmin>,
  params: {
    percobaanId: string;
    pesertaId: string;
    ujianId: string;
    namaPeserta: string;
    judulUjian: string;
    nilai: number;
    grade: string | null | undefined;
    waktuSelesai: string | null | undefined;
    namaPenyelenggara?: string;
  }
): Promise<{ sertifikat: Sertifikat | null; templateAktif: TemplateSertifikat | null }> {
  let { data: templateAktif } = await adminDb
    .from("template_sertifikat")
    .select("*")
    .eq("aktif", true)
    .maybeSingle();

  if (!templateAktif) {
    const { data: firstTemplate } = await adminDb
      .from("template_sertifikat")
      .select("*")
      .limit(1)
      .maybeSingle();
    templateAktif = firstTemplate;
  }

  const { data: sertifikatAda } = await adminDb
    .from("sertifikat")
    .select("*")
    .eq("percobaan_id", params.percobaanId)
    .maybeSingle();

  if (sertifikatAda) {
    return {
      sertifikat: sertifikatAda as Sertifikat,
      templateAktif: (templateAktif as TemplateSertifikat) || null,
    };
  }

  const infoGrade = dapatkanInfoGrade(params.grade);
  const kodeVerifikasi = buatKodeSertifikat(params.namaPenyelenggara);
  const gradeLabelDenganArab = infoGrade.grade
    ? `${infoGrade.label} (${infoGrade.arab})`
    : "";

  const snapshotData = {
    nama_peserta: rapikanNamaPeserta(params.namaPeserta) || "Peserta Ujian",
    judul_ujian: params.judulUjian || "Ujian Pembelajaran",
    nilai: Number(params.nilai) || 0,
    grade: infoGrade.grade,
    grade_label: gradeLabelDenganArab,
    tanggal_lulus: params.waktuSelesai || new Date().toISOString(),
    kode_verifikasi: kodeVerifikasi,
    penyelenggara: params.namaPenyelenggara || "ArkanaCBT",
  };

  const { data: sertifikatBaru, error } = await adminDb
    .from("sertifikat")
    .insert({
      kode_verifikasi: kodeVerifikasi,
      percobaan_id: params.percobaanId,
      peserta_id: params.pesertaId,
      ujian_id: params.ujianId,
      template_id: (templateAktif as { id?: string } | null)?.id || null,
      snapshot_data_json: snapshotData,
      snapshot_template_json: templateAktif || {},
      status: "valid",
    })
    .select("*")
    .single();

  if (error || !sertifikatBaru) {
    return {
      sertifikat: null,
      templateAktif: (templateAktif as TemplateSertifikat) || null,
    };
  }

  return {
    sertifikat: sertifikatBaru as Sertifikat,
    templateAktif: (templateAktif as TemplateSertifikat) || null,
  };
}
