/**
 * Pusat kontrol isolasi akses Kelas tertutup/non-terbit, validasi `?lanjut=`,
 * kode gabung acak, dan utilitas YouTube/durasi untuk seluruh 11 jalur sistem.
 */

import crypto from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PeranPengguna } from "@/types/database";
import {
  apakahMateriSudahRilis,
  ekstrakYoutubeVideoId,
  hitungJalurBelajarKelas,
  hitungStatusJedaUlang,
  validasiPathLanjut,
  type HasilJalurKelas,
  type MateriJalurInput,
  type PercobaanJalurInput,
  type ProgresJalurInput,
  type RelasiUjianMateriInput,
} from "@/lib/jalur-belajar";

export { ekstrakYoutubeVideoId, validasiPathLanjut };

export const ALFABET_KODE_GABUNG = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function buatKodeGabungAcak(): string {
  const bytes = crypto.randomBytes(8);
  let hasil = "";
  for (let i = 0; i < 8; i++) {
    hasil += ALFABET_KODE_GABUNG[bytes[i] % ALFABET_KODE_GABUNG.length];
  }
  return hasil;
}

export function normalisasiKodeGabung(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "").trim();
}

export function apakahStaf(peran?: PeranPengguna | string | null): boolean {
  return peran === "admin" || peran === "demo_admin" || peran === "editor_soal";
}

export function formatDurasiDetik(detik: number | null | undefined): string {
  const d = Math.max(0, Math.floor(Number(detik) || 0));
  const jam = Math.floor(d / 3600);
  const menit = Math.floor((d % 3600) / 60);
  const sisa = d % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  if (jam > 0) {
    return `${jam}:${pad(menit)}:${pad(sisa)}`;
  }
  return `${pad(menit)}:${pad(sisa)}`;
}

/**
 * Mengambil set `kelas_id` yang boleh diakses oleh pengguna saat ini.
 * - Staf (admin, demo_admin, editor_soal): semua kelas (termasuk draf/arsip/tertutup)
 * - Peserta login: kelas terbit yang publik + kelas terbit tertutup di mana ia anggota
 * - Tamu (userId === null): hanya kelas terbit yang publik
 */
export async function ambilSetKelasDiakses(
  adminDb: SupabaseClient,
  userId: string | null,
  peran?: PeranPengguna | string | null
): Promise<Set<string>> {
  if (apakahStaf(peran)) {
    const { data } = await adminDb.from("kelas").select("id");
    return new Set((data || []).map((k: { id: string }) => k.id));
  }

  const [{ data: kelasPublik }, { data: keanggotaan }] = await Promise.all([
    adminDb
      .from("kelas")
      .select("id")
      .eq("status", "terbit")
      .eq("mode_akses", "publik"),
    userId
      ? adminDb
          .from("anggota_kelas")
          .select("kelas_id, kelas!inner(id, status)")
          .eq("peserta_id", userId)
          .eq("kelas.status", "terbit")
      : Promise.resolve({ data: [] as Array<{ kelas_id: string }> }),
  ]);

  const set = new Set<string>();
  for (const k of kelasPublik || []) {
    set.add((k as { id: string }).id);
  }
  for (const a of keanggotaan || []) {
    set.add((a as { kelas_id: string }).kelas_id);
  }
  return set;
}

/**
 * Cek cepat apakah pengguna boleh mengakses satu Kelas tertentu.
 */
export async function cekAksesKelas(
  adminDb: SupabaseClient,
  kelasId: string,
  userId: string | null,
  peran?: PeranPengguna | string | null
): Promise<{
  diizinkan: boolean;
  alasan?: "tidak_ditemukan" | "kelas_non_terbit" | "butuh_gabung_kelas";
  kelas?: {
    id: string;
    judul: string;
    mode_akses: "publik" | "tertutup";
    mode_alur: "bebas" | "bertingkat";
    cek_hadir_menit: number | null;
    status: "draf" | "terbit" | "arsip";
  };
}> {
  const { data: kelas } = await adminDb
    .from("kelas")
    .select("id, judul, mode_akses, mode_alur, cek_hadir_menit, status")
    .eq("id", kelasId)
    .maybeSingle();

  if (!kelas) {
    return { diizinkan: false, alasan: "tidak_ditemukan" };
  }

  if (apakahStaf(peran)) {
    return { diizinkan: true, kelas };
  }

  if (kelas.status !== "terbit") {
    return { diizinkan: false, alasan: "kelas_non_terbit", kelas };
  }

  if (kelas.mode_akses === "publik") {
    return { diizinkan: true, kelas };
  }

  if (!userId) {
    return { diizinkan: false, alasan: "butuh_gabung_kelas", kelas };
  }

  const { data: anggota } = await adminDb
    .from("anggota_kelas")
    .select("kelas_id")
    .eq("kelas_id", kelasId)
    .eq("peserta_id", userId)
    .maybeSingle();

  if (!anggota) {
    return { diizinkan: false, alasan: "butuh_gabung_kelas", kelas };
  }

  return { diizinkan: true, kelas };
}

