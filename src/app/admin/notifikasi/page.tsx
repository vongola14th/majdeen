import { wajibLogin } from "@/lib/auth";
import { ambilPengaturanSitusSegar } from "@/lib/pengaturan";
import DasborNotifikasiAdmin from "@/components/DasborNotifikasiAdmin";

export const metadata = {
  title: "Push Notifikasi — Admin",
};

export default async function HalamanNotifikasiAdmin() {
  await wajibLogin({
    peranDiizinkan: ["admin"],
    wajibProfilLengkap: true,
  });

  const pengaturan = await ambilPengaturanSitusSegar();

  return (
    <DasborNotifikasiAdmin
      namaSitus={pengaturan.nama_situs}
      logoUrl={pengaturan.logo_url}
    />
  );
}
