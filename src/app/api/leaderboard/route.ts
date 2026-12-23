import { NextResponse, type NextRequest } from "next/server";
import { bolehBacaStaf, dapatkanPenggunaSaatIni } from "@/lib/auth";
import { ambilSetKelasDiakses } from "@/lib/akses-kelas";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import type { PercobaanUjian, Profil, Ujian } from "@/types/database";

export const dynamic = "force-dynamic";

export type PeriodeLeaderboard = "mingguan" | "bulanan" | "semua";
export type ModeNilaiLeaderboard = "terbaru" | "rata_rata";

function sensorNamaPublik(nama: string | null): string {
  if (!nama || !nama.trim()) return "Peserta Anonim";
  const bagian = nama.trim().split(/\s+/);
  if (bagian.length === 1) {
    const kata = bagian[0];
    if (kata.length <= 2) return `${kata}*`;
    const depan = kata.slice(0, 2);
    const bintang = "*".repeat(Math.min(4, Math.max(1, kata.length - 2)));
    return `${depan}${bintang}`;
  }

  const kataPertama = bagian[0];
  const sisa = bagian
    .slice(1)
    .map((k) => `${k[0]}${"*".repeat(Math.max(3, k.length - 1))}`)
    .join(" ");
  return `${kataPertama} ${sisa}`;
}

function dapatkanRentangWaktuWIB(periode: PeriodeLeaderboard): {
  mulai: string | null;
  selesai: string | null;
} {
  if (periode === "semua") return { mulai: null, selesai: null };

  const nowUtc = Date.now();
  const wibOffsetMs = 7 * 60 * 60 * 1000;
  const nowWib = new Date(nowUtc + wibOffsetMs);

  if (periode === "mingguan") {
    // Senin adalah hari ke-1, Minggu hari ke-0 (UTC/WIB)
    const day = nowWib.getUTCDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;

    const seninWib = new Date(nowWib);
    seninWib.setUTCDate(nowWib.getUTCDate() + diffToMonday);
    seninWib.setUTCHours(0, 0, 0, 0);

    const mingguWib = new Date(seninWib);
    mingguWib.setUTCDate(seninWib.getUTCDate() + 6);
    mingguWib.setUTCHours(23, 59, 59, 999);

    const mulaiUtc = new Date(seninWib.getTime() - wibOffsetMs).toISOString();
    const selesaiUtc = new Date(mingguWib.getTime() - wibOffsetMs).toISOString();
    return { mulai: mulaiUtc, selesai: selesaiUtc };
  }

  // Bulanan: tanggal 1 s.d akhir bulan WIB
  const awalBulanWib = new Date(nowWib);
  awalBulanWib.setUTCDate(1);
  awalBulanWib.setUTCHours(0, 0, 0, 0);

  const akhirBulanWib = new Date(nowWib);
  akhirBulanWib.setUTCMonth(nowWib.getUTCMonth() + 1, 0);
  akhirBulanWib.setUTCHours(23, 59, 59, 999);

  const mulaiUtc = new Date(awalBulanWib.getTime() - wibOffsetMs).toISOString();
  const selesaiUtc = new Date(akhirBulanWib.getTime() - wibOffsetMs).toISOString();
  return { mulai: mulaiUtc, selesai: selesaiUtc };
}

