"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import KreditArkana from "@/components/KreditArkana";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  User,
  GraduationCap,
  Globe,
} from "lucide-react";
import { buatKlienSupabaseBrowser } from "@/lib/supabase/client";

type ModeForm = "masuk" | "daftar" | "lupa";

export default function LoginForm({
  namaSitus,
  logoUrl = null,
  googleAktif = true,
  pendaftaranTerbuka = true,
  errorAwal = null,
  lanjutAwal = null,
}: {
  namaSitus: string;
  logoUrl?: string | null;
  googleAktif?: boolean;
  pendaftaranTerbuka?: boolean;
  errorAwal?: string | null;
  lanjutAwal?: string | null;
}) {
  const router = useRouter();
  const supabase = buatKlienSupabaseBrowser();

  const [mode, setMode] = useState<ModeForm>("masuk");
  const [email, setEmail] = useState("");
  const [kataSandi, setKataSandi] = useState("");
  const [konfirmasiSandi, setKonfirmasiSandi] = useState("");
  const [tampilSandi, setTampilSandi] = useState(false);
  const [ingatSaya, setIngatSaya] = useState(true);
  const [memuat, setMemuat] = useState(false);
  const [pesanError, setPesanError] = useState<string | null>(
    errorAwal === "pendaftaran_ditutup"
      ? "Pendaftaran akun baru sedang ditutup. Akun Anda belum terdaftar — silakan hubungi administrator."
      : errorAwal === "autentikasi"
      ? "Gagal memverifikasi akun. Silakan coba masuk kembali."
      : null
  );
  const [pesanSukses, setPesanSukses] = useState<string | null>(null);

  const siteUrl =
    typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_SITE_URL || "";

  // Anti-BFCache: jika pengguna menekan tombol Back dan browser memulihkan /login dari cache
  // padahal sesi sudah aktif, langsung alihkan ke dasbor memakai replace()
  useEffect(() => {
    const alihkanJikaSudahLogin = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.user) return;
      let tujuan = "/ujian";
      const { data: profil } = await supabase
        .from("profil")
        .select("peran")
        .eq("id", session.user.id)
        .maybeSingle();
      if (
        profil?.peran === "admin" ||
        profil?.peran === "demo_admin" ||
        profil?.peran === "editor_soal"
      ) {
        tujuan = "/admin";
      }
      window.location.replace(tujuan);
    };

    const tanganiPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        void alihkanJikaSudahLogin();
      }
    };

    window.addEventListener("pageshow", tanganiPageShow);
    return () => {
      window.removeEventListener("pageshow", tanganiPageShow);
    };
  }, [supabase]);

  async function tanganiGoogle() {
    setPesanError(null);
    setMemuat(true);
    try {
      sessionStorage.setItem("arkana_oauth_guard", "1");
    } catch {
      // Abaikan jika sessionStorage tidak tersedia
    }
    const callbackUrl = lanjutAwal
      ? `${siteUrl}/auth/callback?next=${encodeURIComponent(lanjutAwal)}`
      : `${siteUrl}/auth/callback`;
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: callbackUrl,
        skipBrowserRedirect: true,
      },
    });
    if (error || !data?.url) {
      setPesanError("Gagal memulai masuk dengan Google. Silakan coba lagi.");
      setMemuat(false);
      return;
    }
    // Gunakan replace() agar halaman /login tidak tertinggal di history stack saat masuk ke OAuth Google
    window.location.replace(data.url);
  }

  async function tanganiSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPesanError(null);
    setPesanSukses(null);

    const emailBersih = email.trim().toLowerCase();
    if (!emailBersih) {
      setPesanError("Alamat email wajib diisi.");
      return;
    }

    setMemuat(true);

    try {
      if (mode === "masuk") {
        const { data: dataLogin, error } = await supabase.auth.signInWithPassword({
          email: emailBersih,
          password: kataSandi,
        });
        if (error) {
          setPesanError(
            "Email atau kata sandi tidak sesuai. Periksa kembali atau gunakan Google."
          );
          setMemuat(false);
          return;
        }

        let tujuan = "/ujian";
        let peranUser = "peserta";
        if (dataLogin.user) {
          const { data: profil } = await supabase
            .from("profil")
            .select("peran, profil_lengkap")
            .eq("id", dataLogin.user.id)
            .maybeSingle();
          peranUser = profil?.peran || "peserta";
          if (peranUser === "admin" || peranUser === "editor_soal") {
            tujuan = "/admin";
          }
          if (
            lanjutAwal &&
            lanjutAwal.startsWith("/") &&
            !lanjutAwal.startsWith("//") &&
            !lanjutAwal.startsWith("/\\")
          ) {
            const adalahStafUser =
              peranUser === "admin" ||
              peranUser === "demo_admin" ||
              peranUser === "editor_soal";
            if (!lanjutAwal.startsWith("/admin") || adalahStafUser) {
              tujuan = lanjutAwal;
            }
          }
          if (profil && !profil.profil_lengkap) {
            tujuan = lanjutAwal
              ? `/profil?lengkapi=1&lanjut=${encodeURIComponent(tujuan)}`
              : "/profil?lengkapi=1";
          }
        }

        try {
          sessionStorage.setItem("arkana_oauth_guard", "1");
        } catch {
          // Abaikan
        }
        window.location.assign(tujuan);
      } else if (mode === "daftar") {
        if (!pendaftaranTerbuka) {
          setPesanError(
            "Pendaftaran akun baru sedang ditutup oleh administrator."
          );
          setMemuat(false);
          return;
        }
        if (kataSandi.length < 6) {
          setPesanError("Kata sandi minimal 6 karakter.");
          setMemuat(false);
          return;
        }
        if (kataSandi !== konfirmasiSandi) {
          setPesanError("Konfirmasi kata sandi tidak cocok.");
          setMemuat(false);
          return;
        }
        const emailRedirectTo = lanjutAwal
          ? `${siteUrl}/auth/callback?next=${encodeURIComponent(lanjutAwal)}`
          : `${siteUrl}/auth/callback`;
        const { data, error } = await supabase.auth.signUp({
          email: emailBersih,
          password: kataSandi,
          options: {
            emailRedirectTo,
          },
        });
        if (error) {
          if (error.message.toLowerCase().includes("already registered")) {
            setPesanError(
              "Email ini sudah terdaftar. Silakan masuk dengan kata sandi atau Google."
            );
          } else {
            setPesanError(`Pendaftaran gagal: ${error.message}`);
          }
          setMemuat(false);
          return;
        }
        if (data.session) {
          const profilUrl = lanjutAwal
            ? `/profil?lengkapi=1&lanjut=${encodeURIComponent(lanjutAwal)}`
            : "/profil?lengkapi=1";
          window.location.assign(profilUrl);
        } else {
          setPesanSukses(
            "Pendaftaran berhasil. Silakan periksa kotak masuk email Anda untuk tautan verifikasi."
          );
          setMemuat(false);
        }
      } else if (mode === "lupa") {
        const { error } = await supabase.auth.resetPasswordForEmail(
          emailBersih,
          {
            redirectTo: `${siteUrl}/auth/callback?next=/atur-ulang-kata-sandi`,
          }
        );
        if (error) {
          setPesanError("Gagal mengirim email pemulihan kata sandi.");
          setMemuat(false);
          return;
        }
        setPesanSukses(
          "Tautan atur ulang kata sandi telah dikirim ke email Anda jika akun terdaftar."
        );
        setMemuat(false);
      }
    } catch {
      setPesanError("Terjadi gangguan koneksi. Silakan coba lagi.");
      setMemuat(false);
    }
  }

  return (
    <div className="relative flex-1 md:flex-none flex flex-col w-full md:max-w-[960px] md:rounded-3xl md:bg-white md:dark:bg-slate-900 md:shadow-[0_24px_64px_-16px_rgba(15,23,42,0.18)] md:dark:shadow-[0_24px_64px_-16px_rgba(0,0,0,0.8)] md:border md:border-white/80 md:dark:border-slate-800 overflow-hidden md:grid md:grid-cols-2">
      {/* ============================================================ */}
      {/* LATAR VISUAL MOBILE (< md): Sama seperti Panel Kanan Desktop */}
      {/* ============================================================ */}
      <div
        aria-hidden="true"
        className="pointer-events-none md:hidden absolute inset-0 z-0 overflow-hidden"
      >
        <div className="absolute -top-16 -right-16 h-60 w-60 rounded-full bg-indigo-400/25 blur-3xl" />
        <div className="absolute top-[11dvh] left-1/2 -translate-x-1/2 h-52 w-52 rounded-full bg-sky-400/50 blur-2xl" />
        {/* Elemen Kaca 3D Dekoratif: separuh atas tampak tajam, separuh bawah ter-blur di balik sheet */}
        <div className="absolute top-[9dvh] left-1/2 -translate-x-1/2 h-52 w-64">
          <div className="absolute left-6 top-6 h-40 w-24 -rotate-[24deg] rounded-2xl border border-white/45 bg-gradient-to-br from-blue-400/50 via-indigo-400/25 to-transparent backdrop-blur-sm shadow-[0_0_32px_rgba(96,165,250,0.45)]" />
          <div className="absolute left-20 top-2 h-44 w-24 -rotate-[4deg] rounded-2xl border border-white/60 bg-gradient-to-br from-sky-300/60 via-blue-500/35 to-transparent backdrop-blur-sm shadow-[0_0_40px_rgba(59,130,246,0.6)]" />
          <div className="absolute right-6 top-6 h-40 w-24 rotate-[18deg] rounded-2xl border border-white/45 bg-gradient-to-br from-indigo-300/50 via-blue-600/25 to-transparent backdrop-blur-sm shadow-[0_0_30px_rgba(99,102,241,0.45)]" />
        </div>
      </div>

      {/* HEADER MOBILE (~21% bagian atas agar muat 1 layar tanpa scroll) */}
      <div className="relative z-10 md:hidden h-[21dvh] min-h-[126px] flex flex-col justify-start pt-5 pb-3 px-5 text-white">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`h-9 w-9 shrink-0 overflow-hidden rounded-xl shadow-lg shadow-black/20 ${
                logoUrl?.trim()
                  ? "bg-white"
                  : "bg-gradient-to-tr from-blue-600 to-indigo-600 p-1 ring-1 ring-white/30"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={logoUrl?.trim() || "/arkana.webp"}
                alt={namaSitus}
                className={`h-full w-full ${
                  logoUrl?.trim() ? "object-cover" : "object-contain"
                }`}
              />
            </div>
            <div>
              <p className="text-xs font-medium text-indigo-100/80 leading-tight">
                Selamat Datang di
              </p>
              <h2 className="text-lg font-extrabold tracking-tight text-white leading-tight uppercase">
                {namaSitus}
              </h2>
            </div>
          </div>
          <Link
            href="/"
            aria-label="Beranda"
            className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/15 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-md hover:bg-white/25 transition-colors"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>Beranda</span>
          </Link>
        </div>
      </div>

      {/* ============================================================ */}
      {/* PANEL KIRI (DESKTOP) / FROSTED GLASS SHEET (MOBILE)          */}
      {/* ============================================================ */}
      <div className="relative z-10 flex-1 flex flex-col justify-between rounded-t-[2.25rem] md:rounded-none border-t border-white/45 dark:border-white/20 md:border-t-0 bg-gradient-to-b from-white/35 via-white/80 to-white/95 dark:from-slate-900/30 dark:via-slate-900/75 dark:to-slate-950/95 md:bg-none md:bg-white md:dark:bg-slate-900 backdrop-blur-md md:backdrop-blur-none shadow-[0_-16px_44px_-10px_rgba(15,23,42,0.35)] md:shadow-none px-5 pt-5 pb-4 sm:p-8 lg:p-10 overflow-y-auto md:overflow-visible">
        {/* Bar Atas (Desktop saja): Logo Titik & Tombol Ganti Mode */}
        <div className="hidden md:flex items-center justify-between gap-3">
          <Link
            href="/"
            aria-label="Beranda"
            className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 to-blue-600 shadow-sm shadow-indigo-600/30"
          >
            <span className="h-2 w-2 rounded-full bg-white/90" />
          </Link>

          {pendaftaranTerbuka ? (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500 dark:text-slate-400">
                {mode === "masuk" ? "Belum punya akun?" : "Sudah punya akun?"}
              </span>
              <button
                type="button"
                onClick={() => {
                  setMode(mode === "masuk" ? "daftar" : "masuk");
                  setPesanError(null);
                  setPesanSukses(null);
                }}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-2xs hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                {mode === "masuk" ? "Daftar" : "Masuk"}
              </button>
            </div>
          ) : (
            <span className="inline-flex items-center rounded-full border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
              Pendaftaran Ditutup
            </span>
          )}
        </div>

        {/* Konten Tengah Form */}
        <div className="my-auto py-1 md:py-8 w-full max-w-[340px] mx-auto">
          {/* Ikon Profil Lingkaran (Desktop saja; di Mobile sudah ada Frosted Visual) */}
          <div className="hidden md:flex mx-auto mb-4 h-14 w-14 items-center justify-center rounded-full bg-gradient-to-b from-slate-100 to-white dark:from-slate-800 dark:to-slate-900 border border-slate-200/80 dark:border-slate-700 shadow-xs">
            <User className="h-5 w-5 text-slate-600 dark:text-slate-300" />
          </div>

          <div className="text-left md:text-center mb-3.5 md:mb-6">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {mode === "masuk" && "Masuk"}
              {mode === "daftar" && "Daftar Akun"}
              {mode === "lupa" && "Lupa Kata Sandi"}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {mode === "masuk" && "Masukkan detail akun Anda untuk melanjutkan."}
              {mode === "daftar" && "Buat akun baru untuk mengikuti ujian."}
              {mode === "lupa" && "Masukkan email untuk tautan pemulihan."}
            </p>
          </div>

          {!pendaftaranTerbuka && mode === "masuk" && !pesanError && (
            <div className="mb-3.5 flex items-start gap-2 rounded-xl border border-amber-200/80 dark:border-amber-800/50 bg-amber-50/70 dark:bg-amber-950/30 p-2.5 text-[11px] font-medium text-amber-800 dark:text-amber-300">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                Pendaftaran akun baru sedang ditutup. Hanya akun yang sudah
                terdaftar yang dapat masuk.
              </span>
            </div>
          )}

          {pesanError && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/50 p-3 text-xs font-medium text-rose-700 dark:text-rose-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{pesanError}</span>
            </div>
          )}

          {pesanSukses && (
            <div
              role="status"
              className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/50 p-3 text-xs font-medium text-emerald-700 dark:text-emerald-300"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{pesanSukses}</span>
            </div>
          )}

          {mode !== "lupa" && (
            <>
              <button
                type="button"
                onClick={() => {
                  if (googleAktif) tanganiGoogle();
                }}
                disabled={memuat || !googleAktif}
                title={
                  googleAktif
                    ? "Lanjutkan dengan Google"
                    : "Masuk dengan Google belum diaktifkan oleh Admin"
                }
                className={`flex h-10 md:h-11 w-full items-center justify-center gap-2.5 rounded-xl border px-4 text-sm font-semibold shadow-2xs transition-colors ${
                  googleAktif
                    ? "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                    : "border-slate-200/80 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/40 text-slate-400 dark:text-slate-500 opacity-60 grayscale cursor-not-allowed"
                }`}
              >
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                <span>Lanjutkan dengan Google</span>
              </button>
              {!googleAktif && (
                <p className="mt-1.5 text-center text-[11px] text-slate-400 dark:text-slate-500">
                  Masuk dengan Google belum diaktifkan oleh Admin.
                </p>
              )}

              <div className="my-3 md:my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  ATAU
                </span>
                <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
              </div>
            </>
          )}

          <form onSubmit={tanganiSubmit} className="space-y-2.5 md:space-y-4">
            <div>
              <label
                htmlFor="email"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Alamat Email <span className="text-indigo-600 dark:text-indigo-400">*</span>
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 -translate-y-1/2 left-3.5 h-4 w-4 text-slate-400" />
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@contoh.com"
                  className="h-10 md:h-11 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 py-2 pr-4 pl-10 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            {mode !== "lupa" && (
              <div>
                <label
                  htmlFor="kata-sandi"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Kata Sandi <span className="text-indigo-600 dark:text-indigo-400">*</span>
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 -translate-y-1/2 left-3.5 h-4 w-4 text-slate-400" />
                  <input
                    id="kata-sandi"
                    type={tampilSandi ? "text" : "password"}
                    required
                    autoComplete={
                      mode === "masuk" ? "current-password" : "new-password"
                    }
                    value={kataSandi}
                    onChange={(e) => setKataSandi(e.target.value)}
                    placeholder="••••••••••"
                    className="h-10 md:h-11 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 py-2 pr-10 pl-10 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => setTampilSandi(!tampilSandi)}
                    aria-label={
                      tampilSandi ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"
                    }
                    className="absolute top-1/2 -translate-y-1/2 right-2.5 rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {tampilSandi ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            )}

            {mode === "daftar" && (
              <div>
                <label
                  htmlFor="konfirmasi-sandi"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Ulangi Kata Sandi <span className="text-indigo-600 dark:text-indigo-400">*</span>
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 -translate-y-1/2 left-3.5 h-4 w-4 text-slate-400" />
                  <input
                    id="konfirmasi-sandi"
                    type={tampilSandi ? "text" : "password"}
                    required
                    autoComplete="new-password"
                    value={konfirmasiSandi}
                    onChange={(e) => setKonfirmasiSandi(e.target.value)}
                    placeholder="Ketik ulang kata sandi"
                    className="h-11 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 py-2 pr-4 pl-10 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>
            )}

            {mode === "masuk" && (
              <div className="flex items-center justify-between pt-0.5 text-xs">
                <label className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-400 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={ingatSaya}
                    onChange={(e) => setIngatSaya(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Ingat saya</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setMode("lupa");
                    setPesanError(null);
                    setPesanSukses(null);
                  }}
                  className="font-medium text-slate-600 dark:text-slate-300 underline underline-offset-2 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer"
                >
                  Lupa kata sandi?
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={memuat}
              className="mt-1 flex h-10 md:h-11 w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#4f46e5] to-[#3b82f6] px-4 text-sm font-bold text-white shadow-md shadow-indigo-600/25 transition-all hover:from-[#4338ca] hover:to-[#2563eb] disabled:opacity-60 cursor-pointer"
            >
              {memuat
                ? "Memproses..."
                : mode === "masuk"
                ? "Masuk"
                : mode === "daftar"
                ? "Daftar Sekarang"
                : "Kirim Tautan Pemulihan"}
            </button>
          </form>
        </div>

        {/* Bar Bawah Mobile: Ganti Mode Masuk / Daftar */}
        {pendaftaranTerbuka ? (
          <div className="md:hidden text-center pt-2.5 text-xs text-slate-500 dark:text-slate-400">
            {mode === "masuk" ? "Belum punya akun?" : "Sudah punya akun?"}{" "}
            <button
              type="button"
              onClick={() => {
                setMode(mode === "masuk" ? "daftar" : "masuk");
                setPesanError(null);
                setPesanSukses(null);
              }}
              className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              {mode === "masuk" ? "Daftar" : "Masuk"}
            </button>
          </div>
        ) : (
          <div className="md:hidden text-center pt-2.5 text-[11px] font-medium text-amber-700 dark:text-amber-400">
            Pendaftaran akun baru ditutup — khusus akun terdaftar.
          </div>
        )}

        {/* Bar Bawah Desktop & Mobile: Hak Cipta, Credit & Kembali ke Beranda */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400 dark:text-slate-500 pt-2">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-2.5 gap-y-1">
            <span className="hidden md:inline">© {new Date().getFullYear()} {namaSitus}</span>
            <KreditArkana />
          </div>
          <Link
            href="/"
            className="hidden md:inline-flex items-center gap-1.5 font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white transition-colors"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>Beranda</span>
          </Link>
        </div>
      </div>

      {/* ============================================================ */}
      {/* PANEL KANAN: VISUAL BRAND BIRU/INDIGO MODERN                 */}
      {/* ============================================================ */}
      <div className="relative hidden md:flex flex-col justify-between p-8 lg:p-10 text-white overflow-hidden bg-gradient-to-br from-[#3730a3] via-[#1e3a8a] to-[#172554]">
        {/* Efek Cahaya Ambient */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-20 h-72 w-72 rounded-full bg-indigo-400/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-10 right-6 h-64 w-64 rounded-full bg-blue-500/35 blur-3xl"
        />

        {/* Elemen Kaca 3D Dekoratif (kanan bawah, sebagian masuk ke area blur bawah) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 bottom-4 h-64 w-64"
        >
          <div className="absolute right-12 bottom-6 h-36 w-24 -rotate-[28deg] rounded-2xl border border-white/30 bg-gradient-to-br from-blue-400/35 via-indigo-400/15 to-transparent backdrop-blur-md shadow-[0_0_28px_rgba(96,165,250,0.35)]" />
          <div className="absolute right-2 bottom-10 h-40 w-24 -rotate-[6deg] rounded-2xl border border-white/40 bg-gradient-to-br from-sky-300/40 via-blue-500/20 to-transparent backdrop-blur-md shadow-[0_0_32px_rgba(59,130,246,0.45)]" />
          <div className="absolute -right-6 bottom-8 h-36 w-24 rotate-[18deg] rounded-2xl border border-white/30 bg-gradient-to-br from-indigo-300/35 via-blue-600/15 to-transparent backdrop-blur-md shadow-[0_0_24px_rgba(99,102,241,0.35)]" />
        </div>

        {/* Bagian Atas: Logo & Tagline */}
        <div className="relative z-10 space-y-4">
          <div
            className={`h-10 w-10 overflow-hidden rounded-xl shadow-lg shadow-black/20 ${
              logoUrl?.trim()
                ? "bg-white"
                : "bg-gradient-to-tr from-blue-600 to-indigo-600 p-1 ring-1 ring-white/30"
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={logoUrl?.trim() || "/arkana.webp"}
              alt={namaSitus}
              className={`h-full w-full ${
                logoUrl?.trim() ? "object-cover" : "object-contain"
              }`}
            />
          </div>
          <div>
            <h2 className="text-lg font-extrabold tracking-wide uppercase text-white">
              {namaSitus}
            </h2>
            <p className="mt-1 text-sm text-indigo-100/80 max-w-xs leading-relaxed">
              Evaluasi belajar &amp; ujian online jadi lebih mudah, cepat, dan terstruktur.
            </p>
          </div>
        </div>

        {/* Bagian Bawah: 2 Kolom Informasi dengan Efek Frosted Blur */}
        <div className="relative z-10 -mx-8 lg:-mx-10 -mb-8 lg:-mb-10 px-8 lg:px-10 py-6 bg-indigo-950/25 backdrop-blur-md border-t border-white/15 grid grid-cols-2 gap-5">
          <div>
            <p className="text-xs font-bold text-white">Akses Peserta</p>
            <p className="mt-1 text-xs text-indigo-100/80 leading-relaxed">
              Masuk atau daftar untuk mulai mengikuti latihan dan ujian aktif.
            </p>
          </div>
          <div>
            <p className="text-xs font-bold text-white">Butuh Bantuan?</p>
            <p className="mt-1 text-xs text-indigo-100/80 leading-relaxed">
              Hubungi admin atau pengawas ujian jika mengalami kendala masuk.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
