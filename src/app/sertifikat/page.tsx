import AppShellPeserta from "@/components/AppShellPeserta";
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

  // 0. Sinkronkan percobaan lulus yang belum punya baris sertifikat (mis. dari ujian sebelumnya)
  const [{ data: percobaanLulus }, { data: sertifikatAwal }] = await Promise.all([
    adminDb
      .from("percobaan_ujian")
      .select("id, ujian_id, nilai, grade, waktu_selesai, ujian:ujian_id(judul)")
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
    (p: { id: string }) => !setSudahAda.has(p.id)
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

  // 1. Ambil sertifikat peserta yang berstatus 'valid'
  const { data: certsRaw } = await adminDb
    .from("sertifikat")
    .select(
      "id, kode_verifikasi, percobaan_id, ujian_id, terbit_pada, status, ujian:ujian_id(judul), percobaan:percobaan_id(nilai, grade)"
    )
    .eq("peserta_id", profil.id)
    .eq("status", "valid")
    .order("terbit_pada", { ascending: false });

  const daftarSertifikat: ItemSertifikat[] = (certsRaw || []).map((c: any) => ({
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
        {/* ============================================================== */}
        {/* 1. HERO BANNER SERTIFIKAT                                      */}
        {/* ============================================================== */}
        <section
          aria-label="Kredensial & Sertifikat"
          className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#1e3a8a] p-4 sm:p-7 text-white shadow-xl shadow-slate-900/10 border border-slate-800"
        >
          <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-blue-500/15 blur-3xl" />
          <div className="pointer-events-none absolute -left-16 -bottom-16 h-64 w-64 rounded-full bg-indigo-500/15 blur-3xl" />

          <div className="relative z-10 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/20 px-3 py-1 text-xs font-semibold text-blue-300 backdrop-blur-md border border-blue-400/30">
                  <Sparkles className="h-3.5 w-3.5 text-blue-400" />
                  Kredensial & Kelulusan
                </span>
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs text-slate-300">
                  {pengaturan.nama_situs}
                </span>
              </div>

              <h1 className="text-2xl font-black tracking-tight sm:text-3xl text-white">
                Sertifikat Kelulusan
              </h1>
              <p className="max-w-2xl text-xs sm:text-sm text-slate-300 leading-relaxed">
                Koleksi sertifikat resmi atas capaian ulangan Anda. Unduh dalam format PDF/PNG atau bagikan tautan verifikasi keaslian publik.
              </p>
            </div>

            <div className="flex items-center gap-2.5 rounded-2xl bg-white/10 px-5 py-3 backdrop-blur-md border border-white/15 shrink-0 self-start sm:self-center">
              <Award className="h-6 w-6 text-orange-400 shrink-0" />
              <div>
                <p className="text-[10px] uppercase font-bold text-slate-300 tracking-wider">
                  Total Sertifikat
                </p>
                <p className="text-xl font-black text-white tabular-nums">
                  {daftarSertifikat.length}
                </p>
              </div>
            </div>
          </div>
        </section>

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