export async function GET(request: NextRequest) {
  try {
    const sesi = await dapatkanPenggunaSaatIni();
    const adalahStaf =
      sesi?.profil.peran === "admin" || sesi?.profil.peran === "editor_soal";

    const { searchParams } = new URL(request.url);
    const periodeParam = (searchParams.get("periode") || "mingguan") as PeriodeLeaderboard;
    const periode: PeriodeLeaderboard = ["mingguan", "bulanan", "semua"].includes(
      periodeParam
    )
      ? periodeParam
      : "mingguan";

    const modeParam = (searchParams.get("mode_nilai") || "terbaru") as ModeNilaiLeaderboard;
    const modeNilai: ModeNilaiLeaderboard = [
      "terbaru",
      "rata_rata",
    ].includes(modeParam)
      ? modeParam
      : "terbaru";

    const ujianId = searchParams.get("ujian_id")?.trim() || "";

    const adminDb = buatKlienSupabaseAdmin();

    // 1. Ambil daftar ujian yang statusnya 'terbit' & filter isolasi Kelas tertutup
    const [{ data: daftarUjianRaw }, setKelasDiakses] = await Promise.all([
      adminDb
        .from("ujian")
        .select("id, judul, kelas_id")
        .eq("status", "terbit")
        .order("created_at", { ascending: false }),
      ambilSetKelasDiakses(
        adminDb,
        sesi?.user.id ?? null,
        sesi?.profil.peran ?? null
      ),
    ]);

    const ujianDiizinkan = (daftarUjianRaw || []).filter(
      (u: { id: string; judul: string; kelas_id?: string | null }) =>
        !u.kelas_id || setKelasDiakses.has(u.kelas_id)
    );
    const setUjianDiizinkan = new Set(
      ujianDiizinkan.map((u: { id: string }) => u.id)
    );
    const daftarUjian = ujianDiizinkan.map((u: { id: string; judul: string }) => ({
      id: u.id,
      judul: u.judul,
    }));

    // 2. Tentukan filter rentang waktu
    const { mulai, selesai } = dapatkanRentangWaktuWIB(periode);

    // 3. Query percobaan_ujian (status = 'selesai', tidak dianulir)
    let query = adminDb
      .from("percobaan_ujian")
      .select(
        "id, ujian_id, peserta_id, status, waktu_selesai, durasi_detik, nilai, grade, lulus, created_at, ujian:ujian_id(judul, kelas_id)"
      )
      .eq("status", "selesai")
      .is("dianulir_oleh", null);

    if (ujianId && ujianId !== "semua") {
      if (!setUjianDiizinkan.has(ujianId) && !adalahStaf) {
        return NextResponse.json({
          sukses: true,
          periode,
          mode_nilai: modeNilai,
          rentang_waktu: { mulai, selesai },
          daftar_ujian: daftarUjian,
          papan_peringkat: [],
          statistik: {
            total_peserta_unik: 0,
            rata_rata_skor: 0,
            tingkat_kelulusan: 0,
            total_percobaan: 0,
          },
        });
      }
      query = query.eq("ujian_id", ujianId);
    }

    if (mulai) {
      query = query.gte("waktu_selesai", mulai);
    }
    if (selesai) {
      query = query.lte("waktu_selesai", selesai);
    }

    const { data: dataPercobaanRaw, error: errPercobaan } = await query;
    if (errPercobaan) {
      return NextResponse.json({ error: errPercobaan.message }, { status: 500 });
    }

    const dataPercobaan = (dataPercobaanRaw || []).filter((p) => {
      if (adalahStaf) return true;
      const uRel = Array.isArray(p.ujian) ? p.ujian[0] : p.ujian;
      const kId = (uRel as { kelas_id?: string | null } | null)?.kelas_id ?? null;
      return !kId || setKelasDiakses.has(kId);
    });

    // 4. Ambil profil peserta yang terlibat
    const setPesertaId = new Set<string>();
    for (const p of dataPercobaan) {
      if (p.peserta_id) setPesertaId.add(p.peserta_id);
    }
    const daftarIdPeserta = Array.from(setPesertaId);

    const mapProfil: Record<string, Profil> = {};
    if (daftarIdPeserta.length > 0) {
      const { data: profilList } = await adminDb
        .from("profil")
        .select("id, nama_lengkap, email, nomor_whatsapp")
        .in("id", daftarIdPeserta);

      for (const pr of profilList || []) {
        mapProfil[pr.id] = pr as Profil;
      }
    }

    // 5. Agregasi data per peserta
    // Kelompokkan percobaan per peserta (atau per peserta + ujian jika tidak ada filter ujian)
    const perPeserta: Record<string, typeof dataPercobaan> = {};
    for (const p of dataPercobaan) {
      if (!perPeserta[p.peserta_id]) {
        perPeserta[p.peserta_id] = [];
      }
      perPeserta[p.peserta_id].push(p);
    }

    interface ItemAgregasi {
      peserta_id: string;
      nama_tampilan: string;
      nama_asli?: string;
      email?: string;
      nilai: number;
      grade?: string | null;
      durasi_detik: number;
      waktu_selesai: string;
      lulus: boolean;
      jumlah_percobaan: number;
      ujian_judul?: string;
    }

    const daftarAgregasi: ItemAgregasi[] = [];

    for (const [pId, list] of Object.entries(perPeserta)) {
      if (list.length === 0) continue;

      const profil = mapProfil[pId];
      const namaAsli = profil?.nama_lengkap || "Peserta";
      const namaTampilan = sensorNamaPublik(namaAsli);

      // Urutkan percobaan berdasarkan waktu_selesai descending untuk mencari terbaru
      list.sort(
        (a, b) =>
          new Date(b.waktu_selesai || b.created_at).getTime() -
          new Date(a.waktu_selesai || a.created_at).getTime()
      );

      const terbaru = list[0];
      const ujianTerkait = terbaru.ujian as { judul?: string } | null;
      const ujianJudul = ujianTerkait?.judul || "Ujian Online";

      if (modeNilai === "terbaru") {
        daftarAgregasi.push({
          peserta_id: pId,
          nama_tampilan: namaTampilan,
          ...(adalahStaf ? { nama_asli: namaAsli, email: profil?.email } : {}),
          nilai: Number(terbaru.nilai) || 0,
          grade: terbaru.grade || null,
          durasi_detik: Number(terbaru.durasi_detik) || 0,
          waktu_selesai: terbaru.waktu_selesai || terbaru.created_at,
          lulus: Boolean(terbaru.lulus),
          jumlah_percobaan: list.length,
          ujian_judul: ujianJudul,
        });
      } else {
        // Mode Rata-rata
        const totalNilai = list.reduce((sum, item) => sum + (Number(item.nilai) || 0), 0);
        const totalDurasi = list.reduce(
          (sum, item) => sum + (Number(item.durasi_detik) || 0),
          0
        );
        const rataNilai = Number((totalNilai / list.length).toFixed(2));
        const rataDurasi = Math.round(totalDurasi / list.length);
        const semuaLulus = list.every((item) => item.lulus);

        daftarAgregasi.push({
          peserta_id: pId,
          nama_tampilan: namaTampilan,
          ...(adalahStaf ? { nama_asli: namaAsli, email: profil?.email } : {}),
          nilai: rataNilai,
          grade: terbaru.grade || null,
          durasi_detik: rataDurasi,
          waktu_selesai: terbaru.waktu_selesai || terbaru.created_at,
          lulus: semuaLulus,
          jumlah_percobaan: list.length,
          ujian_judul: ujianJudul,
        });
      }
    }

    // 6. Aturan Tie-Break:
    // a. Nilai tertinggi
    // b. Durasi tercepat (durasi_detik terkecil)
    // c. Waktu kumpul lebih awal (waktu_selesai ascending)
    daftarAgregasi.sort((a, b) => {
      if (b.nilai !== a.nilai) {
        return b.nilai - a.nilai;
      }
      if (a.durasi_detik !== b.durasi_detik) {
        return a.durasi_detik - b.durasi_detik;
      }
      return new Date(a.waktu_selesai).getTime() - new Date(b.waktu_selesai).getTime();
    });

    // 7. Berikan nomor peringkat
    const papanPeringkat = daftarAgregasi.map((item, idx) => ({
      peringkat: idx + 1,
      ...item,
    }));

    // 8. Hitung statistik ringkas untuk admin & ringkasan
    const totalPesertaUnik = daftarIdPeserta.length;
    const totalPercobaan = dataPercobaan.length;
    const rataRataSkor =
      totalPercobaan > 0
        ? Number(
            (
              dataPercobaan.reduce(
                (sum, p) => sum + (Number(p.nilai) || 0),
                0
              ) / totalPercobaan
            ).toFixed(1)
          )
        : 0;

    const jumlahLulus = dataPercobaan.filter((p) => p.lulus).length;
    const tingkatKelulusan =
      totalPercobaan > 0
        ? Number(((jumlahLulus / totalPercobaan) * 100).toFixed(1))
        : 0;

    return NextResponse.json({
      sukses: true,
      periode,
      mode_nilai: modeNilai,
      rentang_waktu: { mulai, selesai },
      daftar_ujian: daftarUjian,
      papan_peringkat: papanPeringkat,
      statistik: {
        total_peserta_unik: totalPesertaUnik,
        rata_rata_skor: rataRataSkor,
        tingkat_kelulusan: tingkatKelulusan,
        total_percobaan: totalPercobaan,
      },
    });
  } catch (err: unknown) {
    const pesan = err instanceof Error ? err.message : "Terjadi kesalahan internal.";
    return NextResponse.json({ error: pesan }, { status: 500 });
  }
}
