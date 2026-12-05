"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Lock } from "lucide-react";
import { buatKlienSupabaseBrowser } from "@/lib/supabase/client";

export default function AturUlangKataSandiPage() {
  const router = useRouter();

  const [sandiBaru, setSandiBaru] = useState("");
  const [konfirmasi, setKonfirmasi] = useState("");
  const [memuat, setMemuat] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sukses, setSukses] = useState(false);

  async function tanganiSimpan(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (sandiBaru.length < 6) {
      setError("Kata sandi baru minimal 6 karakter.");
      return;
    }
    if (sandiBaru !== konfirmasi) {
      setError("Konfirmasi kata sandi tidak cocok.");
      return;
    }

    setMemuat(true);
    const supabase = buatKlienSupabaseBrowser();
    const { error: updateErr } = await supabase.auth.updateUser({
      password: sandiBaru,
    });

    if (updateErr) {
      setError("Gagal memperbarui kata sandi. Tautan mungkin sudah kedaluwarsa.");
      setMemuat(false);
      return;
    }

    setSukses(true);
    setMemuat(false);
    setTimeout(() => {
      router.push("/ujian");
    }, 1500);
  }

  return (
    <div className="min-h-dvh flex items-center justify-center bg-[#f8fafc] dark:bg-[#090d16] text-slate-900 dark:text-slate-100 px-4 py-8 transition-colors duration-200">
      <div className="glass-card rounded-3xl w-full max-w-md p-6 sm:p-8 shadow-2xl border border-slate-200/80 dark:border-slate-800">
        <h1 className="text-2xl font-black text-slate-900 dark:text-white">
          Atur Ulang Kata Sandi
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          Masukkan kata sandi baru untuk akun Anda.
        </p>

        {error && (
          <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/80 dark:bg-rose-950/40 p-3.5 text-sm font-medium text-rose-600 dark:text-rose-400">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {sukses && (
          <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/80 dark:bg-emerald-950/40 p-3.5 text-sm font-medium text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
            <span>Kata sandi berhasil diperbarui. Mengalihkan...</span>
          </div>
        )}

        <form onSubmit={tanganiSimpan} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="sandi-baru"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300"
            >
              Kata Sandi Baru
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-3.5 left-3.5 h-5 w-5 text-slate-400" />
              <input
                id="sandi-baru"
                type="password"
                required
                value={sandiBaru}
                onChange={(e) => setSandiBaru(e.target.value)}
                placeholder="Minimal 6 karakter"
                className="min-h-[48px] w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 py-2.5 pr-4 pl-11 text-base text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#2563eb] focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="konfirmasi"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300"
            >
              Ulangi Kata Sandi Baru
            </label>
            <input
              id="konfirmasi"
              type="password"
              required
              value={konfirmasi}
              onChange={(e) => setKonfirmasi(e.target.value)}
              placeholder="Ketik ulang kata sandi baru"
              className="min-h-[48px] w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 px-4 py-2.5 text-base text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#2563eb] focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <button
            type="submit"
            disabled={memuat || sukses}
            className="tombol-utama w-full !min-h-[48px]"
          >
            {memuat ? "Menyimpan..." : "Simpan Kata Sandi Baru"}
          </button>
        </form>
      </div>
    </div>
  );
}
