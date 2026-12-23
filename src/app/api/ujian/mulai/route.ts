import { NextResponse, type NextRequest } from "next/server";
import { dapatkanPenggunaSaatIni } from "@/lib/auth";
import { cekPrasyaratUjian } from "@/lib/akses-kelas";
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

export async function POST(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    if (!sesi) {
      return NextResponse.json(
        { error: "Silakan masuk terlebih dahulu untuk memulai ujian." },
        { status: 401 }
      );
    }

    const body = (await request.json()) as { ujian_id?: string };
    const ujianId = body.ujian_id?.trim();
    if (!ujianId) {
      return NextResponse.json(
        { error: "ID ujian wajib disertakan." },
        { status: 400 }
      );
    }

    const adminDb = buatKlienSupabaseAdmin();

    // 1. Ambil data ujian
    const { data: ujianData, error: errUjian } = await adminDb
      .from("ujian")
      .select("*")
      .eq("id", ujianId)
      .maybeSingle();

    if (errUjian || !ujianData) {
      return NextResponse.json(
        { error: "Ujian tidak ditemukan." },
        { status: 404 }
      );
    }
    const ujian = ujianData as Ujian;

    if (ujian.status !== "terbit") {
      return NextResponse.json(
        { error: "Ujian ini belum diterbitkan atau sudah ditutup." },
        { status: 403 }
      );
    }

    // Cek isolasi Kelas tertutup, prasyarat materi wajib, dan jeda ulang gerbang
    const hasilPrasyarat = await cekPrasyaratUjian(
      adminDb,
      ujian.id,
      ujian.kelas_id,
      sesi.user.id,
      sesi.profil.peran
    );
    if (!hasilPrasyarat.diizinkan) {
      return NextResponse.json(
        {
          error: hasilPrasyarat.pesan || "Anda belum memenuhi prasyarat ujian ini.",
          alasan: hasilPrasyarat.alasan,
          materi_belum_selesai: hasilPrasyarat.materiBelumSelesai,
          boleh_ulang_pada: hasilPrasyarat.bolehUlangPada,
          sisa_jeda_detik: hasilPrasyarat.sisaJedaDetik,
        },
        { status: 403 }
      );
    }

    // Periksa jadwal jika mode terjadwal (izinkan masuk 30 detik sebelum jadwal dibuka)
    const sekarang = new Date();
    if (ujian.mode_jadwal === "terjadwal") {
      if (
        ujian.jadwal_mulai &&
        sekarang.getTime() < new Date(ujian.jadwal_mulai).getTime() - 30_000
      ) {
        return NextResponse.json(
          {
            error: `Ujian belum dimulai. Ujian akan dibuka pada ${new Date(
              ujian.jadwal_mulai
            ).toLocaleString("id-ID")}.`,
          },
          { status: 403 }
        );
      }
      if (ujian.jadwal_selesai && sekarang > new Date(ujian.jadwal_selesai)) {
        return NextResponse.json(
          { error: "Waktu pengerjaan ujian terjadwal ini telah berakhir." },
          { status: 403 }
        );
      }
    }

    // 2. Cek apakah ada percobaan yang sedang berlangsung
    const { data: percobaanAktif, error: errAktif } = await adminDb
      .from("percobaan_ujian")
      .select("*")
      .eq("peserta_id", sesi.user.id)
      .eq("ujian_id", ujian.id)
      .eq("status", "berlangsung")
      .order("waktu_mulai", { ascending: false })
      .maybeSingle();

    if (errAktif) {
      return NextResponse.json({ error: errAktif.message }, { status: 500 });
    }

    if (percobaanAktif) {
      const percobaan = percobaanAktif as PercobaanUjian;

      // Cek apakah waktu sudah habis
      if (percobaan.batas_waktu && sekarang > new Date(percobaan.batas_waktu)) {
        // Auto-submit waktu
        await adminDb
          .from("percobaan_ujian")
          .update({
            status: "auto_submit_waktu",
            waktu_selesai: sekarang.toISOString(),
          })
          .eq("id", percobaan.id);
      } else {
        // Kembalikan percobaan yang sedang berlangsung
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
            daftarSoalSiswa.push(
              bentukSoalSiswa(s, idx + 1, item.pemetaan_pilihan)
            );
          }
        });

        // Ambil jawaban peserta yang sudah tersimpan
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

        return NextResponse.json({
          sukses: true,
          percobaan,
          ujian,
          soal: daftarSoalSiswa,
          jawaban: mapJawaban,
        });
      }
    }

    // 3. Cek maksimal percobaan
    if (ujian.maks_percobaan !== null && ujian.maks_percobaan > 0) {
      const { count: hitungPercobaan } = await adminDb
        .from("percobaan_ujian")
        .select("*", { count: "exact", head: true })
        .eq("peserta_id", sesi.user.id)
        .eq("ujian_id", ujian.id)
        .neq("status", "dianulir");

      if ((hitungPercobaan ?? 0) >= ujian.maks_percobaan) {
        return NextResponse.json(
          {
            error: `Anda sudah mencapai batas maksimal percobaan (${ujian.maks_percobaan}x) untuk ujian ini.`,
          },
          { status: 403 }
        );
      }
    }

    // 4. Ambil soal aktif dari bank soal ujian
    const { data: semuaSoal, error: errSoal } = await adminDb
      .from("soal")
      .select("*")
      .eq("ujian_id", ujian.id)
      .eq("status", "aktif")
      .eq("dihapus", false);

    if (errSoal) {
      return NextResponse.json({ error: errSoal.message }, { status: 500 });
    }

    if (!semuaSoal || semuaSoal.length === 0) {
      return NextResponse.json(
        { error: "Ujian ini belum memiliki bank soal aktif." },
        { status: 400 }
      );
    }

    // 5. Acak soal (jika acak_soal aktif) dan batasi jumlah soal tampil
    let daftarSoalTerpilih: Soal[] = semuaSoal as Soal[];
    if (ujian.acak_soal) {
      daftarSoalTerpilih = acakArray(daftarSoalTerpilih);
    }

    const jumlahAmbil = Math.min(
      daftarSoalTerpilih.length,
      ujian.jumlah_soal_tampil || 20
    );
    daftarSoalTerpilih = daftarSoalTerpilih.slice(0, jumlahAmbil);

    // 6. Buat urutan soal dan acak pilihan jawaban (jika acak_pilihan aktif)
    const labelDasar: Array<"A" | "B" | "C" | "D"> = ["A", "B", "C", "D"];
    const urutanJson: UrutanSoalItem[] = [];
    const daftarSoalSiswa: SoalSiswa[] = [];

    daftarSoalTerpilih.forEach((s, idx) => {
      const asalPilihan = ujian.acak_pilihan
        ? acakArray(labelDasar)
        : [...labelDasar];

      const pemetaan: PemetaanPilihan[] = labelDasar.map((label, i) => ({
        label,
        asal: asalPilihan[i],
      }));

      urutanJson.push({
        soal_id: s.id,
        pemetaan_pilihan: pemetaan,
      });

      daftarSoalSiswa.push(bentukSoalSiswa(s, idx + 1, pemetaan));
    });

    // 7. Hitung batas waktu
    const waktuMulai = new Date();
    let batasWaktu: string | null = null;
    if (ujian.timer_aktif && ujian.durasi_menit > 0) {
      batasWaktu = new Date(
        waktuMulai.getTime() + ujian.durasi_menit * 60 * 1000
      ).toISOString();
    }

    // 8. Buat baris baru di public.percobaan_ujian
    const { data: percobaanBaru, error: errInsert } = await adminDb
      .from("percobaan_ujian")
      .insert({
        ujian_id: ujian.id,
        peserta_id: sesi.user.id,
        status: "berlangsung",
        urutan_soal_json: urutanJson,
        waktu_mulai: waktuMulai.toISOString(),
        batas_waktu: batasWaktu,
        total_soal: daftarSoalSiswa.length,
        jumlah_pelanggaran: 0,
      })
      .select("*")
      .single();

    if (errInsert || !percobaanBaru) {
      return NextResponse.json(
        { error: errInsert?.message || "Gagal membuat sesi ujian baru." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      sukses: true,
      percobaan: percobaanBaru as PercobaanUjian,
      ujian,
      soal: daftarSoalSiswa,
      jawaban: {},
    });
  } catch (err: unknown) {
    const pesan =
      err instanceof Error ? err.message : "Terjadi kesalahan internal.";
    return NextResponse.json({ error: pesan }, { status: 500 });
  }
}
