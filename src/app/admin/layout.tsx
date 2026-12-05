import { wajibLogin } from "@/lib/auth";
import { ambilPengaturanSitus } from "@/lib/pengaturan";
import AdminLayoutShell from "@/components/AdminLayoutShell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [{ user, profil }, pengaturan] = await Promise.all([
    wajibLogin({
      peranDiizinkan: ["admin", "editor_soal"],
      wajibProfilLengkap: true,
    }),
    ambilPengaturanSitus(),
  ]);

  return (
    <AdminLayoutShell
      namaSitus={pengaturan.nama_situs}
      namaPengguna={profil.nama_lengkap}
      peran={profil.peran}
      email={user.email}
    >
      {children}
    </AdminLayoutShell>
  );
}
