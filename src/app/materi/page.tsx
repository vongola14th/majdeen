import AppShellPeserta from "@/components/AppShellPeserta";
import HalamanKatalogMateri, {
  type ItemKelasKatalog,
} from "@/components/materi/HalamanKatalogMateri";
import { wajibLogin } from "@/lib/auth";
import {
  ambilSetKelasDiakses,
  apakahStaf,
  muatJalurBelajarKelas,
} from "@/lib/akses-kelas";
import { ambilPengaturanSitus } from "@/lib/pengaturan";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import type { Kelas, Materi } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function KatalogMateriPage({
  searchParams,
}: {
  searchParams: Promise<{ kode?: string }>;
}) {
  const [{ profil }, pengaturan, sp] = await Promise.all([
    wajibLogin({ wajibProfilLengkap: true }),
    ambilPengaturanSitus(),
    searchParams,
  ]);

  const adminDb = buatKlienSupabaseAdmin();
  const staf = apakahStaf(profil.peran);

  const [setKelasDiakses, { data: semuaKelasRaw }] = await Promise.all([
    ambilSetKelasDiakses(adminDb, profil.id, profil.peran),
    adminDb
      .from("kelas")
      .select("*")
      .order("urutan", { ascending: true })
      .order("created_at", { ascending: false }),
  ]);

  const kelasDiakses = ((semuaKelasRaw || []) as Kelas[]).filter((k) =>
    setKelasDiakses.has(k.id)
  );

  // Muat materi & jalur belajar untuk setiap kelas yang diakses secara paralel
  const daftarKelasKatalog: ItemKelasKatalog[] = await Promise.all(
    kelasDiakses.map(async (k) => {
      const [{ data: materiRows }, jalur] = await Promise.all([
        adminDb
          .from("materi")
          .select(
            "id, kelas_id, judul, urutan, jenis_media, durasi_detik, ambang_selesai_persen, lampiran_pdf_path, audio_path, jadwal_rilis, status, created_at"
          )
          .eq("kelas_id", k.id)
          .eq("status", "terbit")
          .order("urutan", { ascending: true })
          .order("created_at", { ascending: true }),
        muatJalurBelajarKelas(adminDb, k.id, k.mode_alur, profil.id, profil.peran),
      ]);

      const daftarMateri = ((materiRows || []) as Array<
        Pick<
          Materi,
          | "id"
          | "kelas_id"
          | "judul"
          | "urutan"
          | "jenis_media"
          | "durasi_detik"
          | "ambang_selesai_persen"
          | "lampiran_pdf_path"
          | "audio_path"
          | "jadwal_rilis"
          | "status"
          | "created_at"
        >
      >).map((m) => {
        const st = jalur.peta[m.id];
        return {
          id: m.id,
          judul: m.judul,
          urutan: m.urutan,
          jenis_media: m.jenis_media,
          durasi_detik: m.durasi_detik,
          punya_pdf: Boolean(m.lampiran_pdf_path),
          punya_audio: Boolean(m.audio_path),
          jadwal_rilis: m.jadwal_rilis,
          sudah_rilis: st?.sudah_rilis ?? true,
          terbuka: st?.terbuka ?? true,
          alasan_kunci: st?.alasan_kunci ?? null,
          materi_penghambat_judul: st?.materi_penghambat_judul ?? null,
          ujian_penghambat_judul: st?.ujian_penghambat_judul ?? null,
          persen_simak: st?.persen_simak ?? 0,
          selesai_simak: st?.selesai_simak ?? false,
          tuntas_jalur: st?.tuntas_jalur ?? false,
          gerbang: st?.gerbang ?? null,
        };
      });

      return {
        id: k.id,
        judul: k.judul,
        deskripsi: k.deskripsi,
        mode_akses: k.mode_akses,
        mode_alur: k.mode_alur,
        status: k.status,
        total_materi: jalur.total_materi_terbit,
        total_tuntas: jalur.total_tuntas,
        persen_kelas: jalur.persen_kelas,
        materi: daftarMateri,
      };
    })
  );

  const kodeAwal = typeof sp.kode === "string" ? sp.kode.trim().toUpperCase() : null;

  return (
    <AppShellPeserta
      namaSitus={pengaturan.nama_situs}
      logoUrl={pengaturan.logo_url}
      namaPengguna={profil.nama_lengkap}
      peran={profil.peran}
      tanyaUstadzAktif={Boolean(pengaturan.tanya_ustadz_aktif)}
      minigameJuz30Aktif={Boolean(pengaturan.aktif_minigame_juz30)}
    >
      <HalamanKatalogMateri
        daftarKelas={daftarKelasKatalog}
        kodeGabungAwal={kodeAwal}
        adalahStaf={staf}
      />
    </AppShellPeserta>
  );
}
