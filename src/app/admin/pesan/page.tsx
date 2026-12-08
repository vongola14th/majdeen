import { wajibLogin } from "@/lib/auth";
import DasborPesanAdmin from "@/components/DasborPesanAdmin";

export const dynamic = "force-dynamic";

export default async function AdminPesanPage() {
  const { profil } = await wajibLogin({
    peranDiizinkan: ["admin", "editor_soal"],
    wajibProfilLengkap: true,
  });

  return <DasborPesanAdmin peran={profil.peran} />;
}
