"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  User,
  Settings,
  Link as LinkIcon,
  Unlink,
  CheckCircle2,
  AlertCircle,
  Save,
  Globe,
  Sliders,
  Shield,
  Sparkles,
  HelpCircle,
  RefreshCw,
  Upload,
  Trash2,
  GraduationCap,
  X,
} from "lucide-react";
import { buatKlienSupabaseBrowser } from "@/lib/supabase/client";
import KreditArkana from "@/components/KreditArkana";
import ToastNotifikasi from "@/components/ToastNotifikasi";
import type { PengaturanSitus, Profil } from "@/types/database";
import type { UserIdentity } from "@supabase/supabase-js";

export default function PengaturanSitusForm({
  profilAwal,
  pengaturanAwal,
}: {
  profilAwal: Profil;
  pengaturanAwal: PengaturanSitus;
}) {
  const router = useRouter();
  const [tabAktif, setTabAktif] = useState<"akun" | "situs">("akun");

  // State Akun Saya & Penautan
  const [identities, setIdentities] = useState<UserIdentity[]>([]);
  const [sedangTautkan, setSedangTautkan] = useState(false);
  const [sedangPutus, setSedangPutus] = useState(false);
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

  // State Pengaturan Situs
  const [namaSitus, setNamaSitus] = useState(pengaturanAwal.nama_situs);
  const [logoUrl, setLogoUrl] = useState(pengaturanAwal.logo_url || "");
  const [pakaiBadgeKustom, setPakaiBadgeKustom] = useState(
    Boolean(pengaturanAwal.badge_url)
  );
  const [badgeUrl, setBadgeUrl] = useState(pengaturanAwal.badge_url || "");
  const [pakaiScreenshotPwaKustom, setPakaiScreenshotPwaKustom] = useState(
    Boolean(
      pengaturanAwal.pwa_screenshot_mobile_url ||
        pengaturanAwal.pwa_screenshot_desktop_url
    )
  );
  const [pwaScreenshotMobileUrl, setPwaScreenshotMobileUrl] = useState(
    pengaturanAwal.pwa_screenshot_mobile_url || ""
  );
  const [pwaScreenshotDesktopUrl, setPwaScreenshotDesktopUrl] = useState(
    pengaturanAwal.pwa_screenshot_desktop_url || ""
  );
  const [deskripsiSitus, setDeskripsiSitus] = useState(
    pengaturanAwal.deskripsi_situs || pengaturanAwal.teks_sambutan || ""
  );
  const [modeBeranda, setModeBeranda] = useState(pengaturanAwal.mode_beranda);
  const [sumberLanding, setSumberLanding] = useState(
    pengaturanAwal.sumber_landing
  );
  const [nilaiKelulusan, setNilaiKelulusan] = useState(
    pengaturanAwal.nilai_kelulusan_default ??
      pengaturanAwal.nilai_kelulusan_bawaan ??
      70
  );
  const [batasPelanggaran, setBatasPelanggaran] = useState(
    pengaturanAwal.batas_pelanggaran_default ??
      pengaturanAwal.batas_pelanggaran_bawaan ??
      3
  );
  const [maksPercobaanBawaan, setMaksPercobaanBawaan] = useState<string>(
    pengaturanAwal.maks_percobaan_bawaan !== null &&
      pengaturanAwal.maks_percobaan_bawaan !== undefined
      ? String(pengaturanAwal.maks_percobaan_bawaan)
      : "1"
  );
  const [gradeMumtazMin, setGradeMumtazMin] = useState<number>(
    pengaturanAwal.grade_mumtaz_min ?? 90
  );
  const [aktifMinigameJuz30, setAktifMinigameJuz30] = useState<boolean>(
    pengaturanAwal.aktif_minigame_juz30 !== false
  );
  const [leaderboardJuz30Publik, setLeaderboardJuz30Publik] = useState<boolean>(
    Boolean(pengaturanAwal.leaderboard_juz30_publik)
  );
  const [gradeJayyidJiddanMin, setGradeJayyidJiddanMin] = useState<number>(
    pengaturanAwal.grade_jayyid_jiddan_min ?? 75
  );
  const [gradeJayyidMin, setGradeJayyidMin] = useState<number>(
    pengaturanAwal.grade_jayyid_min ?? 60
  );

  // Status UI
  const [sedangSimpan, setSedangSimpan] = useState(false);
  const [pesanSukses, setPesanSukses] = useState<string | null>(null);
  const [pesanError, setPesanError] = useState<string | null>(null);

  useEffect(() => {
    async function muatIdentitas() {
      try {
        const supabase = buatKlienSupabaseBrowser();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user?.identities) {
          setIdentities(user.identities);
        }
      } catch (err: unknown) {
        console.error("Gagal membaca identitas pengguna:", err);
      }
    }
    muatIdentitas();
  }, []);

  const identitasGoogle = identities.find((id) => id.provider === "google");

  const tanganiTautkanGoogle = async () => {
    setPesanError(null);
    setPesanSukses(null);
    setSedangTautkan(true);

    try {
      const supabase = buatKlienSupabaseBrowser();
      const redirectUrl = `${window.location.origin}/admin/pengaturan`;

      const { error } = await supabase.auth.linkIdentity({
        provider: "google",
        options: {
          redirectTo: redirectUrl,
        },
      });

      if (error) {
        if (
          error.message.includes("already registered") ||
          error.message.includes("already linked") ||
          error.message.includes("identity_already_exists")
        ) {
          throw new Error(
            "Akun Google (Gmail) ini sudah terdaftar pada pengguna lain. Satu akun Google hanya dapat ditautkan ke satu profil."
          );
        }
        throw new Error(error.message);
      }
    } catch (err: unknown) {
      setPesanError(
        err instanceof Error ? err.message : "Gagal menautkan Google."
      );
      setSedangTautkan(false);
    }
  };

  const tanganiPutusTautanGoogle = async () => {
    if (!identitasGoogle) return;

    const konfirmasi = window.confirm(
      "Apakah Anda yakin ingin melepas tautan akun Google ini? Pastikan Anda masih dapat masuk menggunakan email dan kata sandi."
    );
    if (!konfirmasi) return;

    setPesanError(null);
    setPesanSukses(null);
    setSedangPutus(true);

    try {
      const supabase = buatKlienSupabaseBrowser();
      const { error } = await supabase.auth.unlinkIdentity(identitasGoogle);

      if (error) {
        throw new Error(error.message);
      }

      setPesanSukses("Tautan akun Google berhasil dilepas.");
      setIdentities((prev) => prev.filter((id) => id.provider !== "google"));
    } catch (err: unknown) {
      setPesanError(
        err instanceof Error ? err.message : "Gagal melepas tautan."
      );
    } finally {
      setSedangPutus(false);
    }
  };

  const tanganiSimpanPengaturan = async (e: React.FormEvent) => {
    e.preventDefault();
    setPesanError(null);
    setPesanSukses(null);
    setSedangSimpan(true);

    try {
      const res = await fetch("/api/admin/pengaturan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nama_situs: namaSitus,
          logo_url: logoUrl.trim() || null,
          badge_url: pakaiBadgeKustom ? badgeUrl.trim() || null : null,
          pwa_screenshot_mobile_url: pakaiScreenshotPwaKustom
            ? pwaScreenshotMobileUrl.trim() || null
            : null,
          pwa_screenshot_desktop_url: pakaiScreenshotPwaKustom
            ? pwaScreenshotDesktopUrl.trim() || null
            : null,
          deskripsi_situs: deskripsiSitus,
          mode_beranda: modeBeranda,
          sumber_landing: sumberLanding,
          nilai_kelulusan_default: Number(nilaiKelulusan),
          batas_pelanggaran_default: Number(batasPelanggaran),
          maks_percobaan_bawaan:
            maksPercobaanBawaan === "" ? null : Number(maksPercobaanBawaan),
          grade_mumtaz_min: Number(gradeMumtazMin),
          grade_jayyid_jiddan_min: Number(gradeJayyidJiddanMin),
          grade_jayyid_min: Number(gradeJayyidMin),
          aktif_minigame_juz30: aktifMinigameJuz30,
          leaderboard_juz30_publik: leaderboardJuz30Publik,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal menyimpan pengaturan.");
      }

      setPesanSukses(data.pesan || "Pengaturan berhasil diperbarui.");
      router.refresh();
      // Segarkan cache browser & Service Worker untuk ikon dan manifest terbaru
      void Promise.allSettled([
        fetch("/pwa-icon/192", { cache: "reload" }),
        fetch("/pwa-icon/512", { cache: "reload" }),
        fetch("/pwa-screenshot/mobile", { cache: "reload" }),
        fetch("/pwa-screenshot/desktop", { cache: "reload" }),
        fetch("/apple-icon", { cache: "reload" }),
        fetch("/manifest.webmanifest", { cache: "reload" }),
      ]);
      setTimeout(() => setPesanSukses(null), 4000);
    } catch (err: unknown) {
      setPesanError(
        err instanceof Error ? err.message : "Terjadi kesalahan saat menyimpan."
      );
    } finally {
      setSedangSimpan(false);
    }
  };

  const handleUnggahIkon = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setPesanError("File harus berupa gambar (PNG, JPG, atau WebP).");
      e.target.value = "";
      return;
    }
    const MAKS_FILE_BYTE = 2 * 1024 * 1024; // 2 MB
    if (file.size > MAKS_FILE_BYTE) {
      setPesanError("Ukuran berkas gambar maksimal 2 MB.");
      e.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const ukuran = 512;
        const canvas = document.createElement("canvas");
        canvas.width = ukuran;
        canvas.height = ukuran;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        // Crop kotak dari tengah agar rasio 1:1 rapi untuk ikon PWA
        const sisi = Math.min(img.width, img.height);
        const sx = (img.width - sisi) / 2;
        const sy = (img.height - sisi) / 2;
        ctx.drawImage(img, sx, sy, sisi, sisi, 0, 0, ukuran, ukuran);

        let dataUrl = canvas.toDataURL("image/png", 0.92);
        // Guardrail ukuran byte hasil ikon: jika PNG > 350 KB, kompres ke JPEG (kompatibel penuh dengan PDF & OG)
        if (dataUrl.length > 350 * 1024) {
          dataUrl = canvas.toDataURL("image/jpeg", 0.86);
        }
        if (dataUrl.length > 450 * 1024) {
          setPesanError(
            "Hasil kompresi ikon terlalu besar (maksimal 450 KB). Gunakan gambar yang lebih sederhana."
          );
          return;
        }

        setLogoUrl(dataUrl);
        setPesanError(null);
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleUnggahBadge = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type !== "image/png" && file.type !== "image/webp") {
      setPesanError(
        "Badge notifikasi harus berformat PNG (atau WebP) agar memiliki latar transparan."
      );
      e.target.value = "";
      return;
    }
    if (file.size > 1024 * 1024) {
      setPesanError("Ukuran berkas badge maksimal 1 MB.");
      e.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const ukuran = 96;
        const canvas = document.createElement("canvas");
        canvas.width = ukuran;
        canvas.height = ukuran;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        // Pastikan skala proporsional agar bentuk logo tidak terpotong & tetap transparan
        const skala = Math.min(ukuran / img.width, ukuran / img.height);
        const w = Math.round(img.width * skala);
        const h = Math.round(img.height * skala);
        const dx = Math.round((ukuran - w) / 2);
        const dy = Math.round((ukuran - h) / 2);
        ctx.clearRect(0, 0, ukuran, ukuran);
        ctx.drawImage(img, dx, dy, w, h);

        const dataUrl = canvas.toDataURL("image/png");
        if (dataUrl.length > 150 * 1024) {
          setPesanError("Hasil gambar badge terlalu besar (maksimal 150 KB).");
          return;
        }
        setBadgeUrl(dataUrl);
        setPesanError(null);
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleUnggahScreenshotPwa = (
    tipe: "mobile" | "desktop",
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setPesanError("Screenshot harus berupa gambar (PNG, JPG, atau WebP).");
      e.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPesanError("Ukuran berkas screenshot maksimal 5 MB.");
      e.target.value = "";
      return;
    }

    const targetW = tipe === "desktop" ? 1280 : 540;
    const targetH = tipe === "desktop" ? 720 : 960;

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        // Crop proporsional (cover, prioritas bagian atas agar header & hero tetap utuh)
        const skala = Math.max(targetW / img.width, targetH / img.height);
        const sw = targetW / skala;
        const sh = targetH / skala;
        const sx = (img.width - sw) / 2;
        const sy = 0;

        ctx.fillStyle = "#0f172a";
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);

        let dataUrl = canvas.toDataURL("image/jpeg", 0.86);
        if (dataUrl.length > 420 * 1024) {
          dataUrl = canvas.toDataURL("image/jpeg", 0.74);
        }
        if (dataUrl.length > 560 * 1024) {
          setPesanError(
            "Hasil kompresi screenshot terlalu besar. Gunakan gambar dengan resolusi lebih kecil."
          );
          return;
        }

        if (tipe === "desktop") {
          setPwaScreenshotDesktopUrl(dataUrl);
        } else {
          setPwaScreenshotMobileUrl(dataUrl);
        }
        setPesanError(null);
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  return (
    <div className="space-y-6">
      {/* Floating Toast Notifikasi (Selalu terlihat tanpa perlu scroll ke atas) */}
      <ToastNotifikasi
        pesanSukses={pesanSukses}
        pesanError={pesanError}
        judulSukses="Berhasil Disimpan"
        onTutup={() => {
          setPesanSukses(null);
          setPesanError(null);
        }}
      />

      {/* Navigasi Tab Modern SaaS 2026 */}
      <div className="glass-card rounded-2xl p-1.5 flex flex-wrap gap-1.5 shadow-xs">
        <button
          type="button"
          onClick={() => setTabAktif("akun")}
          className={`flex-1 min-w-[160px] inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl font-bold text-sm transition-all cursor-pointer ${
            tabAktif === "akun"
              ? "bg-[#2563eb] text-white shadow-xs"
              : "text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <User className="h-4 w-4" />
          <span>Akun &amp; Gmail</span>
        </button>

        <button
          type="button"
          onClick={() => setTabAktif("situs")}
          className={`flex-1 min-w-[160px] inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl font-bold text-sm transition-all cursor-pointer ${
            tabAktif === "situs"
              ? "bg-[#2563eb] text-white shadow-xs"
              : "text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <Settings className="h-4 w-4" />
          <span>Pengaturan Situs</span>
        </button>
      </div>

      {/* TAB 1: AKUN SAYA & PENAUTAN GMAIL */}
      {tabAktif === "akun" && (
        <div className="space-y-6">
          {/* Kartu Profil Admin */}
          <div className="glass-card rounded-3xl p-6 sm:p-7 shadow-xs space-y-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#2563eb] dark:text-blue-400 border border-blue-100 dark:border-blue-900/60">
                  <User className="h-5 w-5" />
                </div>
                <span>Profil Akun Admin Saat Ini</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Data identitas akun yang sedang aktif untuk sesi administrasi.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 bg-slate-50/50 dark:bg-slate-800/50">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Alamat Email
                </span>
                <p className="text-base font-bold text-slate-900 dark:text-white mt-1">
                  {profilAwal.email}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 bg-slate-50/50 dark:bg-slate-800/50">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Nama Lengkap
                </span>
                <p className="text-base font-bold text-slate-900 dark:text-white mt-1">
                  {profilAwal.nama_lengkap || "(Belum diisi)"}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 bg-slate-50/50 dark:bg-slate-800/50">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Peran Akses
                </span>
                <div className="mt-1">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 dark:bg-blue-950/60 px-3 py-0.5 text-xs font-bold text-[#1d4ed8] dark:text-blue-400 border border-blue-200 dark:border-blue-800/60 capitalize">
                    <Shield className="h-3 w-3" />
                    {profilAwal.peran}
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 bg-slate-50/50 dark:bg-slate-800/50">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Nomor WhatsApp
                </span>
                <p className="text-base font-bold text-slate-900 dark:text-white mt-1">
                  {profilAwal.nomor_whatsapp || "—"}
                </p>
              </div>
            </div>
          </div>

          {/* Bagian Penautan Identitas Google */}
          <div className="glass-card rounded-3xl p-6 sm:p-7 shadow-xs space-y-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#2563eb] dark:text-blue-400 border border-blue-100 dark:border-blue-900/60">
                  <LinkIcon className="h-5 w-5" />
                </div>
                <span>Penautan Akun Google (Gmail)</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed max-w-2xl">
                Hubungkan akun Google (Gmail) ke akun ini. Setelah terhubung,
                Anda dapat masuk memakai email & kata sandi maupun tombol Masuk
                dengan Google ke satu akun admin yang sama.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 bg-slate-50/50 dark:bg-slate-800/50 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="h-12 w-12 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center shadow-xs">
                  <svg className="h-6 w-6" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    />
                  </svg>
                </div>

                <div>
                  <p className="font-bold text-slate-900 dark:text-white">Google OAuth 2.0</p>
                  {identitasGoogle ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      Akun Tertaut Aktif
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400 font-medium">
                      Belum terhubung ke Gmail
                    </span>
                  )}
                </div>
              </div>

              <div>
                {identitasGoogle ? (
                  <button
                    type="button"
                    onClick={tanganiPutusTautanGoogle}
                    disabled={sedangPutus}
                    className="inline-flex min-h-[44px] items-center gap-2 px-4 py-2 rounded-xl border border-orange-200 dark:border-orange-800/60 bg-orange-50/50 dark:bg-orange-950/40 hover:bg-orange-100/70 dark:hover:bg-orange-900/50 text-sm font-bold text-orange-800 dark:text-orange-300 transition-colors"
                  >
                    <Unlink className="h-4 w-4" />
                    <span>{sedangPutus ? "Melepas..." : "Putus Tautan Google"}</span>
                  </button>
                ) : (
                  <div className="flex flex-col items-start sm:items-end gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (googleAktif) tanganiTautkanGoogle();
                      }}
                      disabled={sedangTautkan || !googleAktif}
                      className={`inline-flex min-h-[44px] items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold shadow-xs transition-all ${
                        googleAktif
                          ? "bg-[#2563eb] text-white hover:bg-[#1d4ed8]"
                          : "bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed opacity-70"
                      }`}
                    >
                      <LinkIcon className="h-4 w-4" />
                      <span>
                        {sedangTautkan ? "Mengarahkan..." : "Tautkan Akun Google"}
                      </span>
                    </button>
                    {!googleAktif && (
                      <span className="text-[11px] text-slate-400 dark:text-slate-500">
                        Login Google belum diaktifkan di Supabase.
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PENGATURAN UMUM SITUS */}
      {tabAktif === "situs" && (
        <form
          onSubmit={tanganiSimpanPengaturan}
          className="glass-card rounded-3xl p-6 sm:p-8 shadow-xs space-y-7"
        >
          {/* Identitas Situs */}
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#2563eb] dark:text-blue-400 border border-blue-100 dark:border-blue-900/60">
                  <Globe className="h-5 w-5" />
                </div>
                <span>Identitas & Beranda Situs</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Kelola nama institusi, deskripsi meta, dan halaman arahan utama.
              </p>
            </div>

            {/* Pengaturan Logo & Ikon Aplikasi (PWA Android/iOS & Notifikasi) */}
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 p-4 sm:p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                {/* Pratinjau Ikon 1:1 */}
                <div
                  className={`flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 shadow-md ${
                    logoUrl?.trim()
                      ? "bg-white dark:bg-slate-900"
                      : "bg-gradient-to-tr from-blue-700 to-indigo-600 p-2"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={logoUrl?.trim() || "/arkana.webp"}
                    alt="Pratinjau Ikon Aplikasi"
                    className={`h-full w-full ${
                      logoUrl?.trim() ? "object-cover" : "object-contain"
                    }`}
                  />
                </div>

                <div className="flex-1 min-w-0 space-y-2">
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      Ikon Aplikasi (PWA Android/iOS, Push Notifikasi &amp; Beranda)
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition-colors cursor-pointer">
                      <Upload className="h-3.5 w-3.5" />
                      <span>Unggah Ikon</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleUnggahIkon}
                        className="hidden"
                      />
                    </label>

                    {logoUrl && (
                      <button
                        type="button"
                        onClick={() => setLogoUrl("")}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 px-3 py-1.5 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/60 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Reset Bawaan</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                  Atau Masukkan URL Ikon (Opsional)
                </label>
                <input
                  type="text"
                  value={logoUrl.startsWith("data:") ? "" : logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder={
                    logoUrl.startsWith("data:")
                      ? "Ikon diunggah dari perangkat (siap disimpan)"
                      : "https://contoh.com/logo-512.png"
                  }
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs sm:text-sm text-slate-900 dark:text-white focus:border-[#2563eb] focus:outline-none"
                />
              </div>

              {/* Opsi Badge Notifikasi Kustom (Disembunyikan jika tidak dicentang) */}
              <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/60 space-y-3">
                <label className="inline-flex items-center gap-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={pakaiBadgeKustom}
                    onChange={(e) => {
                      const aktif = e.target.checked;
                      setPakaiBadgeKustom(aktif);
                      if (!aktif) setBadgeUrl("");
                    }}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>
                    Pakai Badge Notifikasi Kustom (Opsional — PNG transparan
                    status bar Android)
                  </span>
                </label>

                {pakaiBadgeKustom && (
                  <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white/80 dark:bg-slate-900/50 p-3.5 flex flex-col sm:flex-row sm:items-center gap-3.5">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-900 border border-slate-700 p-2">
                      {badgeUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={badgeUrl}
                          alt="Pratinjau Badge Notifikasi"
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <span className="text-[10px] font-bold text-slate-400">
                          96px
                        </span>
                      )}
                    </div>

                    <div className="flex-1 min-w-0 space-y-2">
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                        Wajib <strong>PNG transparan</strong> (hanya siluet
                        putih tanpa latar kotak) agar tidak menjadi kotak polos
                        di Android.
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 dark:bg-blue-600 dark:hover:bg-blue-500 px-3 py-1 text-xs font-bold text-white transition-colors cursor-pointer">
                          <Upload className="h-3.5 w-3.5" />
                          <span>Unggah PNG Transparan</span>
                          <input
                            type="file"
                            accept="image/png,image/webp"
                            onChange={handleUnggahBadge}
                            className="hidden"
                          />
                        </label>
                        {badgeUrl && (
                          <button
                            type="button"
                            onClick={() => setBadgeUrl("")}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 px-2.5 py-1 text-xs font-bold text-rose-600 dark:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Hapus</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Opsi Screenshot Pratinjau Install PWA (Richer PWA Install UI) */}
              <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/60 space-y-3">
                <label className="inline-flex items-center gap-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={pakaiScreenshotPwaKustom}
                    onChange={(e) => {
                      const aktif = e.target.checked;
                      setPakaiScreenshotPwaKustom(aktif);
                      if (!aktif) {
                        setPwaScreenshotMobileUrl("");
                        setPwaScreenshotDesktopUrl("");
                      }
                    }}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>
                    Pakai Screenshot Pratinjau Install PWA Kustom (Opsional —
                    Thumbnail saat Install di Chrome)
                  </span>
                </label>

                {pakaiScreenshotPwaKustom && (
                  <div className="grid gap-3.5 sm:grid-cols-2">
                    {/* Slot Mobile (540x960 — rasio 9:16) */}
                    <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white/80 dark:bg-slate-900/50 p-3.5 flex items-start gap-3">
                      <div className="h-24 w-[54px] shrink-0 overflow-hidden rounded-lg bg-slate-900 border border-slate-700 flex items-center justify-center">
                        {pwaScreenshotMobileUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={pwaScreenshotMobileUrl}
                            alt="Pratinjau Install Mobile"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span className="text-[9px] font-bold text-slate-400 text-center px-1">
                            9:16
                          </span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0 space-y-2">
                        <div>
                          <p className="text-xs font-bold text-slate-900 dark:text-white">
                            Tampilan Mobile (HP)
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                            Otomatis disesuaikan ke <strong>540×960 px</strong>{" "}
                            (potret 9:16).
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <label className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-2.5 py-1 text-[11px] font-bold text-white transition-colors cursor-pointer">
                            <Upload className="h-3 w-3" />
                            <span>Unggah Mobile</span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              onChange={(ev) =>
                                handleUnggahScreenshotPwa("mobile", ev)
                              }
                              className="hidden"
                            />
                          </label>
                          {pwaScreenshotMobileUrl && (
                            <button
                              type="button"
                              onClick={() => setPwaScreenshotMobileUrl("")}
                              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 px-2 py-1 text-[11px] font-bold text-rose-600 dark:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                              <span>Hapus</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Slot Desktop (1280x720 — rasio 16:9) */}
                    <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white/80 dark:bg-slate-900/50 p-3.5 flex items-start gap-3">
                      <div className="h-16 w-[112px] shrink-0 overflow-hidden rounded-lg bg-slate-900 border border-slate-700 flex items-center justify-center">
                        {pwaScreenshotDesktopUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={pwaScreenshotDesktopUrl}
                            alt="Pratinjau Install Desktop"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span className="text-[9px] font-bold text-slate-400 text-center px-1">
                            16:9
                          </span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0 space-y-2">
                        <div>
                          <p className="text-xs font-bold text-slate-900 dark:text-white">
                            Tampilan Desktop
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                            Otomatis disesuaikan ke <strong>1280×720 px</strong>{" "}
                            (lanskap 16:9).
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <label className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-2.5 py-1 text-[11px] font-bold text-white transition-colors cursor-pointer">
                            <Upload className="h-3 w-3" />
                            <span>Unggah Desktop</span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              onChange={(ev) =>
                                handleUnggahScreenshotPwa("desktop", ev)
                              }
                              className="hidden"
                            />
                          </label>
                          {pwaScreenshotDesktopUrl && (
                            <button
                              type="button"
                              onClick={() => setPwaScreenshotDesktopUrl("")}
                              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 px-2 py-1 text-[11px] font-bold text-rose-600 dark:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                              <span>Hapus</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Nama Situs / Lembaga <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={namaSitus}
                  onChange={(e) => setNamaSitus(e.target.value)}
                  className="w-full min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#2563eb] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Deskripsi Singkat Situs
                </label>
                <input
                  type="text"
                  value={deskripsiSitus}
                  onChange={(e) => setDeskripsiSitus(e.target.value)}
                  placeholder="Platform ujian online dan sertifikasi resmi"
                  className="w-full min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#2563eb] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Mode Tampilan Beranda (Route /)
                </label>
                <select
                  value={modeBeranda}
                  onChange={(e) =>
                    setModeBeranda(
                      e.target.value as "landing_page" | "langsung_login"
                    )
                  }
                  className="w-full min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white focus:border-[#2563eb] focus:outline-none"
                >
                  <option value="landing_page">
                    Landing Page (Halaman Sambutan Terbuka)
                  </option>
                  <option value="langsung_login">
                    Langsung ke Halaman Masuk (/login)
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Sumber Berkas Landing Page
                </label>
                <select
                  value={sumberLanding}
                  onChange={(e) =>
                    setSumberLanding(
                      e.target.value as "bawaan" | "folder_khusus"
                    )
                  }
                  className="w-full min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white focus:border-[#2563eb] focus:outline-none"
                >
                  <option value="bawaan">Landing Page Bawaan ArkanaCBT</option>
                  <option value="folder_khusus">
                    Folder Kustom Ahli (src/landing-custom)
                  </option>
                </select>
              </div>
            </div>
          </div>

          {/* Nilai Default Ujian Baru */}
          <div className="pt-6 border-t border-slate-100 dark:border-slate-800 space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#2563eb] dark:text-blue-400 border border-blue-100 dark:border-blue-900/60">
                  <Sliders className="h-5 w-5" />
                </div>
                <span>Batas Standar & Nilai Bawaan</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Nilai acuan saat membuat ujian baru bila tidak ditentukan secara manual.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  KKM Bawaan (0-100)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={nilaiKelulusan}
                  onChange={(e) => setNilaiKelulusan(Number(e.target.value))}
                  className="w-full min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#2563eb] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Batas Anti-Curang Bawaan
                </label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  value={batasPelanggaran}
                  onChange={(e) => setBatasPelanggaran(Number(e.target.value))}
                  className="w-full min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#2563eb] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1.5">
                  Percobaan Bawaan
                </label>
                <input
                  type="number"
                  min="1"
                  value={maksPercobaanBawaan}
                  onChange={(e) => setMaksPercobaanBawaan(e.target.value)}
                  placeholder="Kosongkan jika tak terbatas"
                  className="w-full min-h-[46px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#2563eb] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Konfigurasi Ambang Grade Prestasi Arab */}
          <div className="pt-6 border-t border-slate-100 dark:border-slate-800 space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#2563eb]" />
                <span>Ambang Grade Predikat Bahasa Arab</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                Predikat disematkan jika peserta lulus ujian (skor ≥ KKM). Ambang batas diurutkan:
                Jayyid (Baik / KKM) &lt; Jayyid Jiddan (Sangat Baik) &lt; Mumtaz (Istimewa).
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/40 dark:bg-emerald-950/40 p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-emerald-900 dark:text-emerald-300">
                    Grade Mumtaz (ممتاز)
                  </span>
                  <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    Sangat Baik
                  </span>
                </div>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={gradeMumtazMin}
                  onChange={(e) => setGradeMumtazMin(Number(e.target.value))}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
                />
                <span className="text-[11px] text-emerald-700/80 dark:text-emerald-400/80 mt-1 block">
                  Nilai minimum (standar: 90)
                </span>
              </div>

              <div className="rounded-2xl border border-blue-200 dark:border-blue-800/60 bg-blue-50/40 dark:bg-blue-950/40 p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-blue-900 dark:text-blue-300">
                    Grade Jayyid Jiddan (جيد جداً)
                  </span>
                  <span className="text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                    Baik Sekali
                  </span>
                </div>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={gradeJayyidJiddanMin}
                  onChange={(e) =>
                    setGradeJayyidJiddanMin(Number(e.target.value))
                  }
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
                />
                <span className="text-[11px] text-blue-700/80 dark:text-blue-400/80 mt-1 block">
                  Nilai minimum (standar: 75)
                </span>
              </div>

              <div className="rounded-2xl border border-sky-200 dark:border-sky-800/60 bg-sky-50/40 dark:bg-sky-950/40 p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-sky-900 dark:text-sky-300">
                    Grade Jayyid (جيد)
                  </span>
                  <span className="text-[11px] font-semibold text-sky-700 dark:text-sky-400">
                    Baik / KKM
                  </span>
                </div>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={gradeJayyidMin}
                  onChange={(e) => setGradeJayyidMin(Number(e.target.value))}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-sky-500 focus:outline-none"
                />
                <span className="text-[11px] text-sky-700/80 dark:text-sky-400/80 mt-1 block">
                  Nilai minimum (standar: 60)
                </span>
              </div>
            </div>
          </div>

          {/* Mini-Game Hafalan Juz 30 */}
          <div className="pt-6 border-t border-slate-100 dark:border-slate-800 space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/60">
                  <Sparkles className="h-5 w-5" />
                </div>
                <span>Mini-Game Hafalan Juz 30</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Atur visibilitas permainan susun kata mushaf Juz 30 dan papan peringkatnya di portal peserta.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 p-4 cursor-pointer">
                <div>
                  <span className="block text-xs font-bold text-slate-900 dark:text-white">
                    Aktifkan Mini-Game Juz 30
                  </span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Menampilkan tombol melayang Hafalan Juz 30 di portal peserta & rute /hafalan.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={aktifMinigameJuz30}
                  onChange={(e) => setAktifMinigameJuz30(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-emerald-600 shrink-0"
                />
              </label>

              <label
                className={`flex items-start justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 p-4 cursor-pointer transition-opacity ${
                  !aktifMinigameJuz30 ? "opacity-50" : ""
                }`}
              >
                <div>
                  <span className="block text-xs font-bold text-slate-900 dark:text-white">
                    Papan Peringkat Juz 30 Publik
                  </span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Bawaan nonaktif agar fokus murojaah personal. Nyalakan jika ingin kompetisi sehat di tab Peringkat.
                  </span>
                </div>
                <input
                  type="checkbox"
                  disabled={!aktifMinigameJuz30}
                  checked={leaderboardJuz30Publik}
                  onChange={(e) => setLeaderboardJuz30Publik(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-emerald-600 shrink-0"
                />
              </label>
            </div>
          </div>

          {/* Tombol Simpan */}
          <div className="flex justify-end pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="submit"
              disabled={sedangSimpan}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#2563eb] px-7 py-2.5 text-sm font-bold text-white shadow-xs transition-all hover:bg-[#1d4ed8] hover:shadow-md disabled:opacity-50"
            >
              {sedangSimpan ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  <span>Menyimpan...</span>
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  <span>Simpan Pengaturan</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      <div className="pt-2 pb-4 text-center">
        <KreditArkana rataTengah ukuran="xs" />
      </div>
    </div>
  );
}
