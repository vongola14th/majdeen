import { wajibLogin } from "@/lib/auth";
import { cekGoogleAuthAktif } from "@/lib/google-auth";
import { ambilPengaturanSitus } from "@/lib/pengaturan";
import AdminLayoutShell from "@/components/AdminLayoutShell";

export const dynamic = "force-dynamic";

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
      {children}
    </AdminLayoutShell>
  );
}
