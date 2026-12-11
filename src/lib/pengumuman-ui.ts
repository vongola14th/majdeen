import type { KategoriPengumuman, Pengumuman } from "@/types/database";

export const INFO_KATEGORI_PENGUMUMAN: Record<
  KategoriPengumuman,
  { label: string; kelasBadge: string; kelasIkon: string }
> = {
  kajian: {
    label: "Kegiatan",
    kelasBadge:
      "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60",
    kelasIkon:
      "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/60",
  },
  himbauan: {
    label: "Himbauan",
    kelasBadge:
      "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/60",
    kelasIkon:
      "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800/60",
  },
  berita: {
    label: "Berita",
    kelasBadge:
      "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/60",
    kelasIkon:
      "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800/60",
  },
  penting: {
    label: "Penting",
    kelasBadge:
      "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60",
    kelasIkon:
      "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800/60",
  },
};

export function formatTanggalWib(iso: string | null | undefined, denganJam = false): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(denganJam ? { hour: "2-digit", minute: "2-digit", hour12: false } : {}),
  }).format(d);
}

function tanggalKalenderWib(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function hitungLabelCountdownKegiatan(
  waktuKegiatanIso: string | null | undefined
): string | null {
  if (!waktuKegiatanIso) return null;
  const target = new Date(waktuKegiatanIso);
  if (Number.isNaN(target.getTime())) return null;

  const sekarang = new Date();
  const tglHariIni = tanggalKalenderWib(sekarang);
  const tglTarget = tanggalKalenderWib(target);

  const selisihMs =
    new Date(`${tglTarget}T00:00:00Z`).getTime() -
    new Date(`${tglHariIni}T00:00:00Z`).getTime();
  const selisihHari = Math.round(selisihMs / (24 * 60 * 60 * 1000));

  const jamWib = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(target);

  if (selisihHari < 0) return "Selesai";
  if (selisihHari === 0) {
    return target.getTime() < sekarang.getTime()
      ? `Hari ini • ${jamWib} WIB`
      : `Hari ini • ${jamWib} WIB`;
  }
  if (selisihHari === 1) return `Besok • ${jamWib} WIB`;
  return `${selisihHari} hari lagi`;
}

export function keNilaiDatetimeLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function statusTampilPengumuman(item: Pengumuman): {
  label: string;
  kelas: string;
} {
  if (!item.aktif) {
    return {
      label: "Nonaktif",
      kelas:
        "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700",
    };
  }
  const now = Date.now();
  if (new Date(item.mulai_tayang).getTime() > now) {
    return {
      label: "Terjadwal",
      kelas:
        "bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60",
    };
  }
  if (item.berakhir_pada && new Date(item.berakhir_pada).getTime() < now) {
    return {
      label: "Riwayat",
      kelas:
        "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700",
    };
  }
  return {
    label: "Aktif",
    kelas:
      "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60",
  };
}
