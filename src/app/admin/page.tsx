import Link from "next/link";
import {
  BookOpen,
  Award,
  Users,
  Settings,
  BarChart3,
  Trophy,
  Plus,
  ShieldCheck,
  CheckCircle2,
  Clock,
  ArrowRight,
  TrendingUp,
  FileCheck2,
  AlertTriangle,
  GraduationCap,
} from "lucide-react";
import { wajibLogin } from "@/lib/auth";
import { ambilPengaturanSitus } from "@/lib/pengaturan";
import { buatKlienSupabaseServer } from "@/lib/supabase/server";
import { dapatkanInfoGrade } from "@/lib/grade";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const [{ profil }, pengaturan, supabase] = await Promise.all([
    wajibLogin({
      peranDiizinkan: ["admin", "editor_soal"],
      wajibProfilLengkap: true,
    }),
    ambilPengaturanSitus(),
    buatKlienSupabaseServer(),
  ]);
  const adalahAdmin = profil.peran === "admin";

  // Jalankan seluruh 7 kueri statistik dasbor secara paralel (1 batch round-trip, bukan 7 beruntun)
  const [
    { count: hitungUjianTotal },
    { count: hitungUjianTerbit },
    { count: hitungPeserta },
    { count: hitungPercobaanSelesai },
    { count: hitungLulus },
    { count: hitungPelanggaran },
    { data: riwayatTerkini },
  ] = await Promise.all([
    supabase.from("ujian").select("*", { count: "exact", head: true }),
    supabase
      .from("ujian")
      .select("*", { count: "exact", head: true })
      .eq("status", "terbit"),
    supabase
      .from("profil")
      .select("*", { count: "exact", head: true })
      .eq("peran", "peserta"),
    supabase
      .from("percobaan_ujian")
      .select("*", { count: "exact", head: true })
      .in("status", ["selesai", "auto_submit_waktu", "auto_submit_pelanggaran"]),
    supabase
      .from("percobaan_ujian")
      .select("*", { count: "exact", head: true })
      .eq("lulus", true),
    supabase
      .from("pelanggaran_ujian")
      .select("*", { count: "exact", head: true }),
    supabase
      .from("percobaan_ujian")
      .select(`
        id,
        nilai,
        lulus,
        grade,
        status,
        waktu_selesai,
        profil:peserta_id (nama_lengkap, email),
        ujian:ujian_id (judul)
      `)
      .in("status", ["selesai", "auto_submit_waktu", "auto_submit_pelanggaran"])
      .order("waktu_selesai", { ascending: false })
      .limit(5),
  ]);

  const totalUjian = hitungUjianTotal || 0;
  const totalTerbit = hitungUjianTerbit || 0;
  const totalPeserta = hitungPeserta || 0;
  const totalSelesai = hitungPercobaanSelesai || 0;
  const totalLulusCount = hitungLulus || 0;
  const rasioKelulusan =
    totalSelesai > 0 ? Math.round((totalLulusCount / totalSelesai) * 100) : 0;
  const totalPelanggaranCount = hitungPelanggaran || 0;

  // Sapaan islami
  const sapaanWaktu = "Assalamu'alaikum";

  // Menu Navigasi Modul dengan styling dark & light harmonis
  const kartuMenu = [
    {
      href: "/admin/ujian",
      judul: "Ujian & Bank Soal",
      deskripsi:
        "Kelola paket ujian, aturan jadwal, passing grade KKM, dan bank soal.",
      ikon: BookOpen,
      kategori: "Manajemen Ujian",
      warnaAksen: "bg-blue-50 text-blue-600 border-blue-200 dark:bg-blue-950/60 dark:text-blue-400 dark:border-blue-800/60",
      tampil: true,
    },
    {
      href: "/admin/hasil",
      judul: "Hasil & Percobaan",
      deskripsi:
        "Monitoring rekapan nilai, audit log kecurangan, anulir percobaan, dan ekspor CSV.",
      ikon: BarChart3,
      kategori: "Monitoring",
      warnaAksen: "bg-indigo-50 text-indigo-600 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-400 dark:border-indigo-800/60",
      tampil: adalahAdmin,
    },
    {
      href: "/admin/leaderboard",
      judul: "Papan Peringkat",
      deskripsi:
        "Pantau capaian peringkat prestasi peserta periode mingguan dan bulanan.",
      ikon: Trophy,
      kategori: "Prestasi",
      warnaAksen: "bg-orange-50 text-orange-600 border-orange-200 dark:bg-orange-950/60 dark:text-orange-400 dark:border-orange-800/60",
      tampil: adalahAdmin,
    },
    {
      href: "/admin/sertifikat",
      judul: "Template Sertifikat",
      deskripsi:
        "Desain kanvas sertifikat, latar custom, font Arab, dan penataan nomor seri QR.",
      ikon: Award,
      kategori: "Kredensial",
      warnaAksen: "bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-400 dark:border-emerald-800/60",
      tampil: adalahAdmin,
    },
    {
      href: "/admin/pengguna",
      judul: "Pengguna & Peran",
      deskripsi:
        "Kelola hak akses Admin, Editor Soal, serta verifikasi kelengkapan profil peserta.",
      ikon: Users,
      kategori: "Akses & Akun",
      warnaAksen: "bg-purple-50 text-purple-600 border-purple-200 dark:bg-purple-950/60 dark:text-purple-400 dark:border-purple-800/60",
      tampil: adalahAdmin,
    },
    {
      href: "/admin/pengaturan",
      judul: "Pengaturan Situs",
      deskripsi:
        "Sesuaikan nama institusi, landing page, ambang grade Arab, dan batas percobaan.",
      ikon: Settings,
      kategori: "Konfigurasi",
      warnaAksen: "bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
      tampil: adalahAdmin,
    },
  ].filter((m) => m.tampil);

  return (
    <div className="space-y-5 sm:space-y-8">
      {/* ============================================================== */}
      {/* 1. HERO BANNER MODERN DENGAN IDENTITAS & AKSI CEPAT            */}
      {/* ============================================================== */}
      <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#1e3a8a] p-4 sm:p-8 text-white shadow-xl shadow-slate-900/10 border border-slate-800">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-blue-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -left-16 -bottom-16 h-64 w-64 rounded-full bg-indigo-500/15 blur-3xl" />

        <div className="relative z-10 flex flex-col justify-between gap-4 sm:gap-6 md:flex-row md:items-center">
          <div className="space-y-1.5 sm:space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/20 px-2.5 py-0.5 text-[11px] sm:text-xs font-semibold text-blue-300 backdrop-blur-md border border-blue-400/30">
                <span className="h-1.5 w-1.5 rounded-full bg-blue-400 animate-pulse" />
                {adalahAdmin ? "Administrator" : "Editor Soal"}
              </span>
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] sm:text-xs text-slate-300">
                {pengaturan.nama_situs}
              </span>
            </div>

            <h1 className="text-lg sm:text-3xl font-extrabold tracking-tight text-white">
              {sapaanWaktu},{" "}
              <span className="text-blue-300">
                {profil.nama_lengkap || profil.email?.split("@")[0] || "Admin"}
              </span>
            </h1>
            <p className="hidden sm:block max-w-2xl text-sm sm:text-base text-slate-300 leading-relaxed">
              Kelola paket ujian, monitor kepatuhan peserta secara langsung, dan terbitkan sertifikat resmi secara otomatis.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-3">
            <Link
              href="/admin/ujian"
              className="inline-flex min-h-[42px] sm:min-h-[46px] items-center justify-center gap-1.5 sm:gap-2 rounded-xl bg-blue-600 px-3 sm:px-5 py-2 text-xs sm:text-sm font-bold text-white shadow-lg shadow-blue-600/30 transition-all hover:bg-blue-500 active:scale-[0.98]"
            >
              <Plus className="h-4 w-4 stroke-[2.5] shrink-0" />
              <span>Buat Ujian</span>
            </Link>
            {adalahAdmin && (
              <Link
                href="/admin/hasil"
                className="inline-flex min-h-[42px] sm:min-h-[46px] items-center justify-center gap-1.5 sm:gap-2 rounded-xl bg-white/10 px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white backdrop-blur-md border border-white/15 transition-all hover:bg-white/20 active:scale-[0.98]"
              >
                <BarChart3 className="h-4 w-4 shrink-0" />
                <span>Pantau Hasil</span>
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 2. KARTU METRIK KPI RINGKAS (2x2 KOMPAK DI MOBILE)             */}
      {/* ============================================================== */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        {/* Metrik 1: Total Ujian */}
        <div
          style={{ animationDelay: "50ms" }}
          className="animate-stagger glass-card stat-card-blue shadow-kartu-stat hover:-translate-y-1 group relative overflow-hidden rounded-xl sm:rounded-2xl p-3.5 sm:p-5 transition-all duration-200"
        >
          <div className="relative z-10 pr-8 sm:pr-12">
            <span className="block text-[10px] sm:text-xs font-bold uppercase tracking-wider text-blue-900/70 dark:text-slate-400">
              Total Ujian
            </span>
            <div className="mt-1.5 sm:mt-3 flex flex-wrap items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-black tabular-nums text-slate-900 dark:text-white tracking-tight">
                {totalUjian}
              </span>
              <span className="text-[10px] sm:text-xs font-bold text-emerald-700 dark:text-emerald-400 bg-white/75 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800/60">
                {totalTerbit} Aktif
              </span>
            </div>
            <p className="mt-1 text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 truncate">
              {totalUjian - totalTerbit} draf
            </p>
          </div>
          <BookOpen
            strokeWidth={1.6}
            className="pointer-events-none absolute -right-2 -bottom-2 h-14 w-14 sm:h-20 sm:w-20 text-blue-500/70 dark:text-blue-400/20"
          />
        </div>

        {/* Metrik 2: Total Peserta */}
        <div
          style={{ animationDelay: "100ms" }}
          className="animate-stagger glass-card stat-card-emerald shadow-kartu-stat hover:-translate-y-1 group relative overflow-hidden rounded-xl sm:rounded-2xl p-3.5 sm:p-5 transition-all duration-200"
        >
          <div className="relative z-10 pr-8 sm:pr-12">
            <span className="block text-[10px] sm:text-xs font-bold uppercase tracking-wider text-emerald-900/70 dark:text-slate-400">
              Peserta
            </span>
            <div className="mt-1.5 sm:mt-3 flex flex-wrap items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-black tabular-nums text-slate-900 dark:text-white tracking-tight">
                {totalPeserta}
              </span>
              <span className="text-[10px] sm:text-xs font-semibold text-slate-600 dark:text-slate-400">
                Akun
              </span>
            </div>
            <p className="mt-1 text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 truncate">
              Terdaftar aktif
            </p>
          </div>
          <Users
            strokeWidth={1.6}
            className="pointer-events-none absolute -right-2 -bottom-2 h-14 w-14 sm:h-20 sm:w-20 text-emerald-500/70 dark:text-emerald-400/20"
          />
        </div>

        {/* Metrik 3: Sesi Pengerjaan Selesai */}
        <div
          style={{ animationDelay: "150ms" }}
          className="animate-stagger glass-card stat-card-indigo shadow-kartu-stat hover:-translate-y-1 group relative overflow-hidden rounded-xl sm:rounded-2xl p-3.5 sm:p-5 transition-all duration-200"
        >
          <div className="relative z-10 pr-8 sm:pr-12">
            <span className="block text-[10px] sm:text-xs font-bold uppercase tracking-wider text-indigo-900/70 dark:text-slate-400">
              Sesi Selesai
            </span>
            <div className="mt-1.5 sm:mt-3 flex flex-wrap items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-black tabular-nums text-slate-900 dark:text-white tracking-tight">
                {totalSelesai}
              </span>
            </div>
            <p className="mt-1 text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 truncate">
              {totalLulusCount} lulus
            </p>
          </div>
          <FileCheck2
            strokeWidth={1.6}
            className="pointer-events-none absolute -right-2 -bottom-2 h-14 w-14 sm:h-20 sm:w-20 text-indigo-500/70 dark:text-indigo-400/20"
          />
        </div>

        {/* Metrik 4: Rasio Kelulusan */}
        <div
          style={{ animationDelay: "200ms" }}
          className="animate-stagger glass-card stat-card-orange shadow-kartu-stat hover:-translate-y-1 group relative overflow-hidden rounded-xl sm:rounded-2xl p-3.5 sm:p-5 transition-all duration-200"
        >
          <div className="relative z-10 pr-8 sm:pr-12">
            <span className="block text-[10px] sm:text-xs font-bold uppercase tracking-wider text-orange-900/70 dark:text-slate-400">
              Kelulusan
            </span>
            <div className="mt-1.5 sm:mt-3 flex flex-wrap items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-black tabular-nums text-slate-900 dark:text-white tracking-tight">
                {totalSelesai > 0 ? `${rasioKelulusan}%` : "—"}
              </span>
            </div>
            <p className="mt-1 text-[11px] sm:text-xs text-slate-600 dark:text-slate-400 truncate">
              {totalPelanggaranCount > 0
                ? `${totalPelanggaranCount} insiden`
                : "Anti-curang aman"}
            </p>
          </div>
          <GraduationCap
            strokeWidth={1.6}
            className="pointer-events-none absolute -right-2 -bottom-2 h-14 w-14 sm:h-20 sm:w-20 text-orange-500/70 dark:text-orange-400/20"
          />
        </div>
      </div>

      {/* ============================================================== */}
      {/* 3. GRID UTAMA: MODUL ADMINISTRASI (BENTO 2-KOLOM DI MOBILE)    */}
      {/* ============================================================== */}
      <div className="grid gap-5 sm:gap-8 lg:grid-cols-3">
        {/* KOLOM KIRI (2 Kolom): PUSAT MODUL ADMINISTRASI */}
        <div className="space-y-3 sm:space-y-4 lg:col-span-2 min-w-0">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Modul Manajemen
              </h2>
              <p className="hidden sm:block text-xs text-slate-500 dark:text-slate-400">
                Pusat operasional ujian, pengguna, dan konfigurasi situs
              </p>
            </div>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {kartuMenu.length} Modul
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
            {kartuMenu.map((item, idx) => {
              const Ikon = item.ikon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  style={{ animationDelay: `${220 + idx * 40}ms` }}
                  className="animate-stagger glass-card shadow-kartu-bawah hover:-translate-y-1 active:scale-[0.98] group relative flex flex-col justify-between rounded-xl sm:rounded-2xl p-3 sm:p-5 min-w-0 overflow-hidden transition-all duration-200 hover:border-blue-400 dark:hover:border-blue-500"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2.5 sm:mb-3">
                      <span className="hidden sm:inline-flex text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/80 px-2 py-0.5 rounded-md border border-slate-200/60 dark:border-slate-700/60">
                        {item.kategori}
                      </span>
                      <div
                        className={`flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border ${item.warnaAksen} transition-transform group-hover:scale-110 shadow-xs`}
                      >
                        <Ikon className="h-4 w-4 sm:h-5 sm:w-5" />
                      </div>
                      <ArrowRight className="sm:hidden h-4 w-4 text-slate-400 group-hover:text-blue-600 transition-transform group-hover:translate-x-0.5" />
                    </div>

                    <h3 className="text-xs sm:text-base font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors leading-snug">
                      {item.judul}
                    </h3>
                    <p className="sm:hidden mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {item.kategori}
                    </p>
                    <p className="hidden sm:block mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {item.deskripsi}
                    </p>
                  </div>

                  <div className="hidden sm:flex mt-4 items-center gap-1.5 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs font-bold text-blue-600 dark:text-blue-400 group-hover:text-blue-700 dark:group-hover:text-blue-300">
                    <span>Buka Modul</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>

        {/* KOLOM KANAN (1 Kolom): AKTIVITAS PENGERJAAN & STATUS SISTEM */}
        <div className="space-y-6 min-w-0">
          {/* Widget Aktivitas Pengerjaan Terbaru */}
          <div
            style={{ animationDelay: "300ms" }}
            className="animate-stagger glass-card rounded-2xl p-4 sm:p-5 shadow-sm min-w-0 overflow-hidden"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400 border border-blue-100 dark:border-blue-800/60 shadow-xs">
                  <Clock className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Pengerjaan Terkini
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    5 sesi ujian terakhir
                  </p>
                </div>
              </div>
              {adalahAdmin && (
                <Link
                  href="/admin/hasil"
                  className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Semua
                </Link>
              )}
            </div>

            {riwayatTerkini && riwayatTerkini.length > 0 ? (
              <div className="space-y-3">
                {riwayatTerkini.map((sesi: any) => {
                  const infoGrade = sesi.grade
                    ? dapatkanInfoGrade(sesi.grade)
                    : null;
                  const nama =
                    sesi.profil?.nama_lengkap ||
                    sesi.profil?.email ||
                    "Peserta";
                  const judulUjian = sesi.ujian?.judul || "Ujian";

                  return (
                    <div
                      key={sesi.id}
                      className="flex items-center justify-between rounded-xl bg-slate-50/70 dark:bg-slate-800/50 p-3 text-xs border border-slate-100 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                    >
                      <div className="min-w-0 pr-2">
                        <p className="font-bold text-slate-900 dark:text-white truncate">
                          {nama}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {judulUjian}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded-md font-bold text-xs ${sesi.lulus
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-400 dark:border-emerald-800/60"
                              : "bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-400 dark:border-rose-800/60"
                            }`}
                        >
                          {Math.round(Number(sesi.nilai || 0))}
                        </span>
                        {infoGrade && (
                          <span className="font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-900/60 px-1.5 py-0.5 rounded text-[11px]">
                            {infoGrade.arab}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-6 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 mb-2">
                  <FileCheck2 className="h-6 w-6" />
                </div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Belum ada pengerjaan ujian
                </p>
                <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                  Hasil pengerjaan peserta akan muncul di sini secara otomatis.
                </p>
              </div>
            )}
          </div>

          {/* Widget Status Integritas & Fitur */}
          <div
            style={{ animationDelay: "350ms" }}
            className="animate-stagger glass-card rounded-2xl p-4 sm:p-5 space-y-4 shadow-sm min-w-0 overflow-hidden"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-800/60 shadow-xs">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Status Sistem & Keamanan
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Integritas ujian & validitas
                </p>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  Deteksi Tab & Layar Penuh
                </span>
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">Aktif</span>
              </div>

              <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  Sertifikat PDF & Verifikasi QR
                </span>
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">Siap</span>
              </div>

              <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  Penilaian Grade Berbahasa Arab
                </span>
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">Terkonfigurasi</span>
              </div>

              <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  Papan Peringkat (WIB)
                </span>
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">Aktif</span>
              </div>
            </div>

            {adalahAdmin && (
              <div className="pt-2">
                <Link
                  href="/admin/pengaturan"
                  className="block text-center rounded-xl bg-slate-100 dark:bg-slate-800 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                >
                  Kelola Pengaturan Sistem
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
