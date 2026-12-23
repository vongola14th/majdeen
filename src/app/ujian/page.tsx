import AppShellPeserta from "@/components/AppShellPeserta";
import BannerInstallPwa from "@/components/BannerInstallPwa";
import HalamanKatalogDanRiwayat, {
  type ItemRiwayatPeserta,
} from "@/components/HalamanKatalogDanRiwayat";
import { wajibLogin } from "@/lib/auth";
import { ambilSetKelasDiakses } from "@/lib/akses-kelas";
import { ambilPengaturanSitus } from "@/lib/pengaturan";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import type { Pengumuman, PercobaanUjian, Ujian } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function DaftarUjianPage() {
  const [{ profil }, pengaturan] = await Promise.all([
    wajibLogin({ wajibProfilLengkap: true }),
    ambilPengaturanSitus(),
  ]);

  const adminDb = buatKlienSupabaseAdmin();

  // Ambil daftar ulangan terbit, akses kelas, gerbang materi & seluruh percobaan pengguna secara paralel
  const [
    { data: daftarUjianRaw },
    { data: percobaanListRaw },
    setKelasDiakses,
    { data: gerbangRows },
  ] = await Promise.all([
    adminDb
      .from("ujian")
      .select("*")
      .eq("status", "terbit")
      .order("created_at", { ascending: false }),
    adminDb
      .from("percobaan_ujian")
      .select(
        "id, ujian_id, status, nilai, grade, lulus, jumlah_benar, total_soal, durasi_detik, waktu_mulai, waktu_selesai, created_at, ujian:ujian_id(judul, nilai_kelulusan, aktif_sertifikat), sertifikat:sertifikat(id, status)"
      )
      .eq("peserta_id", profil.id)
      .order("created_at", { ascending: false }),
    ambilSetKelasDiakses(adminDb, profil.id, profil.peran),
    adminDb.from("ujian_materi").select("ujian_id").eq("gerbang", true),
  ]);

  const setUjianGerbang = new Set(
    (gerbangRows || []).map((g: { ujian_id: string }) => g.ujian_id)
  );

  // Isolasi Kelas tertutup/non-terbit & sembunyikan soal gerbang dari katalog umum (Bagian 2A.E0)
  const daftarUjian = ((daftarUjianRaw || []) as Ujian[]).filter((u) => {
    if (setUjianGerbang.has(u.id)) return false;
    if (!u.kelas_id) return true;
    return setKelasDiakses.has(u.kelas_id);
  });

  const percobaanList = (percobaanListRaw || []) as any[];

  // Kelompokkan percobaan per ulangan untuk status katalog
  const percobaanPerUjian: Record<string, PercobaanUjian[]> = {};
  for (const p of percobaanList) {
    if (!percobaanPerUjian[p.ujian_id]) {
      percobaanPerUjian[p.ujian_id] = [];
    }
    percobaanPerUjian[p.ujian_id].push(p as PercobaanUjian);
  }

  // Format data riwayat untuk Tab Riwayat Saya
  const daftarRiwayat: ItemRiwayatPeserta[] = percobaanList.map((r: any) => {
    const cert = Array.isArray(r.sertifikat) ? r.sertifikat[0] : r.sertifikat;
    return {
      id: r.id,
      ujian_id: r.ujian_id,
      judul_ujian: r.ujian?.judul || "Ujian",
      nilai_kelulusan: r.ujian?.nilai_kelulusan ?? 70,
      status: r.status,
      nilai: Number(r.nilai || 0),
      grade: r.grade || null,
      lulus: Boolean(r.lulus),
      jumlah_benar: r.jumlah_benar || 0,
      total_soal: r.total_soal || 0,
      durasi_detik: r.durasi_detik || null,
      waktu_mulai: r.waktu_mulai,
      waktu_selesai: r.waktu_selesai,
      sertifikat_id:
        cert?.status === "valid" && Boolean(r.ujian?.aktif_sertifikat)
          ? cert.id
          : null,
    };
  });

  // 3. Ambil jumlah sertifikat peserta (hanya dari ujian yang mengaktifkan sertifikat)
  const { data: daftarCertValid } = await adminDb
    .from("sertifikat")
    .select("id, ujian:ujian_id(aktif_sertifikat)")
    .eq("peserta_id", profil.id)
    .eq("status", "valid");

  const totalSertifikatPeserta = (daftarCertValid || []).filter((c: any) =>
    Boolean(c.ujian?.aktif_sertifikat)
  ).length;

  // 4. Hitung jumlah soal aktif per ulangan
  const { data: soalAktifList } = await adminDb
    .from("soal")
    .select("ujian_id")
    .eq("status", "aktif")
    .eq("dihapus", false);

  const jumlahSoalPerUjian: Record<string, number> = {};
  for (const s of soalAktifList || []) {
    jumlahSoalPerUjian[s.ujian_id] = (jumlahSoalPerUjian[s.ujian_id] || 0) + 1;
  }

  // Statistik ringkas peserta
  const ulanganDiikutiSet = new Set(
    percobaanList.filter((p) => p.status !== "dianulir").map((p) => p.ujian_id)
  );
  const ulanganLulusSet = new Set(
    percobaanList.filter((p) => p.lulus).map((p) => p.ujian_id)
  );

  const totalDiikuti = ulanganDiikutiSet.size;
  const totalLulus = ulanganLulusSet.size;

  // 5. Ambil pengumuman aktif untuk Slideshow & Popup Carousel
  let daftarPengumumanAktif: Pengumuman[] = [];
  let totalPengumumanAktif = 0;
  try {
    const sekarangIso = new Date().toISOString();
    const [{ data: pengumumanRaw }, { count: countPengumuman }] =
      await Promise.all([
        adminDb
          .from("pengumuman")
          .select("*")
          .eq("aktif", true)
          .lte("mulai_tayang", sekarangIso)
          .or(`berakhir_pada.is.null,berakhir_pada.gte.${sekarangIso}`)
          .order("disematkan", { ascending: false })
          .order("created_at", { ascending: false })
          .limit(10),
        adminDb
          .from("pengumuman")
          .select("id", { count: "exact", head: true })
          .eq("aktif", true)
          .lte("mulai_tayang", sekarangIso)
          .or(`berakhir_pada.is.null,berakhir_pada.gte.${sekarangIso}`),
      ]);
    daftarPengumumanAktif = (pengumumanRaw || []) as Pengumuman[];
    totalPengumumanAktif = countPengumuman ?? daftarPengumumanAktif.length;
  } catch {
    // Abaikan jika tabel pengumuman belum dimigrasi
  }

  // Sapaan islami
  const sapaanWaktu = "Assalamu'alaikum";

  return (
    <AppShellPeserta
      namaSitus={pengaturan.nama_situs}
      logoUrl={pengaturan.logo_url}
      namaPengguna={profil.nama_lengkap}
      peran={profil.peran}
      tanyaUstadzAktif={Boolean(pengaturan.tanya_ustadz_aktif)}
      minigameJuz30Aktif={Boolean(pengaturan.aktif_minigame_juz30)}
    >
      <BannerInstallPwa
        namaSitus={pengaturan.nama_situs}
        logoUrl={pengaturan.logo_url}
        varian="inline"
      />
      <HalamanKatalogDanRiwayat
        daftarUjian={daftarUjian}
        daftarRiwayat={daftarRiwayat}
        percobaanPerUjian={percobaanPerUjian}
        jumlahSoalPerUjian={jumlahSoalPerUjian}
        totalSertifikatPeserta={totalSertifikatPeserta}
        totalDiikuti={totalDiikuti}
        totalLulus={totalLulus}
        sapaanWaktu={sapaanWaktu}
        namaPeserta={profil.nama_lengkap || profil.email?.split("@")[0] || "Peserta"}
        namaSitus={pengaturan.nama_situs}
        daftarPengumumanAktif={daftarPengumumanAktif}
        totalPengumumanAktif={totalPengumumanAktif}
      />
    </AppShellPeserta>
  );
}
