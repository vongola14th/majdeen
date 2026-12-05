import KelolaPengguna from "@/components/KelolaPengguna";
import { wajibLogin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminPenggunaPage() {
  const { profil } = await wajibLogin({
    peranDiizinkan: ["admin"], // HANYA ADMIN
    wajibProfilLengkap: true,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
          Kelola Pengguna dan Peran
        </h1>
        <p className="mt-1 text-base text-slate-600 dark:text-slate-400">
          Tetapkan Admin dan Editor Soal berdasarkan email, kelola staf, serta pantau seluruh peserta.
        </p>
      </div>

      <KelolaPengguna adminEmail={profil.email} />
    </div>
  );
}
