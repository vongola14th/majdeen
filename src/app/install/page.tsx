import { redirect } from "next/navigation";
import Antigravity from "@/components/Antigravity";
import { cekStatusInstalasi } from "@/lib/instalasi";
import WizardInstalasi from "@/components/WizardInstalasi";
import KreditArkana from "@/components/KreditArkana";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Instalasi Awal — ArkanaCBT",
  description: "Wizard instalasi 1-klik ArkanaCBT untuk Vercel dan Supabase.",
};

export default async function InstallPage() {
  const cek = await cekStatusInstalasi();
  if (cek.status === "terinstal") {
    redirect("/");
  }

  return (
    <main className="relative min-h-dvh flex flex-col items-center justify-center bg-gradient-to-br from-[#3730a3] via-[#1e3a8a] to-[#172554] md:bg-none md:bg-[#eef1f6] md:dark:bg-slate-950 px-4 py-8 sm:py-12">
      {/* Latar partikel interaktif Antigravity (khusus desktop di belakang kartu instalasi) */}
      <div
        aria-hidden="true"
        className="hidden md:block fixed inset-0 z-0 pointer-events-none"
      >
        <Antigravity
          colors={["#5227FF", "#3b82f6", "#818cf8"]}
          count={1500}
          magnetRadius={9}
          ringRadius={7}
          particleSize={0.9}
          autoAnimate={true}
        />
      </div>

      <div className="relative z-10 w-full max-w-xl space-y-6">
        <div className="text-center space-y-1.5">
          <span className="inline-flex items-center rounded-full bg-white/15 md:bg-blue-50 md:dark:bg-blue-950/70 border border-white/25 md:border-blue-200 md:dark:border-blue-800/70 px-3 py-1 text-xs font-bold text-white md:text-[#2563eb] md:dark:text-blue-300">
            Penyiapan Awal ArkanaCBT
          </span>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white md:text-slate-900 md:dark:text-white">
            Selamat Datang!
          </h1>
          <p className="text-xs sm:text-sm text-blue-100 md:text-slate-600 md:dark:text-slate-400">
            Ikuti 3 langkah singkat ini untuk menyiapkan aplikasi ujian lembaga Anda.
          </p>
        </div>

        <WizardInstalasi />

        <div className="flex justify-center pt-2 text-blue-100 md:text-slate-500">
          <KreditArkana />
        </div>
      </div>
    </main>
  );
}
