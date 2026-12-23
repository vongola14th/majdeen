import { redirect } from "next/navigation";
import { BookMarked } from "lucide-react";
import HeaderHalamanAdmin from "@/components/HeaderHalamanAdmin";
import KelolaKelasDanMateri from "@/components/admin/KelolaKelasDanMateri";
import { bolehBacaStaf, dapatkanPenggunaSaatIni } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminMateriPage() {
  const sesi = await dapatkanPenggunaSaatIni();
  if (!sesi || !bolehBacaStaf(sesi.profil.peran)) {
    redirect("/ujian");
  }

  return (
    <div className="space-y-6">
      <HeaderHalamanAdmin
        badge="Akademik"
        ikon={<BookMarked className="h-3.5 w-3.5" />}
        judul="Kelas & Rekaman Materi"
        deskripsi="Kelola kelas publik/privat, jalur belajar bertingkat, rekaman video/audio, lampiran PDF, dan tautan ujian."
      />

      <KelolaKelasDanMateri peran={sesi.profil.peran} />
    </div>
  );
}