/**
 * Memuat jalur belajar lengkap untuk satu Kelas bagi peserta tertentu.
 */
export async function muatJalurBelajarKelas(
  adminDb: SupabaseClient,
  kelasId: string,
  modeAlur: "bebas" | "bertingkat",
  userId: string | null,
  peran?: PeranPengguna | string | null
): Promise<HasilJalurKelas> {
  const bypassStaf = apakahStaf(peran);

  const { data: daftarMateri } = await adminDb
    .from("materi")
    .select("id, judul, urutan, created_at, status, jadwal_rilis")
    .eq("kelas_id", kelasId)
    .eq("status", "terbit")
    .order("urutan", { ascending: true })
    .order("created_at", { ascending: true });

  const materiList = (daftarMateri || []) as MateriJalurInput[];
  const materiIds = materiList.map((m) => m.id);

  if (materiIds.length === 0) {
    return hitungJalurBelajarKelas({
      mode_alur: modeAlur,
      materi: [],
      progres: [],
      relasiUjian: [],
      percobaan: [],
      bypassStaf,
    });
  }

  const [{ data: progresData }, { data: relasiData }] = await Promise.all([
    userId
      ? adminDb
          .from("progres_materi")
          .select("materi_id, persen_simak, selesai")
          .eq("peserta_id", userId)
          .in("materi_id", materiIds)
      : Promise.resolve({ data: [] as ProgresJalurInput[] }),
    adminDb
      .from("ujian_materi")
      .select("ujian_id, materi_id, wajib, gerbang, jeda_ulang_menit, ujian!inner(id, judul, status)")
      .in("materi_id", materiIds),
  ]);

  const relasiUjian: RelasiUjianMateriInput[] = (relasiData || []).map(
    (r: Record<string, unknown>) => {
      const u = Array.isArray(r.ujian) ? r.ujian[0] : r.ujian;
      const uObj = (u || {}) as { status?: string; judul?: string };
      return {
        ujian_id: String(r.ujian_id),
        materi_id: String(r.materi_id),
        wajib: Boolean(r.wajib),
        gerbang: Boolean(r.gerbang),
        jeda_ulang_menit: Number(r.jeda_ulang_menit ?? 30),
        status_ujian: (uObj.status as RelasiUjianMateriInput["status_ujian"]) || "draf",
        judul_ujian: uObj.judul,
      };
    }
  );

  const ujianIds = Array.from(new Set(relasiUjian.map((r) => r.ujian_id)));
  let percobaanList: PercobaanJalurInput[] = [];
  if (userId && ujianIds.length > 0) {
    const { data: cobaData } = await adminDb
      .from("percobaan_ujian")
      .select("ujian_id, status, lulus, waktu_selesai")
      .eq("peserta_id", userId)
      .in("ujian_id", ujianIds);
    percobaanList = (cobaData || []) as PercobaanJalurInput[];
  }

  return hitungJalurBelajarKelas({
    mode_alur: modeAlur,
    materi: materiList,
    progres: (progresData || []) as ProgresJalurInput[],
    relasiUjian,
    percobaan: percobaanList,
    bypassStaf,
  });
}

export interface HasilCekPrasyaratUjian {
  diizinkan: boolean;
  alasan?:
    | "butuh_gabung_kelas"
    | "kelas_non_terbit"
    | "materi_wajib_belum_selesai"
    | "jeda_ulang_aktif";
  pesan?: string;
  materiBelumSelesai?: Array<{ id: string; judul: string; persen_simak: number }>;
  bolehUlangPada?: string | null;
  sisaJedaDetik?: number;
}

/**
 * Validasi lengkap sebelum peserta memulai / membuka persiapan ujian:
 * 1) Isolasi kelas tertutup & status kelas terbit
 * 2) Prasyarat materi wajib (`ujian_materi.wajib = true` pada materi terbit & sudah rilis)
 * 3) Jeda ulang untuk soal gerbang (`ujian_materi.gerbang = true` dan `jeda_ulang_menit > 0`)
 */
