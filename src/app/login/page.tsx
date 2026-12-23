import { redirect } from "next/navigation";
import Antigravity from "@/components/Antigravity";
import LoginForm from "@/components/LoginForm";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { validasiPathLanjut } from "@/lib/akses-kelas";
import { cekGoogleAuthAktif } from "@/lib/google-auth";
import { cekStatusInstalasi } from "@/lib/instalasi";
import { buatMetadataWebUtama } from "@/lib/og-utama";
import { ambilPengaturanSitus } from "@/lib/pengaturan";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return buatMetadataWebUtama("login");
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; lanjut?: string }>;
}) {
  const sp = await searchParams;
  const statusInstalasi = await cekStatusInstalasi();
  if (
    statusInstalasi.status === "belum_terinstal" ||
    statusInstalasi.status === "env_belum_siap"
  ) {
    redirect("/install");
  }

  const [pengguna, pengaturan, googleAktif] = await Promise.all([
    dapatkanPenggunaSaatIni(),
    ambilPengaturanSitus(),
    cekGoogleAuthAktif(),
  ]);
  if (pengguna) {
    const tujuanLanjut = validasiPathLanjut(sp.lanjut, pengguna.profil.peran);
    if (tujuanLanjut) {
      redirect(tujuanLanjut);
    }
    if (
      pengguna.profil.peran === "admin" ||
      pengguna.profil.peran === "editor_soal"
    ) {
      redirect("/admin");
    }
    redirect("/ujian");
  }

  const lanjutUntukForm = validasiPathLanjut(sp.lanjut, "admin");

  return (
    <div className="relative h-dvh overflow-hidden md:h-auto md:min-h-dvh md:overflow-visible flex flex-col md:items-center md:justify-center bg-gradient-to-br from-[#3730a3] via-[#1e3a8a] to-[#172554] md:bg-none md:bg-[#eef1f6] md:dark:bg-slate-950 md:px-4 md:py-6 sm:md:p-8">
      {/* Latar partikel interaktif Antigravity (khusus desktop di belakang card login) */}
      <div
        aria-hidden="true"
        className="hidden md:block fixed inset-0 z-0 pointer-events-none"
      >
        <Antigravity
          colors={["#5227FF", "#3b82f6", "#818cf8"]}
          count={1500}
          magnetRadius={9}
          ringRadius={7}
          particleSize={0.9}
          autoAnimate={true}
        />
      </div>

      <div className="relative z-10 flex-1 md:flex-none flex flex-col md:items-center md:justify-center w-full">
        <LoginForm
          namaSitus={pengaturan.nama_situs}
          logoUrl={pengaturan.logo_url}
          googleAktif={googleAktif}
          pendaftaranTerbuka={pengaturan.pendaftaran_terbuka !== false}
          errorAwal={sp.error || null}
          lanjutAwal={lanjutUntukForm}
        />
      </div>
    </div>
  );
}
