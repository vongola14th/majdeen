import { Settings } from "lucide-react";
import PengaturanSitusForm from "@/components/PengaturanSitus";
import HeaderHalamanAdmin from "@/components/HeaderHalamanAdmin";
import { wajibLogin } from "@/lib/auth";
import { ambilPengaturanSitusSegar } from "@/lib/pengaturan";

export const dynamic = "force-dynamic";

export default async function AdminPengaturanPage() {
  const [{ profil }, pengaturan] = await Promise.all([
    wajibLogin({
      peranDiizinkan: ["admin"], // HANYA ADMIN
      wajibProfilLengkap: true,
    }),
    ambilPengaturanSitusSegar(),
  ]);

  return (
    <div className="space-y-6">
      <HeaderHalamanAdmin
        badge="Sistem"
        ikon={<Settings className="h-3 w-3" />}
        judul="Pengaturan Situs"
        deskripsi="Atur identitas situs, logo, ambang predikat, dan preferensi."
      />

      <PengaturanSitusForm profilAwal={profil} pengaturanAwal={pengaturan} />
    </div>
  );
}
