import type { Metadata } from "next";
import { headers } from "next/headers";
import { BookOpen } from "lucide-react";
import AppShellPeserta from "@/components/AppShellPeserta";
import HeaderHalamanAdmin from "@/components/HeaderHalamanAdmin";
import LobbyHafalanJuz30 from "@/components/juz30/LobbyHafalanJuz30";
import { wajibLogin } from "@/lib/auth";
import { ambilPengaturanSitusSegar } from "@/lib/pengaturan";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import {
  buatDaftarLevelSurat,
  DAFTAR_SURAT_JUZ30,
  muatDataSuratJuz30,
} from "@/lib/juz30";
import { cekSkemaJuz30Tersedia } from "@/lib/juz30/server";
import type { ProgresLevelBaris, StatistikJuz30Ringkas } from "@/lib/juz30/tipe";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const [sp, pengaturan] = await Promise.all([
    searchParams,
    ambilPengaturanSitusSegar(),
  ]);
  const namaSitus = pengaturan.nama_situs || "Arkana";
  const s = typeof sp.s === "string" ? Number(sp.s) : NaN;
  const b = typeof sp.b === "string" ? Number(sp.b) : NaN;
  const m = sp.m === "murojaah" ? "murojaah" : "menghafal";

  if (
    Number.isInteger(s) &&
    s >= 78 &&
    s <= 114 &&
    Number.isInteger(b) &&
    b >= 1 &&
    b <= 3
  ) {
    const metaSurat = DAFTAR_SURAT_JUZ30.surat.find((item) => item.nomor === s);
    const namaSurat = metaSurat?.nama_latin || `QS ${s}`;
    const q = new URLSearchParams();
    for (const k of ["s", "m", "b", "a", "xp", "cm", "n"]) {
      const v = sp[k];
      if (typeof v === "string" && v) q.set(k, v);
    }
    const title = `Tuntas ${namaSurat} (${b}★) • Mini-Game Hafalan Juz 30 — ${namaSitus}`;
    const description = `Alhamdulillah! Menyelesaikan ${namaSurat} (${
      m === "murojaah" ? "Mode Murojaah" : "Mode Menghafal"
    }) dengan ${b} bintang. Yuk uji hafalan Juz 30 kamu juga!`;

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        images: [{ url: `/api/juz30/og?${q.toString()}`, width: 1200, height: 630 }],
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        images: [`/api/juz30/og?${q.toString()}`],
      },
    };
  }

  const title = `Mini-Game Hafalan Juz 30 — ${namaSitus}`;
  const description =
    "Asah hafalan dan murojaah Juz 30 dengan menyusun kata ayat suci Al-Qur'an.";
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: [{ url: "/api/juz30/og", width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/api/juz30/og"],
    },
  };
}

export default async function HalamanHafalanJuz30() {
  const ua = (await headers()).get("user-agent") || "";
  if (
    /WhatsApp|TelegramBot|Twitterbot|facebookexternalhit|Facebot|LinkedInBot|Discordbot|Slackbot/i.test(
      ua
    )
  ) {
    return (
      <main className="p-8 text-center">
        <h1>Mini-Game Hafalan Juz 30</h1>
        <p>Asah hafalan dan murojaah Juz 30 dengan menyusun kata ayat suci Al-Qur&apos;an.</p>
      </main>
    );
  }

  const [{ profil }, pengaturan] = await Promise.all([
    wajibLogin(),
    ambilPengaturanSitusSegar(),
  ]);

  const adminDb = buatKlienSupabaseAdmin();
  const tersedia = await cekSkemaJuz30Tersedia(adminDb);
  const adalahStaf = profil.peran === "admin" || profil.peran === "editor_soal";
  const adalahDemo = false;

  // Hitung jumlah level per surat dari dataset statis lokal (cepat, di memori)
  const petaJumlahLevel: Record<number, number> = {};
  for (const meta of DAFTAR_SURAT_JUZ30.surat) {
    const data = await muatDataSuratJuz30(meta.nomor);
    petaJumlahLevel[meta.nomor] = data ? buatDaftarLevelSurat(data).length : 1;
  }

  let progresAwal: ProgresLevelBaris[] = [];
  let statistikAwal: StatistikJuz30Ringkas = {
    surat_tuntas_emas: 0,
    poin_bobot_emas: 0,
    surat_tuntas_biru: 0,
    poin_bobot_biru: 0,
    total_xp_terbaik: 0,
    streak_hari: 0,
    terakhir_aktif_tanggal: null,
    tampil_anonim: false,
    ayat_rawan_json: [],
  };

  if (tersedia) {
    const [{ data: progresRaw }, { data: statRaw }] = await Promise.all([
      adminDb
        .from("progres_juz30")
        .select(
          "nomor_surat, nomor_level, adalah_full_surat, mode, jumlah_kata, bintang, xp_terbaik, combo_terbaik, kesalahan_terkecil, jumlah_selesai, terakhir_main"
        )
        .eq("peserta_id", profil.id),
      adminDb
        .from("statistik_juz30")
        .select(
          "surat_tuntas_emas, poin_bobot_emas, surat_tuntas_biru, poin_bobot_biru, total_xp_terbaik, streak_hari, terakhir_aktif_tanggal, tampil_anonim, ayat_rawan_json"
        )
        .eq("peserta_id", profil.id)
        .maybeSingle(),
    ]);

    progresAwal = (progresRaw || []) as ProgresLevelBaris[];
    if (statRaw) {
      statistikAwal = statRaw as StatistikJuz30Ringkas;
    }
  }

  return (
    <AppShellPeserta
      namaSitus={pengaturan.nama_situs}
      logoUrl={pengaturan.logo_url}
      namaPengguna={profil.nama_lengkap}
      peran={profil.peran}
      tanyaUstadzAktif={Boolean(pengaturan.tanya_ustadz_aktif)}
      minigameJuz30Aktif={tersedia && pengaturan.aktif_minigame_juz30 !== false}
    >
      <div className="space-y-4">
        <HeaderHalamanAdmin
          badge="Juz 30"
          ikon={<BookOpen className="h-3 w-3" />}
          judul="Hafalan Juz 30"
          deskripsi="Susun kata ayat Al-Qur'an berurutan untuk menghafal dan murojaah."
        />

        <LobbyHafalanJuz30
          namaPengguna={profil.nama_lengkap || profil.email || "Peserta"}
          adalahStaf={adalahStaf}
          adalahDemoAdmin={adalahDemo}
          tersedia={tersedia}
          aktif={pengaturan.aktif_minigame_juz30 !== false}
          leaderboardPublik={Boolean(pengaturan.leaderboard_juz30_publik) || adalahStaf}
          progresAwal={progresAwal}
          statistikAwal={statistikAwal}
          petaJumlahLevelPerSurat={petaJumlahLevel}
        />
      </div>
    </AppShellPeserta>
  );
}
