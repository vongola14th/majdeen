import type { Metadata } from "next";
import { headers } from "next/headers";
import { ambilOriginSitus } from "@/lib/situs";
import { redirect, notFound } from "next/navigation";
import LayarUjian from "@/components/LayarUjian";
import PratinjauUjianTamu, {
  type DataPratinjauSoal,
} from "@/components/PratinjauUjianTamu";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { cekAksesKelas } from "@/lib/akses-kelas";
import { ambilPengaturanSitus } from "@/lib/pengaturan";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import { hitungJumlahKunci } from "@/lib/jawaban";
import type {
  ArahTeks,
  PemetaanPilihan,
  PercobaanUjian,
  Soal,
  SoalSiswa,
  Ujian,
  UrutanSoalItem,
} from "@/types/database";

export const dynamic = "force-dynamic";

function acakArray<T>(arr: T[]): T[] {
  const salinan = [...arr];
  for (let i = salinan.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [salinan[i], salinan[j]] = [salinan[j], salinan[i]];
  }
  return salinan;
}

function bentukSoalSiswa(
  soal: Soal,
  nomor: number,
  pemetaan: PemetaanPilihan[]
): SoalSiswa {
  const dataPilihanAsal = {
    A: {
      html: soal.pilihan_a_html,
      dir: soal.pilihan_a_dir as ArahTeks,
      gambar_url: soal.pilihan_a_gambar_url,
    },
    B: {
      html: soal.pilihan_b_html,
      dir: soal.pilihan_b_dir as ArahTeks,
      gambar_url: soal.pilihan_b_gambar_url,
    },
    C: {
      html: soal.pilihan_c_html,
      dir: soal.pilihan_c_dir as ArahTeks,
      gambar_url: soal.pilihan_c_gambar_url,
    },
    D: {
      html: soal.pilihan_d_html,
      dir: soal.pilihan_d_dir as ArahTeks,
      gambar_url: soal.pilihan_d_gambar_url,
    },
  };

  const pilihan = pemetaan.map((item) => {
    const dataAsal = dataPilihanAsal[item.asal];
    return {
      label: item.label,
      html: dataAsal.html,
      dir: dataAsal.dir || ("ltr" as ArahTeks),
      gambar_url: dataAsal.gambar_url,
    };
  });

  return {
    id: soal.id,
    nomor,
    jumlah_kunci: hitungJumlahKunci(soal.kunci_jawaban),
    pertanyaan_html: soal.pertanyaan_html,
    pertanyaan_dir: (soal.pertanyaan_dir as ArahTeks) || "ltr",
    gambar_soal_url: soal.gambar_soal_url,
    youtube_video_id: soal.youtube_video_id,
    pilihan,
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const adminDb = buatKlienSupabaseAdmin();
  const pengaturan = await ambilPengaturanSitus();

  const [{ data: ujian }, { count: jumlahSoalAktif }] = await Promise.all([
    adminDb
      .from("ujian")
      .select("judul, deskripsi, jumlah_soal_tampil, status, kelas_id")
      .eq("id", id)
      .maybeSingle(),
    adminDb
      .from("soal")
      .select("id", { count: "exact", head: true })
      .eq("ujian_id", id)
      .eq("dihapus", false)
      .eq("status", "aktif"),
  ]);

  if (!ujian || ujian.status !== "terbit") {
    return {
      title: `Ujian Online — ${pengaturan.nama_situs}`,
    };
  }

  // Isolasi metadata untuk ujian milik Kelas tertutup atau non-terbit
  if (ujian.kelas_id) {
    const aksesPublik = await cekAksesKelas(adminDb, ujian.kelas_id, null, null);
    if (!aksesPublik.diizinkan) {
      return {
        title: `Ujian Khusus Kelas — ${pengaturan.nama_situs}`,
        description: `Masuk untuk mengikuti evaluasi di ${pengaturan.nama_situs}.`,
      };
    }
  }

  const jumlahEfektif =
    jumlahSoalAktif !== null && jumlahSoalAktif > 0
      ? Math.min(ujian.jumlah_soal_tampil, jumlahSoalAktif)
      : ujian.jumlah_soal_tampil;

  const deskripsi =
    ujian.deskripsi?.trim() ||
    `Uji pemahamanmu di ${jumlahEfektif} soal "${ujian.judul}" di ${pengaturan.nama_situs}. Langsung intip soal #1 gratis!`;

  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host");
  const proto = h.get("x-forwarded-proto") || "https";
  const origin = host ? `${proto}://${host}` : ambilOriginSitus();

  const ogImageUrl = `${origin}/ujian/${id}/opengraph-image`;

  return {
    title: `${ujian.judul} — ${pengaturan.nama_situs}`,
    description: deskripsi,
    openGraph: {
      title: `${ujian.judul} — ${pengaturan.nama_situs}`,
      description: deskripsi,
      type: "website",
      url: `${origin}/ujian/${id}`,
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `Pratinjau Soal #1 — ${ujian.judul}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${ujian.judul} — ${pengaturan.nama_situs}`,
      description: deskripsi,
      images: [ogImageUrl],
    },
  };
}

export default async function LayarUjianPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const adminDb = buatKlienSupabaseAdmin();

  // 1. Ambil data ujian terlebih dahulu
  const { data: ujianData, error: errUjian } = await adminDb
    .from("ujian")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (errUjian || !ujianData) {
    notFound();
  }
  const ujian = ujianData as Ujian;

  // 2. Cek apakah pengguna sudah login
  const sesi = await dapatkanPenggunaSaatIni();

  // Jika belum login -> tampilkan pratinjau Soal #1 + 50% gradual blur + tombol login Gmail
  if (!sesi) {
    let bolehPratinjauPublik = ujian.status === "terbit";
    if (bolehPratinjauPublik && ujian.kelas_id) {
      const aksesPublik = await cekAksesKelas(adminDb, ujian.kelas_id, null, null);
      bolehPratinjauPublik = aksesPublik.diizinkan;
    }
    if (!bolehPratinjauPublik) {
      redirect(`/login?lanjut=${encodeURIComponent(`/ujian/${ujian.id}/persiapan`)}`);
    }

    const pengaturan = await ambilPengaturanSitus();
    const [{ data: soalPertamaRow }, { count: jumlahSoalAktif }] = await Promise.all([
      adminDb
        .from("soal")
        .select(
          "pertanyaan_html, pertanyaan_dir, gambar_soal_url, pilihan_a_html, pilihan_a_dir, pilihan_a_gambar_url, pilihan_b_html, pilihan_b_dir, pilihan_b_gambar_url, pilihan_c_html, pilihan_c_dir, pilihan_c_gambar_url, pilihan_d_html, pilihan_d_dir, pilihan_d_gambar_url"
        )
        .eq("ujian_id", ujian.id)
        .eq("dihapus", false)
        .eq("status", "aktif")
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle(),
      adminDb
        .from("soal")
        .select("id", { count: "exact", head: true })
        .eq("ujian_id", ujian.id)
        .eq("dihapus", false)
        .eq("status", "aktif"),
    ]);

    const soalPertama: DataPratinjauSoal | null = soalPertamaRow
      ? {
        pertanyaan_html: soalPertamaRow.pertanyaan_html,
        pertanyaan_dir: (soalPertamaRow.pertanyaan_dir as ArahTeks) || "ltr",
        gambar_soal_url: soalPertamaRow.gambar_soal_url,
        pilihan: [
          {
            label: "A",
            html: soalPertamaRow.pilihan_a_html,
            dir: (soalPertamaRow.pilihan_a_dir as ArahTeks) || "ltr",
            gambar_url: soalPertamaRow.pilihan_a_gambar_url,
          },
          {
            label: "B",
            html: soalPertamaRow.pilihan_b_html,
            dir: (soalPertamaRow.pilihan_b_dir as ArahTeks) || "ltr",
            gambar_url: soalPertamaRow.pilihan_b_gambar_url,
          },
          {
            label: "C",
            html: soalPertamaRow.pilihan_c_html,
            dir: (soalPertamaRow.pilihan_c_dir as ArahTeks) || "ltr",
            gambar_url: soalPertamaRow.pilihan_c_gambar_url,
          },
          {
            label: "D",
            html: soalPertamaRow.pilihan_d_html,
            dir: (soalPertamaRow.pilihan_d_dir as ArahTeks) || "ltr",
            gambar_url: soalPertamaRow.pilihan_d_gambar_url,
          },
        ],
      }
      : null;

    return (
      <PratinjauUjianTamu
        namaSitus={pengaturan.nama_situs}
        ujian={{
          id: ujian.id,
          judul: ujian.judul,
          deskripsi: ujian.deskripsi,
          durasi_menit: ujian.durasi_menit,
          timer_aktif: ujian.timer_aktif,
          jumlah_soal_tampil:
            jumlahSoalAktif !== null && jumlahSoalAktif > 0
              ? Math.min(ujian.jumlah_soal_tampil, jumlahSoalAktif)
              : ujian.jumlah_soal_tampil,
          nilai_kelulusan: ujian.nilai_kelulusan,
        }}
        soalPertama={soalPertama}
      />
    );
  }

  const { profil } = sesi;
  if (!profil.profil_lengkap) {
    redirect(`/profil?lengkapi=1&lanjut=${encodeURIComponent(`/ujian/${ujian.id}`)}`);
  }

  // 3. Ambil percobaan aktif
  let { data: percobaanAktif } = await adminDb
    .from("percobaan_ujian")
    .select("*")
    .eq("peserta_id", profil.id)
    .eq("ujian_id", ujian.id)
    .eq("status", "berlangsung")
    .order("waktu_mulai", { ascending: false })
    .maybeSingle();

  // Jika tidak ada percobaan aktif, arahkan ke halaman persiapan
  if (!percobaanAktif) {
    redirect(`/ujian/${ujian.id}/persiapan`);
  }

  const percobaan = percobaanAktif as PercobaanUjian;

  // Jika batas waktu sudah habis, arahkan ke hasil
  if (percobaan.batas_waktu && new Date() > new Date(percobaan.batas_waktu)) {
    redirect(`/ujian/${ujian.id}/hasil`);
  }

  // 3. Susun data soal siswa dari urutan_soal_json
  const urutan = percobaan.urutan_soal_json as UrutanSoalItem[];
  const daftarIdSoal = urutan.map((u) => u.soal_id);

  const { data: soalList } = await adminDb
    .from("soal")
    .select("*")
    .in("id", daftarIdSoal);

  const mapSoal: Record<string, Soal> = {};
  for (const s of soalList || []) {
    mapSoal[s.id] = s as Soal;
  }

  const daftarSoalSiswa: SoalSiswa[] = [];
  urutan.forEach((item, idx) => {
    const s = mapSoal[item.soal_id];
    if (s) {
      daftarSoalSiswa.push(bentukSoalSiswa(s, idx + 1, item.pemetaan_pilihan));
    }
  });

  // 4. Ambil jawaban peserta yang sudah tersimpan
  const { data: jawabanData } = await adminDb
    .from("jawaban_peserta")
    .select("soal_id, jawaban_dipilih, ragu_ragu")
    .eq("percobaan_id", percobaan.id);

  const mapJawaban: Record<
    string,
    { jawaban_dipilih: string | null; ragu_ragu: boolean }
  > = {};
  for (const j of jawabanData || []) {
    mapJawaban[j.soal_id] = {
      jawaban_dipilih: j.jawaban_dipilih,
      ragu_ragu: j.ragu_ragu,
    };
  }

  return (
    <LayarUjian
      ujian={ujian}
      percobaanAwal={percobaan}
      daftarSoal={daftarSoalSiswa}
      jawabanAwal={mapJawaban}
      namaPeserta={profil.nama_lengkap || "Peserta"}
      emailPeserta={profil.email}
    />
  );
}
