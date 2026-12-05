import DasborHasilAdmin from "@/components/DasborHasilAdmin";
import { wajibLogin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminHasilPage() {
  await wajibLogin({
    peranDiizinkan: ["admin"],
    wajibProfilLengkap: true,
  });

  return (
    <div className="space-y-6">
      <DasborHasilAdmin />
    </div>
  );
}
