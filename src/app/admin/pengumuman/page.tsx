import { wajibLogin } from "@/lib/auth";
import KelolaPengumumanAdmin from "@/components/KelolaPengumumanAdmin";

export const metadata = {
  title: "Pengumuman & Kegiatan — Admin",
};

export default async function HalamanPengumumanAdmin() {
  await wajibLogin({
    peranDiizinkan: ["admin"],
    wajibProfilLengkap: true,
  });

  return <KelolaPengumumanAdmin />;
}
