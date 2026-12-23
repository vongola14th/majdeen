import { redirect } from "next/navigation";
import LandingBawaan from "@/components/LandingBawaan";
import KreditArkana from "@/components/KreditArkana";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { cekStatusInstalasi } from "@/lib/instalasi";
import { buatMetadataWebUtama } from "@/lib/og-utama";
import { ambilLandingSections, ambilPengaturanSitus } from "@/lib/pengaturan";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import type { LandingCustomProps } from "@/types/database";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return buatMetadataWebUtama();
}

export default async function HomePage() {
  const statusInstalasi = await cekStatusInstalasi();
  if (
    statusInstalasi.status === "belum_terinstal" ||
    statusInstalasi.status === "env_belum_siap"
  ) {
    redirect("/install");
  }

  const [pengguna, pengaturan] = await Promise.all([
    dapatkanPenggunaSaatIni(),
    ambilPengaturanSitus(),
  ]);

  // Pengguna yang sudah login langsung diarahkan ke dasbornya
  if (pengguna) {
    if (
      pengguna.profil.peran === "admin" ||
      pengguna.profil.peran === "editor_soal"
    ) {
      redirect("/admin");
    }
    redirect("/ujian");
  }

  // Mode Beranda: "Langsung Login"
  if (pengaturan.mode_beranda === "langsung_login") {
    redirect("/login");
  }

  // Ambil daftar ujian publik yang sedang terbit (tanpa kelas tertutup & bukan gerbang)
  let ujianPublik: Array<{ id: string; judul: string; deskripsi: string | null }> =
    [];
  try {
    const adminDb = buatKlienSupabaseAdmin();
    const [{ data }, { data: kelasPublik }, { data: gerbangRows }] =
      await Promise.all([
        adminDb
          .from("ujian")
          .select("id, judul, deskripsi, kelas_id")
          .eq("status", "terbit")
          .order("created_at", { ascending: false })
          .limit(24),
        adminDb
          .from("kelas")
          .select("id")
          .eq("status", "terbit")
          .eq("mode_akses", "publik"),
        adminDb.from("ujian_materi").select("ujian_id").eq("gerbang", true),
      ]);
    const setKelasPublik = new Set(
      (kelasPublik || []).map((k: { id: string }) => k.id)
    );
    const setGerbang = new Set(
      (gerbangRows || []).map((g: { ujian_id: string }) => g.ujian_id)
    );
    ujianPublik = (data ?? [])
      .filter(
        (u: { id: string; kelas_id?: string | null }) =>
          !setGerbang.has(u.id) &&
          (!u.kelas_id || setKelasPublik.has(u.kelas_id))
      )
      .slice(0, 6)
      .map((u: { id: string; judul: string; deskripsi: string | null }) => ({
        id: u.id,
        judul: u.judul,
        deskripsi: u.deskripsi,
      }));
  } catch {
    ujianPublik = [];
  }

  // Jika Sumber Landing = "Folder Khusus", coba muat src/landing-custom/index.tsx
  if (pengaturan.sumber_landing === "folder_khusus") {
    try {
      const modul = await import("@/landing-custom");
      const LandingCustom = modul.default;
      if (typeof LandingCustom === "function") {
        const props: LandingCustomProps = {
          namaSitus: pengaturan.nama_situs,
          logoUrl: pengaturan.logo_url,
          teksSambutan: pengaturan.teks_sambutan ?? null,
          sudahLogin: false,
          urlLogin: "/login",
          urlUjian: "/ujian",
          urlLeaderboard: pengaturan.leaderboard_publik ? "/leaderboard" : null,
          ujianPublik,
          leaderboardPublik: pengaturan.leaderboard_publik ? [] : null,
        };
        return (
          <>
            <LandingCustom {...props} />
            <footer className="bg-[#070b14] border-t border-white/10 py-4 text-center">
              <KreditArkana varian="gelap" rataTengah ukuran="xs" />
            </footer>
          </>
        );
      }
    } catch {
      // Fallback otomatis ke Landing Page Bawaan jika folder khusus hilang/rusak
    }
  }

  const sections = await ambilLandingSections();
  return (
    <LandingBawaan
      pengaturan={pengaturan}
      sections={sections}
      ujianPublik={ujianPublik}
      sudahLogin={false}
    />
  );
}
