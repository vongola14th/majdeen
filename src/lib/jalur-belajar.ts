/**
 * Fungsi murni (pure engine) untuk menghitung status Jalur Belajar Bertingkat,
 * prasyarat & gerbang KKM, jeda ulang, dan clamp timestamp remedial.
 * Status buka/kunci SELALU dihitung dinamis, tidak pernah disimpan di database.
 */

import type { ModeAlurKelas, StatusMateri, StatusPercobaan, StatusUjian } from "@/types/database";

export interface MateriJalurInput {
  id: string;
  judul: string;
  urutan: number;
  created_at: string;
  status: StatusMateri;
  jadwal_rilis: string | null;
}

export interface ProgresJalurInput {
  materi_id: string;
  persen_simak: number;
  selesai: boolean;
}

export interface RelasiUjianMateriInput {
  ujian_id: string;
  materi_id: string;
  wajib: boolean;
  gerbang: boolean;
  jeda_ulang_menit: number;
  status_ujian: StatusUjian;
  judul_ujian?: string;
}

export interface PercobaanJalurInput {
  ujian_id: string;
  status: StatusPercobaan;
  lulus: boolean;
  waktu_selesai: string | null;
}

export type AlasanKunciMateri =
  | "belum_rilis"
  | "materi_sebelumnya_belum_selesai"
  | "gerbang_sebelumnya_belum_lulus"
  | null;

export interface StatusGerbangUjian {
  ujian_id: string;
  judul_ujian?: string;
  lulus: boolean;
  jeda_ulang_menit: number;
  boleh_ulang_pada: string | null;
  sisa_jeda_detik: number;
}

export interface StatusMateriDalamJalur {
  materi_id: string;
  sudah_rilis: boolean;
  terbuka: boolean;
  alasan_kunci: AlasanKunciMateri;
  materi_penghambat_id: string | null;
  materi_penghambat_judul: string | null;
  ujian_penghambat_id: string | null;
  ujian_penghambat_judul: string | null;
  persen_simak: number;
  selesai_simak: boolean;
  gerbang: StatusGerbangUjian | null;
  tuntas_jalur: boolean;
}

export interface HasilJalurKelas {
  mode_alur: ModeAlurKelas;
  daftar: StatusMateriDalamJalur[];
  peta: Record<string, StatusMateriDalamJalur>;
  total_materi_terbit: number;
  total_tuntas: number;
  persen_kelas: number;
}

export function apakahMateriSudahRilis(
  materi: Pick<MateriJalurInput, "status" | "jadwal_rilis">,
  sekarangMs: number = Date.now()
): boolean {
  if (materi.status !== "terbit") return false;
  if (!materi.jadwal_rilis) return true;
  const rilisMs = Date.parse(materi.jadwal_rilis);
  if (Number.isNaN(rilisMs)) return true;
  return rilisMs <= sekarangMs;
}

export function hitungStatusJedaUlang(
  percobaanUjian: PercobaanJalurInput[],
  jedaUlangMenit: number,
  sekarangMs: number = Date.now()
): { bolehUlangPada: string | null; sisaJedaDetik: number } {
  if (jedaUlangMenit <= 0) {
    return { bolehUlangPada: null, sisaJedaDetik: 0 };
  }

  // Ambil percobaan terakhir yang selesai (bukan berlangsung, bukan dianulir) dan belum lulus
  const selesaiGagal = percobaanUjian
    .filter(
      (p) =>
        p.status !== "berlangsung" &&
        p.status !== "dianulir" &&
        !p.lulus &&
        p.waktu_selesai
    )
    .sort((a, b) => Date.parse(b.waktu_selesai!) - Date.parse(a.waktu_selesai!));

  if (selesaiGagal.length === 0) {
    return { bolehUlangPada: null, sisaJedaDetik: 0 };
  }

  const terakhirMs = Date.parse(selesaiGagal[0].waktu_selesai!);
  if (Number.isNaN(terakhirMs)) {
    return { bolehUlangPada: null, sisaJedaDetik: 0 };
  }

  const targetMs = terakhirMs + jedaUlangMenit * 60 * 1000;
  if (targetMs <= sekarangMs) {
    return { bolehUlangPada: null, sisaJedaDetik: 0 };
  }

  return {
    bolehUlangPada: new Date(targetMs).toISOString(),
    sisaJedaDetik: Math.ceil((targetMs - sekarangMs) / 1000),
  };
}

/**
 * Menghitung status buka/kunci/tuntas seluruh materi terbit dalam satu Kelas.
 */
