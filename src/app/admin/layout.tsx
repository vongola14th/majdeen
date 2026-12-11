import type { Metadata } from "next";
import { wajibLogin } from "@/lib/auth";
import { cekGoogleAuthAktif } from "@/lib/google-auth";
import { ambilPengaturanSitus } from "@/lib/pengaturan";
import AdminLayoutShell from "@/components/AdminLayoutShell";
import BannerInstallPwa from "@/components/BannerInstallPwa";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  icons: {
    icon: [
      { url: "/arkana-favicon.png", type: "image/png", sizes: "64x64" },
      { url: "/arkana-icon.svg?v=2", type: "image/svg+xml" },
    ],
    shortcut: "/arkana-favicon.png",
  },
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [{ user, profil }, pengaturan, googleAktif] = await Promise.all([
    wajibLogin({
      peranDiizinkan: ["admin", "editor_soal"],
      wajibProfilLengkap: true,
    }),
    ambilPengaturanSitus(),
    cekGoogleAuthAktif(),
  ]);

  return (
    <AdminLayoutShell
      namaSitus={pengaturan.nama_situs}
      namaPengguna={profil.nama_lengkap}
      peran={profil.peran}
      email={user.email}
      googleAktif={googleAktif}
    >
      <BannerInstallPwa
        namaSitus={pengaturan.nama_situs}
        logoUrl={pengaturan.logo_url}
        varian="inline"
      />
      {children}
    </AdminLayoutShell>
  );
}
