import AppShellPeserta from "@/components/AppShellPeserta";
import ProfilForm from "@/components/ProfilForm";
import { apakahProfilLengkap, wajibLogin } from "@/lib/auth";
import { validasiPathLanjut } from "@/lib/akses-kelas";
import { ambilPengaturanSitus } from "@/lib/pengaturan";
import { User, Sparkles, ShieldCheck, AlertCircle } from "lucide-react";

export const dynamic = "force-dynamic";

function dapatkanInisial(nama?: string | null, email?: string | null): string {
  if (nama && nama.trim()) {
    const kata = nama.trim().split(" ");
    if (kata.length >= 2) {
      return (kata[0][0] + kata[1][0]).toUpperCase();
    }
    return kata[0].slice(0, 2).toUpperCase();
  }
  if (email) {
    return email.slice(0, 2).toUpperCase();
  }
  return "AR";
}

export default async function ProfilPage({
  searchParams,
}: {
  searchParams: Promise<{ lengkapi?: string; lanjut?: string }>;
}) {
  const [{ profil }, pengaturan, params] = await Promise.all([
    wajibLogin(),
    ambilPengaturanSitus(),
    searchParams,
  ]);
  const wajibLengkapi =
    params.lengkapi === "1" && !apakahProfilLengkap(profil);
  const lanjutTujuan = validasiPathLanjut(params.lanjut, profil.peran);
  const inisial = dapatkanInisial(profil.nama_lengkap, profil.email);

  return (
    <AppShellPeserta
      namaSitus={pengaturan.nama_situs}
      logoUrl={pengaturan.logo_url}
      namaPengguna={profil.nama_lengkap}
      peran={profil.peran}
    >
      <div className="w-full space-y-8">
        {/* ============================================================== */}
        {/* 1. HERO PROFILE CARD (GLASSMORPHISM NEON ELEGAN)               */}
        {/* ============================================================== */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#1e3a8a] p-6 sm:p-8 text-white shadow-xl shadow-slate-900/10 border border-slate-800">
          <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-blue-500/15 blur-3xl" />
          <div className="pointer-events-none absolute -left-16 -bottom-16 h-64 w-64 rounded-full bg-indigo-500/15 blur-3xl" />

          <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div className="flex items-center gap-5">
              {/* Avatar Inisial Modern */}
              <div className="relative shrink-0">
                <div className="flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-xl sm:text-2xl font-black text-white shadow-lg shadow-blue-500/30 border border-white/20">
                  {inisial}
                </div>
                <div className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white shadow-sm ring-2 ring-slate-900">
                  <ShieldCheck className="h-3.5 w-3.5 stroke-[3]" />
                </div>
              </div>

              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/20 px-2.5 py-0.5 text-xs font-semibold text-blue-300 backdrop-blur-md border border-blue-400/30">
                    <Sparkles className="h-3 w-3 text-blue-400" />
                    Pengaturan Profil & Akun
                  </span>

                  {wajibLengkapi ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-orange-500/20 px-2.5 py-0.5 text-xs font-bold text-orange-300 border border-orange-400/30">
                      <AlertCircle className="h-3 w-3 text-orange-400" />
                      Profil Belum Lengkap
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-semibold text-emerald-300 border border-emerald-400/30">
                      <ShieldCheck className="h-3 w-3 text-emerald-400" />
                      Akun Aktif
                    </span>
                  )}
                </div>

                <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white truncate">
                  {profil.nama_lengkap || "Peserta ArkanaCBT"}
                </h1>
                <p className="text-xs sm:text-sm text-slate-300 truncate">
                  {profil.email}
                  {profil.nomor_whatsapp ? ` • WhatsApp: ${profil.nomor_whatsapp}` : ""}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* ============================================================== */}
        {/* 2. FORM PENGATURAN PROFIL & AKUN                               */}
        {/* ============================================================== */}
        <ProfilForm
          profil={profil}
          wajibLengkapi={wajibLengkapi}
          lanjutTujuan={lanjutTujuan}
        />
      </div>
    </AppShellPeserta>
  );
}