export function hitungJalurBelajarKelas(params: {
  mode_alur: ModeAlurKelas;
  materi: MateriJalurInput[];
  progres: ProgresJalurInput[];
  relasiUjian: RelasiUjianMateriInput[];
  percobaan: PercobaanJalurInput[];
  sekarangMs?: number;
  bypassStaf?: boolean;
}): HasilJalurKelas {
  const sekarangMs = params.sekarangMs ?? Date.now();
  const bypassStaf = Boolean(params.bypassStaf);

  // Urutkan materi berdasarkan (urutan ASC, created_at ASC)
  const terurut = [...params.materi]
    .filter((m) => m.status === "terbit")
    .sort((a, b) => {
      if (a.urutan !== b.urutan) return a.urutan - b.urutan;
      return Date.parse(a.created_at) - Date.parse(b.created_at);
    });

  const petaProgres = new Map<string, ProgresJalurInput>();
  for (const p of params.progres) {
    petaProgres.set(p.materi_id, p);
  }

  // Petakan seluruh ujian gerbang aktif (hanya ujian berstatus 'terbit') per materi_id (bisa >1)
  const petaGerbang = new Map<string, RelasiUjianMateriInput[]>();
  for (const r of params.relasiUjian) {
    if (r.gerbang && r.status_ujian === "terbit") {
      const arr = petaGerbang.get(r.materi_id) || [];
      arr.push(r);
      petaGerbang.set(r.materi_id, arr);
    }
  }

  // Petakan percobaan per ujian_id
  const petaPercobaan = new Map<string, PercobaanJalurInput[]>();
  for (const p of params.percobaan) {
    const arr = petaPercobaan.get(p.ujian_id) || [];
    arr.push(p);
    petaPercobaan.set(p.ujian_id, arr);
  }

  const daftar: StatusMateriDalamJalur[] = [];
  const peta: Record<string, StatusMateriDalamJalur> = {};

  let penghambatSebelumnya: {
    alasan: Exclude<AlasanKunciMateri, null | "belum_rilis">;
    materiId: string;
    materiJudul: string;
    ujianId: string | null;
    ujianJudul: string | null;
  } | null = null;

  let totalTuntas = 0;

  for (const m of terurut) {
    const sudahRilis = apakahMateriSudahRilis(m, sekarangMs);
    const prog = petaProgres.get(m.id);
    const persenSimak = prog?.persen_simak ?? 0;
    const selesaiSimak = Boolean(prog?.selesai);

    const daftarRelasiGerbang = petaGerbang.get(m.id) || [];
    let statusGerbang: StatusGerbangUjian | null = null;
    let semuaGerbangLulus = true;

    if (daftarRelasiGerbang.length > 0) {
      const daftarStatusGerbang: StatusGerbangUjian[] = daftarRelasiGerbang.map(
        (relasiGerbang) => {
          const daftarCoba = petaPercobaan.get(relasiGerbang.ujian_id) || [];
          // A5: Lulus sah hanya dari status 'selesai' atau 'auto_submit_waktu' (tolak auto_submit_pelanggaran & dianulir)
          const sudahLulus = daftarCoba.some(
            (p) =>
              (p.status === "selesai" || p.status === "auto_submit_waktu") &&
              p.lulus
          );
          const { bolehUlangPada, sisaJedaDetik } = sudahLulus
            ? { bolehUlangPada: null, sisaJedaDetik: 0 }
            : hitungStatusJedaUlang(
                daftarCoba,
                relasiGerbang.jeda_ulang_menit,
                sekarangMs
              );

          return {
            ujian_id: relasiGerbang.ujian_id,
            judul_ujian: relasiGerbang.judul_ujian,
            lulus: sudahLulus,
            jeda_ulang_menit: relasiGerbang.jeda_ulang_menit,
            boleh_ulang_pada: bolehUlangPada,
            sisa_jeda_detik: sisaJedaDetik,
          };
        }
      );

      // A4: Pilih gerbang pertama yang belum lulus, atau yang terakhir bila semua sudah lulus
      const gerbangBelumLulus = daftarStatusGerbang.find((g) => !g.lulus);
      semuaGerbangLulus = !gerbangBelumLulus;
      statusGerbang =
        gerbangBelumLulus ||
        daftarStatusGerbang[daftarStatusGerbang.length - 1];
    }

    const tuntasJalur = selesaiSimak && semuaGerbangLulus;
    if (tuntasJalur) {
      totalTuntas += 1;
    }

    let terbuka = true;
    let alasanKunci: AlasanKunciMateri = null;
    let materiPenghambatId: string | null = null;
    let materiPenghambatJudul: string | null = null;
    let ujianPenghambatId: string | null = null;
    let ujianPenghambatJudul: string | null = null;

    if (!bypassStaf) {
      if (!sudahRilis) {
        terbuka = false;
        alasanKunci = "belum_rilis";
      } else if (params.mode_alur === "bertingkat" && penghambatSebelumnya) {
        terbuka = false;
        alasanKunci = penghambatSebelumnya.alasan;
        materiPenghambatId = penghambatSebelumnya.materiId;
        materiPenghambatJudul = penghambatSebelumnya.materiJudul;
        ujianPenghambatId = penghambatSebelumnya.ujianId;
        ujianPenghambatJudul = penghambatSebelumnya.ujianJudul;
      }
    }

    const item: StatusMateriDalamJalur = {
      materi_id: m.id,
      sudah_rilis: sudahRilis,
      terbuka,
      alasan_kunci: alasanKunci,
      materi_penghambat_id: materiPenghambatId,
      materi_penghambat_judul: materiPenghambatJudul,
      ujian_penghambat_id: ujianPenghambatId,
      ujian_penghambat_judul: ujianPenghambatJudul,
      persen_simak: persenSimak,
      selesai_simak: selesaiSimak,
      gerbang: statusGerbang,
      tuntas_jalur: tuntasJalur,
    };

    daftar.push(item);
    peta[m.id] = item;

    // Jika materi ini sudah rilis dan belum tuntas, maka materi-materi berikutnya di jalur bertingkat akan terkunci oleh materi ini
    if (sudahRilis && !penghambatSebelumnya) {
      if (!selesaiSimak) {
        penghambatSebelumnya = {
          alasan: "materi_sebelumnya_belum_selesai",
          materiId: m.id,
          materiJudul: m.judul,
          ujianId: null,
          ujianJudul: null,
        };
      } else if (statusGerbang && !statusGerbang.lulus) {
        penghambatSebelumnya = {
          alasan: "gerbang_sebelumnya_belum_lulus",
          materiId: m.id,
          materiJudul: m.judul,
          ujianId: statusGerbang.ujian_id,
          ujianJudul: statusGerbang.judul_ujian ?? null,
        };
      }
    }
  }

  const totalMateriTerbit = terurut.length;
  const persenKelas =
    totalMateriTerbit > 0
      ? Math.round((totalTuntas / totalMateriTerbit) * 100)
      : 0;

  return {
    mode_alur: params.mode_alur,
    daftar,
    peta,
    total_materi_terbit: totalMateriTerbit,
    total_tuntas: totalTuntas,
    persen_kelas: persenKelas,
  };
}

