import KelolaBankSoal from "@/components/KelolaBankSoal";
import { wajibLogin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminKelolaSoalPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await wajibLogin({
    peranDiizinkan: ["admin", "editor_soal"],
    wajibProfilLengkap: true,
  });

  return (
    <div className="space-y-6">
      <KelolaBankSoal ujianId={id} />
    </div>
  );
}
