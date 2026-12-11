import { BookOpen } from "lucide-react";
import DasborUjian from "@/components/DasborUjian";
import HeaderHalamanAdmin from "@/components/HeaderHalamanAdmin";
import { wajibLogin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminUjianPage() {
  await wajibLogin({
    peranDiizinkan: ["admin", "editor_soal"],
    wajibProfilLengkap: true,
  });

  return (
    <div className="space-y-6">
      <HeaderHalamanAdmin
        badge="Akademik"
        ikon={<BookOpen className="h-3 w-3" />}
        judul="Ujian & Soal"
        deskripsi="Kelola paket ujian, jadwal, dan bank soal."
      />

      <DasborUjian />
    </div>
  );
}
