"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Link2,
  Unlink,
  User,
  ShieldCheck,
  Mail,
  Phone,
  Lock,
  Sparkles,
  Loader2,
  LogOut,
} from "lucide-react";
import { buatKlienSupabaseBrowser } from "@/lib/supabase/client";
import type { Profil } from "@/types/database";

interface IdentitasRingkas {
  id: string;
  provider: string;
  email?: string;
}

export default function ProfilForm({
  profil,
  wajibLengkapi,
}: {
  profil: Profil;
  wajibLengkapi: boolean;
}) {
  const router = useRouter();
  const supabase = buatKlienSupabaseBrowser();

  const [nama, setNama] = useState(profil.nama_lengkap ?? "");
  const [wa, setWa] = useState(profil.nomor_whatsapp ?? "");
  const [memuat, setMemuat] = useState(false);
  const [sedangKeluar, setSedangKeluar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sukses, setSukses] = useState<string | null>(null);

  const [identitas, setIdentitas] = useState<IdentitasRingkas[]>([]);
  const [googleAktif, setGoogleAktif] = useState(true);

  useEffect(() => {
    let aktif = true;
    fetch("/api/auth/google-status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { googleAktif?: boolean } | null) => {
        if (aktif && typeof data?.googleAktif === "boolean") {
          setGoogleAktif(data.googleAktif);
        }
      })
      .catch(() => {});
    return () => {
      aktif = false;
    };
  }, []);
  const [memuatIdentitas, setMemuatIdentitas] = useState(true);

  useEffect(() => {
    async function muatIdentitas() {
      const { data } = await supabase.auth.getUserIdentities();
      if (data?.identities) {
        setIdentitas(
          data.identities.map((id) => ({
            id: id.identity_id,
            provider: id.provider,
            email: (id.identity_data?.email as string | undefined) ?? undefined,
          }))
        );
      }
      setMemuatIdentitas(false);
    }
    muatIdentitas();
  }, [supabase]);

  const adaEmail = identitas.some((i) => i.provider === "email");
  const googleId = identitas.find((i) => i.provider === "google");

  async function tanganiSimpan(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSukses(null);
    setMemuat(true);

    try {
      const res = await fetch("/api/profil", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nama_lengkap: nama,
          nomor_whatsapp: wa,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menyimpan profil.");
        setMemuat(false);
        return;
      }

      setSukses("Perubahan profil berhasil disimpan.");
      setMemuat(false);
      router.refresh();

      if (wajibLengkapi) {
        router.push(profil.peran === "peserta" ? "/ujian" : "/admin");
      }
    } catch {
      setError("Terjadi gangguan jaringan. Silakan coba lagi.");
      setMemuat(false);
    }
  }

  async function tanganiTautkanGoogle() {
    setError(null);
    const siteUrl = window.location.origin;
    const { error: linkErr } = await supabase.auth.linkIdentity({
      provider: "google",
      options: {
        redirectTo: `${siteUrl}/auth/callback?next=/profil`,
      },
    });
    if (linkErr) {
      if (linkErr.message.toLowerCase().includes("already")) {
        setError(
          "Akun Google tersebut sudah terhubung ke pengguna lain. Penautan ditolak untuk menjaga keamanan akun."
        );
      } else {
        setError(`Gagal menautkan Google: ${linkErr.message}`);
      }
    }
  }

  async function tanganiLepasGoogle() {
    if (!googleId) return;
    if (!adaEmail) {
      setError(
        "Tidak dapat melepas tautan Google karena Anda belum memiliki metode masuk email dan kata sandi yang aktif."
      );
      return;
    }

    setError(null);
    const { data: userIdentities } = await supabase.auth.getUserIdentities();
    const target = userIdentities?.identities.find(
      (i) => i.provider === "google"
    );
    if (!target) return;

    const { error: unlinkErr } = await supabase.auth.unlinkIdentity(target);
    if (unlinkErr) {
      setError(`Gagal melepas tautan Google: ${unlinkErr.message}`);
      return;
    }

    setIdentitas((prev) => prev.filter((i) => i.provider !== "google"));
    setSukses("Tautan Google berhasil dilepas dari akun Anda.");
  }

  const labelPeran =
    profil.peran === "admin"
      ? "Admin"
      : profil.peran === "editor_soal"
      ? "Editor Soal"
      : "Peserta";

  return (
    <div className="space-y-6">
      {wajibLengkapi && (
        <div className="flex items-start gap-3 rounded-2xl border border-orange-200 dark:border-orange-900/50 bg-orange-50/80 dark:bg-orange-950/40 p-4 text-sm font-medium text-orange-800 dark:text-orange-300 backdrop-blur-md">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-orange-500" />
          <div>
            <p className="font-bold">Lengkapi Profil Anda</p>
            <p className="text-xs text-orange-700/80 dark:text-orange-300/80 mt-0.5">
              Nama lengkap wajib diisi dengan benar karena akan dicetak otomatis pada sertifikat resmi.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-rose-200 dark:border-rose-900/50 bg-rose-50/80 dark:bg-rose-950/40 p-4 text-sm font-medium text-rose-800 dark:text-rose-300 backdrop-blur-md"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
          <span>{error}</span>
        </div>
      )}

      {sukses && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/80 dark:bg-emerald-950/40 p-4 text-sm font-medium text-emerald-800 dark:text-emerald-300 backdrop-blur-md"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
          <span>{sukses}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Form Data Diri Peserta */}
      <form
        onSubmit={tanganiSimpan}
        className="lg:col-span-7 glass-card rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl border border-slate-200/80 dark:border-slate-800/80 relative overflow-hidden"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800/80 pb-4">
          <div>
            <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
              <User className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              Informasi Akun Peserta
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Perbarui identitas profil dan kontak verifikasi Anda
            </p>
          </div>
          <span className="rounded-full bg-blue-50 dark:bg-blue-950/60 px-3.5 py-1 text-xs font-bold text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/60 w-fit">
            Hak Akses: {labelPeran}
          </span>
        </div>

        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Alamat Email Terdaftar
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="email"
                disabled
                value={profil.email}
                className="min-h-[48px] w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-800/60 pl-10 pr-4 py-2.5 text-sm text-slate-500 dark:text-slate-400 cursor-not-allowed font-medium"
              />
            </div>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
              Email digunakan sebagai ID permanen akun Anda.
            </p>
          </div>

          <div>
            <label
              htmlFor="nama_lengkap"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300"
            >
              Nama Lengkap Peserta <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id="nama_lengkap"
                type="text"
                required
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                placeholder="Masukkan nama lengkap Anda"
                className="min-h-[48px] w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 pl-10 pr-4 py-2.5 text-sm font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all"
              />
            </div>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
              Pastikan ejaan sesuai KTP/identitas resmi karena otomatis dicetak ke sertifikat.
            </p>
          </div>

          <div>
            <label
              htmlFor="nomor_whatsapp"
              className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300"
            >
              Nomor WhatsApp{" "}
              <span className="text-xs font-normal text-slate-400">(opsional)</span>
            </label>
            <div className="relative">
              <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id="nomor_whatsapp"
                type="tel"
                inputMode="tel"
                value={wa}
                onChange={(e) => setWa(e.target.value)}
                placeholder="Contoh: 081234567890"
                className="min-h-[48px] w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/80 pl-10 pr-4 py-2.5 text-sm font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-4 focus:ring-blue-500/15 transition-all"
              />
            </div>
          </div>
        </div>

        <div className="pt-2 flex items-center justify-end">
          <button
            type="submit"
            disabled={memuat}
            className="w-full sm:w-auto min-h-[46px] inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-2.5 text-sm font-bold text-white shadow-lg shadow-blue-600/30 hover:from-blue-500 hover:to-indigo-500 focus:outline-none focus:ring-4 focus:ring-blue-500/25 active:scale-[0.98] transition-all disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            {memuat ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Menyimpan Perubahan...</span>
              </>
            ) : (
              <span>Simpan Profil</span>
            )}
          </button>
        </div>
      </form>

      {/* Kolom Kanan: Metode Masuk & Tema */}
      <div className="lg:col-span-5 space-y-6">
      {/* Metode Masuk & Keamanan */}
      <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-5 shadow-xl border border-slate-200/80 dark:border-slate-800/80">
        <div className="border-b border-slate-200/80 dark:border-slate-800/80 pb-4">
          <h3 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Lock className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            Metode Masuk & Keamanan
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Kelola tautan akun Google dan kredensial autentikasi Anda
          </p>
        </div>

        {memuatIdentitas ? (
          <div className="flex items-center gap-2 text-xs text-slate-400 py-3">
            <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
            <span>Memeriksa status metode masuk...</span>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 p-4">
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  Email & Kata Sandi
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{profil.email}</p>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  adaEmail
                    ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                }`}
              >
                {adaEmail ? "Aktif" : "Belum Aktif"}
              </span>
            </div>

            <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">Google / Gmail</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {googleId
                    ? `Terhubung (${googleId.email || "Akun Google"})`
                    : "Belum terhubung"}
                </p>
              </div>
              {googleId ? (
                <button
                  type="button"
                  onClick={tanganiLepasGoogle}
                  disabled={!adaEmail}
                  className="min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-xs cursor-pointer"
                >
                  <Unlink className="h-4 w-4" />
                  <span>Lepas Tautan Google</span>
                </button>
              ) : (
                <div className="flex flex-col items-start sm:items-end gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (googleAktif) tanganiTautkanGoogle();
                    }}
                    disabled={!googleAktif}
                    className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-bold transition-colors shadow-xs ${
                      googleAktif
                        ? "border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 hover:bg-blue-100/70 dark:hover:bg-blue-900/40 cursor-pointer"
                        : "border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/40 text-slate-400 dark:text-slate-500 opacity-60 cursor-not-allowed"
                    }`}
                  >
                    <Link2 className="h-4 w-4" />
                    <span>Hubungkan Akun Google</span>
                  </button>
                  {!googleAktif && (
                    <span className="text-[11px] text-slate-400 dark:text-slate-500">
                      Login Google belum diaktifkan oleh Admin.
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Tombol Keluar Akun (Sangat penting untuk pengguna Mobile) */}
      <div className="glass-card rounded-3xl p-5 sm:p-6 shadow-xl border border-rose-200/70 dark:border-rose-900/50">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
              Sesi Akun
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Keluar dari akun Anda di perangkat ini
            </p>
          </div>
          <button
            type="button"
            disabled={sedangKeluar}
            onClick={async () => {
              setSedangKeluar(true);
              await supabase.auth.signOut();
              router.push("/login");
              router.refresh();
            }}
            className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 rounded-2xl border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/50 px-5 py-2.5 text-xs sm:text-sm font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/60 transition-colors cursor-pointer disabled:opacity-60"
          >
            {sedangKeluar ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Keluar...</span>
              </>
            ) : (
              <>
                <LogOut className="h-4 w-4" />
                <span>Keluar dari Akun</span>
              </>
            )}
          </button>
        </div>
      </div>
      </div>
      </div>
    </div>
  );
}
