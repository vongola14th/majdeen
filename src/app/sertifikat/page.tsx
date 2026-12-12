import AppShellPeserta from "@/components/AppShellPeserta";
import HeaderHalamanAdmin from "@/components/HeaderHalamanAdmin";
import DaftarSertifikatPeserta, {
  type ItemSertifikat,
} from "@/components/DaftarSertifikatPeserta";
import { wajibLogin } from "@/lib/auth";
import { ambilPengaturanSitus } from "@/lib/pengaturan";
import { pastikanSertifikatTerbit } from "@/lib/sertifikat-server";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import { Award, Sparkles, GraduationCap, CheckCircle2 } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function SertifikatPage() {
  const [{ profil }, pengaturan] = await Promise.all([
    wajibLogin(),
    ambilPengaturanSitus(),
  ]);

  const adminDb = buatKlienSupabaseAdmin();

  // 0. Sinkronkan percobaan lulus yang belum punya baris sertifikat (khusus ujian yang mengaktifkan sertifikat)
  const [{ data: percobaanLulus }, { data: sertifikatAwal }] = await Promise.all([
    adminDb
      .from("percobaan_ujian")
      .select("id, ujian_id, nilai, grade, waktu_selesai, ujian:ujian_id(judul, aktif_sertifikat)")
      .eq("peserta_id", profil.id)
      .eq("lulus", true)
      .neq("status", "dianulir"),
    adminDb
      .from("sertifikat")
      .select("percobaan_id")
      .eq("peserta_id", profil.id),
  ]);

  const setSudahAda = new Set(
    (sertifikatAwal || []).map((s: { percobaan_id: string }) => s.percobaan_id)
  );
  const perluTerbit = (percobaanLulus || []).filter(
    (p: any) => !setSudahAda.has(p.id) && Boolean(p.ujian?.aktif_sertifikat)
  );
  if (perluTerbit.length > 0) {
    await Promise.all(
      perluTerbit.map((p: any) =>
        pastikanSertifikatTerbit(adminDb, {
          percobaanId: p.id,
          pesertaId: profil.id,
          ujianId: p.ujian_id,
          namaPeserta: profil.nama_lengkap || profil.email || "Peserta Ujian",
          judulUjian: p.ujian?.judul || "Ujian Pembelajaran",
          nilai: Number(p.nilai) || 0,
          grade: p.grade,
          waktuSelesai: p.waktu_selesai,
          namaPenyelenggara: pengaturan.nama_situs || "ArkanaCBT",
        }).catch(() => null)
      )
    );
  }

  // 1. Ambil sertifikat peserta yang berstatus 'valid' & ujiannya masih mengaktifkan sertifikat
  const { data: certsRaw } = await adminDb
    .from("sertifikat")
    .select(
      "id, kode_verifikasi, percobaan_id, ujian_id, terbit_pada, status, ujian:ujian_id(judul, aktif_sertifikat), percobaan:percobaan_id(nilai, grade)"
    )
    .eq("peserta_id", profil.id)
    .eq("status", "valid")
    .order("terbit_pada", { ascending: false });

  const daftarSertifikat: ItemSertifikat[] = (certsRaw || [])
    .filter((c: any) => Boolean(c.ujian?.aktif_sertifikat))
    .map((c: any) => ({
    id: c.id,
    kode_verifikasi: c.kode_verifikasi,
    percobaan_id: c.percobaan_id,
    ujian_id: c.ujian_id,
    judul_ujian: c.ujian?.judul || "Ujian",
    nilai: Number(c.percobaan?.nilai || 0),
    grade: c.percobaan?.grade || null,
    terbit_pada: c.terbit_pada,
  }));

  return (
    <AppShellPeserta
      namaSitus={pengaturan.nama_situs}
      logoUrl={pengaturan.logo_url}
      namaPengguna={profil.nama_lengkap}
      peran={profil.peran}
    >
      <div className="w-full space-y-5 sm:space-y-6">
        {/* 1. HEADER SERTIFIKAT */}
        <HeaderHalamanAdmin
          badge="Sertifikat"
          ikon={<Award className="h-3 w-3" />}
          judul="Sertifikat Kelulusan"
          deskripsi="Unduh sertifikat PDF/PNG atau bagikan tautan verifikasi resmi Anda."
          aksi={
            <div className="inline-flex items-center gap-2.5 rounded-xl border border-amber-200/80 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/40 px-3.5 py-2">
              <Award className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0" />
              <div className="flex items-baseline gap-1.5">
                <span className="text-lg font-black text-slate-900 dark:text-white tabular-nums">
                  {daftarSertifikat.length}
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  Sertifikat
                </span>
              </div>
            </div>
          }
        />

        {/* ============================================================== */}
        {/* 2. DAFTAR KARTU SERTIFIKAT MANDIRI                             */}
        {/* ============================================================== */}
        <DaftarSertifikatPeserta
          daftarSertifikat={daftarSertifikat}
          namaPeserta={profil.nama_lengkap || "Peserta"}
        />
      </div>
    </AppShellPeserta>
  );
}