export async function cekPrasyaratUjian(
  adminDb: SupabaseClient,
  ujianId: string,
  kelasId: string | null | undefined,
  userId: string,
  peran?: PeranPengguna | string | null
): Promise<HasilCekPrasyaratUjian> {
  if (apakahStaf(peran)) {
    return { diizinkan: true };
  }

  // Ujian mandiri (tanpa kelas) selalu bebas prasyarat kelas/materi
  if (!kelasId) {
    return { diizinkan: true };
  }

  const aksesKelas = await cekAksesKelas(adminDb, kelasId, userId, peran);
  if (!aksesKelas.diizinkan) {
    if (aksesKelas.alasan === "kelas_non_terbit") {
      return {
        diizinkan: false,
        alasan: "kelas_non_terbit",
        pesan: "Ujian ini berada di kelas yang belum diterbitkan.",
      };
    }
    return {
      diizinkan: false,
      alasan: "butuh_gabung_kelas",
      pesan: "Ujian ini khusus untuk anggota Kelas Privat. Silakan gabung kelas terlebih dahulu.",
    };
  }

  // Cek tautan materi wajib & gerbang
  const { data: relasi } = await adminDb
    .from("ujian_materi")
    .select("materi_id, wajib, gerbang, jeda_ulang_menit, materi!inner(id, judul, status, jadwal_rilis)")
    .eq("ujian_id", ujianId);

  const daftarRelasi = (relasi || []) as Array<{
    materi_id: string;
    wajib: boolean;
    gerbang: boolean;
    jeda_ulang_menit: number;
    materi:
      | { id: string; judul: string; status: "draf" | "terbit" | "arsip"; jadwal_rilis: string | null }
      | Array<{ id: string; judul: string; status: "draf" | "terbit" | "arsip"; jadwal_rilis: string | null }>;
  }>;

  const sekarangMs = Date.now();
  const materiWajibAktif = daftarRelasi
    .map((r) => {
      const m = Array.isArray(r.materi) ? r.materi[0] : r.materi;
      return { ...r, materiObj: m };
    })
    .filter(
      (r) =>
        r.wajib &&
        r.materiObj &&
        apakahMateriSudahRilis(r.materiObj, sekarangMs)
    );

  if (materiWajibAktif.length > 0) {
    const idsWajib = materiWajibAktif.map((r) => r.materi_id);
    const { data: progresRows } = await adminDb
      .from("progres_materi")
      .select("materi_id, persen_simak, selesai")
      .eq("peserta_id", userId)
      .in("materi_id", idsWajib);

    const petaProgres = new Map(
      (progresRows || []).map((p: { materi_id: string; persen_simak: number; selesai: boolean }) => [
        p.materi_id,
        p,
      ])
    );

    const belumSelesai = materiWajibAktif
      .filter((r) => !petaProgres.get(r.materi_id)?.selesai)
      .map((r) => ({
        id: r.materi_id,
        judul: r.materiObj.judul,
        persen_simak: petaProgres.get(r.materi_id)?.persen_simak ?? 0,
      }));

    if (belumSelesai.length > 0) {
      return {
        diizinkan: false,
        alasan: "materi_wajib_belum_selesai",
        pesan: `Selesaikan menyimak ${belumSelesai.length} materi wajib terlebih dahulu sebelum mengikuti ujian ini.`,
        materiBelumSelesai: belumSelesai,
      };
    }
  }

  // Cek jeda ulang jika ujian ini adalah gerbang
  const relasiGerbang = daftarRelasi.find((r) => r.gerbang);
  if (relasiGerbang && relasiGerbang.jeda_ulang_menit > 0) {
    const { data: cobaRows } = await adminDb
      .from("percobaan_ujian")
      .select("ujian_id, status, lulus, waktu_selesai")
      .eq("ujian_id", ujianId)
      .eq("peserta_id", userId);

    const percobaan = (cobaRows || []) as PercobaanJalurInput[];
    const sudahLulus = percobaan.some(
      (p) =>
        (p.status === "selesai" || p.status === "auto_submit_waktu") &&
        p.lulus
    );
    if (!sudahLulus) {
      const { bolehUlangPada, sisaJedaDetik } = hitungStatusJedaUlang(
        percobaan,
        relasiGerbang.jeda_ulang_menit,
        sekarangMs
      );
      if (sisaJedaDetik > 0) {
        const menitSisa = Math.ceil(sisaJedaDetik / 60);
        return {
          diizinkan: false,
          alasan: "jeda_ulang_aktif",
          pesan: `Silakan muraja'ah materi terlebih dahulu. Anda dapat mengulang ujian gerbang ini dalam ${menitSisa} menit.`,
          bolehUlangPada,
          sisaJedaDetik,
        };
      }
    }
  }

  return { diizinkan: true };
}