/**
 * Clamp timestamp remedial `?t=<detik>` agar tidak melebihi (durasi - 3) detik.
 */
export function clampDetikRemedial(
  detikDiminta: number | null | undefined,
  durasiDetik: number | null | undefined
): number {
  const t = Math.max(0, Math.floor(Number(detikDiminta) || 0));
  if (!durasiDetik || durasiDetik <= 0) return t;
  return Math.min(t, Math.max(0, Math.floor(durasiDetik) - 3));
}

export function validasiPathLanjut(
  raw: string | null | undefined,
  peran?: string | null
): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!trimmed.startsWith("/")) return null;
  if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) return null;
  if (trimmed.includes("\r") || trimmed.includes("\n")) return null;

  try {
    const decoded = decodeURIComponent(trimmed);
    if (decoded.startsWith("//") || decoded.startsWith("/\\")) return null;
    if (/^\/+[a-zA-Z][a-zA-Z0-9+.-]*:/.test(decoded)) return null;
  } catch {
    return null;
  }

  if (
    trimmed === "/login" ||
    trimmed.startsWith("/login?") ||
    trimmed.startsWith("/auth/")
  ) {
    return null;
  }

  const adalahStafPeran =
    peran === "admin" || peran === "demo_admin" || peran === "editor_soal";
  if ((trimmed === "/admin" || trimmed.startsWith("/admin/")) && !adalahStafPeran) {
    return null;
  }

  return trimmed;
}

export function ekstrakYoutubeVideoId(
  input: string | null | undefined
): string | null {
  if (!input) return null;
  const s = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;

  try {
    const url = new URL(s);
    const host = url.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "youtu.be") {
      const id = url.pathname.split("/").filter(Boolean)[0];
      return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "youtube-nocookie.com"
    ) {
      const v = url.searchParams.get("v");
      if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;
      const parts = url.pathname.split("/").filter(Boolean);
      if (
        parts.length >= 2 &&
        ["embed", "shorts", "live", "v"].includes(parts[0]) &&
        /^[A-Za-z0-9_-]{11}$/.test(parts[1])
      ) {
        return parts[1];
      }
    }
  } catch {
    return null;
  }
  return null;
}
