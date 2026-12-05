import DasborUjian from "@/components/DasborUjian";
import { wajibLogin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminUjianPage() {
  await wajibLogin({
    peranDiizinkan: ["admin", "editor_soal"],
    wajibProfilLengkap: true,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
          Dasbor Ujian & Bank Soal
        </h1>
        <p className="mt-1 text-base text-slate-600 dark:text-slate-400">
          Buat ujian baru, atur jadwal serta aturan penilaian, dan kelola bank soal setiap ujian.
        </p>
      </div>

      <DasborUjian />
    </div>
  );
}
