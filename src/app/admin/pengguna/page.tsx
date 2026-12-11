import { Users } from "lucide-react";
import KelolaPengguna from "@/components/KelolaPengguna";
import HeaderHalamanAdmin from "@/components/HeaderHalamanAdmin";
import { wajibLogin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminPenggunaPage() {
  const { profil } = await wajibLogin({
    peranDiizinkan: ["admin"], // HANYA ADMIN
    wajibProfilLengkap: true,
  });

  return (
    <div className="space-y-6">
      <HeaderHalamanAdmin
        badge="Akses"
        ikon={<Users className="h-3 w-3" />}
        judul="Pengguna & Peran"
        deskripsi="Kelola akun peserta, penugasan staf, dan izin pendaftaran."
      />

      <KelolaPengguna adminEmail={profil.email} />
    </div>
  );
}
