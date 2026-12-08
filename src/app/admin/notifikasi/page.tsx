import { wajibLogin } from "@/lib/auth";
import { ambilPengaturanSitus } from "@/lib/pengaturan";
import DasborNotifikasiAdmin from "@/components/DasborNotifikasiAdmin";

export const metadata = {
  title: "Push Notifikasi — Admin",
};

export default async function HalamanNotifikasiAdmin() {
  await wajibLogin({
    peranDiizinkan: ["admin"],
    wajibProfilLengkap: true,
  });

  const pengaturan = await ambilPengaturanSitus();

  return <DasborNotifikasiAdmin namaSitus={pengaturan.nama_situs} />;
}
